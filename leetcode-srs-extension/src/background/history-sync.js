import { ensureAuth, invalidateIfCurrent } from "./auth.js";
import { getAuth } from "../shared/storage.js";
import { apiPost } from "../shared/api-client.js";
import { HISTORY_BATCH_SIZE, HISTORY_PAGE_DELAY_MS, HISTORY_PAGE_SIZE, STORAGE_KEYS } from "../config/constants.js";

let running = false;

export async function startHistorySync(startDate, endDate) {
  if (running) throw new Error("History sync is already running.");
  running = true;
  try {
    const auth = await getAuth();
    if (!auth.apiKey) throw new Error("Connect your GitHub account first.");
    const tabs = await chrome.tabs.query({ url: "https://leetcode.com/*" });
    const tab = tabs.find(t => t.active && !t.discarded) ?? tabs.find(t => !t.discarded);
    if (!tab) throw new Error("Open leetcode.com, sign in there, then retry.");
    const report = (phase, data = {}) => chrome.storage.local.set({
      [STORAGE_KEYS.SYNC]: { phase, userId: auth.userId, updatedAt: Date.now(), ...data },
    });
    await report("reading");
    syncHistory(tab.id, startDate, endDate, auth.userId, report)
      .catch(error => report("error", { error: error.message }))
      .finally(() => { running = false; });
    return { ok: true };
  } catch (error) {
    running = false;
    throw error;
  }
}

