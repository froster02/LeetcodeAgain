import { Prisma, type QuestItem, type QuestRun } from "@prisma/client";
import { BUGS } from "@/data/bugs";
import { FLASHCARDS } from "@/data/flashcards";
import { PATTERNS } from "@/data/patterns";
import { prisma } from "@/lib/prisma";
import { applyAccepted, day, type ReviewState } from "@/lib/schedule";
import { NEW_PROBLEMS, PROBLEMS, problemUrl, type CatalogueProblem } from "./catalogue";
import { pickAll, pickOne, type Pick, type PickContext, type SolvedProblem } from "./picker";
import { ACHIEVEMENTS, achievementViews, mastery, readiness, type Totals } from "./progress";
import {
  addDays, comeback, comebacksFinished, dailyRoles, daysApart, endOf, levelFor, MOCK_MINUTES, ROUND, solveXp, startOf, streaks, weekStart, XP,
} from "./rules";
import type {
  Confidence, Level, Minutes, MockReview, PracticeMode, QuestItemView, QuestState, Role, RunView,
} from "./types";

// Everything here is worked out from saved submissions, so a missed update
// repairs itself the next time the quest is loaded. XP is only ever added
// through unique ledger keys, so loading twice changes nothing.

export class QuestError extends Error {}

type Run = QuestRun & { items: QuestItem[] };
interface Solve { at: Date; tries: number }
interface History { slug: string; name: string; url: string; difficulty: Level; topics: string[]; solves: Solve[] }
interface NewEvent { key: string; kind: string; amount: number; titleSlug?: string; day: string }
interface RunData { reasons?: Record<string, string>; review?: MockReview }

const runData = (run: QuestRun) => (run.data ?? {}) as RunData;
const isDuplicate = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
const liveItems = (run: Run) => run.items.filter((i) => !i.swappedAt).sort((a, b) => a.position - b.position);

async function loadProfile(userId: string) {
  const found = await prisma.questProfile.findUnique({ where: { userId } });
  if (found) return { profile: found, isFirst: false };
  try {
    return { profile: await prisma.questProfile.create({ data: { userId } }), isFirst: true };
  } catch (e) {
    if (!isDuplicate(e)) throw e;
    return { profile: await prisma.questProfile.findUniqueOrThrow({ where: { userId } }), isFirst: false };
  }
}

async function load(userId: string) {
  const { profile, isFirst } = await loadProfile(userId);
  const [reviews, attempts, events, runs, unlocked, results] = await Promise.all([
    prisma.problemReview.findMany({ where: { userId } }),
    prisma.submission.findMany({
      where: { userId, NOT: [{ problemId: "9999" }, { problemName: { contains: "SRS Test", mode: "insensitive" } }, { titleSlug: { startsWith: "srs-", mode: "insensitive" } }] },
      orderBy: { submittedAt: "asc" },
      select: { titleSlug: true, problemName: true, url: true, difficulty: true, status: true, submittedAt: true },
    }),
    prisma.xpEvent.findMany({ where: { userId } }),
    prisma.questRun.findMany({ where: { userId }, include: { items: true }, orderBy: { startedAt: "asc" } }),
    prisma.achievement.findMany({ where: { userId } }),
    prisma.practiceResult.findMany({ where: { userId, correct: true }, distinct: ["mode", "card"], select: { mode: true, card: true } }),
  ]);

  // Problems tagged as a friend's stay out of every number.
  const friends = new Set(reviews.filter((r) => r.owner === "friend").map((r) => r.titleSlug));
  const history = new Map<string, History>();
  const activity: Record<string, number> = {};
  const failed = new Map<string, number>();
  for (const a of attempts) {
    if (friends.has(a.titleSlug)) continue;
    const on = day(a.submittedAt);
    activity[on] = (activity[on] ?? 0) + 1;
    if (a.status !== "Accepted") {
      failed.set(a.titleSlug, (failed.get(a.titleSlug) ?? 0) + 1);
      continue;
    }
    const known = PROBLEMS.get(a.titleSlug);
    const entry = history.get(a.titleSlug) ?? {
      slug: a.titleSlug, name: a.problemName, url: a.url, difficulty: known?.difficulty ?? (a.difficulty as Level), topics: known?.topics ?? [], solves: [],
    };
    entry.solves.push({ at: a.submittedAt, tries: failed.get(a.titleSlug) ?? 0 });
    failed.delete(a.titleSlug);
    history.set(a.titleSlug, entry);
  }
  for (const e of events) if (e.kind === "practice") activity[e.day] = (activity[e.day] ?? 0) + 1;

  return {
    userId, profile, isFirst, history, activity, events, results, friends,
    runs: runs as Run[],
    unlocked: new Map(unlocked.map((a) => [a.key, a])),
    reviews: new Map(reviews.filter((r) => r.owner !== "friend").map((r) => [r.titleSlug, r])),
    today: day(),
  };
}
type Loaded = Awaited<ReturnType<typeof load>>;

