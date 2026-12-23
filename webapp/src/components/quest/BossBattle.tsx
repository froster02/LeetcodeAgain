"use client";

import { useState } from "react";
import { Check, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Difficulty } from "@/components/Difficulty";
import type { QuestState } from "@/lib/quest/types";
import { plural } from "@/lib/review-view";
import { cn } from "@/lib/utils";
import { Timer } from "./Timer";
import type { Act } from "./useQuest";

const CLOCKS = [{ minutes: null, label: "No timer" }, { minutes: 60, label: "60 min" }, { minutes: 90, label: "90 min" }, { minutes: 120, label: "2 hours" }];

export function BossBattle({ boss, busy, act }: { boss: QuestState["boss"]; busy: boolean; act: Act }) {
  const [minutes, setMinutes] = useState<number | null>(null);
  const { run, daysLeft } = boss;
  const left = daysLeft ? `${plural(daysLeft, "day")} left` : "Last day";
  const won = run?.items.filter((i) => i.finishedAt).length ?? 0;

  return (
    <section aria-labelledby="boss-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h2 id="boss-heading" className="text-2xl">Weekly boss battle</h2>
        <span className="text-muted-foreground">{run?.finishedAt ? "New one on Monday" : left}</span>
      </div>
      {!run ? (
        <>
          <p className="mt-2 max-w-prose text-muted-foreground">
            Two mediums and a hard, chosen at random and hidden until you start. Winning earns 100 XP, plus 50 if you beat the timer.
          </p>
          <div role="group" aria-label="Timer" className="mt-4 flex flex-wrap gap-1">
            {CLOCKS.map((c) => (
              <button
                key={c.label} type="button" aria-pressed={minutes === c.minutes} onClick={() => setMinutes(c.minutes)}
                className={cn("h-10 cursor-pointer rounded-lg px-3 font-semibold hover:bg-muted", minutes === c.minutes && "bg-primary text-primary-foreground hover:bg-primary")}
              >
                {c.label}
              </button>
            ))}
          </div>
          <Button className="mt-4" disabled={busy} onClick={() => act({ action: "boss", minutes })}>Start boss battle</Button>
        </>
      ) : (
        <>
          <p className="mt-2 text-muted-foreground">
            {run.finishedAt
              ? run.deadline && run.finishedAt <= run.deadline ? "You won, and beat the clock." : "You won this week’s battle."
              : <>{won} of {run.items.length} beaten. {run.deadline && <Timer deadline={run.deadline} over="Time’s up, but you can still win 100 XP this week." />}</>}
          </p>
          <ul className="mt-4 divide-y border-y">
            {run.items.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-4 py-3">
                <span className="min-w-0">
                  <a href={i.url!} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-input underline-offset-4 hover:decoration-2 hover:decoration-primary">
                    {i.name} <ExternalLink aria-hidden className="ml-0.5 inline size-4" />
                  </a>
                  <span className="block text-muted-foreground"><Difficulty value={i.difficulty!} /></span>
                </span>
                {i.finishedAt && <span className="flex shrink-0 items-center gap-1 font-semibold"><Check aria-hidden className="size-4" /> Beaten</span>}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
