import { API_BASE } from "../config/env.js";
import { ACTIONS, sendMessage } from "../shared/messaging.js";

const el = id => document.getElementById(id);
for (const id of ["due", "dashboard"]) {
  el(id).href = API_BASE + "/dashboard";
  el(id).target = "_blank";
}

function showError(message, retry = false) {
  el("error").textContent = message || "";
  el("error").hidden = !message;
  el("retry").hidden = !retry;
}

const today = () => new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
el("end").value = el("start").max = el("end").max = today();
el("start").value = new Date(Date.parse(today()) - 30 * 86400000).toISOString().slice(0, 10);

let account;
let busy = false;
let lastReport;

// Read the local snapshot first, even when the service worker is asleep.
async function render() {
  const { auth, queue = [], lastSync, syncProgress } = await chrome.storage.local.get([
    "auth", "queue", "lastSync", "syncProgress",
  ]);
  const online = !!auth?.apiKey;
  el("guest").hidden = online;
  el("connected").hidden = el("signOut").hidden = !online;
  el("status").classList.toggle("online", online);
  el("status").textContent = online
    ? "Tracking enabled" + (auth.login ? " · @" + auth.login : "")
    : auth?.userId ? "Reconnect to resume syncing" : "Not connected";
  el("signIn").textContent = auth?.userId ? "Reconnect with GitHub" : "Sign in with GitHub";
  account = online ? auth.userId : null;
  if (!online) return;

  const pending = queue.filter(item => item.userId === account).length;
  el("queue").textContent = pending ? pending + " pending" : "Up to date";
  el("lastSync").textContent = lastSync?.userId === account
    ? new Date(lastSync.time).toLocaleString(undefined, { month:"short", day:"numeric", hour:"numeric", minute:"2-digit" })
    : "None yet";

  const report = syncProgress?.userId === account ? syncProgress : null;
  const running = ["reading", "batch"].includes(report?.phase);
  const stale = running && Date.now() - report.updatedAt > 240000;
  el("sync").disabled = busy || (running && !stale);
  el("sync").textContent = el("sync").disabled ? "Syncing…" : "Sync history";
  el("progress").hidden = !report || stale || report.phase === "error";
  if (report?.phase === "reading") el("progress").textContent = "Reading LeetCode history… You can close this popup.";
  if (report?.phase === "batch") el("progress").textContent = "Imported " + report.current + " of " + report.total;
  if (report?.phase === "complete") el("progress").textContent = report.total
    ? "History checked · " + report.total + " attempts" : "No submissions in that range.";
  if (lastReport !== report?.updatedAt || stale) {
    lastReport = report?.updatedAt;
    showError(stale ? "Sync took too long. Retry a shorter date range." : report?.error);
    if (running || report?.error) el("history").open = true;
  }
}

async function checkDue() {
  el("due").textContent = "Open dashboard →";
  if (!account) return;
  const user = account;
  const result = await sendMessage({ action: ACTIONS.CHECK_DUE }, 22000);
  if (user !== account) return;
  if (result.error) showError(result.error, true);
  else if (result.userId === user) {
    el("due").textContent = result.count
      ? "Review " + result.count + (result.count === 1 ? " problem" : " problems") + " →"
      : "All caught up · Open dashboard →";
  }
}

async function refresh() {
  showError(null);
  await render();
  await checkDue();
}

el("signIn").onclick = async () => {
  showError(null);
  el("signIn").disabled = true;
  const result = await sendMessage({ action: ACTIONS.SIGN_IN });
  el("signIn").disabled = false;
  if (result.error) showError(result.error);
  else el("hint").textContent = "Finish signing in in the new tab. You can close this popup.";
};
el("signOut").onclick = async () => {
  showError(null);
  const result = await sendMessage({ action: ACTIONS.SIGN_OUT });
  if (result.error) showError(result.error);
  await render();
};
el("sync").onclick = async () => {
  const startDate = el("start").value;
  const endDate = el("end").value;
  if (!startDate || !endDate || startDate > endDate || endDate > today()) {
    return showError("Choose a start and end date through today.");
  }
  showError(null);
  busy = el("sync").disabled = true;
  el("sync").textContent = "Starting…";
  const result = await sendMessage({ action: ACTIONS.TRIGGER_HISTORY_SYNC, startDate, endDate });
  busy = false;
  await render();
  if (result.error) showError(result.error);
};

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local") return;
  if (changes.auth) refresh();
  else render();
});
el("retry").onclick = refresh;
setInterval(render, 15000);
refresh().catch(() => showError("Could not load your connection. Reload the extension.", true));
