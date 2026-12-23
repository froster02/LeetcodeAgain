import { Check } from "lucide-react";
import { cn } from "@/lib/utils";
import { daysBetween, reviewStops, shortDate, type ReviewItem } from "@/lib/review-view";

// Stops sit at equal steps, so days 1 and 3 don't run into each other. The
// three-stop rail has a week of room after day 21. A problem that has waited
// longer keeps its marker at the end, with the true day in the label.
function railFor(stops: number[]) {
  const marks = [0, ...stops];
  if (stops.length < 4) marks.push(stops[stops.length - 1] + 7);
  return (d: number) => {
    const i = marks.findIndex((m) => m >= d);
    if (i < 0) return 1;
    if (i === 0) return 0;
    return (i - 1 + (d - marks[i - 1]) / (marks[i] - marks[i - 1])) / (marks.length - 1);
  };
}

// First solve to the last review for one problem, drawn from its stored dates.
export function ReviewTrack({ item }: { item: ReviewItem }) {
  const today = daysBetween(item.firstSolvedAt);
  const stops = reviewStops(item);
  const rail = railFor(stops.map((s) => s.day));
  const at = (d: number) => `${rail(d) * 100}%`;
  const crowded = stops.length > 3;
  const reached = item.stage ? stops[item.stage - 1].day : 0;
  const edge = rail(today) < 0.15 ? "left" : rail(today) > 0.82 ? "right" : "middle";
  const text = (s: (typeof stops)[number]) =>
    s.state === "done" ? "Done" : s.state === "next" ? `Due ${shortDate(s.date!)}` : shortDate(s.date!);

  return (
    <div className="pt-9">
      <div aria-hidden className="relative mx-2.5 h-5">
        <div className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 bg-focus-line" />
        <div
          className="absolute left-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-focus-foreground transition-[width] duration-700"
          style={{ width: at(reached) }}
        />
        {!item.mastered && (
          <div className="absolute -top-8 bottom-0 transition-[left] duration-700" style={{ left: at(today) }}>
            <span className={cn(
              "absolute top-0 rounded-sm bg-mark px-2 py-0.5 text-sm font-bold whitespace-nowrap text-mark-foreground",
              edge === "left" ? "-left-2.5" : edge === "right" ? "-right-2.5" : "-translate-x-1/2",
            )}>
              Today, day {today}
            </span>
            <span className="absolute top-5 bottom-0 -left-0.5 w-1 bg-mark" />
          </div>
        )}
        {[{ day: 0, state: "done" as const }, ...stops].map((s) => (
          <span
            key={s.day}
            className={cn(
              "absolute top-0 flex size-5 -translate-x-1/2 items-center justify-center rounded-full border-2 border-focus-foreground",
              s.state === "done" ? "bg-focus-foreground text-focus" : "bg-focus",
              s.state === "later" && "border-focus-line",
            )}
            style={{ left: at(s.day) }}
          >
            {s.state === "done" && <Check className="size-3.5" strokeWidth={3.5} />}
            {s.state === "next" && <span className="size-2 rounded-full bg-focus-foreground" />}
          </span>
        ))}
      </div>
      <ol className="relative mt-2 h-11 text-sm leading-snug" aria-label="Review dates">
        <li className={cn("absolute left-0", crowded && "max-sm:hidden")}>
          <span className="block font-bold">Solved</span>
          <span className="text-focus-muted">{shortDate(item.firstSolvedAt)}</span>
        </li>
        {stops.map((s) => (
          <li
            key={s.day}
            className={cn("absolute text-center", crowded && s === stops.at(-1) ? "-translate-x-[calc(100%-0.625rem)] text-right" : "-translate-x-1/2")}
            style={{ left: `calc(0.625rem + (100% - 1.25rem) * ${rail(s.day)})` }}
          >
            <span className="block font-bold whitespace-nowrap"><span className={cn(crowded && "max-sm:sr-only")}>Day </span>{s.day}</span>
            <span className={cn("whitespace-nowrap", crowded && s.state !== "next" && "max-sm:sr-only", s.state === "next" ? "font-bold" : "text-focus-muted")}>{text(s)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
