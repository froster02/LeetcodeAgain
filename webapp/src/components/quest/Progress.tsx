"use client";

import { addDays, weekStart } from "@/lib/quest/rules";
import type { QuestState } from "@/lib/quest/types";
import { plural, shortDate } from "@/lib/review-view";
import { Difficulty } from "@/components/Difficulty";

const level = (n: number) => (n >= 5 ? 4 : n >= 3 ? 3 : n);

export function Weeks({ quest }: { quest: QuestState }) {
  const { activity, today } = quest;
  const first = addDays(weekStart(today), -49);
  const weeks = Array.from({ length: 8 }, (_, w) => Array.from({ length: 7 }, (_, d) => addDays(first, w * 7 + d)));
  const active = weeks.flat().filter((d) => activity.counts[d]).length;
  return (
    <section aria-labelledby="weeks-heading">
      <h2 id="weeks-heading" className="text-2xl">Last 8 weeks</h2>
      <p className="mt-1 text-muted-foreground">{plural(active, "active day")}. {plural(activity.total, "practice day")} in all.</p>
      <div role="img" aria-label={`${plural(active, "active day")} in the last 8 weeks`} className="mt-4 grid w-fit grid-cols-[auto_repeat(7,1fr)] gap-1 text-sm text-muted-foreground">
        <span />{["M", "T", "W", "T", "F", "S", "S"].map((d, i) => <span key={i} className="text-center">{d}</span>)}
        {weeks.map((week) => [
          <span key={`week ${week[0]}`} className="pr-2 leading-7 whitespace-nowrap tabular-nums">{shortDate(week[0])}</span>,
          ...week.map((d) => d > today ? <span key={d} className="size-7" /> : (
            <span key={d} title={`${shortDate(d)}: ${plural(activity.counts[d] ?? 0, "attempt")}`} className="size-7 rounded-md" style={{ background: `var(--heat-${level(activity.counts[d] ?? 0)})` }} />
          )),
        ])}
      </div>
    </section>
  );
}

export function Upcoming({ quest }: { quest: QuestState }) {
  return (
    <section aria-labelledby="upcoming-heading">
      <h2 id="upcoming-heading" className="text-2xl">Coming up for review</h2>
      {quest.upcoming.length === 0 ? (
        <p className="mt-3 text-muted-foreground">Nothing is scheduled after today. Solve something new and its first review lands here tomorrow.</p>
      ) : (
        <ul className="mt-4 divide-y border-y">
          {quest.upcoming.map((u) => (
            <li key={u.slug} className="flex items-baseline justify-between gap-4 py-2.5">
              <span className="min-w-0">
                <a href={u.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-input underline-offset-4 hover:decoration-2 hover:decoration-primary">{u.name}</a>
                <span className="block text-muted-foreground"><Difficulty value={u.difficulty} />{u.marked && <span className="ml-3">You asked to see it again</span>}</span>
              </span>
              <span className="shrink-0 font-semibold tabular-nums">{u.on === addDays(quest.today, 1) ? "Tomorrow" : shortDate(u.on)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function Readiness({ quest }: { quest: QuestState }) {
  const { score, measures } = quest.readiness;
  return (
    <section aria-labelledby="ready-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-6">
        <h2 id="ready-heading" className="text-3xl">Interview readiness</h2>
        <span className="text-3xl font-bold tabular-nums">{score}%</span>
      </div>
      <p className="mt-2 max-w-prose text-muted-foreground">A practice checklist, not a prediction. It shows which habits still have room to grow.</p>
      <ul className="mt-6 grid gap-x-12 gap-y-5 md:grid-cols-2 lg:grid-cols-3">
        {measures.map((m) => (
          <li key={m.key}>
            <p className="flex items-baseline justify-between gap-4"><span className="font-semibold">{m.label}</span><span className="shrink-0 tabular-nums"><strong>{m.value}</strong> of {m.target}</span></p>
            <div aria-hidden className="mt-1.5 h-2.5 overflow-hidden rounded-full bg-[var(--heat-0)]">
              <div className="h-full rounded-full bg-[var(--heat-3)] transition-[width] duration-700" style={{ width: `${Math.min(100, (100 * m.value) / m.target)}%` }} />
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{m.value >= m.target ? "On target" : m.hint}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
