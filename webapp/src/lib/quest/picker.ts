import type { CatalogueProblem } from "./catalogue";
import type { Confidence, Role } from "./types";

export interface SolvedProblem extends CatalogueProblem {
  lastSolvedDay: string;
  daysSince: number;
  solves: number;
  tries: number; // failed attempts before the latest accepted one
  confidence: Confidence | null;
  late: number | null; // days past the review date, null when not due
  marked: boolean; // the user asked to see it again by now
}

export interface PickContext {
  solved: SolvedProblem[];
  fresh: CatalogueProblem[]; // unsolved problems worth learning
  scores: Record<string, number>; // topic mastery
  seed: string;
}

export interface Pick { slug: string; role: Role; reason: string }

// Small string hash, so a day's choices are varied but repeatable.
export function hash(text: string) {
  let h = 2166136261;
  for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) / 4294967296;
}

const weakness = (p: CatalogueProblem, scores: PickContext["scores"]) =>
  p.topics.length ? Math.max(...p.topics.map((t) => 1 - (scores[t] ?? 0) / 100)) : 0;

const best = <T extends { slug: string }>(list: T[], score: (p: T) => number, seed: string) =>
  list.map((p) => ({ p, s: score(p) + hash(seed + p.slug) * 0.5 })).sort((a, b) => b.s - a.s)[0]?.p;

const struggled = (p: SolvedProblem) => p.confidence === "struggling" || (!p.confidence && p.tries >= 3);

function reviseReason(p: SolvedProblem) {
  if (p.confidence === "struggling") return "You marked it as struggling";
  if (p.confidence === "revise" && p.marked) return "You asked to see it again";
  if (p.late !== null) return "Ready for its next review";
  if (p.tries >= 3) return `It took ${p.tries + 1} tries last time`;
  return `Last solved ${p.daysSince} days ago`;
}

export function pickOne(role: Role, ctx: PickContext, taken: ReadonlySet<string>): Pick | null {
  if (role === "cards") return taken.has("cards") ? null : { slug: "cards", role, reason: "Five quick cards" };

  const old = ctx.solved.filter((p) => !taken.has(p.slug) && p.daysSince > 0);
  if (role === "revise") {
    const due = old.filter((p) => p.late !== null || p.marked);
    const pool = due.length ? due : old.filter((p) => p.daysSince >= 3);
    const p = best(pool, (x) =>
      Math.min(x.late ?? 0, 30) / 10 + (struggled(x) ? 3 : 0) + (x.confidence === "revise" ? 1.5 : 0) +
      2 * weakness(x, ctx.scores) + (due.length ? 0 : Math.min(x.daysSince, 60) / 20), ctx.seed);
    if (p) return { slug: p.slug, role, reason: reviseReason(p) };
  }
  if (role === "familiar") {
    const p = best(old.filter((x) => x.difficulty !== "Hard"), (x) =>
      (x.difficulty === "Easy" ? 3 : 0) + (x.confidence === "confident" ? 1.5 : 0) - (struggled(x) ? 3 : 0) + Math.min(x.solves, 4) / 2, ctx.seed);
    if (p) return { slug: p.slug, role, reason: p.solves > 1 ? `You’ve solved it ${p.solves} times` : "You’ve solved it before" };
  }

  // Nothing to revise yet, so start with something new and small.
  const level = role === "medium" ? "Medium" : role === "hard" ? "Hard" : "Easy";
  const fresh = (l: string) => ctx.fresh.filter((p) => p.difficulty === l && !taken.has(p.slug));
  const pool = fresh(level).length ? fresh(level) : fresh("Medium");
  const p = best(pool, (x) => 2 * weakness(x, ctx.scores), ctx.seed);
  if (!p) return null;
  return { slug: p.slug, role: level.toLowerCase() as Role, reason: ctx.solved.length ? "New to you" : "A good first problem" };
}

export function pickAll(roles: Role[], ctx: PickContext, taken: Iterable<string> = []): Pick[] {
  const used = new Set(taken);
  const picks: Pick[] = [];
  for (const role of roles) {
    const pick = pickOne(role, ctx, used);
    if (pick) { picks.push(pick); used.add(pick.slug); }
  }
  return picks;
}
