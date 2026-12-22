import { apiGet } from "../shared/api-client.js";
import { ensureAuth, invalidateIfCurrent } from "./auth.js";
import { API_BASE } from "../config/env.js";
import { STORAGE_KEYS } from "../config/constants.js";

const NOTIFICATION_ID = "reviewReminder";
const MAX_TITLES_IN_MESSAGE = 3;

let checking;
export function checkDueReviews() {
  checking ??= runCheck().finally(() => { checking = undefined; });
  return checking;
}

async function runCheck() {
  const local = new Date(Date.now() + 330 * 60000);
  const today = local.toISOString().slice(0, 10);
  if (local.getUTCHours() < 9) return;
  const auth = await ensureAuth();
  if (!auth.apiKey) return;

  // At most one reminder per day, even if both the startup hook and the
  // daily alarm fire.
  const { [STORAGE_KEYS.LAST_REVIEW_NOTIFY]: lastNotify } =
    await chrome.storage.local.get(STORAGE_KEYS.LAST_REVIEW_NOTIFY);
  const key = auth.userId + ":" + today;
  if (lastNotify === key) return;

  const res = await apiGet("/api/reviews/due", auth.apiKey);
  if (res.status === 401) await invalidateIfCurrent(auth.apiKey);
  if (!res.ok) {
    console.warn("[LeetcodeAgain] Due-reviews check failed:", res.status);
    return;
  }

  const { count, due } = await res.json();
  if (!count) return;

  const titles = due.slice(0, MAX_TITLES_IN_MESSAGE).map((d) => d.problemName);
  const extra = count > MAX_TITLES_IN_MESSAGE ? ` +${count - MAX_TITLES_IN_MESSAGE} more` : "";
  const clickUrl = count === 1 ? due[0].url : `${API_BASE}/dashboard`;

  await chrome.notifications.create(NOTIFICATION_ID, {
    type: "basic",
    iconUrl: "icon128.png",
    title: `${count} LeetCode review${count > 1 ? "s" : ""} due today`,
    message: `Today you need to do: ${titles.join(", ")}${extra}`,
  });
  await chrome.storage.local.set({
    [STORAGE_KEYS.REVIEW_CLICK_URL]: clickUrl,
    [STORAGE_KEYS.LAST_REVIEW_NOTIFY]: key,
  });
}

export function registerReviewReminder() {
  chrome.notifications.onClicked.addListener(async (notificationId) => {
    if (notificationId !== NOTIFICATION_ID) return;
    const { [STORAGE_KEYS.REVIEW_CLICK_URL]: url } =
      await chrome.storage.local.get(STORAGE_KEYS.REVIEW_CLICK_URL);
    if (url) chrome.tabs.create({ url });
    chrome.notifications.clear(notificationId);
  });
}
