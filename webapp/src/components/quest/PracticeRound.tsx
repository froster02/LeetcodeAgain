"use client";

import { useEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Loading } from "@/components/Notice";
import type { BugSnippet } from "@/data/bugs";
import type { Flashcard } from "@/data/flashcards";
import type { PatternQuestion } from "@/data/patterns";
import { ROUND } from "@/lib/quest/rules";
import type { PracticeMode, QuestState } from "@/lib/quest/types";
import { cn } from "@/lib/utils";
import { Page } from "./Page";
import { clock, useNow } from "./Timer";
import type { Act } from "./useQuest";

type Card = { kind: "flash"; id: string; card: Flashcard } | { kind: "pattern"; id: string; card: PatternQuestion } | { kind: "bug"; id: string; card: BugSnippet };

const NAMES: Record<PracticeMode, string> = { warmup: "Five-minute warm-up", cards: "Flashcards", pattern: "Guess the pattern", debug: "Fix the bug" };

function shuffle<T>(list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

async function deal(mode: PracticeMode, language: "java" | "cpp"): Promise<Card[]> {
  const flash = async (n: number) => shuffle((await import("@/data/flashcards")).FLASHCARDS).slice(0, n).map((card): Card => ({ kind: "flash", id: card.id, card }));
  const pattern = async (n: number) => shuffle((await import("@/data/patterns")).PATTERNS).slice(0, n)
    .map((card): Card => ({ kind: "pattern", id: card.id, card: { ...card, options: shuffle(card.options) } }));
  if (mode === "cards") return flash(ROUND.cards);
  if (mode === "pattern") return pattern(ROUND.pattern);
  if (mode === "warmup") return shuffle([...(await flash(3)), ...(await pattern(2))]);
  const { BUGS } = await import("@/data/bugs");
  return shuffle(BUGS.filter((b) => b.lang === language)).slice(0, ROUND.debug).map((card) => ({ kind: "bug", id: card.id, card }));
}

interface Props { mode: PracticeMode; quest: QuestState; busy: boolean; act: Act; onClose: () => void }

export function PracticeRound({ mode, quest, busy, act, onClose }: Props) {
  const language = quest.profile.language;
  const [round, setRound] = useState(0);
  return (
    <Page title={NAMES[mode]} onClose={onClose}>
      {mode === "debug" && (
        <div role="group" aria-label="Language" className="mb-6 flex gap-1">
          {(["java", "cpp"] as const).map((l) => (
            <button
              key={l} type="button" aria-pressed={language === l} disabled={busy} onClick={() => language !== l && act({ action: "settings", language: l })}
              className={cn("h-10 cursor-pointer rounded-lg px-3 font-semibold hover:bg-muted", language === l && "bg-primary text-primary-foreground hover:bg-primary")}
            >
              {l === "java" ? "Java" : "C++"}
            </button>
          ))}
        </div>
      )}
      <Round key={`${round}-${mode === "debug" ? language : ""}`} mode={mode} language={language} busy={busy} act={act} onAgain={() => setRound(round + 1)} onClose={onClose} paid={quest.practisedToday.includes(mode)} />
    </Page>
  );
}

interface RoundProps { mode: PracticeMode; language: "java" | "cpp"; busy: boolean; act: Act; paid: boolean; onAgain: () => void; onClose: () => void }

function Round({ mode, language, busy, act, paid, onAgain, onClose }: RoundProps) {
  const [cards, setCards] = useState<Card[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [results, setResults] = useState<{ card: string; correct: boolean }[]>([]);
  const [saved, setSaved] = useState<"no" | "yes" | "failed">("no");
  const [firstToday] = useState(!paid);

  useEffect(() => {
    let live = true;
    deal(mode, language).then((c) => live && setCards(c)).catch(() => live && setFailed(true));
    return () => { live = false; };
  }, [mode, language]);

  const save = async (all: typeof results) => setSaved((await act({ action: "round", mode, results: all })) ? "yes" : "failed");
  const answer = (id: string, correct: boolean) => {
    const all = [...results, { card: id, correct }];
    setResults(all);
    if (all.length === cards!.length) void save(all);
  };

  if (failed) return <p role="alert">The cards didn’t load. Check your connection, then <Button variant="outline" size="sm" onClick={onAgain}>try again</Button></p>;
  if (!cards) return <Loading>Shuffling cards…</Loading>;

  const right = results.filter((r) => r.correct).length;
  if (results.length === cards.length) {
    return (
      <div className="focus-panel rounded-xl p-6 sm:p-8">
        <h2 className="text-3xl">{right} of {cards.length} right</h2>
        <p role="status" className="mt-2 text-lg text-focus-muted">
          {saved === "failed" ? "This round isn’t saved yet." : saved === "no" ? "Saving…" : firstToday ? "Round saved. That’s 5 XP." : "Round saved. You already earned today’s XP for this one."}
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {saved === "failed" && <Button variant="mark" size="lg" disabled={busy} onClick={() => save(results)}>Save round</Button>}
          <Button variant={saved === "failed" ? "panel" : "mark"} size="lg" onClick={onClose}>Back to quest</Button>
          <Button variant="panel" size="lg" onClick={onAgain}>Another round</Button>
        </div>
      </div>
    );
  }

  const card = cards[results.length];
  const next = (correct: boolean) => answer(card.id, correct);
  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-4 text-muted-foreground">
        <span>{results.length + 1} of {cards.length}</span>
        {mode === "warmup" && <WarmupClock />}
      </div>
      {card.kind === "flash" ? <Flash key={card.id} card={card.card} onNext={next} />
        : card.kind === "pattern" ? <Pattern key={card.id} card={card.card} onNext={next} />
        : <Bug key={card.id} card={card.card} onNext={next} />}
    </>
  );
}

function WarmupClock() {
  const now = useNow();
  const [end] = useState(now + 5 * 60000);
  return <span role="timer" className="tabular-nums">{end > now ? clock(end - now) : "Five minutes are up. Finish at your own pace."}</span>;
}

// Moves focus to what just appeared, so keyboard users don't lose their place.
function useFocusWhen<T extends HTMLElement>(ready: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => { if (ready) ref.current?.focus(); }, [ready]);
  return ref;
}