const solvedWithin = (h: History | undefined, from: Date, to: Date) => h?.solves.find((s) => s.at >= from && s.at <= to)?.at ?? null;

function runWindow(run: QuestRun): [Date, Date] {
  if (run.kind === "daily") return [startOf(run.period), endOf(run.period)];
  if (run.kind === "boss") return [run.startedAt, endOf(addDays(run.period, 6))];
  return [run.startedAt, run.finishedAt ?? new Date(run.startedAt.getTime() + 86400000)];
}

// Marks quest items that an accepted solution or a quick round has finished.
async function finishItems(d: Loaded) {
  for (const run of d.runs) {
    const [from, to] = runWindow(run);
    for (const item of run.items) {
      if (item.finishedAt || item.swappedAt) continue;
      const round = item.slug === "cards" && d.events.find((e) => e.kind === "practice" && e.day === run.period);
      const at = round ? round.createdAt : solvedWithin(d.history.get(item.slug), from, to);
      if (!at) continue;
      item.finishedAt = at;
      await prisma.questItem.update({ where: { id: item.id }, data: { finishedAt: at } });
    }
    const items = liveItems(run);
    if (run.finishedAt || run.kind === "mock" || !items.length || !items.every((i) => i.finishedAt)) continue;
    run.finishedAt = new Date(Math.max(...items.map((i) => +i.finishedAt!)));
    await prisma.questRun.update({ where: { id: run.id }, data: { finishedAt: run.finishedAt } });
  }
}

function earnedXp(d: Loaded): NewEvent[] {
  const earned: NewEvent[] = [];
  const startDay = day(d.profile.startedAt);
  const revision = (slug: string, on: string) =>
    earned.push({ key: `revision:${slug}:${on}`, kind: "revision", amount: XP.revision, titleSlug: slug, day: on });

  for (const h of d.history.values()) {
    earned.push({ key: `solve:${h.slug}`, kind: "solve", amount: solveXp(h.difficulty), titleSlug: h.slug, day: day(h.solves[0].at) });
    // Replay the real schedule. Each step after the first solve is a finished review.
    let state: ReviewState | null = null;
    for (const s of h.solves) {
      const next = applyAccepted(state, s.at);
      if (!next) continue;
      state = next;
      if (next.stage > 0 && day(s.at) >= startDay) revision(h.slug, day(s.at));
    }
  }
  for (const run of d.runs) {
    if (run.kind === "daily") {
      for (const i of liveItems(run)) if (i.finishedAt && (i.role === "revise" || i.role === "familiar")) revision(i.slug, run.period);
    }
    if (run.kind === "boss" && run.finishedAt) {
      const on = day(run.finishedAt);
      earned.push({ key: `boss:${run.period}`, kind: "boss", amount: XP.boss, day: on });
      if (run.deadline && run.finishedAt <= run.deadline) earned.push({ key: `clock:${run.period}`, kind: "clock", amount: XP.clock, day: on });
    }
  }
  const have = new Set(d.events.map((e) => e.key));
  return earned.filter((e) => !have.has(e.key) && have.add(e.key));
}

