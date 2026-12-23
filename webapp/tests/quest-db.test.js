import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../src/lib/prisma.ts";
import { recalculateReviewsFromHistory } from "../src/lib/reviews.ts";
import {
  answerHints, endMock, getQuest, markSeen, saveRound, saveSettings, setConfidence, startBoss, startMock, swapItem,
} from "../src/lib/quest/service.ts";
import { PATTERNS } from "../src/data/patterns.ts";
import { PROBLEMS } from "../src/lib/quest/catalogue.ts";

// Needs a local database, for example: node --env-file=.env.local ...
const local = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL ?? "");
const options = { skip: !local && "needs a local DATABASE_URL" };
const DAY = 86400000;
let userId, n = 0;

const submit = async (slug, at = new Date(), status = "Accepted", who = userId) => {
  const p = PROBLEMS.get(slug);
  await prisma.submission.create({ data: {
    id: `${who}-t${++n}`, userId: who, problemId: "1", problemName: p.name, titleSlug: slug, difficulty: p.difficulty, language: "java", status, url: "https://leetcode.com/", submittedAt: at,
  } });
  await recalculateReviewsFromHistory(who, [slug]);
};
const xp = (state) => state.xp.total;

before(async () => {
  if (!local) return;
  userId = (await prisma.user.create({ data: { email: `quest-${Date.now()}@test.invalid` } })).id;
});
after(async () => {
  if (local) await prisma.user.delete({ where: { id: userId } });
  await prisma.$disconnect();
});

