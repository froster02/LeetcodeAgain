"use client";

import { Check } from "lucide-react";
import type { PracticeMode, QuestState } from "@/lib/quest/types";

export type View = PracticeMode | "mock" | "roulette";

const MODES: { view: View; name: string; text: string }[] = [
  { view: "warmup", name: "Five-minute warm-up", text: "Five mixed cards to get going" },
  { view: "pattern", name: "Guess the pattern", text: "Read a problem and name the approach" },
  { view: "cards", name: "Flashcards", text: "Patterns, costs and small traps" },
  { view: "debug", name: "Fix the bug", text: "Find the broken line in Java or C++" },
  { view: "mock", name: "Mock interview", text: "One unseen problem, a clock and a self-review" },
  { view: "roulette", name: "Problem roulette", text: "Let chance choose your next problem" },
];

export function QuickPractice({ quest, onOpen }: { quest: QuestState; onOpen: (view: View) => void }) {
  return (
    <section aria-labelledby="practice-heading">
      <h2 id="practice-heading" className="text-2xl">Quick practice</h2>
      <ul className="mt-4 divide-y border-y">
        {MODES.map((m) => (
          <li key={m.view}>
            <button type="button" onClick={() => onOpen(m.view)} className="flex w-full cursor-pointer items-center justify-between gap-4 px-2 py-2.5 text-left hover:bg-muted">
              <span>
                <span className="block font-semibold">{m.view === "mock" && quest.mock ? "Resume mock interview" : m.name}</span>
                <span className="block text-muted-foreground">{m.text}</span>
              </span>
              {quest.practisedToday.includes(m.view as PracticeMode) && (
                <span className="flex shrink-0 items-center gap-1 text-sm font-semibold"><Check aria-hidden className="size-4" /> Today</span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-sm text-muted-foreground">Each card mode earns 5 XP, once a day.</p>
    </section>
  );
}
