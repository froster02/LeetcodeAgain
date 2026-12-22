"use client";

import { useState } from "react";
import { LoadError, Loading } from "@/components/Notice";
import { calendarWeeks, type DayCell } from "@/lib/calendar";
import { plural } from "@/lib/review-view";
import { useApi } from "@/lib/use-api";

const scrollToToday = (el: HTMLDivElement | null) => { if (el) el.scrollLeft = el.scrollWidth; };
const longDate = (date: string) =>
  new Date(date).toLocaleDateString("en-US", { timeZone: "UTC", month: "short", day: "numeric", year: "numeric" });

export function CalendarHeatmap() {
  const { data, error, loading, retry } = useApi<{ heatmap: Record<string, number> }>("/api/analytics/heatmap");
  const [hover, setHover] = useState<DayCell | null>(null);
  const weeks = calendarWeeks(data?.heatmap ?? {});
  const active = weeks.flatMap((w) => w.days).filter((d): d is DayCell => !!d && d.count > 0);
  const total = active.reduce((sum, d) => sum + d.count, 0);
  const summary = `${plural(total, "attempt")} on ${plural(active.length, "day")} in the last 12 months`;

  return (
    <section aria-labelledby="activity-heading">
      <h2 id="activity-heading" className="text-2xl">Activity</h2>
      {error ? <div className="mt-4"><LoadError error={error} what="activity" onRetry={retry} /></div> : loading ? <Loading className="mt-4 h-44">Loading activity…</Loading> : (
        <>
          <p className="mt-1 text-muted-foreground">
            {hover ? `${longDate(hover.date)}: ${plural(hover.count, "attempt")}` : `${summary}.`}
          </p>
          <div className="mt-4 flex gap-2">
            <div aria-hidden className="grid shrink-0 grid-rows-7 gap-[3px] pt-5 text-xs leading-[14px] text-muted-foreground">
              {["Mon", "", "Wed", "", "Fri", "", "Sun"].map((d, i) => <span key={i} className="h-3.5">{d}</span>)}
            </div>
            <div ref={scrollToToday} tabIndex={0} role="img" aria-label={summary} className="flex gap-[3px] overflow-x-auto pb-2" onMouseLeave={() => setHover(null)}>
              {weeks.map((week, wi) => (
                <div key={wi} className="w-3.5 shrink-0">
                  <span className="block h-5 text-xs whitespace-nowrap text-muted-foreground">{week.label}</span>
                  <div className="grid gap-[3px]">
                    {week.days.map((d, i) => d ? (
                      <span key={d.date} className="size-3.5 rounded-[3px]" style={{ background: `var(--heat-${d.level})` }} onMouseEnter={() => setHover(d)} />
                    ) : <span key={i} className="size-3.5" />)}
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div aria-hidden className="mt-2 flex items-center gap-1 text-sm text-muted-foreground">
            <span className="mr-1">Fewer</span>
            {[0, 1, 2, 3, 4].map((l) => <span key={l} className="size-3.5 rounded-[3px]" style={{ background: `var(--heat-${l})` }} />)}
            <span className="ml-1">More</span>
          </div>
        </>
      )}
    </section>
  );
}
