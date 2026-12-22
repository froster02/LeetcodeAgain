"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadError, Loading } from "@/components/Notice";
import { SubmissionsTable, type Submission } from "@/components/SubmissionsTable";
import { plural, type ReviewItem } from "@/lib/review-view";
import { useApi } from "@/lib/use-api";

interface Page {
  submissions: Submission[];
  pagination: { page: number; limit: number; total: number; pages: number };
}

export function HistoryTable() {
  const [page, setPage] = useState(1);
  const top = useRef<HTMLElement>(null);
  const { data, error, loading, retry } = useApi<Page>(`/api/submissions?page=${page}&limit=20`);
  // Notes are an extra. The table works without them.
  const reviews = useApi<{ reviews: ReviewItem[] }>("/api/reviews");
  const notes: Record<string, string> = {};
  for (const r of reviews.data?.reviews ?? []) {
    const note = r.lcNote || r.note;
    if (note) notes[r.titleSlug] = note;
  }

  const go = (next: number) => {
    setPage(next);
    top.current?.scrollIntoView({ block: "start" });
  };
  const pages = data?.pagination.pages ?? 0;

  return (
    <section ref={top} aria-labelledby="history-heading" className="scroll-mt-24">
      <h1 id="history-heading" className="text-4xl sm:text-5xl">History</h1>
      {!!data?.pagination.total && <p className="mt-2 text-lg text-muted-foreground">{plural(data.pagination.total, "attempt")}, newest first.</p>}
      <div className="mt-6">
        {error ? <LoadError error={error} what="your history" onRetry={retry} /> : !data ? <Loading>Loading your history…</Loading> : (
          <div aria-busy={loading} className={loading ? "opacity-60" : undefined}>
            <SubmissionsTable submissions={data.submissions} notes={notes} />
            {pages > 1 && (
              <nav aria-label="History pages" className="mt-6 flex items-center gap-4">
                <Button variant="outline" onClick={() => go(page - 1)} disabled={loading || page <= 1}><ChevronLeft aria-hidden /> Previous</Button>
                <span className="tabular-nums" aria-live="polite">Page {page} of {pages}</span>
                <Button variant="outline" onClick={() => go(page + 1)} disabled={loading || page >= pages}>Next <ChevronRight aria-hidden /></Button>
              </nav>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
