import { ACTIONS } from "../shared/messaging.js";
import { connectTab, startSignIn, signOut, ensureAuth, invalidateIfCurrent } from "./auth.js";
import { enqueueSubmission, processQueue } from "./queue.js";
import { startHistorySync } from "./history-sync.js";
import { apiGet } from "../shared/api-client.js";

async function handle(request, sender) {
  if (request.action === ACTIONS.SUBMISSION_CAPTURED) {
    await enqueueSubmission(request.payload);
    return { ok: true };
  }
  if (request.action === ACTIONS.CONNECT) {
    const result = await connectTab(request.connect, sender);
    processQueue().catch(console.error);
    return result;
  }
  if (sender.url !== chrome.runtime.getURL("popup.html")) throw new Error("Open the extension popup.");
  switch (request.action) {
    case ACTIONS.SIGN_IN: return startSignIn();
    case ACTIONS.SIGN_OUT: return signOut();
    case ACTIONS.TRIGGER_HISTORY_SYNC: return startHistorySync(request.startDate, request.endDate);
    case ACTIONS.CHECK_DUE: {
      const auth = await ensureAuth();
      if (!auth.apiKey) return {};
      const res = await apiGet("/api/reviews/due", auth.apiKey);
      if (res.status === 401) await invalidateIfCurrent(auth.apiKey);
      if (!res.ok) return { error: "Cannot check reviews right now. Try again shortly." };
      const { count } = await res.json();
      return { count, userId: auth.userId };
    }
    default: throw new Error("Unsupported action.");
  }
}

export function registerMessageRouter() {
  chrome.runtime.onMessage.addListener((request, sender, respond) => {
    handle(request, sender).then(respond, err => respond({
      error: err.message === "Failed to fetch" ? "Unable to reach LeetcodeAgain. Check your connection." : err.message,
    }));
    return true;
  });
}
