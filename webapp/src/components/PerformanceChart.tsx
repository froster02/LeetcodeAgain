"use client";

import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { tick, tooltipStyle } from "@/components/ActivityCharts";
import { LoadError, Loading } from "@/components/Notice";
import { shortDate } from "@/lib/review-view";
import { useApi } from "@/lib/use-api";

interface Point {
  problemName: string;
  runtime: number | null;
  memory: number | null;
  submittedAt: string;
}

// Runtime and memory have different units, so each gets its own chart.
function Trend({ points, field, unit, title }: { points: Point[]; field: "runtime" | "memory"; unit: string; title: string }) {
  const values = points.map((p) => p[field]).filter((v): v is number => v !== null);
  if (!values.length) return null;
  return (
    <div>
      <h3 className="font-semibold">{title}</h3>
      <div className="mt-2" role="img" aria-label={`${title} for the last ${values.length} accepted solutions, from ${Math.min(...values)} to ${Math.max(...values)} ${unit}.`}>
        <ResponsiveContainer width="100%" height={200}>
          <LineChart data={points.map((p, i) => ({ ...p, i }))} syncId="performance" margin={{ top: 8, right: 8, bottom: 0, left: -16 }} accessibilityLayer={false}>
            <CartesianGrid vertical={false} stroke="var(--border)" />
            <XAxis dataKey="i" tickFormatter={(i: number) => (points[i] ? shortDate(points[i].submittedAt) : "")} tick={tick} tickLine={false} axisLine={{ stroke: "var(--input)" }} minTickGap={40} />
            <YAxis tick={tick} tickLine={false} axisLine={false} />
            <Tooltip
              {...tooltipStyle}
              cursor={{ stroke: "var(--input)" }}
              labelFormatter={(i) => { const p = points[Number(i)]; return p ? `${p.problemName}, ${shortDate(p.submittedAt)}` : ""; }}
              formatter={(value) => [`${value} ${unit}`, title]}
            />
            <Line type="linear" dataKey={field} stroke="var(--primary)" strokeWidth={2} dot={false} activeDot={{ r: 5 }} connectNulls isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function PerformanceChart() {
  const { data, error, loading, retry } = useApi<{ trends: Point[] }>("/api/analytics/performance?limit=50");
  const points = [...(data?.trends ?? [])].reverse();
  return (
    <section aria-labelledby="performance-heading">
      <h2 id="performance-heading" className="text-2xl">Runtime and memory</h2>
      <p className="mt-1 text-muted-foreground">Your last 50 accepted solutions, oldest first.</p>
      <div className="mt-4">
        {error ? <LoadError error={error} what="runtime and memory" onRetry={retry} /> : loading ? <Loading className="h-56">Loading runtime and memory…</Loading>
          : points.length === 0 ? <p className="text-muted-foreground">Accepted solutions with a runtime appear here.</p> : (
            <div className="grid gap-x-12 gap-y-8 lg:grid-cols-2">
              <Trend points={points} field="runtime" unit="ms" title="Runtime (ms)" />
              <Trend points={points} field="memory" unit="MB" title="Memory (MB)" />
            </div>
          )}
      </div>
    </section>
  );
}
