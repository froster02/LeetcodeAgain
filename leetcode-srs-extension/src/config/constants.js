export const STORAGE_KEYS = {
  AUTH: "auth",
  QUEUE: "queue",
  LAST_SYNC: "lastSync",
  SYNC: "syncProgress",
  LAST_REVIEW_NOTIFY: "lastReviewNotify",
  REVIEW_CLICK_URL: "reviewClickUrl",
};

export const ALARM_NAMES = {
  PROCESS_QUEUE: "processQueue",
  REVIEW_REMINDER: "reviewReminder",
};

export const REVIEW_REMINDER_PERIOD_MIN = 15; // check periodically, notify once after 9 AM IST


export const AUTH_EXPIRY_BUFFER_MS = 7 * 24 * 60 * 60 * 1000; // renew during the final week
export const AUTH_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export const QUEUE_POLL_INTERVAL_MIN = 5;
export const BASE_BACKOFF_MS = 1000;
export const MAX_BACKOFF_MS = 60000;

export const HISTORY_PAGE_SIZE = 50;
export const HISTORY_PAGE_DELAY_MS = 800;
export const HISTORY_BATCH_SIZE = 25;


export const DIFFICULTY_VALUES = ["Easy", "Medium", "Hard"];