// Runs inside the LeetCode page context via chrome.scripting.executeScript —
// must stay a self-contained closure, it cannot import modules.
function collectSubmissions(start, end, pageSize, pageDelayMs) {
  return (async () => {
    const targetStartTimestamp = Math.floor(new Date(start + "T00:00:00+05:30").getTime() / 1000);
    const targetEndTimestamp = Math.floor(new Date(end + "T23:59:59+05:30").getTime() / 1000);

    const getCsrfToken = () => {
      const match = document.cookie.match(/csrftoken=([^;]+)/);
      return match ? match[1] : "";
    };
    const csrfToken = getCsrfToken();
    const headers = csrfToken ? { "x-csrftoken": csrfToken } : {};

    const diffMap = {};
    try {
      const resp = await fetch("https://leetcode.com/api/problems/algorithms/", {
        headers,
        credentials: "include", signal: AbortSignal.timeout(15000),
      });
      const json = await resp.json();
      json.stat_status_pairs.forEach((p) => {
        const slug = p.stat.question__title_slug;
        const level = p.difficulty.level;
        diffMap[slug] = level === 1 ? "Easy" : level === 2 ? "Medium" : "Hard";
      });
    } catch (e) {
      // Metadata is optional. The submissions endpoint checks the LeetCode session.
    }

    let offset = 0;
    const attempts = [];

    while (true) {
      const response = await fetch(`https://leetcode.com/api/submissions/?offset=${offset}&limit=${pageSize}`, {
        headers,
        credentials: "include", signal: AbortSignal.timeout(15000),
      });
      if (response.status === 401 || response.status === 403) {
        return { error: "Sign in on leetcode.com and reload that tab. Your GitHub connection is unchanged." };
      }
      if (!response.ok) {
        return { error: `Failed to fetch submissions (HTTP ${response.status}). Log in and try again.` };
      }
      const json = await response.json();

      if (!Array.isArray(json.submissions_dump)) {
        return { error: "LeetCode did not return history. Sign in on leetcode.com and retry." };
      }
      if (!json.submissions_dump.length) break;
      let stop = false;
      for (const sub of json.submissions_dump) {
        if (sub.timestamp < targetStartTimestamp) {
          stop = true;
          break;
        }
        if (sub.timestamp > targetEndTimestamp) continue;
        if (sub.title_slug && sub.status_display && sub.status_display !== "Pending") {
          attempts.push(sub);
        }
      }

      if (stop || !json.has_next) break;
      offset += pageSize;
      await new Promise((r) => setTimeout(r, pageDelayMs));
    }

    // Batch-fetch the user's own LeetCode problem notes (20 slugs per
    // aliased GraphQL request) so they can be shown next to submissions.
    const noteMap = {};
    const slugs = [...new Set(attempts.filter(s => s.status_display === "Accepted").map(s => s.title_slug))];
    for (let i = 0; i < slugs.length; i += 20) {
      const chunk = slugs.slice(i, i + 20);
      const query =
        "query {" +
        chunk
          .map((s, j) => ` q${j}: question(titleSlug: ${JSON.stringify(s)}) { note }`)
          .join("") +
        " }";
      try {
        const resp = await fetch("https://leetcode.com/graphql/", {
          method: "POST",
          headers: { ...headers, "Content-Type": "application/json" },
          credentials: "include", signal: AbortSignal.timeout(15000),
          body: JSON.stringify({ query }),
        });
        const json = await resp.json();
        chunk.forEach((s, j) => {
          const note = json?.data?.[`q${j}`]?.note;
          if (typeof note === "string" && note.trim()) {
            noteMap[s] = note.trim().slice(0, 2000);
          }
        });
      } catch (e) {
        // Notes are best-effort; keep syncing without them.
      }
      if (i + 20 < slugs.length) await new Promise((r) => setTimeout(r, pageDelayMs));
    }

    const results = [];
    for (const sub of attempts) {
      const slug = sub.title_slug;
      results.push({
        problemId: String(sub.question_id ?? 0),
        problemName: sub.title,
        titleSlug: slug,
        difficulty: diffMap[slug] || "Medium",
        language: sub.lang || "Unknown",
        submissionId: sub.id ? String(sub.id) : undefined,
        status: ["Accepted", "Wrong Answer", "Time Limit Exceeded", "Memory Limit Exceeded",
          "Runtime Error", "Compile Error", "Output Limit Exceeded"].includes(sub.status_display)
          ? sub.status_display : "Rejected",
        // LeetCode's submission list includes the solution source; pass it
        // through so the server can commit it to the user's GitHub repo.
        ...(sub.code ? { code: String(sub.code).slice(0, 100000) } : {}),
        ...(noteMap[slug] ? { lcNote: noteMap[slug] } : {}),
        url: `https://leetcode.com/problems/${slug}/`,
        submittedAt: new Date(sub.timestamp * 1000).toISOString(),
      });
    }

    results.sort((a, b) => a.submittedAt.localeCompare(b.submittedAt));
    return { data: results };
  })();
}

async function syncHistory(tabId, startDate, endDate, userId, report) {
  const [frame] = await chrome.scripting.executeScript({
    target: { tabId },
    args: [startDate, endDate, HISTORY_PAGE_SIZE, HISTORY_PAGE_DELAY_MS],
    func: collectSubmissions,
  });
  const result = frame?.result;
  if (!result?.data) throw new Error(result?.error || "Keep the LeetCode tab open and retry.");
  const attempts = result.data;
  for (let i = 0; i < attempts.length; i += HISTORY_BATCH_SIZE) {
    await report("batch", { current: i, total: attempts.length });
    const auth = await ensureAuth();
    if (!auth.apiKey || auth.userId !== userId) throw new Error("Account changed. Restart sync.");
    const batch = attempts.slice(i, i + HISTORY_BATCH_SIZE);
    const res = await apiPost("/api/sync/history", { submissions: batch }, auth.apiKey);
    if (res.status === 401) {
      await invalidateIfCurrent(auth.apiKey);
      throw new Error("Reconnect LeetcodeAgain, then retry this date range.");
    }
    if (!res.ok) throw new Error("Sync failed (HTTP " + res.status + "). Retry or select a shorter range.");
  }
  await chrome.storage.local.set({ [STORAGE_KEYS.LAST_SYNC]: { userId, time: Date.now() } });
  await report("complete", { total: attempts.length });
}