test("quest progress on a real database", options, async (t) => {
  await t.test("past solves count once, however often or at once the quest loads", async () => {
    await submit("two-sum", new Date(Date.now() - 40 * DAY));
    await submit("coin-change", new Date(Date.now() - 39 * DAY), "Wrong Answer");
    await submit("coin-change", new Date(Date.now() - 39 * DAY + 1000));
    await submit("coin-change", new Date(Date.now() - 30 * DAY)); // an old review earns nothing extra
    const states = await Promise.all([1, 2, 3, 4].map(() => getQuest(userId)));
    for (const s of states) assert.equal(xp(s), 35);
    assert.equal(new Set(states.map((s) => s.daily.id)).size, 1);
    assert.equal(states[0].comeback.step, 1);
    assert.equal(states[0].daily.items[0].role, "familiar");
    assert.equal(states[0].achievements.filter((a) => a.isNew).length, 0);
  });

  await t.test("an accepted quest problem finishes the quest and pays once", async () => {
    const [item] = (await getQuest(userId)).daily.items;
    await submit(item.slug, new Date(), "Wrong Answer");
    assert.equal((await getQuest(userId)).daily.finishedAt, null);
    await submit(item.slug);
    await submit(item.slug);
    const [a, b] = await Promise.all([getQuest(userId), getQuest(userId)]);
    assert.ok(a.daily.finishedAt && b.daily.finishedAt);
    assert.equal(xp(await getQuest(userId)), 50);
    assert.ok(a.achievements.find((x) => x.key === "first-quest").unlockedAt);
  });

  await t.test("a new solve pays its value, and the hint bonus only once", async () => {
    await submit("number-of-islands");
    assert.equal(xp(await getQuest(userId)), 75);
    await Promise.all([answerHints(userId, "number-of-islands", false), answerHints(userId, "number-of-islands", false)]);
    await answerHints(userId, "number-of-islands", true);
    assert.equal(xp(await getQuest(userId)), 85);
    await assert.rejects(answerHints(userId, "two-sum", false), /new solves/);
  });

  await t.test("confidence adds extra practice without moving the review date", async () => {
    const find = () => prisma.problemReview.findUnique({ where: { userId_titleSlug: { userId, titleSlug: "number-of-islands" } } });
    const before = await find();
    await setConfidence(userId, "number-of-islands", "struggling");
    const now = await find();
    assert.deepEqual(now.nextReviewAt, before.nextReviewAt);
    assert.ok(now.practiceAt > new Date());
    assert.ok(!(await getQuest(userId)).debrief.some((d) => d.slug === "number-of-islands"));
    await assert.rejects(setConfidence(userId, "never-solved", "confident"));
  });

  await t.test("changing the length keeps finished work, and swapping replaces one problem", async () => {
    await saveSettings(userId, { minutes: 60 });
    await prisma.submission.create({ data: { id: `${userId}-gap`, userId, problemId: "1", problemName: "x", titleSlug: "two-sum", difficulty: "Easy", language: "java", status: "Wrong Answer", url: "https://x.test", submittedAt: new Date(Date.now() - DAY) } });
    await saveSettings(userId, { minutes: 30 });
    const s = await getQuest(userId);
    assert.equal(s.daily.items.length, 2);
    assert.equal(s.daily.items.filter((i) => i.finishedAt).length, 1);
    assert.equal(s.daily.finishedAt, null);
    const open = s.daily.items.find((i) => !i.finishedAt);
    await Promise.all([swapItem(userId, open.id), swapItem(userId, open.id)]);
    const after = await getQuest(userId);
    assert.equal(after.daily.items.length, 2);
    assert.ok(!after.daily.items.some((i) => i.slug === open.slug));
    await swapItem(userId, open.id); // Repeating it changes nothing.
    assert.deepEqual((await getQuest(userId)).daily.items, after.daily.items);
    await assert.rejects(swapItem(userId, "not-an-item"));
  });

  await t.test("a full round pays once a day, and a short or made-up one is refused", async () => {
    const start = xp(await getQuest(userId));
    const round = PATTERNS.slice(0, 5).map((p) => ({ card: p.id, correct: true }));
    await assert.rejects(saveRound(userId, "pattern", round.slice(1)));
    await assert.rejects(saveRound(userId, "pattern", [...round.slice(1), round[1]]));
    await assert.rejects(saveRound(userId, "pattern", [...round.slice(1), { card: "nope", correct: true }]));
    await Promise.all([saveRound(userId, "pattern", round), saveRound(userId, "pattern", round)]);
    const s = await getQuest(userId);
    assert.equal(xp(s), start + 5);
    assert.equal(s.achievements.find((a) => a.key === "patterns").value, 5);
  });

  await t.test("one boss a week, with a bonus inside the timer", async () => {
    const start = xp(await getQuest(userId));
    await Promise.all([startBoss(userId, 90), startBoss(userId, 90)]);
    const { items } = (await getQuest(userId)).boss.run;
    assert.deepEqual(items.map((i) => i.difficulty), ["Medium", "Medium", "Hard"]);
    for (const i of items) await submit(i.slug, new Date(Date.now() + 1000));
    const s = await getQuest(userId);
    assert.ok(s.boss.run.finishedAt);
    assert.equal(xp(s), start + 25 + 25 + 50 + 100 + 50);
    assert.equal(xp(await getQuest(userId)), xp(s));
  });

  await t.test("a mock interview can be saved or dropped", async () => {
    await startMock(userId, "Medium");
    await startMock(userId, "Hard");
    const first = (await getQuest(userId)).mock;
    assert.equal(first.items[0].difficulty, "Medium");
    await endMock(userId, first.id, null);
    assert.equal((await getQuest(userId)).mock, null);
    await startMock(userId, "Hard");
    const { mock } = await getQuest(userId);
    await endMock(userId, mock.id, { clarify: 3, approach: 4, code: 2, test: 5, notes: "slow start" });
    const s = await getQuest(userId);
    assert.equal(s.mock, null);
    assert.equal(s.lastMock.review.notes, "slow start");
  });

  await t.test("a friend's problems leave every number, and locked titles are refused", async () => {
    const start = await getQuest(userId);
    await prisma.problemReview.update({ where: { userId_titleSlug: { userId, titleSlug: "number-of-islands" } }, data: { owner: "friend" } });
    assert.equal(xp(await getQuest(userId)), xp(start) - 35);
    await assert.rejects(saveSettings(userId, { title: "solved-100" }), /Unlock/);
    await saveSettings(userId, { title: "first-quest" });
    await markSeen(userId);
    const s = await getQuest(userId);
    assert.equal(s.profile.title, "first-quest");
    assert.equal(s.achievements.filter((a) => a.isNew).length, 0);
  });

  await t.test("an empty account gets an easy first problem", async () => {
    const other = await prisma.user.create({ data: { email: `quest-empty-${Date.now()}@test.invalid` } });
    try {
      const s = await getQuest(other.id);
      assert.equal(s.xp.total, 0);
      assert.equal(s.comeback, null);
      assert.deepEqual(s.daily.items.map((i) => i.role), ["easy", "medium"]);
    } finally {
      await prisma.user.delete({ where: { id: other.id } });
    }
  });
});
