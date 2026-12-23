import { Check } from "lucide-react";
import { titleFor } from "@/lib/quest/progress";
import { addDays, weekStart } from "@/lib/quest/rules";
import type { QuestState } from "@/lib/quest/types";
import { plural } from "@/lib/review-view";
import { cn } from "@/lib/utils";

const num = (n: number) => n.toLocaleString("en-US");
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function LevelBar({ quest }: { quest: QuestState }) {
  const { xp, activity, profile, today } = quest;
  const title = titleFor(profile.title);
  const part = xp.next === null ? 1 : (xp.total - xp.from) / (xp.next - xp.from);
  const week = weekStart(today);
  return (
    <div className="flex flex-wrap items-end justify-between gap-x-12 gap-y-6">
      <div className="min-w-0 grow basis-72">
        <p className="flex flex-wrap items-baseline gap-x-3">
          <strong className="text-2xl tracking-tight">{xp.level}</strong>
          {title && title !== xp.level && <span className="text-muted-foreground">{title}</span>}
        </p>
        <div
          role="progressbar" aria-label="Progress to the next level" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(part * 100)}
          className="mt-2 h-3 overflow-hidden rounded-full bg-[var(--heat-0)]"
        >
          <div className="h-full rounded-full bg-primary transition-[width] duration-700" style={{ width: `${Math.max(part * 100, xp.total ? 2 : 0)}%` }} />
        </div>
        <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-muted-foreground tabular-nums">
          <span>{num(xp.total)} XP{xp.today > 0 && `, ${num(xp.today)} today`}</span>
          {xp.next !== null && <span>{num(xp.next - xp.total)} to {xp.nextLevel}</span>}
        </p>
      </div>
      <div>
        <ul aria-label="This week" className="flex gap-1.5">
          {DAYS.map((name, i) => {
            const date = addDays(week, i);
            const active = !!activity.counts[date];
            return (
              <li key={name} className="text-center text-sm">
                <span aria-hidden className={cn("mb-1 flex size-8 items-center justify-center rounded-md border-2", active ? "border-mark-foreground bg-mark text-mark-foreground" : date === today ? "border-primary" : "border-border")}>
                  {active && <Check className="size-5" strokeWidth={3} />}
                </span>
                <span className={cn(date === today ? "font-bold" : "text-muted-foreground")}>{name}</span>
                <span className="sr-only">{active ? ", practiced" : date > today ? ", still to come" : ", no practice"}</span>
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-muted-foreground">
          {activity.streak > 1 ? `${activity.streak} days in a row` : activity.best > 1 ? `Best run ${plural(activity.best, "day")}` : "Three days make a full week"}
          {activity.weekStreak > 1 && `, ${activity.weekStreak} full weeks running`}
        </p>
      </div>
    </div>
  );
}