async function reconcile(d: Loaded) {
  await finishItems(d);
  const fresh = earnedXp(d);
  if (fresh.length) {
    await prisma.xpEvent.createMany({ data: fresh.map((e) => ({ userId: d.userId, ...e })), skipDuplicates: true });
    const now = new Date();
    d.events.push(...fresh.map((e) => ({ id: e.key, userId: d.userId, createdAt: now, ...e, titleSlug: e.titleSlug ?? null })));
  }
}

function solvedProblems(d: Loaded): SolvedProblem[] {
  return [...d.history.values()].map((h) => {
    const r = d.reviews.get(h.slug);
    const last = h.solves.at(-1)!;
    const due = r && !r.mastered && r.nextReviewAt ? day(r.nextReviewAt) : null;
    return {
      slug: h.slug, name: h.name, difficulty: h.difficulty, topics: h.topics, paid: false,
      lastSolvedDay: day(last.at), daysSince: daysApart(day(last.at), d.today), solves: h.solves.length, tries: last.tries,
      confidence: (r?.confidence as Confidence | null) ?? null,
      late: due && due <= d.today ? daysApart(due, d.today) : null,
      marked: !!r?.practiceAt && day(r.practiceAt) <= d.today && last.at < r.practiceAt,
    };
  });
}

function topicViews(d: Loaded) {
  return mastery([...d.history.values()].map((h) => {
    const r = d.reviews.get(h.slug);
    return {
      topics: h.topics, difficulty: h.difficulty, tries: h.solves.at(-1)!.tries,
      confidence: (r?.confidence as Confidence | null) ?? null, stage: r?.stage ?? 0, firstSolvedDay: day(h.solves[0].at),
    };
  }), d.today);
}

// Interview staples first. The wider list only helps once those run low.
function freshProblems(d: Loaded): CatalogueProblem[] {
  const open = (p: CatalogueProblem) => !p.paid && p.topics.length > 0 && !d.history.has(p.slug) && !d.friends.has(p.slug);
  const staples = NEW_PROBLEMS.filter(open);
  return (["Easy", "Medium", "Hard"] as const).flatMap((level) => {
    const mine = staples.filter((p) => p.difficulty === level);
    return mine.length >= 8 ? mine : [...mine, ...[...PROBLEMS.values()].filter((p) => p.difficulty === level && open(p) && !mine.includes(p)).slice(0, 100)];
  });
}

const pickContext = (d: Loaded, seed: string): PickContext => ({
  solved: solvedProblems(d), fresh: freshProblems(d), scores: Object.fromEntries(topicViews(d).map((t) => [t.key, t.score])), seed: d.userId + seed,
});

const activeDays = (d: Loaded) => Object.keys(d.activity).sort();
const todaysRun = (d: Loaded) => d.runs.find((r) => r.kind === "daily" && r.period === d.today);
const newItems = (picks: Pick[], from = 0) => picks.map((p, i) => ({ slug: p.slug, role: p.role, position: from + i }));
const reasonsOf = (picks: Pick[]) => Object.fromEntries(picks.map((p) => [p.slug, p.reason]));

async function createRun(d: Loaded, kind: string, period: string, picks: Pick[], extra: { deadline?: Date | null } = {}) {
  try {
    const run = await prisma.questRun.create({
      data: { userId: d.userId, kind, period, ...extra, data: { reasons: reasonsOf(picks) }, items: { create: newItems(picks) } },
      include: { items: true },
    });
    d.runs.push(run);
    return run;
  } catch (e) {
    if (!isDuplicate(e)) throw e; // Another tab made it first.
    const run = await prisma.questRun.findUniqueOrThrow({ where: { userId_kind_period: { userId: d.userId, kind, period } }, include: { items: true } });
    if (!d.runs.some((r) => r.id === run.id)) d.runs.push(run);
    return run;
  }
}

const rolesToday = (d: Loaded, minutes: number) =>
  dailyRoles(minutes as Minutes, comeback(activeDays(d), d.today)?.step ?? null, d.today);

async function ensureDaily(d: Loaded) {
  return todaysRun(d) ?? createRun(d, "daily", d.today, pickAll(rolesToday(d, d.profile.minutes), pickContext(d, d.today)));
}

