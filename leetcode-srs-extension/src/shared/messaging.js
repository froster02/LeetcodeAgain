export const ACTIONS = {
  SUBMISSION_CAPTURED: "submissionCaptured",
  SIGN_IN: "signIn",
  SIGN_OUT: "signOut",
  CONNECT: "connect",
  CHECK_DUE: "checkDue",
  TRIGGER_HISTORY_SYNC: "triggerHistorySync",
};

export async function sendMessage(message, ms = 5000) {
  let timer;
  try {
    return await Promise.race([
      chrome.runtime.sendMessage(message),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("Worker timed out")), ms);
      }),
    ]) ?? { error: "Extension unavailable. Reload it in Extensions and retry." };
  } catch {
    return { error: "No response. Reload LeetcodeAgain in Extensions and retry." };
  } finally {
    clearTimeout(timer);
  }
}
