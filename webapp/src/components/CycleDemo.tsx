"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

const STEPS = [
  { day: 0, label: "Day 0", text: "You solve a problem on LeetCode. The extension saves it and sets three review dates." },
  { day: 7, label: "Day 7", text: "It comes back. Try it from memory before you open your notes." },
  { day: 14, label: "Day 14", text: "It comes back again. If you miss a date, it waits for you at the top of the list." },
  { day: 21, label: "Day 21", text: "Solve it one last time and it’s mastered. It leaves your list." },
];

// Explains the review cycle on the signed-out page. It shows the rule, not user data.
export function CycleDemo() {
  const [step, setStep] = useState(0);
  return (
    <section aria-label="How the review cycle works" className="focus-panel mt-14 rounded-xl p-5 sm:p-8">
      <div className="relative">
        <div aria-hidden className="absolute top-[3.25rem] right-[12.5%] left-[12.5%] h-0.5 bg-focus-line" />
        <div aria-hidden className="absolute top-[3.125rem] left-[12.5%] h-1.5 rounded-full bg-focus-foreground transition-[width] duration-500" style={{ width: `${step * 25}%` }} />
        <div className="relative grid grid-cols-4">
          {STEPS.map((s, i) => (
            <button key={s.day} type="button" aria-pressed={step === i} onClick={() => setStep(i)} className="flex cursor-pointer flex-col items-center gap-3 rounded-lg pb-3 font-bold">
              <span className={cn("rounded-sm px-2 py-0.5", step === i && "bg-mark text-mark-foreground")}>{s.label}</span>
              <span aria-hidden className={cn("mt-0.5 size-6 rounded-full border-2 border-focus-foreground", i <= step ? "bg-focus-foreground" : "bg-focus")} />
            </button>
          ))}
        </div>
      </div>
      <p aria-live="polite" className="mt-4 min-h-14 max-w-prose text-lg">{STEPS[step].text}</p>
    </section>
  );
}
