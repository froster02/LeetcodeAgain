"use client";

import { useState } from "react";
import { Check, ExternalLink } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Difficulty } from "@/components/Difficulty";
import { EXTENSION_URL } from "@/lib/links";
import { topicLabel } from "@/lib/quest/topics";
import type { Minutes, QuestItemView, QuestState } from "@/lib/quest/types";
import { plural } from "@/lib/review-view";
import { cn } from "@/lib/utils";
import type { Act } from "./useQuest";

const LENGTHS: Minutes[] = [5, 15, 30, 60];
const ROLE = { revise: "Revise", familiar: "Warm up", easy: "Solve", medium: "Solve", hard: "Stretch", cards: "Recall" };
const BITS = Array.from({ length: 18 }, (_, i) => i);

interface Props {
  quest: QuestState;
  busy: boolean;
  act: Act;
  onCards: () => void;
  onMore: () => void;
}

function heading({ comeback, daily }: QuestState) {
  if (daily.finishedAt) return { title: "Quest complete", text: "That’s today done. Anything more is a bonus." };
  if (comeback?.step === 1) return { title: "Welcome back", text: `It’s been ${plural(comeback.away, "day")}. Everything you earned is still here. Start with something you know.` };
  if (comeback?.step === 2) return { title: "Easing back in", text: "Day two. Still on familiar ground." };
  if (comeback?.step === 3) return { title: "Back up to speed", text: "Day three. From tomorrow, quests go back to normal." };
  return { title: "Today’s quest", text: null };
}

export function DailyQuest({ quest, busy, act, onCards, onMore }: Props) {
  const { daily, profile } = quest;
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [opened, setOpened] = useState<string[]>([]);
  const { title, text } = heading(quest);
  const next = daily.items.find((i) => !i.finishedAt) ?? null;
  const picked = daily.items.find((i) => i.id === pickedId && !i.finishedAt) ?? next;
  const waiting = !!picked && opened.includes(picked.id);

  return (
    <section aria-labelledby="quest-heading" className="focus-panel relative overflow-hidden rounded-xl p-5 sm:p-8">
      {daily.finishedAt && (
        <div aria-hidden className="quest-burst">{BITS.map((i) => <i key={i} style={{ "--i": i } as React.CSSProperties} />)}</div>
      )}
      <h1 id="quest-heading" className="text-4xl sm:text-5xl">{title}</h1>
      {text && <p className="mt-2 max-w-prose text-lg text-focus-muted">{text}</p>}

      {daily.items.length > 0 && (
        <ol className="mt-6 flex flex-col gap-1 sm:flex-row sm:gap-0">
          {daily.items.map((item, i) => (
            <Stop key={item.id} item={item} first={i === 0} last={i === daily.items.length - 1} picked={picked?.id === item.id} onPick={() => setPickedId(item.id)} />
          ))}
        </ol>
      )}

      {picked ? (
        <div className="mt-6">
          <h2 className="text-2xl sm:text-3xl">{picked.name}</h2>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-focus-muted">
            {picked.difficulty && <Difficulty value={picked.difficulty} />}
            {picked.topics.length > 0 && <span>{picked.topics.map(topicLabel).join(", ")}</span>}
            {picked.reason && <span>{picked.reason}</span>}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            {picked.role === "cards" ? (
              <Button variant="mark" size="lg" onClick={onCards}>Start card round</Button>
            ) : (
              <>
                <a
                  href={picked.url!} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "mark", size: "lg" })}
                  onClick={() => setOpened((ids) => [...ids, picked.id])}
                >
                  {waiting ? "Open again" : "Start on LeetCode"} <ExternalLink aria-hidden />
                </a>
                <Button variant="panel" size="lg" disabled={busy} onClick={() => act({ action: "swap", itemId: picked.id })}>Swap for another</Button>
              </>
            )}
          </div>
          {!quest.hasHistory && picked.role !== "cards" && (
            <p className="mt-4 max-w-prose text-focus-muted">
              Your solves arrive through the Chrome extension. <a href={EXTENSION_URL} className="font-semibold text-focus-foreground underline underline-offset-4">Download it</a> and sign in from its icon before you start.
            </p>
          )}
          {waiting && (
            <p role="status" className="mt-4 text-focus-muted">
              Waiting for your accepted solution. The extension sends it here, and this page checks every 20 seconds.
            </p>
          )}
        </div>
      ) : daily.finishedAt ? (
        <div className="mt-6"><Button variant="mark" size="lg" onClick={onMore}>Find one more problem</Button></div>
      ) : (
        <p className="mt-6 text-lg">There’s nothing left to suggest. Pick any problem from the list below.</p>
      )}

      <fieldset disabled={busy} className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-focus-line pt-4">
        <legend className="sr-only">Time for today</legend>
        <span aria-hidden className="text-focus-muted">Time for today</span>
        <span className="flex gap-1">
          {LENGTHS.map((m) => (
            <button
              key={m} type="button" aria-pressed={profile.minutes === m}
              onClick={() => profile.minutes !== m && act({ action: "settings", minutes: m })}
              className={cn("h-10 cursor-pointer rounded-lg px-2 font-semibold whitespace-nowrap tabular-nums sm:px-3 hover:bg-focus-foreground/15 disabled:opacity-60", profile.minutes === m && "bg-focus-foreground text-focus hover:bg-focus-foreground")}
            >
              {m} min
            </button>
          ))}
        </span>
      </fieldset>
    </section>
  );
}

function Stop({ item, first, last, picked, onPick }: { item: QuestItemView; first: boolean; last: boolean; picked: boolean; onPick: () => void }) {
  const done = !!item.finishedAt;
  const line = "absolute bg-focus-line max-sm:left-[1.1875rem] max-sm:w-0.5 sm:top-[1.1875rem] sm:h-0.5";
  return (
    <li className="relative sm:min-w-0 sm:flex-1">
      {!first && <span aria-hidden className={cn(line, "max-sm:top-0 max-sm:h-3 sm:left-0 sm:w-3")} />}
      {!last && <span aria-hidden className={cn(line, "max-sm:top-8 max-sm:-bottom-1 sm:left-8 sm:right-0")} />}
      <button
        type="button" disabled={done} aria-current={picked ? "step" : undefined} onClick={onPick}
        className="relative flex w-full gap-3 rounded-lg p-2 text-left enabled:cursor-pointer enabled:hover:bg-focus-foreground/10 sm:flex-col sm:gap-2"
      >
        <span aria-hidden className={cn(
          "z-10 flex size-6 shrink-0 items-center justify-center rounded-full border-2 bg-focus transition-colors duration-500",
          done ? "border-mark bg-mark text-mark-foreground" : picked ? "border-mark" : "border-focus-line",
        )}>
          {done ? <Check className="size-4" strokeWidth={3.5} /> : picked && <span className="size-2.5 rounded-full bg-mark" />}
        </span>
        <span className="min-w-0 pr-2">
          <span className="block text-sm text-focus-muted">{done ? "Done" : ROLE[item.role]}</span>
          <span className={cn("block leading-snug", picked && "font-bold", done && "text-focus-muted")}>{item.name}</span>
        </span>
      </button>
    </li>
  );
}