function totals(d: Loaded): Totals {
  const solved = [...d.history.values()];
  const noHint = new Set(d.events.filter((e) => e.kind === "nohint" && e.amount > 0).map((e) => e.titleSlug));
  const topicSolved: Record<string, number> = {};
  for (const h of solved) for (const t of h.topics) topicSolved[t] = (topicSolved[t] ?? 0) + 1;
  const since = addDays(d.today, -29);
  const days = activeDays(d);
  const { best, weekStreak, total } = streaks(days, d.today);
  const done = (kind: string) => d.runs.filter((r) => r.kind === kind && r.finishedAt).length;
  const topics = topicViews(d);
  const correct = (ids: Set<string>) => new Set(d.results.filter((r) => ids.has(r.card)).map((r) => r.card)).size;
  return {
    solved: solved.length,
    hard: solved.filter((h) => h.difficulty === "Hard").length,
    mediumRecent: solved.filter((h) => h.difficulty === "Medium" && day(h.solves.at(-1)!.at) >= since).length,
    noHint: noHint.size,
    noHintMedium: solved.filter((h) => h.difficulty === "Medium" && noHint.has(h.slug)).length,
    topicSolved, best, weekStreak, total,
    comebacks: comebacksFinished(days),
    dailies: done("daily"), bosses: done("boss"), mocks: done("mock"),
    clocked: d.events.filter((e) => e.kind === "clock").length,
    patterns: correct(CARD_IDS.pattern), bugs: correct(CARD_IDS.debug),
    reviewsDone: topics.reduce((n, t) => n + t.reviewsDone, 0),
    reviewsDue: topics.reduce((n, t) => n + t.reviewsDue, 0),
  };
}

function runView(run: Run, d: Loaded): RunView {
  const reasons = runData(run).reasons ?? {};
  const items = liveItems(run).map((i): QuestItemView => {
    const known = PROBLEMS.get(i.slug), mine = d.history.get(i.slug);
    const cards = i.slug === "cards";
    return {
      id: i.id, slug: i.slug, role: i.role as Role,
      name: cards ? "Quick card round" : known?.name ?? mine?.name ?? i.slug,
      url: cards ? null : problemUrl(i.slug),
      difficulty: known?.difficulty ?? mine?.difficulty ?? null,
      topics: known?.topics ?? [], reason: reasons[i.slug] ?? null, finishedAt: i.finishedAt?.toISOString() ?? null,
    };
  });
  // A longer daily quest can reopen after the first version was finished.
  const open = run.kind !== "mock" && items.some((i) => !i.finishedAt);
  return {
    id: run.id, items, startedAt: run.startedAt.toISOString(), deadline: run.deadline?.toISOString() ?? null,
    finishedAt: open ? null : run.finishedAt?.toISOString() ?? null,
  };
}

async function unlockAchievements(d: Loaded, t: Totals) {
  const earned = ACHIEVEMENTS.filter((a) => a.value(t) >= a.target && !d.unlocked.has(a.key));
  if (!earned.length) return;
  // Work done before the first visit unlocks quietly instead of as a pile of pop-ups.
  const seenAt = d.isFirst ? new Date() : null;
  await prisma.achievement.createMany({ data: earned.map((a) => ({ userId: d.userId, key: a.key, seenAt })), skipDuplicates: true });
  for (const a of earned) d.unlocked.set(a.key, { id: a.key, userId: d.userId, key: a.key, unlockedAt: new Date(), seenAt });
}

function debrief(d: Loaded): QuestState["debrief"] {
  const since = startOf(addDays(d.today, -1));
  return [...d.history.values()].flatMap((h) => {
    const last = h.solves.at(-1)!.at;
    const answered = d.reviews.get(h.slug)?.confidenceAt;
    if (last < since || last < d.profile.startedAt || (answered && answered >= last)) return [];
    const on = day(last);
    return [{
      slug: h.slug, name: h.name, at: +last,
      askHints: h.solves[0].at >= d.profile.startedAt && !d.events.some((e) => e.key === `nohint:${h.slug}`),
      xp: d.events.filter((e) => e.titleSlug === h.slug && e.day === on).reduce((n, e) => n + e.amount, 0),
    }];
  }).sort((a, b) => b.at - a.at).slice(0, 3).map(({ slug, name, askHints, xp }) => ({ slug, name, askHints, xp }));
}

