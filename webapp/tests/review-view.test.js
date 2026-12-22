import { test } from "node:test";
import assert from "node:assert/strict";
import { afterSolving, daysLate, dueReviews, finishedToday, isDue, reviewStops } from "../src/lib/review-view.ts";
import { calendarWeeks } from "../src/lib/calendar.ts";

const at = (d) => new Date(Date.UTC(2026, 0, 1 + d, 10)).toISOString();
const item = (id, first, stage, next, extra = {}) => ({
  id, titleSlug: id, problemName: id, url: "", difficulty: "Easy", stage, mastered: false, note: null, lcNote: null,
  owner: "me", firstSolvedAt: at(first), lastSolvedAt: at(first), nextReviewAt: next === null ? null : at(next), ...extra,
});
const now = new Date(at(20));

test("due list is oldest first, skips mastered and future problems, and honors swaps", () => {
  const items = [item("b", 13, 0, 20), item("a", 5, 0, 12), item("future", 19, 0, 26), item("m", 0, 3, null, { mastered: true })];
  assert.deepEqual(dueReviews(items, [], now).map((r) => r.id), ["a", "b"]);
  assert.deepEqual(dueReviews(items, ["a"], now).map((r) => r.id), ["b", "a"]);
  assert.equal(daysLate(items[1], now), 8);
  assert.equal(daysLate(items[0], now), 0);
  assert.equal(isDue(items[2], now), false);
});

test("a first solve today is not counted as a finished review", () => {
  const done = item("done", 13, 1, 27, { lastSolvedAt: at(20) });
  assert.deepEqual(finishedToday([done, item("new", 20, 0, 27)], now).map((r) => r.id), ["done"]);
});

test("the preview matches the scheduling rules", () => {
  assert.equal(afterSolving(item("late", 0, 0, 7), now).nextReviewAt.toISOString(), at(21));
  assert.equal(afterSolving(item("last", 0, 2, 20), now).mastered, true);
  assert.equal(afterSolving(item("early", 19, 0, 26), now), null);
});

test("stops show finished, next and projected dates", () => {
  const stops = reviewStops(item("x", 0, 1, 18));
  assert.deepEqual(stops.map((s) => s.state), ["done", "next", "later"]);
  assert.equal(stops[2].date.toISOString(), at(21));
});

test("calendar weeks start on Monday and end today", () => {
  const weeks = calendarWeeks({ "2026-01-21": 5 }, now);
  const days = weeks.flatMap((w) => w.days).filter(Boolean);
  assert.equal(days.length, 365);
  assert.deepEqual(days.at(-1), { date: "2026-01-21", count: 5, level: 4 });
  assert.equal(new Date(weeks[1].days[0].date).getUTCDay(), 1);
  assert.equal(weeks.filter((w) => w.label).length, 12);
});
