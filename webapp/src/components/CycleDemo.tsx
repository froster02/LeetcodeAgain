"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const STEPS = [
  { day: 0, label: "Day 0", text: "You solve a problem on LeetCode. The extension saves it and sets five review dates." },
  { day: 1, label: "Day 1", text: "It comes back. Try it from memory before you open your notes." },
  { day: 3, label: "Day 3", text: "Once more while it’s still fresh." },
  { day: 7, label: "Day 7", text: "A week later. If you miss a date, it waits for you and the rest move along with it." },
  { day: 14, label: "Day 14", text: "Two weeks on, you should know the approach before you start typing." },
  { day: 30, label: "Day 30", text: "Solve it one last time and it’s mastered. It leaves your list." },
];

// Explains the review cycle on the signed-out page. It shows the rule, not user data.
export function CycleDemo() {
  const [step, setStep] = useState(0);
  return (
    <section aria-label="How the review cycle works" className="focus-panel mt-14 rounded-xl p-5 sm:p-8">
      <div className="relative">
        <div aria-hidden className="absolute top-[3.25rem] inset-x-[calc(100%/12)] h-0.5 bg-focus-line" />
        <div aria-hidden className="absolute top-[3.125rem] left-[calc(100%/12)] h-1.5 rounded-full bg-focus-foreground transition-[width] duration-500" style={{ width: `${(step * 100) / 6}%` }} />
        <div className="relative grid grid-cols-6">
          {STEPS.map((s, i) => (
            <button key={s.day} type="button" aria-pressed={step === i} onClick={() => setStep(i)} className="flex cursor-pointer flex-col items-center gap-3 rounded-lg pb-3 font-bold">
              <span className={cn("rounded-sm px-1 py-0.5 text-sm sm:px-2 sm:text-base", step === i && "bg-mark text-mark-foreground")}>{s.label}</span>
              <span aria-hidden className={cn("mt-0.5 size-6 rounded-full border-2 border-focus-foreground", i <= step ? "bg-focus-foreground" : "bg-focus")} />
            </button>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="mt-4 min-h-14 max-w-prose text-lg">{STEPS[step].text}</p>
    </section>
  );
}
