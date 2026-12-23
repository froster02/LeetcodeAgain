"use client";

import { useState } from "react";
import { ExternalLink } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Difficulty } from "@/components/Difficulty";
import { Textarea } from "@/components/ui/textarea";
import { MOCK_MINUTES } from "@/lib/quest/rules";
import type { MockReview, QuestState, RunView } from "@/lib/quest/types";
import { cn } from "@/lib/utils";
import { Page } from "./Page";
import { clock, useNow } from "./Timer";
import type { Act } from "./useQuest";

// `share` is each step's part of the whole time.
const STEPS = [
  { key: "clarify", name: "Clarify", share: 0.1, text: "Say the problem in your own words. Ask about input size, empty input, duplicates and negatives." },
  { key: "approach", name: "Plan", share: 0.25, text: "Say the brute force and its cost, then the better idea. Agree on it before you write code." },
  { key: "code", name: "Code", share: 0.45, text: "Talk while you type. Name things clearly and keep helpers small." },
  { key: "test", name: "Test", share: 0.2, text: "Walk one normal case and one edge case through the code. Finish with time and space cost." },
] as const;
type Score = Omit<MockReview, "notes">;

interface Props { quest: QuestState; busy: boolean; act: Act; onClose: () => void }

export function MockInterview({ quest, busy, act, onClose }: Props) {
  const { mock, lastMock } = quest;
  if (mock) return <Page title="Mock interview" onClose={onClose}><Interview key={mock.id} run={mock} busy={busy} act={act} onClose={onClose} /></Page>;
  return (
    <Page title="Mock interview" onClose={onClose}>
      <p className="max-w-prose text-lg text-muted-foreground">
        You get one problem you haven’t solved, and a clock. Talk out loud as if someone were listening. Afterwards, rate how it went.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button size="lg" disabled={busy} onClick={() => act({ action: "mock", level: "Medium" })}>Medium, {MOCK_MINUTES.Medium} minutes</Button>
        <Button size="lg" variant="outline" disabled={busy} onClick={() => act({ action: "mock", level: "Hard" })}>Hard, {MOCK_MINUTES.Hard} minutes</Button>
      </div>
      {lastMock && (
        <section className="mt-12 border-t pt-6">
          <h2 className="text-2xl">Last time</h2>
          <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2">
            {STEPS.map((s) => <div key={s.key}><dt className="text-muted-foreground">{s.name}</dt><dd className="text-xl font-bold">{lastMock.review[s.key]} of 5</dd></div>)}
          </dl>
          {lastMock.review.notes && <p className="mt-4 max-w-prose break-words whitespace-pre-wrap">{lastMock.review.notes}</p>}
        </section>
      )}
    </Page>
  );
}

function Interview({ run, busy, act, onClose }: { run: RunView; busy: boolean; act: Act; onClose: () => void }) {
  const [rating, setRating] = useState(false);
  const [score, setScore] = useState<Partial<Score>>({});
  const [notes, setNotes] = useState("");
  const now = useNow();
  const start = Date.parse(run.startedAt), end = Date.parse(run.deadline!);
  const used = (now - start) / (end - start);
  const current = STEPS.findIndex((_, i) => used < STEPS.slice(0, i + 1).reduce((n, s) => n + s.share, 0));
  const item = run.items[0];
  const complete = STEPS.every((s) => score[s.key]);

  if (rating) {
    return (
      <form onSubmit={async (e) => { e.preventDefault(); if (await act({ action: "endMock", id: run.id, review: { ...score, notes: notes.trim() } })) onClose(); }}>
        <h2 className="text-2xl">How did it go?</h2>
        <p className="mt-1 text-muted-foreground">1 is lost, 5 is ready for the real thing.</p>
        <div className="mt-5 space-y-4">
          {STEPS.map((s) => (
            <fieldset key={s.key} className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <legend className="float-left w-24 font-semibold">{s.name}</legend>
              <span className="flex gap-1.5">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className={cn("flex size-11 cursor-pointer items-center justify-center rounded-lg border border-input font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring", score[s.key] === n ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                    <input type="radio" name={s.key} value={n} checked={score[s.key] === n} onChange={() => setScore({ ...score, [s.key]: n })} className="sr-only" />{n}
                  </label>
                ))}
              </span>
            </fieldset>
          ))}
        </div>
        <label className="mt-6 block font-semibold">
          What will you do differently? <span className="font-normal text-muted-foreground">Optional</span>
          <Textarea value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className="mt-2 font-normal" rows={4} />
        </label>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button type="submit" size="lg" disabled={!complete || busy}>Save review</Button>
          <Button type="button" size="lg" variant="ghost" onClick={() => setRating(false)}>Back to the problem</Button>
          {!complete && <span className="text-muted-foreground">Rate all four to save.</span>}
        </div>
      </form>
    );
  }

  return (
    <>
      <div className="focus-panel rounded-xl p-6 sm:p-8">
        <p role="timer" className="text-5xl font-bold tracking-tight tabular-nums">{end > now ? clock(end - now) : "Time’s up"}</p>
        <h2 className="mt-4 text-2xl sm:text-3xl">{item.name}</h2>
        <p className="mt-1 text-focus-muted"><Difficulty value={item.difficulty!} /></p>
        <div className="mt-5 flex flex-wrap gap-3">
          <a href={item.url!} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "mark", size: "lg" })}>Open on LeetCode <ExternalLink aria-hidden /></a>
          <Button variant="panel" size="lg" onClick={() => setRating(true)}>Finish and review</Button>
          <Button variant="panel" size="lg" disabled={busy} onClick={async () => { if (await act({ action: "endMock", id: run.id, review: null })) onClose(); }}>Cancel interview</Button>
        </div>
      </div>
      <ol className="mt-8 divide-y border-y">
        {STEPS.map((s, i) => (
          <li key={s.key} aria-current={i === current ? "step" : undefined} className={cn("grid gap-x-6 py-4 pl-4 sm:grid-cols-[9rem_1fr]", i === current && "bg-muted shadow-[inset_4px_0_0_var(--primary)]")}>
            <span><strong className="text-lg">{s.name}</strong> <span className="text-muted-foreground">{Math.round((s.share * (end - start)) / 60000)} min</span></span>
            <span className="pr-3">{s.text}</span>
          </li>
        ))}
      </ol>
    </>
  );
}