function upcoming(d: Loaded): QuestState["upcoming"] {
  return [...d.reviews.values()].flatMap((r) => {
    const last = d.history.get(r.titleSlug)?.solves.at(-1)?.at;
    const review = !r.mastered && r.nextReviewAt ? day(r.nextReviewAt) : null;
    const mark = r.practiceAt && (!last || last < r.practiceAt) ? day(r.practiceAt) : null;
    // A review that is already due belongs to the daily quest, not to this list.
    if ((review && review <= d.today) || (mark && mark <= d.today)) return [];
    const on = [review, mark].filter((x): x is string => !!x).sort()[0];
    return on ? [{ slug: r.titleSlug, name: r.problemName, url: problemUrl(r.titleSlug), difficulty: r.difficulty as Level, on, marked: on === mark && on !== review }] : [];
  }).sort((a, b) => a.on.localeCompare(b.on) || a.name.localeCompare(b.name)).slice(0, 6);
}

async function toState(d: Loaded): Promise<QuestState> {
  const daily = await ensureDaily(d);
  const t = totals(d);
  await unlockAchievements(d, t);

  const counted = d.events.filter((e) => !e.titleSlug || !d.friends.has(e.titleSlug));
  const total = counted.reduce((n, e) => n + e.amount, 0);
  const days = activeDays(d);
  const topics = topicViews(d);
  const week = weekStart(d.today);
  const boss = d.runs.find((r) => r.kind === "boss" && r.period === week);
  const mocks = d.runs.filter((r) => r.kind === "mock");
  const lastMock = mocks.findLast((r) => r.finishedAt);
  const from = addDays(week, -49);
  return {
    today: d.today,
    profile: { minutes: d.profile.minutes as Minutes, language: d.profile.language === "cpp" ? "cpp" : "java", sound: d.profile.sound, title: d.profile.title },
    xp: { total, today: counted.filter((e) => e.day === d.today).reduce((n, e) => n + e.amount, 0), ...levelFor(total) },
    activity: { counts: Object.fromEntries(Object.entries(d.activity).filter(([on]) => on >= from)), ...streaks(days, d.today) },
    comeback: comeback(days, d.today),
    daily: runView(daily, d),
    debrief: debrief(d),
    boss: { endsOn: addDays(week, 6), daysLeft: daysApart(d.today, addDays(week, 6)), run: boss ? runView(boss, d) : null },
    mock: mocks.filter((r) => !r.finishedAt).map((r) => runView(r, d))[0] ?? null,
    lastMock: lastMock ? { name: PROBLEMS.get(lastMock.items[0]?.slug)?.name ?? "Mock interview", review: runData(lastMock).review! } : null,
    topics,
    focus: [...topics].sort((a, b) => a.score - b.score).slice(0, 3).map((x) => x.key),
    upcoming: upcoming(d),
    readiness: readiness(topics, t),
    achievements: achievementViews(t, d.unlocked),
    practisedToday: d.events.filter((e) => e.kind === "practice" && e.day === d.today).map((e) => e.key.split(":")[1] as PracticeMode),
    hasHistory: d.history.size > 0,
  };
}

export async function getQuest(userId: string): Promise<QuestState> {
  const d = await load(userId);
  await reconcile(d);
  return toState(d);
}

