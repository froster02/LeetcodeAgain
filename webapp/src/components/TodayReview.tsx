"use client";

import { useRef, useState, type KeyboardEvent } from "react";
import { Check, ExternalLink } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Difficulty } from "@/components/Difficulty";
import { NoteEditor } from "@/components/NoteEditor";
import { EXTENSION_URL } from "@/lib/links";
import { ReviewTrack } from "@/components/ReviewTrack";
import { QUEST_DAYS, scheduleDays } from "@/lib/schedule";
import { cn } from "@/lib/utils";
import {
  afterSolving, DAILY_GOAL, dayList, daysLate, dueReviews, finishedToday, plural, shortDate, type ReviewItem,
} from "@/lib/review-view";

interface Props {
  reviews: ReviewItem[];
  checkedAt: Date | null;
  checking: boolean;
  onCheck: () => void;
  onNoteSaved: (id: string, note: string | null) => void;
}

const lateText = (r: ReviewItem) => {
  const late = daysLate(r);
  return late ? `${plural(late, "day")} late` : "Due today";
};

function Goal({ done, goal }: { done: number; goal: number }) {
  return (
    <div className="flex items-center gap-3">
      <span className="font-semibold">{done} of {goal} done today</span>
      <span aria-hidden className="flex gap-1.5">
        {Array.from({ length: goal }, (_, i) => (
          <span
            key={i}
            className={cn(
              "flex size-8 items-center justify-center rounded-md border-2 border-input",
              i < done && "border-mark-foreground bg-mark text-mark-foreground",
            )}
          >
            {i < done && <Check className="size-5" strokeWidth={3} />}
          </span>
        ))}
      </span>
    </div>
  );
}

