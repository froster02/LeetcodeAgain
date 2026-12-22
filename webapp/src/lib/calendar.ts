import { day } from "./schedule";

export interface DayCell { date: string; count: number; level: 0 | 1 | 2 | 3 | 4 }
export interface Week { label: string; days: (DayCell | null)[] }

const level = (n: number): DayCell["level"] => (n >= 5 ? 4 : n >= 3 ? 3 : n >= 2 ? 2 : n > 0 ? 1 : 0);

// The last 365 days as Monday-first weeks. A week is labelled when a new month
// starts in it. Dates use the same India-time days as the API.
export function calendarWeeks(counts: Record<string, number>, now: Date = new Date()): Week[] {
  const end = Date.parse(day(now));
  const start = end - 364 * 86400000;
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  const weeks: Week[] = [];
  for (let i = 0; i < 365; i++) {
    const at = new Date(start + i * 86400000);
    const date = at.toISOString().slice(0, 10);
    const slot = (i + offset) % 7;
    if (i === 0 || slot === 0) weeks.push({ label: "", days: Array(7).fill(null) });
    const week = weeks[weeks.length - 1];
    week.days[slot] = { date, count: counts[date] ?? 0, level: level(counts[date] ?? 0) };
    if (at.getUTCDate() === 1) week.label = at.toLocaleDateString("en-US", { timeZone: "UTC", month: "short" });
  }
  return weeks;
}