export async function saveSettings(userId: string, change: { minutes?: Minutes; language?: "java" | "cpp"; sound?: boolean; title?: string | null }) {
  const d = await load(userId);
  await reconcile(d);
  if (change.title && !d.unlocked.has(change.title)) throw new QuestError("Unlock that title first.");
  const run = await ensureDaily(d);
  d.profile = await prisma.questProfile.update({ where: { userId }, data: change });
  if (change.minutes === undefined) return;

  // Keep finished work and refill the rest for the new length.
  const finished = liveItems(run).filter((i) => i.finishedAt);
  const roles = rolesToday(d, change.minutes);
  for (const i of finished) {
    if (i.role === "cards") continue;
    const at = roles.indexOf(i.role as Role);
    roles.splice(at < 0 ? 0 : at, 1);
  }
  const kept = run.items.filter((i) => i.finishedAt || i.swappedAt);
  const picks = pickAll(roles, pickContext(d, d.today), kept.map((i) => i.slug));
  const next = Math.max(-1, ...kept.map((i) => i.position)) + 1;
  await prisma.$transaction([
    prisma.questItem.deleteMany({ where: { runId: run.id, finishedAt: null, swappedAt: null } }),
    prisma.questItem.createMany({ data: newItems(picks, next).map((i) => ({ ...i, runId: run.id })), skipDuplicates: true }),
    prisma.questRun.update({ where: { id: run.id }, data: { data: { reasons: { ...runData(run).reasons, ...reasonsOf(picks) } } } }),
  ]);
}

export async function swapItem(userId: string, itemId: string) {
  const d = await load(userId);
  await reconcile(d);
  const run = todaysRun(d);
  const item = run?.items.find((i) => i.id === itemId);
  if (item?.swappedAt) return; // A repeat of a swap that already happened.
  if (!run || !item || item.finishedAt) throw new QuestError("That problem is no longer in today’s quest.");
  const pick = pickOne(item.role as Role, pickContext(d, d.today), new Set(run.items.map((i) => i.slug)));
  if (!pick) throw new QuestError("There’s nothing else to swap in today.");
  await prisma.$transaction(async (tx) => {
    const swapped = await tx.questItem.updateMany({ where: { id: item.id, swappedAt: null }, data: { swappedAt: new Date() } });
    if (!swapped.count) return; // Another request got here first.
    await tx.questItem.create({ data: { runId: run.id, slug: pick.slug, role: pick.role, position: item.position } });
    await tx.questRun.update({ where: { id: run.id }, data: { data: { reasons: { ...runData(run).reasons, [pick.slug]: pick.reason } } } });
  });
}

// Extra practice sits beside the review schedule and never changes it.
const AGAIN_IN: Record<Confidence, number | null> = { confident: null, revise: 3, struggling: 1 };

export async function setConfidence(userId: string, slug: string, confidence: Confidence | null) {
  const wait = confidence && AGAIN_IN[confidence];
  const { count } = await prisma.problemReview.updateMany({
    where: { userId, titleSlug: slug },
    data: {
      confidenceAt: new Date(),
      ...(confidence ? { confidence, practiceAt: wait ? startOf(addDays(day(), wait)) : null } : {}),
    },
  });
  if (!count) throw new QuestError("Solve that problem first.");
}

export async function answerHints(userId: string, slug: string, usedHints: boolean) {
  const profile = await prisma.questProfile.findUnique({ where: { userId } });
  const first = await prisma.submission.findFirst({ where: { userId, titleSlug: slug, status: "Accepted" }, orderBy: { submittedAt: "asc" } });
  if (!profile || !first || first.submittedAt < profile.startedAt) throw new QuestError("This bonus is for new solves.");
  await prisma.xpEvent.createMany({
    data: [{ userId, key: `nohint:${slug}`, kind: "nohint", amount: usedHints ? 0 : XP.nohint, titleSlug: slug, day: day() }],
    skipDuplicates: true,
  });
}

export async function startBoss(userId: string, minutes: 60 | 90 | 120 | null) {
  const d = await load(userId);
  const ctx = pickContext(d, String(Math.random()));
  const inDaily = todaysRun(d)?.items.map((i) => i.slug) ?? [];
  // Topic weakness steers the pick a little. The random seed does the rest.
  const picks = pickAll(["medium", "medium", "hard"], ctx, inDaily).map((p) => ({ ...p, reason: "" }));
  if (!picks.length) throw new QuestError("There are no unsolved problems left for a boss battle.");
  await createRun(d, "boss", weekStart(d.today), picks, { deadline: minutes ? new Date(Date.now() + minutes * 60000) : null });
}

