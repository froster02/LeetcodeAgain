import { test } from "node:test";
import assert from "node:assert/strict";
import { comeback, comebacksFinished, dailyRoles, levelFor, streaks, weekStart } from "../src/lib/quest/rules.ts";
import { pickAll } from "../src/lib/quest/picker.ts";
import { mastery } from "../src/lib/quest/progress.ts";
import { topicsOf } from "../src/lib/quest/topics.ts";
import { NEW_PROBLEMS, PROBLEMS } from "../src/lib/quest/catalogue.ts";
import { STAPLES } from "../src/lib/quest/staples.ts";
import { FLASHCARDS } from "../src/data/flashcards.ts";
import { PATTERNS } from "../src/data/patterns.ts";

test("levels change at their thresholds", () => {
  assert.deepEqual([0, 499, 500, 1999, 2000, 5000, 9999, 10000].map((x) => levelFor(x).level),
    ["Rookie", "Rookie", "Pattern Hunter", "Pattern Hunter", "Algorithm Knight", "DSA Master", "DSA Master", "Interview Ready"]);
  assert.equal(levelFor(12345).next, null);
});

test("streaks survive until tomorrow, and an unfinished week doesn't break the run", () => {
  const days = ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-12", "2026-01-13", "2026-01-14", "2026-01-19"];
  assert.deepEqual(streaks(days, "2026-01-20"), { streak: 1, best: 3, weekStreak: 2, week: 1, total: 7 });
  assert.equal(streaks(days, "2026-01-21").streak, 0);
  assert.equal(streaks([], "2026-01-21").best, 0);
  assert.equal(weekStart("2026-01-18"), "2026-01-12");
  assert.equal(weekStart("2026-01-19"), "2026-01-19");
});

test("a break starts three gentle days, then normal quests", () => {
  assert.equal(comeback([], "2026-01-20"), null);
  assert.equal(comeback(["2026-01-16"], "2026-01-20"), null);
  assert.deepEqual(comeback(["2026-01-15"], "2026-01-20"), { step: 1, away: 4 });
  // Practicing today doesn't end day one early.
  assert.equal(comeback(["2026-01-01", "2026-01-20"], "2026-01-20").step, 1);
  assert.equal(comeback(["2026-01-01", "2026-01-20"], "2026-01-21").step, 2);
  assert.equal(comeback(["2026-01-01", "2026-01-20", "2026-01-22"], "2026-01-23").step, 3);
  assert.equal(comeback(["2026-01-01", "2026-01-20", "2026-01-21", "2026-01-22"], "2026-01-23"), null);
  assert.equal(comebacksFinished(["2026-01-01", "2026-01-20", "2026-01-21", "2026-01-26"]), 1);
  assert.equal(comebacksFinished(["2026-01-01", "2026-01-20", "2026-01-21", "2026-01-27"]), 0);
});

test("daily quests fit the chosen time and the restart day", () => {
  assert.deepEqual(dailyRoles(5, null, "2026-01-20"), ["cards"]);
  assert.deepEqual(dailyRoles(15, null, "2026-01-20"), ["revise"]);
  assert.deepEqual(dailyRoles(30, null, "2026-01-20"), ["revise", "medium"]);
  assert.deepEqual(dailyRoles(60, null, "2026-01-20"), ["revise", "medium", "medium"]);
  assert.deepEqual(dailyRoles(60, null, "2026-01-21"), ["revise", "medium", "hard"]);
  assert.deepEqual(dailyRoles(60, 1, "2026-01-21"), ["familiar"]);
  assert.deepEqual(dailyRoles(30, 3, "2026-01-21"), ["familiar", "medium"]);
});

const solved = (slug, extra = {}) => ({
  slug, name: slug, difficulty: "Medium", topics: ["dp"], paid: false, lastSolvedDay: "2026-01-01", daysSince: 19, solves: 1, tries: 0,
  confidence: null, late: null, marked: false, ...extra,
});
const fresh = ["Easy", "Medium", "Hard"].flatMap((difficulty) => ["dp", "graphs"].map((t) => ({ slug: `${difficulty}-${t}`, name: t, difficulty, topics: [t], paid: false })));
const ctx = (list, scores = {}) => ({ solved: list, fresh, scores, seed: "s" });

test("the picker prefers struggling reviews and weak topics, and never repeats", () => {
  assert.equal(pickAll(["revise"], ctx([solved("due", { late: 0 }), solved("hard-one", { late: 0, confidence: "struggling" }), solved("resting")]))[0].slug, "hard-one");
  assert.equal(pickAll(["medium"], ctx([solved("x")], { dp: 90, graphs: 10 }))[0].slug, "Medium-graphs");
  assert.equal(new Set(pickAll(["medium", "medium"], ctx([])).map((p) => p.slug)).size, 2);
  assert.equal(pickAll(["familiar"], ctx([solved("e", { difficulty: "Easy" }), solved("m"), solved("bad", { difficulty: "Easy", confidence: "struggling" })]))[0].slug, "e");
});

test("a new account starts with an easy problem, and today's solves aren't offered again", () => {
  assert.equal(pickAll(["revise", "medium"], ctx([]))[0].role, "easy");
  assert.equal(pickAll(["revise"], ctx([solved("today", { daysSince: 0, late: 0 })]))[0].role, "easy");
  assert.deepEqual(pickAll(["hard"], { ...ctx([]), fresh: [] }), []);
});

test("mastery stays small after one solve and rises with work, reviews and confidence", () => {
  const one = { topics: ["dp"], difficulty: "Medium", tries: 0, confidence: "confident", stage: 0, firstSolvedDay: "2026-01-20" };
  const dp = (list) => mastery(list, "2026-01-20").find((t) => t.key === "dp").score;
  assert.ok(dp([one]) < 15);
  assert.equal(dp([]), 0);
  const many = Array.from({ length: 14 }, () => ({ ...one, firstSolvedDay: "2025-12-01", stage: 3 }));
  assert.equal(dp(many), 100);
  assert.ok(dp(many.map((p) => ({ ...p, stage: 0 }))) < 75);
  assert.ok(dp(many.map((p) => ({ ...p, confidence: "struggling" }))) < 85);
});

test("topics, staples and cards are consistent", () => {
  assert.deepEqual(topicsOf(["tree", "depth-first-search", "binary-tree"]), ["trees"]);
  assert.deepEqual(topicsOf(["array", "hash-table"]), ["arrays"]);
  assert.deepEqual(topicsOf(["database"]), []);
  assert.equal(new Set(STAPLES).size, NEW_PROBLEMS.length);
  assert.ok(PROBLEMS.size > 4000);
  assert.ok(FLASHCARDS.length >= 60 && PATTERNS.length >= 60);
  for (const p of PATTERNS) assert.equal(new Set(p.options).size, 4, p.id);
});
