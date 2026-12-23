"use client";

import { useState } from "react";
import { Lock, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QuestState } from "@/lib/quest/types";
import { shortDate } from "@/lib/review-view";
import { cn } from "@/lib/utils";
import type { Act } from "./useQuest";

export function Achievements({ quest, busy, act }: { quest: QuestState; busy: boolean; act: Act }) {
  const [all, setAll] = useState(false);
  const { achievements, profile } = quest;
  const won = achievements.filter((a) => a.unlockedAt).sort((a, b) => b.unlockedAt!.localeCompare(a.unlockedAt!));
  const open = achievements.filter((a) => !a.unlockedAt).sort((a, b) => b.value / b.target - a.value / a.target);
  // Latest wins first, then whatever is closest.
  const shown = all ? [...won, ...open] : [...won.slice(0, 3), ...open].slice(0, 6);
  return (
    <section aria-labelledby="achievements-heading">
      <h2 id="achievements-heading" className="text-3xl">Achievements</h2>
      <p className="mt-2 text-muted-foreground">{won.length} of {achievements.length} unlocked. Each one adds a title you can show by your level.</p>
      <ul className="mt-6 grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((a) => {
          const worn = profile.title === a.key;
          return (
            <li key={a.key} className="flex gap-4">
              <span aria-hidden className={cn("flex size-12 shrink-0 items-center justify-center rounded-full", a.unlockedAt ? "bg-mark text-mark-foreground" : "border-2 border-dashed border-input text-muted-foreground")}>
                {a.unlockedAt ? <Trophy className="size-6" /> : <Lock className="size-5" />}
              </span>
              <div className="min-w-0 grow">
                <h3 className="text-lg leading-snug">{a.name}</h3>
                <p className="text-muted-foreground">{a.text}</p>
                {a.unlockedAt ? (
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 text-sm">
                    <span className="text-muted-foreground">{shortDate(a.unlockedAt)}</span>
                    <Button size="sm" variant="ghost" aria-pressed={worn} disabled={busy} className="-ml-3 text-primary" onClick={() => act({ action: "settings", title: worn ? null : a.key })}>
                      {worn ? "Remove title" : `Use title “${a.title}”`}
                    </Button>
                  </div>
                ) : (
                  <div className="mt-2 flex items-center gap-3 text-sm tabular-nums">
                    <div aria-hidden className="h-2 grow overflow-hidden rounded-full bg-[var(--heat-0)]"><div className="h-full rounded-full bg-[var(--heat-3)]" style={{ width: `${(100 * a.value) / a.target}%` }} /></div>
                    {a.value} of {a.target}
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <Button variant="outline" className="mt-6" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "Show fewer" : `Show all ${achievements.length}`}</Button>
    </section>
  );
}
