"use client";

import { day } from "@/lib/schedule";
import { useEffect, useState } from "react";
import { ReviewQueue } from "@/components/ReviewQueue";
import { ReviewScheduleTable, type ReviewItem } from "@/components/ReviewScheduleTable";
import { StagePipeline } from "@/components/StagePipeline";

type OwnerFilter = "all" | "me" | "friend";


export function ReviewsPanel({ onDue }: { onDue: (count: number) => void }) {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<OwnerFilter>("me");

  useEffect(() => {
    let active = true;
    let pending = false;
    const refresh = async () => {
      if (pending) return;
      pending = true;
      try {
        const res = await fetch("/api/reviews");
        if (!res.ok) throw new Error();
        const { reviews } = await res.json();
        if (active) {
          setReviews(reviews);
          setError(null);
        }
      } catch {
        if (active) setError("Couldn’t refresh the schedule. Check your connection and try again.");
      } finally {
        pending = false;
        if (active) setLoading(false);
      }
    };
    void refresh();
    window.addEventListener("focus", refresh);
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    return () => {
      active = false;
      window.removeEventListener("focus", refresh);
      window.clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    onDue(reviews.filter(r => r.owner !== "friend" && !r.mastered && r.nextReviewAt && day(r.nextReviewAt) <= day()).length);
  }, [reviews, onDue]);

  if (loading) {
    return <p className="text-sm text-muted-foreground">Loading...</p>;
  }

  if (error) {
    return <p className="text-sm text-red-500">{error}</p>;
  }


  const filtered =
    filter === "all" || !reviews.some(r => r.owner === "friend") ? reviews : reviews.filter((r) => (r.owner ?? "me") === filter);

  const pipelineItems = filtered.map((r) => ({ stage: r.mastered ? 3 : r.stage }));

  const handleNoteSaved = (id: string, note: string | null) => {
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, note } : r)));
  };

  const handleOwnerChanged = (id: string, owner: "me" | "friend") => {
    setReviews((prev) => prev.map((r) => (r.id === id ? { ...r, owner } : r)));
  };

  const counts = {
    all: reviews.length,
    me: reviews.filter((r) => (r.owner ?? "me") === "me").length,
    friend: reviews.filter((r) => r.owner === "friend").length,
  };

  const chips: { key: OwnerFilter; label: string }[] = [
    { key: "all", label: `All (${counts.all})` },
    { key: "me", label: `Mine (${counts.me})` },
    { key: "friend", label: `Friend (${counts.friend})` },
  ];

  const completed = filtered.filter(r => r.stage > 0 && day(r.lastSolvedAt) === day()).length;
  const remaining = filtered.filter(r => !r.mastered && r.nextReviewAt && day(r.nextReviewAt) <= day()).length;
  const goal = Math.min(3, completed + remaining);

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-primary/25 bg-primary/5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">{remaining ? "Start with the oldest review" : filtered.length ? "You’re caught up" : "Start your first review cycle"}</h2>
          {goal > 0 && <span className="text-sm font-medium">{completed} done today · Goal {goal}</span>}
        </div>
        {goal > 0 && <progress aria-label="Daily review goal" className="mt-3 h-2 w-full accent-primary" max={goal} value={Math.min(goal, completed)} />}
        <p className="mt-2 text-sm text-muted-foreground">
          {filtered.length ? "Try from memory first. An accepted submission on or after the due date counts automatically." :
            "Sign in through the Chrome extension, then submit a solution on LeetCode or sync your history."}
        </p>
      </section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Review on days 7, 14 and 21 from your first solve · India time
        </p>
        {counts.friend > 0 && <div
          role="group"
          aria-label="Filter reviews by owner"
          className="flex gap-1 rounded-lg border p-1"
        >
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={filter === c.key}
              onClick={() => setFilter(c.key)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === c.key
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ReviewQueue reviews={filtered} />
        <StagePipeline problems={pipelineItems} />
      </div>
      <ReviewScheduleTable
        reviews={filtered}
        onNoteSaved={handleNoteSaved}
        onOwnerChanged={handleOwnerChanged}
      />
    </div>
  );
}