export function TodayReview({ reviews, checkedAt, checking, onCheck, onNoteSaved }: Props) {
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [later, setLater] = useState<string[]>([]);
  const [expanded, setExpanded] = useState(false);
  const [opened, setOpened] = useState<string[]>([]);
  const list = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLElement>(null);

  const due = dueReviews(reviews, later);
  const done = finishedToday(reviews);
  const late = due.filter((r) => daysLate(r) > 0).length;
  const shown = expanded ? due : due.slice(0, DAILY_GOAL);
  const goal = Math.min(DAILY_GOAL, due.length + done.length);
  const goalMet = goal > 0 && done.length >= goal;

  // A problem finished while it is open stays open, so its track can move on.
  const rows = [...shown, ...done];
  const picked = rows.find((r) => r.id === pickedId) ?? rows[0] ?? null;

  const pick = (id: string) => {
    setPickedId(id);
    // On a phone the panel can be off screen, so bring it into view.
    requestAnimationFrame(() => panel.current?.scrollIntoView({ block: "nearest" }));
  };

  const moveFocus = (e: KeyboardEvent) => {
    const step = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    const buttons = [...(list.current?.querySelectorAll<HTMLButtonElement>("[data-row]") ?? [])];
    const from = buttons.indexOf(e.target as HTMLButtonElement);
    const next = buttons[from + step];
    // Arrow keys inside the panel, such as in the note box, keep their normal job.
    if (from < 0 || !next) return;
    e.preventDefault();
    next.focus();
    setPickedId(next.dataset.row!);
  };

  const summary = due.length
    ? `${plural(due.length, "problem")} due${late ? `, ${late} of them late` : ""}. ${
        goalMet ? "You’ve met today’s goal, so the rest can wait." : "Start with the oldest."}`
    : null;
  const upcoming = reviews
    .filter((r) => !r.mastered && r.nextReviewAt)
    .sort((a, b) => Date.parse(a.nextReviewAt!) - Date.parse(b.nextReviewAt!))[0];

  const row = (r: ReviewItem) => {
    const isDone = done.includes(r);
    const active = picked?.id === r.id;
    return (
      <li key={r.id}>
        <button
          type="button"
          data-row={r.id}
          aria-current={active || undefined}
          onClick={() => pick(r.id)}
          className={cn(
            "flex w-full cursor-pointer items-center justify-between gap-4 px-3 py-3.5 text-left hover:bg-muted",
            active && "bg-muted shadow-[inset_4px_0_0_var(--primary)]",
          )}
        >
          <span className="min-w-0">
            <span className={cn("block text-lg leading-snug font-semibold", isDone && "text-muted-foreground line-through")}>
              {r.problemName}
            </span>
            <Difficulty value={r.difficulty} className="mt-0.5 text-muted-foreground" />
          </span>
          {isDone ? (
            <span className="flex shrink-0 items-center gap-1 font-semibold"><Check aria-hidden className="size-4" /> Done</span>
          ) : (
            <span className={cn("shrink-0 font-semibold", daysLate(r) > 0 && "text-late")}>
              {opened.includes(r.id) ? "In progress" : lateText(r)}
            </span>
          )}
        </button>
      </li>
    );
  };

  return (
    <section aria-labelledby="today-heading">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <h1 id="today-heading" className="text-4xl sm:text-5xl">Today’s review</h1>
          {summary && <p className="mt-2 text-lg text-muted-foreground">{summary}</p>}
        </div>
        {goal > 0 && <Goal done={Math.min(done.length, goal)} goal={goal} />}
      </div>

      {rows.length === 0 && (
        <div className="focus-panel rounded-xl p-6 sm:p-8">
          <h2 className="text-2xl">{reviews.length ? "Nothing is due today" : "Solve your first problem"}</h2>
          <p className="mt-2 max-w-prose text-lg text-focus-muted">
            {upcoming
              ? `Next up is ${upcoming.problemName} on ${shortDate(upcoming.nextReviewAt!)}.`
              : reviews.length
                ? "Every problem here is mastered. Solve a new one on LeetCode to start another cycle."
                : `Connect the Chrome extension, then get a solution accepted on LeetCode. It comes back here after ${dayList(QUEST_DAYS)} days.`}
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            {!reviews.length && <a className={buttonVariants({ variant: "mark" })} href={EXTENSION_URL}>Download extension</a>}
            <a className={buttonVariants({ variant: reviews.length ? "mark" : "panel" })} href="https://leetcode.com/problemset/" target="_blank" rel="noopener noreferrer">
              Open LeetCode <ExternalLink aria-hidden />
            </a>
          </div>
        </div>
      )}

      {rows.length > 0 && (
        <div
          ref={list}
          onKeyDown={moveFocus}
          className="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:grid-rows-[auto_1fr]"
        >
          <div>
            {shown.length > 0 && <ul className="divide-y border-y">{shown.map(row)}</ul>}
            {due.length > DAILY_GOAL && (
              <Button variant="ghost" className="mt-2 px-3 text-primary" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
                {expanded ? `Show only ${DAILY_GOAL}` : `Show all ${due.length} due`}
              </Button>
            )}
          </div>

          {picked && (
            <ProblemPanel
              key={picked.id}
              ref={panel}
              item={picked}
              finished={done.includes(picked)}
              waiting={opened.includes(picked.id)}
              checkedAt={checkedAt}
              checking={checking}
              onCheck={onCheck}
              onOpen={() => setOpened((ids) => (ids.includes(picked.id) ? ids : [...ids, picked.id]))}
              onNoteSaved={onNoteSaved}
              onSwap={!expanded && due.length > DAILY_GOAL ? () => {
                const next = due[DAILY_GOAL];
                setLater((ids) => [...ids.filter((id) => id !== picked.id), picked.id]);
                setPickedId(next.id);
              } : undefined}
              onNext={shown.length ? () => setPickedId(shown[0].id) : undefined}
            />
          )}

          {done.length > 0 && (
            <div className="lg:col-start-1">
              <h2 className="px-3 pb-2 text-base">Finished today</h2>
              <ul className="divide-y border-y">{done.map(row)}</ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

interface PanelProps extends Pick<Props, "checkedAt" | "checking" | "onCheck" | "onNoteSaved"> {
  ref: React.Ref<HTMLElement>;
  item: ReviewItem;
  finished: boolean;
  waiting: boolean;
  onOpen: () => void;
  onSwap?: () => void;
  onNext?: () => void;
}

function ProblemPanel({ ref, item, finished, waiting, checkedAt, checking, onCheck, onOpen, onNoteSaved, onSwap, onNext }: PanelProps) {
  const [showNotes, setShowNotes] = useState(false);
  const [editing, setEditing] = useState(false);
  const hasNotes = Boolean(item.note || item.lcNote);
  const outcome = finished ? null : afterSolving(item);
  const days = scheduleDays(item.firstSolvedAt);

  return (
    <article ref={ref} aria-labelledby="problem-heading" className="focus-panel scroll-mt-20 rounded-xl p-5 sm:p-8 lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
      <h2 id="problem-heading" className="text-2xl sm:text-3xl">{item.problemName}</h2>
      <p className="mt-2 flex flex-wrap gap-x-4 text-focus-muted">
        <Difficulty value={item.difficulty} />
        <span>
          {item.mastered ? "All reviews done" : finished ? `Review ${item.stage} of ${days.length} done` : `Review ${item.stage + 1} of ${days.length}, ${lateText(item).toLowerCase()}`}
        </span>
      </p>

      <ReviewTrack item={item} />

      <p aria-live="polite" className="mt-5 text-lg">
        {finished
          ? item.mastered
            ? `Mastered. You finished its reviews for days ${dayList(days)}, so it won’t come back.`
            : `Nice work. This one comes back on ${shortDate(item.nextReviewAt!)}.`
          : outcome?.mastered
            ? "Try it from memory. Solve it today and it’s mastered."
            : outcome?.nextReviewAt && `Try it from memory. Solve it today and it comes back on ${shortDate(outcome.nextReviewAt)}.`}
      </p>

      <div className="mt-5 flex flex-wrap gap-3">
        {finished ? (
          onNext && <Button variant="mark" size="lg" onClick={onNext}>Next problem</Button>
        ) : (
          <a
            href={item.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onOpen}
            className={buttonVariants({ variant: "mark", size: "lg" })}
          >
            {waiting ? "Open again" : "Solve on LeetCode"} <ExternalLink aria-hidden />
          </a>
        )}
        {!editing && (
          <Button
            variant="panel"
            size="lg"
            data-note-button
            aria-expanded={hasNotes ? showNotes : undefined}
            onClick={() => (hasNotes ? setShowNotes(!showNotes) : setEditing(true))}
          >
            {!hasNotes ? "Add a note" : showNotes ? "Hide my notes" : "Show my notes"}
          </Button>
        )}
        {!finished && onSwap && <Button variant="panel" size="lg" onClick={onSwap}>Swap for another</Button>}
      </div>

      {(editing || (showNotes && hasNotes)) && (
        <div className="sheet mt-4 rounded-lg p-4">
          {editing ? (
            <NoteEditor item={item} onSaved={onNoteSaved} onClose={() => { setEditing(false); setShowNotes(true); }} />
          ) : (
            <>
              {item.note && <p className="break-words whitespace-pre-wrap">{item.note}</p>}
              {item.lcNote && (
                <p className={cn("break-words whitespace-pre-wrap", item.note && "mt-3 border-t pt-3")}>
                  <span className="block text-sm font-semibold text-muted-foreground">From LeetCode</span>
                  {item.lcNote}
                </p>
              )}
              <Button size="sm" variant="outline" className="mt-3" onClick={() => setEditing(true)}>
                {item.note ? "Edit note" : "Add a note"}
              </Button>
            </>
          )}
        </div>
      )}

      {waiting && !finished && (
        <div className="mt-5 border-t border-focus-line pt-4">
          <p role="status" className="font-semibold">Waiting for your accepted solution</p>
          <p className="mt-1 text-focus-muted">
            The extension sends it here by itself. Wrong answers don’t change your schedule.
            {checkedAt && ` Last checked at ${checkedAt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`}
          </p>
          <Button variant="panel" className="mt-3" onClick={onCheck} disabled={checking}>{checking ? "Checking…" : "Check now"}</Button>
        </div>
      )}
    </article>
  );
}
