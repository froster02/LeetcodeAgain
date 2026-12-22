"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { LoadError, Loading } from "@/components/Notice";
import { plural } from "@/lib/review-view";
import { useApi } from "@/lib/use-api";

export const tick = { fontSize: 13, fill: "var(--muted-foreground)" };
export const tooltipStyle = {
  contentStyle: { background: "var(--popover)", border: "1px solid var(--input)", borderRadius: 8, color: "var(--popover-foreground)" },
  itemStyle: { color: "var(--popover-foreground)" },
  isAnimationActive: false,
};

interface Month { month: string; count: number }

const monthName = (key: string, long = false) =>
  new Date(`${key}-15T00:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC", month: long ? "long" : "short", year: long ? "numeric" : undefined });

// The API leaves out empty months. Put them back so gaps are visible.
function fillMonths(rows: Month[]): Month[] {
  if (!rows.length) return [];
  const counts = new Map(rows.map((r) => [r.month, r.count]));
  const filled: Month[] = [];
  const cursor = new Date(`${rows[0].month}-15T00:00:00Z`);
  const last = rows[rows.length - 1].month;
  for (;;) {
    const month = cursor.toISOString().slice(0, 7);
    filled.push({ month, count: counts.get(month) ?? 0 });
    if (month >= last) return filled;
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }
}

export function AcceptedByMonth() {
  const { data, error, loading, retry } = useApi<{ monthly: Month[] }>("/api/analytics/monthly");
  const months = fillMonths(data?.monthly ?? []);
  return (
    <section aria-labelledby="months-heading">
      <h2 id="months-heading" className="text-2xl">Accepted by month</h2>
      <div className="mt-4">
        {error ? <LoadError error={error} what="monthly activity" onRetry={retry} /> : loading ? <Loading className="h-56">Loading monthly activity…</Loading>
          : months.length === 0 ? <p className="text-muted-foreground">Your first accepted solution starts this chart.</p> : (
            <div role="img" aria-label={`Accepted solutions by month. ${months.slice(-12).map((m) => `${monthName(m.month, true)}: ${m.count}`).join(", ")}.`}>
              <ResponsiveContainer width="100%" height={224}>
                <BarChart data={months} margin={{ top: 8, right: 0, bottom: 0, left: -24 }} accessibilityLayer={false}>
                  <CartesianGrid vertical={false} stroke="var(--border)" />
                  <XAxis dataKey="month" tickFormatter={(m: string) => monthName(m)} tick={tick} tickLine={false} axisLine={{ stroke: "var(--input)" }} />
                  <YAxis allowDecimals={false} tick={tick} tickLine={false} axisLine={false} />
                  <Tooltip {...tooltipStyle} cursor={{ fill: "var(--muted)" }} labelFormatter={(m) => monthName(String(m), true)} />
                  <Bar dataKey="count" name="Accepted" fill="var(--primary)" radius={[4, 4, 0, 0]} maxBarSize={40} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
      </div>
    </section>
  );
}

export function Languages() {
  const { data, error, loading, retry } = useApi<{ languages: { language: string; count: number }[] }>("/api/analytics/languages");
  const rows = data?.languages ?? [];
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <section aria-labelledby="languages-heading">
      <h2 id="languages-heading" className="text-2xl">Languages</h2>
      <div className="mt-4">
        {error ? <LoadError error={error} what="languages" onRetry={retry} /> : loading ? <Loading className="h-56">Loading languages…</Loading>
          : rows.length === 0 ? <p className="text-muted-foreground">Languages appear after your first accepted solution.</p> : (
            <ul className="space-y-4">
              {rows.map((r) => (
                <li key={r.language}>
                  <div className="flex justify-between gap-4">
                    <span className="font-semibold">{r.language}</span>
                    <span className="text-muted-foreground">{plural(r.count, "accepted solution")}</span>
                  </div>
                  <div aria-hidden className="mt-1.5 h-3">
                    <div className="h-full rounded-r-sm bg-primary" style={{ width: `${(r.count / max) * 100}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
      </div>
    </section>
  );
}