export async function startMock(userId: string, level: "Medium" | "Hard") {
  const d = await load(userId);
  if (d.runs.some((r) => r.kind === "mock" && !r.finishedAt)) return;
  const taken = d.runs.filter((r) => r.kind === "mock" || (r.kind === "boss" && !r.finishedAt) || r.period === d.today).flatMap((r) => r.items.map((i) => i.slug));
  const pick = pickOne(level === "Hard" ? "hard" : "medium", pickContext(d, String(Math.random())), new Set(taken));
  if (!pick) throw new QuestError("There are no unsolved problems left for a mock interview.");
  await createRun(d, "mock", crypto.randomUUID(), [{ ...pick, reason: "" }], { deadline: new Date(Date.now() + MOCK_MINUTES[level] * 60000) });
}

export async function endMock(userId: string, id: string, review: MockReview | null) {
  const where = { id, userId, kind: "mock", finishedAt: null };
  if (review) await prisma.questRun.updateMany({ where, data: { finishedAt: new Date(), data: { review: { ...review } } } });
  else await prisma.questRun.deleteMany({ where });
}

export async function markSeen(userId: string) {
  await prisma.achievement.updateMany({ where: { userId, seenAt: null }, data: { seenAt: new Date() } });
}

const ids = (list: { id: string }[]) => list.map((c) => c.id);
const CARD_IDS: Record<PracticeMode, Set<string>> = {
  cards: new Set(ids(FLASHCARDS)), pattern: new Set(ids(PATTERNS)), debug: new Set(ids(BUGS)), warmup: new Set([...ids(FLASHCARDS), ...ids(PATTERNS)]),
};

export async function saveRound(userId: string, mode: PracticeMode, results: { card: string; correct: boolean }[]) {
  const valid = new Set(results.filter((r) => CARD_IDS[mode].has(r.card)).map((r) => r.card));
  if (valid.size !== results.length || valid.size < ROUND[mode]) throw new QuestError("Finish the whole round to save it.");
  await loadProfile(userId);
  const on = day();
  await prisma.$transaction([
    prisma.practiceResult.createMany({ data: results.map((r) => ({ userId, mode, card: r.card, correct: r.correct, day: on })) }),
    prisma.xpEvent.createMany({ data: [{ userId, key: `practice:${mode}:${on}`, kind: "practice", amount: XP.practice, day: on }], skipDuplicates: true }),
  ]);
}

export interface BrowseQuery { topic?: string; level?: Level; status: "new" | "solved" | "all"; q?: string; random?: boolean }

export async function browse(userId: string, query: BrowseQuery) {
  const solved = new Set((await prisma.submission.findMany({
    where: { userId, status: "Accepted" }, distinct: ["titleSlug"], select: { titleSlug: true },
  })).map((s) => s.titleSlug));
  const needle = query.q?.trim().toLowerCase();
  const staples = new Set(NEW_PROBLEMS.map((p) => p.slug));
  const matches = [...PROBLEMS.values()].filter((p) =>
    p.topics.length > 0 && (!p.paid || solved.has(p.slug)) &&
    (!query.topic || p.topics.includes(query.topic)) && (!query.level || p.difficulty === query.level) &&
    (query.status === "all" || solved.has(p.slug) === (query.status === "solved")) && (!needle || p.name.toLowerCase().includes(needle)));
  const view = (p: CatalogueProblem) => ({ slug: p.slug, name: p.name, url: problemUrl(p.slug), difficulty: p.difficulty, topics: p.topics, solved: solved.has(p.slug), classic: staples.has(p.slug) });
  if (query.random) {
    // Spin among the classics when the filters leave any.
    const classics = matches.filter((p) => staples.has(p.slug));
    const pool = classics.length ? classics : matches;
    return { total: pool.length, problems: pool.length ? [view(pool[Math.floor(Math.random() * pool.length)])] : [] };
  }
  matches.sort((a, b) => Number(staples.has(b.slug)) - Number(staples.has(a.slug)));
  return { total: matches.length, problems: matches.slice(0, 30).map(view) };
}
