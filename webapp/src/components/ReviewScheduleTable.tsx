"use client";

import { useState } from "react";
import { Check, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Difficulty } from "@/components/Difficulty";
import { NoteEditor } from "@/components/NoteEditor";
import { cn } from "@/lib/utils";
import { CLASSIC_DAYS, QUEST_DAYS, scheduleDays } from "@/lib/schedule";
import { dayList, daysLate, plural, reviewStops, shortDate, type ReviewItem } from "@/lib/review-view";

const PAGE = 20;

interface Props {
  reviews: ReviewItem[];
  onNoteSaved: (id: string, note: string | null) => void;
  onOwnerChanged: (id: string, owner: "me" | "friend") => void;
}

const filtersFor = (days: number[]) => [
  { key: "all", label: "All", match: () => true },
  ...days.map((d) => ({
    key: String(d),
    label: `Day ${d} next`,
    match: (r: ReviewItem) => !r.mastered && scheduleDays(r.firstSolvedAt)[r.stage] === d,
  })),
  { key: "mastered", label: "Mastered", match: (r: ReviewItem) => r.mastered },
];

export function ReviewScheduleTable({ reviews, onNoteSaved, onOwnerChanged }: Props) {
  const [filter, setFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [ownerSavingId, setOwnerSavingId] = useState<string | null>(null);

  const setOwner = async (r: ReviewItem, owner: "me" | "friend") => {
    if (r.owner === owner || ownerSavingId) return;
    setOwnerSavingId(r.id);
    try {
      const res = await fetch(`/api/reviews/${r.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ owner }),
      });
      if (!res.ok) throw new Error();
      onOwnerChanged(r.id, owner);
      toast.success(owner === "me" ? "Marked as yours" : "Marked as friend’s");
    } catch {
      toast.error("Couldn’t change the owner. Try again.");
    } finally {
      setOwnerSavingId(null);
    }
  };

  const showOwner = reviews.some((r) => r.owner === "friend");
  // Only the review days these problems use, so old and new schedules share a table.
  const plans = [CLASSIC_DAYS, QUEST_DAYS].filter((p) => reviews.some((r) => scheduleDays(r.firstSolvedAt) === p));
  const days = [...new Set(plans.flat())].sort((a, b) => a - b);
  const filters = filtersFor(days);
  const active = filters.find((f) => f.key === filter) ?? filters[0];
  const needle = query.trim().toLowerCase();
  const matches = reviews.filter((r) => active.match(r) && r.problemName.toLowerCase().includes(needle));
  const visible = matches.slice(0, limit);

  return (
    <section aria-labelledby="schedule-heading">
      <h2 id="schedule-heading" className="text-3xl">Full schedule</h2>
      <p className="mt-2 max-w-prose text-muted-foreground">
        Reviews fall {dayList(plans[0])} days after your first accepted solution.{" "}
        {plans.length > 1 && `Problems you solved more recently come back after ${dayList(QUEST_DAYS)} days. `}Dates use India time.
      </p>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div role="group" aria-label="Filter by next review" className="flex flex-wrap gap-1">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={active.key === f.key}
              onClick={() => { setFilter(f.key); setLimit(PAGE); }}
              className={cn(
                "h-10 cursor-pointer rounded-lg px-3 font-semibold hover:bg-muted",
                active.key === f.key && "bg-primary text-primary-foreground hover:bg-primary",
              )}
            >
              {f.label} <span className="font-normal tabular-nums">{reviews.filter(f.match).length}</span>
            </button>
          ))}
        </div>
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Search problems</span>
          <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setLimit(PAGE); }}
            placeholder="Search problems"
            className="h-10 w-full rounded-lg border border-input bg-card pr-3 pl-9 placeholder:text-muted-foreground"
          />
        </label>
      </div>

      {visible.length === 0 ? (
        <p className="mt-6 border-y py-6">
          {needle ? `No problem matches “${query.trim()}” here.` : "No problems at this step yet."}
        </p>
      ) : (
        // Explicit roles keep the table readable to assistive tech when the
        // rows switch to a stacked grid on small screens.
        <table role="table" className="mt-5 block w-full text-left lg:table">
          <thead role="rowgroup" className="sr-only lg:not-sr-only lg:table-header-group">
            <tr role="row" className="border-b-2 border-foreground">
              <th role="columnheader" className="py-2.5 pr-4 font-semibold">Problem</th>
              {days.map((d) => <th role="columnheader" key={d} className="py-2.5 pr-4 font-semibold whitespace-nowrap">Day {d}</th>)}
              {showOwner && <th role="columnheader" className="py-2.5 pr-4 font-semibold">Owner</th>}
              <th role="columnheader" className="w-[30%] py-2.5 font-semibold">Note</th>
            </tr>
          </thead>
          <tbody role="rowgroup" className="block border-t lg:table-row-group lg:border-0">
            {visible.map((r) => {
              const late = r.mastered ? 0 : daysLate(r);
              return (
                <tr role="row" key={r.id} className="grid grid-cols-3 gap-x-4 gap-y-3 border-b py-4 lg:table-row lg:py-0">
                  <td role="cell" className="col-span-3 lg:py-3.5 lg:pr-6 lg:align-top">
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-input underline-offset-4 hover:decoration-2 hover:decoration-primary">
                      {r.problemName}
                    </a>
                    <span className="mt-0.5 flex flex-wrap gap-x-3 text-muted-foreground">
                      <Difficulty value={r.difficulty} />
                      {r.mastered && <span>Mastered</span>}
                    </span>
                  </td>
                  {days.map((d) => reviewStops(r).find((s) => s.day === d) ?? d).map((s) => typeof s === "number" ? (
                    <td role="cell" key={s} className="hidden text-muted-foreground lg:table-cell lg:py-3.5 lg:pr-4 lg:align-top"><span className="sr-only">Not on this schedule</span></td>
                  ) : (
                    <td role="cell" key={s.day} className="lg:py-3.5 lg:pr-4 lg:align-top">
                      <span aria-hidden className="block text-sm text-muted-foreground lg:hidden">Day {s.day}</span>
                      {s.state === "done" ? (
                        <span className="inline-flex items-center gap-1 text-muted-foreground"><Check aria-hidden className="size-4" /> Done</span>
                      ) : (
                        <span className={cn("block whitespace-nowrap tabular-nums", s.state === "next" ? "font-semibold" : "text-muted-foreground", s.state === "next" && late > 0 && "text-late")}>
                          {shortDate(s.date!)}
                          {s.state === "next" && late > 0 && <span className="block text-sm">{plural(late, "day")} late</span>}
                        </span>
                      )}
                    </td>
                  ))}
                  {showOwner && (
                    <td role="cell" className="col-span-3 lg:py-3 lg:pr-4 lg:align-top">
                      <div role="group" aria-label={`Owner of ${r.problemName}`} className="flex w-fit rounded-lg border border-input p-0.5">
                        {(["me", "friend"] as const).map((o) => (
                          <button
                            key={o}
                            type="button"
                            aria-pressed={r.owner === o}
                            disabled={ownerSavingId === r.id}
                            onClick={() => setOwner(r, o)}
                            className={cn("h-8 cursor-pointer rounded-md px-2.5 text-sm font-semibold hover:bg-muted", r.owner === o && "bg-primary text-primary-foreground hover:bg-primary")}
                          >
                            {o === "me" ? "Mine" : "Friend"}
                          </button>
                        ))}
                      </div>
                    </td>
                  )}
                  <td role="cell" className="col-span-3 min-w-0 lg:py-3 lg:align-top">
                    {editingId === r.id ? (
                      <NoteEditor item={r} onSaved={onNoteSaved} onClose={() => setEditingId(null)} />
                    ) : (
                      <div className="space-y-1">
                        {r.note && <p className="break-words">{r.note}</p>}
                        {r.lcNote && <p className="line-clamp-3 break-words text-muted-foreground" title={r.lcNote}>From LeetCode: {r.lcNote}</p>}
                        <Button data-note-button size="sm" variant="ghost" className="-ml-3 text-primary" onClick={() => setEditingId(r.id)}>
                          {r.note ? "Edit note" : "Add note"}<span className="sr-only"> for {r.problemName}</span>
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {matches.length > limit && (
        <Button variant="outline" className="mt-5" onClick={() => setLimit(limit + PAGE)}>
          Show {Math.min(PAGE, matches.length - limit)} more of {matches.length - limit}
        </Button>
      )}
    </section>
  );
}
