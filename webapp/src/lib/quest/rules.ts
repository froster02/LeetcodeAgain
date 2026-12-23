import type { Level, Minutes, PracticeMode, Role } from "./types";

const DAY = 86400000;
export const XP = { Easy: 10, Medium: 25, Hard: 50, revision: 15, nohint: 10, practice: 5, boss: 100, clock: 50 } as const;
export const LEVELS = [
  { name: "Rookie", from: 0 },
  { name: "Pattern Hunter", from: 500 },
  { name: "Algorithm Knight", from: 2000 },
  { name: "DSA Master", from: 5000 },
  { name: "Interview Ready", from: 10000 },
];
export const AWAY_DAYS = 4; // full days without practice before a gentle restart
export const ACTIVE_WEEK = 3; // days that make a week count
// Cards in one quick round.
export const ROUND: Record<PracticeMode, number> = { warmup: 5, cards: 8, pattern: 5, debug: 3 };
export const MOCK_MINUTES = { Medium: 45, Hard: 60 } as const;

export function levelFor(xp: number) {
  const i = LEVELS.findLastIndex((l) => xp >= l.from);
  const next = LEVELS[i + 1];
  return { level: LEVELS[i].name, from: LEVELS[i].from, next: next?.from ?? null, nextLevel: next?.name ?? null };
}

export const addDays = (date: string, n: number) => new Date(Date.parse(date) + n * DAY).toISOString().slice(0, 10);
export const daysApart = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
export const weekStart = (date: string) => addDays(date, -((new Date(date).getUTCDay() + 6) % 7));
// The first and last moment of an India calendar day.
export const startOf = (date: string) => new Date(`${date}T00:00:00+05:30`);
export const endOf = (date: string) => new Date(`${date}T23:59:59.999+05:30`);

// `days` are sorted, unique calendar days with any practice.
export function streaks(days: string[], today: string) {
  let best = 0, run = 0;
  days.forEach((d, i) => {
    run = i && daysApart(days[i - 1], d) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  });
  const last = days.at(-1);
  const streak = last && daysApart(last, today) <= 1 ? run : 0;

  const perWeek = new Map<string, number>();
  for (const d of days) perWeek.set(weekStart(d), (perWeek.get(weekStart(d)) ?? 0) + 1);
  const full = (w: string) => (perWeek.get(w) ?? 0) >= ACTIVE_WEEK;
  const thisWeek = weekStart(today);
  // This week can still be completed, so it never breaks the run.
  let weekStreak = full(thisWeek) ? 1 : 0;
  for (let w = addDays(thisWeek, -7); full(w); w = addDays(w, -7)) weekStreak++;
  return { streak, best, weekStreak, week: perWeek.get(thisWeek) ?? 0, total: days.length };
}

// Which of the three restart days today is, or null for a normal day.
export function comeback(days: string[], today: string): { step: 1 | 2 | 3; away: number } | null {
  const past = days.filter((d) => d < today);
  if (!past.length) return null;
  const away = daysApart(past.at(-1)!, today) - 1;
  if (away >= AWAY_DAYS) return { step: 1, away };
  for (let i = past.length - 1; i > 0 && past.length - i <= 2; i--) {
    const gap = daysApart(past[i - 1], past[i]) - 1;
    if (gap >= AWAY_DAYS) return { step: (past.length - i + 1) as 2 | 3, away: gap };
  }
  return null;
}

// Times someone came back after a break and practiced on three days within a week.
export function comebacksFinished(days: string[]) {
  return days.filter((d, i) => i > 0 && daysApart(days[i - 1], d) - 1 >= AWAY_DAYS && days[i + 2] && daysApart(d, days[i + 2]) < 7).length;
}

export function dailyRoles(minutes: Minutes, step: 1 | 2 | 3 | null, today: string): Role[] {
  if (minutes === 5) return ["cards"];
  if (step === 1 || (step && minutes === 15)) return ["familiar"];
  if (step === 2) return ["familiar", "familiar"];
  if (step === 3) return ["familiar", "medium"];
  if (minutes === 15) return ["revise"];
  if (minutes === 30) return ["revise", "medium"];
  const weekday = new Date(today).getUTCDay();
  return ["revise", "medium", weekday === 3 || weekday === 6 ? "hard" : "medium"];
}

export const solveXp = (difficulty: Level) => XP[difficulty];
