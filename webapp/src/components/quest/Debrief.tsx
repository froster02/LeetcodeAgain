"use client";

import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { QuestState } from "@/lib/quest/types";
import type { Act } from "./useQuest";

const MARKS = [
  { value: "struggling", label: "Struggling", then: "again tomorrow" },
  { value: "revise", label: "Needs revision", then: "again in 3 days" },
  { value: "confident", label: "Confident", then: "normal schedule" },
];

// Two quick questions after a solve. Both are optional.
export function Debrief({ item, busy, act }: { item: QuestState["debrief"][number]; busy: boolean; act: Act }) {
  return (
    <section aria-label={`About ${item.name}`} className="relative rounded-xl border-2 border-primary bg-card p-5">
      <p className="pr-10 text-lg">
        <strong>{item.name}</strong> accepted{item.xp > 0 && <span className="ml-2 rounded-sm bg-mark px-2 py-0.5 font-bold text-mark-foreground tabular-nums">+{item.xp} XP</span>}
      </p>
      <Button
        variant="ghost" size="icon" aria-label="Skip these questions" className="absolute top-3 right-3 size-10" disabled={busy}
        onClick={() => act({ action: "confidence", slug: item.slug, confidence: null })}
      >
        <X aria-hidden />
      </Button>
      {item.askHints && (
        <div role="group" aria-label="Did you use hints?" className="mt-4 flex flex-wrap items-center gap-3">
          <span className="font-semibold">Solved without hints?</span>
          <Button size="sm" disabled={busy} onClick={() => act({ action: "hints", slug: item.slug, used: false })}>Yes, +10 XP</Button>
          <Button size="sm" variant="outline" disabled={busy} onClick={() => act({ action: "hints", slug: item.slug, used: true })}>I used some</Button>
        </div>
      )}
      <div role="group" aria-label="How did it feel?" className="mt-4">
        <p className="font-semibold">How did it feel?</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {MARKS.map((m) => (
            <Button key={m.value} variant="outline" disabled={busy} className="h-auto flex-col items-start gap-0 py-2.5" onClick={() => act({ action: "confidence", slug: item.slug, confidence: m.value })}>
              {m.label}<span className="text-sm font-normal text-muted-foreground">{m.then}</span>
            </Button>
          ))}
        </div>
      </div>
    </section>
  );
}