function Flash({ card, onNext }: { card: Flashcard; onNext: (correct: boolean) => void }) {
  const [open, setOpen] = useState(false);
  const knew = useFocusWhen<HTMLButtonElement>(open);
  const show = useFocusWhen<HTMLButtonElement>(!open);
  return (
    <div className="rounded-xl border bg-card p-6 sm:p-8">
      <h2 className="text-2xl sm:text-3xl">{card.front}</h2>
      {open ? (
        <>
          <p className="mt-6 max-w-prose border-t pt-6 text-xl">{card.back}</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button ref={knew} size="lg" onClick={() => onNext(true)}>I knew it</Button>
            <Button variant="outline" size="lg" onClick={() => onNext(false)}>Not yet</Button>
          </div>
        </>
      ) : <Button ref={show} size="lg" className="mt-8" onClick={() => setOpen(true)}>Show answer</Button>}
    </div>
  );
}

function Verdict({ right, children }: { right: boolean; children: React.ReactNode }) {
  return (
    <div role="status" className="mt-6 border-t pt-5">
      <p className={cn("flex items-center gap-2 text-xl font-bold", !right && "text-late")}>
        {right ? <Check aria-hidden strokeWidth={3} /> : <X aria-hidden strokeWidth={3} />} {right ? "Right" : "Not this time"}
      </p>
      <div className="mt-2 max-w-prose text-lg">{children}</div>
    </div>
  );
}

function Pattern({ card, onNext }: { card: PatternQuestion; onNext: (correct: boolean) => void }) {
  const [choice, setChoice] = useState<string | null>(null);
  const next = useFocusWhen<HTMLButtonElement>(!!choice);
  const right = choice === card.answer;
  return (
    <div className="rounded-xl border bg-card p-6 sm:p-8">
      <h2 className="max-w-prose text-xl leading-snug font-semibold sm:text-2xl">{card.text}</h2>
      <div role="group" aria-label="Which pattern fits best?" className="mt-6 grid gap-2 sm:grid-cols-2">
        {card.options.map((o) => (
          <button
            key={o} type="button" disabled={!!choice} onClick={() => setChoice(o)}
            className={cn(
              "flex min-h-12 items-center justify-between gap-2 rounded-lg border border-input px-4 py-2 text-left font-semibold enabled:cursor-pointer enabled:hover:bg-muted",
              choice && o === card.answer && "border-primary bg-primary text-primary-foreground", choice === o && !right && "border-late text-late",
            )}
          >
            {o}{choice && o === card.answer && <Check aria-hidden className="size-5" />}{choice === o && !right && <X aria-hidden className="size-5" />}
          </button>
        ))}
      </div>
      {choice && <Verdict right={right}>{!right && <strong>{card.answer}. </strong>}{card.why}</Verdict>}
      {choice && <Button ref={next} size="lg" className="mt-5" onClick={() => onNext(right)}>Next</Button>}
    </div>
  );
}

function Bug({ card, onNext }: { card: BugSnippet; onNext: (correct: boolean) => void }) {
  const [line, setLine] = useState<number | null>(null);
  const next = useFocusWhen<HTMLButtonElement>(line !== null);
  const right = line === card.line;
  return (
    <div className="rounded-xl border bg-card p-5 sm:p-8">
      <h2 className="text-2xl">{card.name}</h2>
      <p className="mt-1 text-lg text-muted-foreground">{card.goal} Which line is broken?</p>
      <div className="mt-5 overflow-x-auto rounded-lg border bg-background py-2 font-mono text-sm sm:text-base">
        <ol className="w-max min-w-full">
          {card.code.split("\n").map((text, i) => {
            const n = i + 1, broken = line !== null && n === card.line;
            return (
              <li key={n}>
                <button
                  type="button" disabled={line !== null} onClick={() => setLine(n)} aria-label={`Line ${n}: ${text.trim()}`}
                  className={cn("flex w-full gap-4 px-4 py-1 text-left whitespace-pre -outline-offset-2 enabled:cursor-pointer enabled:hover:bg-muted", broken && "bg-late/15", line === n && !right && "bg-muted")}
                >
                  <span aria-hidden className="w-5 shrink-0 text-right text-muted-foreground tabular-nums select-none">{n}</span>
                  <span className={cn(broken && "line-through decoration-late decoration-2")}>{text}</span>
                </button>
                {broken && <p className="flex gap-4 bg-mark px-4 py-1 whitespace-pre text-mark-foreground"><span className="w-5 shrink-0 text-right">+</span><span className="sr-only">Fixed line: </span>{card.fix}</p>}
              </li>
            );
          })}
        </ol>
      </div>
      {line !== null && <Verdict right={right}>{!right && <strong>It’s line {card.line}. </strong>}{card.why}</Verdict>}
      {line !== null && <Button ref={next} size="lg" className="mt-5" onClick={() => onNext(right)}>Next</Button>}
    </div>
  );
}
