// Read-only helpers for showing the review schedule. The rules themselves live
// in ./schedule; nothing here changes when a problem is due.
import { applyAccepted, day, minimumGap, scheduleDays } from "./schedule";

const DAY_MS = 86400000;

export interface ReviewItem {
  id: string;
  titleSlug: string;
  problemName: string;
  url: string;
  difficulty: "Easy" | "Medium" | "Hard";
  stage: number;
  mastered: boolean;
  note: string | null;
  lcNote: string | null;
  owner: "me" | "friend";
  firstSolvedAt: string;
  lastSolvedAt: string;
  nextReviewAt: string | null;
}

export const DAILY_GOAL = 3;

// Whole calendar days in India, the same clock the schedule uses.
export function daysBetween(from: Date | string, to: Date | string = new Date()) {
  return Math.round((Date.parse(day(to)) - Date.parse(day(from))) / DAY_MS);
}

export function daysLate(item: ReviewItem, now: Date = new Date()) {
  return item.nextReviewAt ? Math.max(0, daysBetween(item.nextReviewAt, now)) : 0;
}

export function isDue(item: ReviewItem, now: Date = new Date()) {
  return !item.mastered && item.nextReviewAt !== null && day(item.nextReviewAt) <= day(now);
}

// Due problems, oldest first. Problems in `later` go to the back of the line.
export function dueReviews(items: ReviewItem[], later: string[] = [], now: Date = new Date()) {
  return items
    .filter((r) => isDue(r, now))
    .sort((a, b) =>
      later.indexOf(a.id) - later.indexOf(b.id) ||
      Date.parse(a.nextReviewAt!) - Date.parse(b.nextReviewAt!) ||
      a.titleSlug.localeCompare(b.titleSlug));
}

export function finishedToday(items: ReviewItem[], now: Date = new Date()) {
  return items.filter((r) => r.stage > 0 && day(r.lastSolvedAt) === day(now));
}

// What an accepted solution right now would lead to, from the real rules.
export function afterSolving(item: ReviewItem, now: Date = new Date()) {
  return applyAccepted({
    stage: item.stage,
    mastered: item.mastered,
    firstSolvedAt: new Date(item.firstSolvedAt),
    lastSolvedAt: new Date(item.lastSolvedAt),
    nextReviewAt: item.nextReviewAt ? new Date(item.nextReviewAt) : null,
  }, now);
}

export interface Stop {
  day: number;
  state: "done" | "next" | "later";
  date: Date | null;
}

// Finished stops have no stored date. Later stops assume each review is done
// exactly on its due date.
export function reviewStops(item: ReviewItem): Stop[] {
  const days = scheduleDays(item.firstSolvedAt);
  let expected = 0;
  return days.map((d, i) => {
    if (item.mastered || !item.nextReviewAt || i < item.stage) return { day: d, state: "done", date: null };
    if (i === item.stage) {
      expected = Date.parse(item.nextReviewAt);
      return { day: d, state: "next", date: new Date(expected) };
    }
    expected = Math.max(Date.parse(item.firstSolvedAt) + d * DAY_MS, expected + minimumGap(days, i) * DAY_MS);
    return { day: d, state: "later", date: new Date(expected) };
  });
}

// "7, 14 and 21" for the schedule this problem follows.
export function dayList(days: readonly number[]) {
  return `${days.slice(0, -1).join(", ")} and ${days.at(-1)}`;
}

export function shortDate(value: Date | string) {
  const date = new Date(value);
  const sameYear = day(date).slice(0, 4) === day().slice(0, 4);
  return date.toLocaleDateString("en-US", {
    timeZone: "Asia/Kolkata", month: "short", day: "numeric", year: sameYear ? undefined : "numeric",
  });
}

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
