import { apiPost } from "../shared/api-client.js";
import { getAuth, getQueue, setQueue } from "../shared/storage.js";
import { validateSubmission } from "../shared/submission-shape.js";
import { ensureAuth, invalidateIfCurrent } from "./auth.js";
import {
  BASE_BACKOFF_MS,
  MAX_BACKOFF_MS,
} from "../config/constants.js";

export function computeBackoffDelay(attempts) {
  return Math.min(2 ** attempts * BASE_BACKOFF_MS, MAX_BACKOFF_MS);
}

// Serialize storage edits, but allow fresh attempts while a request is in flight.
let writes = Promise.resolve();
function editQueue(edit) {
  const next = writes.then(async () => setQueue(edit(await getQueue())));
  writes = next.catch(console.error);
  return next;
}

export async function enqueueSubmission(payload) {
  const problems = validateSubmission(payload);
  if (problems.length > 0) {
    console.warn("[LeetcodeAgain] Rejected invalid submission payload:", problems);
    return;
  }

  const { userId } = await getAuth();
  if (!userId) return;
  const item = {
    userId,
    id: crypto.randomUUID(),
    payload,
    attempts: 0,
    lastAttempt: null,
    createdAt: Date.now(),
  };
  await editQueue(queue => [...queue, item]);
  console.log("[LeetcodeAgain] Enqueued submission:", payload.problemName);

  processQueue().catch(console.error);
}

// Concurrency guard: prevents overlapping invocations from alarm, online event,
// and enqueueSubmission firing simultaneously.
let _processing = false;
let rerun = false;

export async function processQueue() {
  if (_processing) { rerun = true; return; }
  _processing = true;
  try {
    do {
      rerun = false;
      await _processQueueInner();
    } while (rerun);
  } finally {
    _processing = false;
  }
}

async function _processQueueInner() {
  const auth = await ensureAuth();
  if (!auth.apiKey) {
    console.log("[LeetcodeAgain] No auth, skipping queue processing");
    return;
  }

  const queue = await getQueue();
  if (queue.length === 0) return;

  const processedIds = [];

  for (const item of queue) {
    // Never send another account's offline attempts to the current dashboard.
    if (item.userId !== auth.userId) continue;
    const minDelay = computeBackoffDelay(item.attempts);
    if (item.lastAttempt && Date.now() - item.lastAttempt < minDelay) {
      continue;
    }

    try {
      const res = await apiPost("/api/submissions", item.payload, auth.apiKey);

      if (res.ok) {
        const data = await res.json();
        if (data.duplicate) {
          console.log("[LeetcodeAgain] Duplicate submission skipped:", item.payload.problemName);
        } else {
          console.log("[LeetcodeAgain] Submission synced:", item.payload.problemName);
        }
        processedIds.push(item.id);
      } else if (res.status === 401) {
        console.warn("[LeetcodeAgain] Auth expired during queue processing");
        await invalidateIfCurrent(auth.apiKey);

        break; // stop processing; save queue state below before returning
      } else {
        item.attempts++;
        item.lastAttempt = Date.now();
        console.warn("[LeetcodeAgain] Submission failed, will retry:", res.status, item.payload.problemName);
      }
    } catch (error) {
      item.attempts++;
      item.lastAttempt = Date.now();
      console.warn("[LeetcodeAgain] Network error, will retry:", item.payload.problemName, error);
    }
  }

  const changes = new Map(queue.map(item => [item.id, item]));
  await editQueue(latest => latest.filter(item => !processedIds.includes(item.id))
    .map(item => changes.get(item.id) ?? item));
}
