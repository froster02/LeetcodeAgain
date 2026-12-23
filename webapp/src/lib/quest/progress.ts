import { scheduleDays } from "../schedule";
import { daysApart } from "./rules";
import { TOPICS } from "./topics";
import type { AchievementView, Confidence, Level, Measure, TopicView } from "./types";

export interface MasteryInput {
  topics: string[];
  difficulty: Level;
  tries: number;
  confidence: Confidence | null;
  stage: number;
  firstSolvedDay: string;
}

const POINTS: Record<Level, number> = { Easy: 1, Medium: 2, Hard: 3 };
const MARK: Record<Confidence, number> = { confident: 1, revise: 0.5, struggling: 0 };

// Half solved work, 30% finished reviews, 20% confidence. Confidence is the
// user's own mark, or how many tries the last solve took. Reviews and
// confidence need four problems to count in full, so one lucky solve stays small.
export function mastery(problems: MasteryInput[], today: string): TopicView[] {
  return TOPICS.map((topic) => {
    const mine = problems.filter((p) => p.topics.includes(topic.key));
    const count = (d: Level) => mine.filter((p) => p.difficulty === d).length;
    const solved = Math.min(1, mine.reduce((n, p) => n + POINTS[p.difficulty], 0) / topic.target);
    const enough = Math.min(1, mine.length / 4);
    let done = 0, due = 0;
    for (const p of mine) {
      const age = daysApart(p.firstSolvedDay, today);
      done += p.stage;
      due += Math.max(p.stage, scheduleDays(`${p.firstSolvedDay}T12:00:00+05:30`).filter((d) => d <= age).length);
    }
    const reviews = due ? done / due : solved;
    const confidence = mine.length
      ? mine.reduce((n, p) => n + (p.confidence ? MARK[p.confidence] : p.tries === 0 ? 0.8 : p.tries < 3 ? 0.5 : 0.2), 0) / mine.length
      : 0;
    return {
      key: topic.key, label: topic.label,
      score: Math.round(100 * (0.5 * solved + enough * (0.3 * reviews + 0.2 * confidence))),
      easy: count("Easy"), medium: count("Medium"), hard: count("Hard"),
      reviewsDone: done, reviewsDue: due,
      struggling: mine.filter((p) => p.confidence === "struggling").length,
    };
  });
}

export interface Totals {
  solved: number;
  hard: number;
  mediumRecent: number; // in the last 30 days
  noHint: number;
  noHintMedium: number;
  topicSolved: Record<string, number>;
  best: number;
  weekStreak: number;
  total: number;
  comebacks: number;
  dailies: number;
  bosses: number;
  clocked: number;
  mocks: number;
  patterns: number;
  bugs: number;
  reviewsDone: number;
  reviewsDue: number;
}

export function readiness(topics: TopicView[], t: Totals): { score: number; measures: Measure[] } {
  const measures: Measure[] = [
    { key: "topics", label: "Topics at 60 or more", value: topics.filter((x) => x.score >= 60).length, target: topics.length, hint: "Work on your lowest topic" },
    { key: "mediums", label: "Mediums in the last 30 days", value: t.mediumRecent, target: 20, hint: "Five a week keeps you quick" },
    { key: "nohint", label: "Mediums without hints", value: t.noHintMedium, target: 15, hint: "Answer the question after each solve" },
    { key: "hards", label: "Hard problems solved", value: t.hard, target: 15, hint: "Boss battles include one" },
    { key: "timed", label: "Boss battles and mock interviews", value: t.bosses + t.mocks, target: 6, hint: "Practice under a clock" },
    { key: "reviews", label: "Reviews kept up, in percent", value: t.reviewsDue ? Math.round((100 * t.reviewsDone) / t.reviewsDue) : 0, target: 80, hint: "Daily quests clear these for you" },
  ];
  const score = Math.round((100 * measures.reduce((n, m) => n + Math.min(1, m.value / m.target), 0)) / measures.length);
  return { score, measures };
}

interface Rule { key: string; name: string; text: string; title: string; target: number; value: (t: Totals) => number }

export const ACHIEVEMENTS: Rule[] = [
  { key: "first-quest", name: "First quest", text: "Finish a daily quest", title: "Quester", target: 1, value: (t) => t.dailies },
  { key: "streak-3", name: "Three in a row", text: "Practice 3 days in a row", title: "Warmed Up", target: 3, value: (t) => t.best },
  { key: "streak-7", name: "Full week", text: "Practice 7 days in a row", title: "Steady Hand", target: 7, value: (t) => t.best },
  { key: "streak-30", name: "Thirty days", text: "Practice 30 days in a row", title: "Unshakeable", target: 30, value: (t) => t.best },
  { key: "weeks-4", name: "Steady month", text: "Practice 3 days a week, 4 weeks running", title: "Regular", target: 4, value: (t) => t.weekStreak },
  { key: "days-100", name: "Hundred days", text: "Practice on 100 days in total", title: "Centurion", target: 100, value: (t) => t.total },
  { key: "comeback", name: "Comeback Champion", text: "Return after a break and practice 3 days that week", title: "Comeback Champion", target: 1, value: (t) => t.comebacks },
  { key: "sliding-window", name: "Sliding Window Master", text: "Solve 10 sliding window problems", title: "Sliding Window Master", target: 10, value: (t) => t.topicSolved["sliding-window"] ?? 0 },
  { key: "recursion", name: "Recursion Expert", text: "Solve 12 recursion or backtracking problems", title: "Recursion Expert", target: 12, value: (t) => t.topicSolved.recursion ?? 0 },
  { key: "graphs", name: "Graph Explorer", text: "Solve 15 graph problems", title: "Graph Explorer", target: 15, value: (t) => t.topicSolved.graphs ?? 0 },
  { key: "dp", name: "Table Builder", text: "Solve 15 dynamic programming problems", title: "Table Builder", target: 15, value: (t) => t.topicSolved.dp ?? 0 },
  { key: "hards", name: "Hard Problem Slayer", text: "Solve 10 hard problems", title: "Hard Problem Slayer", target: 10, value: (t) => t.hard },
  { key: "solved-100", name: "Hundred solved", text: "Solve 100 different problems", title: "Problem Collector", target: 100, value: (t) => t.solved },
  { key: "nohint-10", name: "On your own", text: "Solve 10 new problems without hints", title: "Unassisted", target: 10, value: (t) => t.noHint },
  { key: "boss", name: "Boss beaten", text: "Win a weekly boss battle", title: "Boss Slayer", target: 1, value: (t) => t.bosses },
  { key: "clock", name: "Beat the clock", text: "Win a boss battle inside its timer", title: "Clock Beater", target: 1, value: (t) => t.clocked },
  { key: "patterns", name: "Pattern spotter", text: "Name 25 patterns correctly", title: "Pattern Spotter", target: 25, value: (t) => t.patterns },
  { key: "bugs", name: "Bug hunter", text: "Find 10 bugs", title: "Bug Hunter", target: 10, value: (t) => t.bugs },
];

export const titleFor = (key: string | null) => ACHIEVEMENTS.find((a) => a.key === key)?.title ?? null;

export function achievementViews(t: Totals, saved: Map<string, { unlockedAt: Date; seenAt: Date | null }>): AchievementView[] {
  return ACHIEVEMENTS.map((a) => {
    const row = saved.get(a.key);
    return {
      key: a.key, name: a.name, text: a.text, title: a.title, target: a.target,
      value: row ? a.target : Math.min(a.target, a.value(t)),
      unlockedAt: row?.unlockedAt.toISOString() ?? null,
      isNew: !!row && !row.seenAt,
    };
  });
}
