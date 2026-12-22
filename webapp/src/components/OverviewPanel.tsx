"use client";

import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { AcceptedByMonth, Languages } from "@/components/ActivityCharts";
import { CalendarHeatmap } from "@/components/CalendarHeatmap";
import { LoadError, Loading } from "@/components/Notice";
import { PerformanceChart } from "@/components/PerformanceChart";
import { SubmissionsTable, type Submission } from "@/components/SubmissionsTable";
import { plural } from "@/lib/review-view";
import { useApi } from "@/lib/use-api";

interface StatsResponse {
  stats: {
    totalSolved: number;
    easySolved: number;
    mediumSolved: number;
    hardSolved: number;
    currentStreak: number;
    longestStreak: number;
    acceptanceRate: number;
  };
  totalSubmissions: number;
  acceptedSubmissions: number;
}

function Figure({ label, value, detail }: { label: string; value: ReactNode; detail: string }) {
  return (
    <div>
      <dt className="font-semibold">{label}</dt>
      <dd className="mt-1 text-4xl font-bold tracking-tight">{value}</dd>
      <dd className="mt-1 text-muted-foreground">{detail}</dd>
    </div>
  );
}

function DifficultySplit({ stats }: { stats: StatsResponse["stats"] }) {
  const parts = [
    { label: "Easy", count: stats.easySolved, fill: "var(--heat-2)" },
    { label: "Medium", count: stats.mediumSolved, fill: "var(--heat-3)" },
    { label: "Hard", count: stats.hardSolved, fill: "var(--heat-4)" },
  ];
  const total = parts.reduce((sum, p) => sum + p.count, 0);
  if (!total) return null;
  return (
    <div className="mt-8">
      <div aria-hidden className="flex h-3 gap-0.5 overflow-hidden rounded-sm">
        {parts.map((p) => p.count > 0 && <span key={p.label} style={{ flexGrow: p.count, background: p.fill }} />)}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-8 gap-y-1">
        {parts.map((p) => (
          <li key={p.label} className="flex items-center gap-2">
            <span aria-hidden className="size-3 rounded-sm" style={{ background: p.fill }} />
            {p.label} <strong className="tabular-nums">{p.count}</strong>
            <span className="text-muted-foreground tabular-nums">{Math.round((p.count / total) * 100)}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function OverviewPanel({ dueCount, onGoToReviews }: { dueCount: number; onGoToReviews: () => void }) {
  const { data, error, loading, retry } = useApi<StatsResponse>("/api/stats");
  const recent = useApi<{ submissions: Submission[] }>("/api/submissions?limit=10");

  return (
    <div className="space-y-14">
      <section>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h1 className="text-4xl sm:text-5xl">Overview</h1>
          {dueCount > 0 && <Button onClick={onGoToReviews}>Review {plural(dueCount, "due problem")}</Button>}
        </div>
        <div className="mt-8">
          {error ? <LoadError error={error} what="your totals" onRetry={retry} /> : loading || !data ? <Loading>Loading your totals…</Loading> : (
            <>
              <dl className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
                <Figure label="Problems solved" value={data.stats.totalSolved} detail={`${plural(data.acceptedSubmissions, "accepted solution")}`} />
                <Figure label="Current streak" value={plural(data.stats.currentStreak, "day")} detail={`Longest streak ${plural(data.stats.longestStreak, "day")}`} />
                <Figure label="Acceptance rate" value={`${data.stats.acceptanceRate}%`} detail={`${data.acceptedSubmissions} of ${plural(data.totalSubmissions, "attempt")}`} />
              </dl>
              <DifficultySplit stats={data.stats} />
            </>
          )}
        </div>
      </section>

      <CalendarHeatmap />

      <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2">
        <AcceptedByMonth />
        <Languages />
      </div>

      <PerformanceChart />

      <section aria-labelledby="recent-heading">
        <h2 id="recent-heading" className="text-2xl">Recent attempts</h2>
        <div className="mt-4">
          {recent.error ? <LoadError error={recent.error} what="recent attempts" onRetry={recent.retry} />
            : recent.loading || !recent.data ? <Loading>Loading recent attempts…</Loading>
            : <SubmissionsTable submissions={recent.data.submissions} />}
        </div>
      </section>
    </div>
  );
}
