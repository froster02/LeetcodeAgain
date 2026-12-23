"use client";

import { Button } from "@/components/ui/button";
import type { QuestState, TopicView } from "@/lib/quest/types";
import { plural } from "@/lib/review-view";

const evidence = (t: TopicView) => {
  const solved = t.easy + t.medium + t.hard;
  if (!solved) return "Nothing solved yet";
  return [
    `${solved} solved${t.hard ? `, ${t.hard} hard` : ""}`,
    t.reviewsDue > 0 && `${t.reviewsDone} of ${plural(t.reviewsDue, "review")} done`,
    t.struggling > 0 && `${t.struggling} marked struggling`,
  ].filter(Boolean).join(". ");
};

export function TopicMastery({ quest, onTopic }: { quest: QuestState; onTopic: (key: string) => void }) {
  const focus = quest.focus.map((k) => quest.topics.find((t) => t.key === k)!);
  return (
    <section aria-labelledby="mastery-heading">
      <h2 id="mastery-heading" className="text-3xl">Topic mastery</h2>
      <p className="mt-2 max-w-prose text-muted-foreground">Out of 100. Half comes from what you’ve solved, the rest from finished reviews and how confident you feel.</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <span className="font-semibold">Work on next:</span>
        {focus.map((t) => <Button key={t.key} size="sm" variant="outline" onClick={() => onTopic(t.key)}>{t.label}</Button>)}
      </div>
      <ul className="mt-6 grid gap-x-12 gap-y-5 md:grid-cols-2">
        {quest.topics.map((t) => (
          <li key={t.key}>
            <button type="button" onClick={() => onTopic(t.key)} className="group -mx-2 block w-[calc(100%+1rem)] cursor-pointer rounded-lg p-2 text-left hover:bg-muted">
              <span className="flex items-baseline justify-between gap-4">
                <span className="font-semibold">{t.label}</span><span className="font-bold tabular-nums">{t.score}</span>
              </span>
              <span aria-hidden className="mt-1.5 block h-2.5 overflow-hidden rounded-full bg-[var(--heat-0)] group-hover:bg-card">
                <span className="block h-full rounded-full bg-[var(--heat-3)] transition-[width] duration-700" style={{ width: `${t.score}%` }} />
              </span>
              <span className="mt-1 block text-sm text-muted-foreground">{evidence(t)}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
