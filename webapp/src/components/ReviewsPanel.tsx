"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { LoadError, Loading } from "@/components/Notice";
import { ReviewScheduleTable } from "@/components/ReviewScheduleTable";
import { TodayReview } from "@/components/TodayReview";
import { cn } from "@/lib/utils";
import { isDue, type ReviewItem } from "@/lib/review-view";
import { getJson, toApiError, type ApiError } from "@/lib/use-api";

type OwnerFilter = "all" | "me" | "friend";

export function ReviewsPanel({ onDue }: { onDue: (count: number) => void }) {
  const [reviews, setReviews] = useState<ReviewItem[] | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [filter, setFilter] = useState<OwnerFilter>("me");
  const [checkedAt, setCheckedAt] = useState<Date | null>(null);
  const [checking, setChecking] = useState(false);
  const pending = useRef(false);

  const refresh = useCallback(async () => {
    if (pending.current) return;
    pending.current = true;
    try {
      const { reviews } = await getJson<{ reviews: ReviewItem[] }>("/api/reviews");
      setReviews(reviews);
      setError(null);
      setCheckedAt(new Date());
    } catch (e) {
      setError(toApiError(e));
    } finally {
      pending.current = false;
    }
  }, []);

  useEffect(() => {
    const first = window.setTimeout(refresh);
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, 30000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  useEffect(() => {
    if (reviews) onDue(reviews.filter((r) => r.owner !== "friend" && isDue(r)).length);
  }, [reviews, onDue]);

  const check = async () => {
    setChecking(true);
    await refresh();
    setChecking(false);
  };

  const patch = (id: string, change: Partial<ReviewItem>) =>
    setReviews((prev) => prev?.map((r) => (r.id === id ? { ...r, ...change } : r)) ?? null);

  // A failed background check keeps the schedule already on screen.
  const problem = error && <LoadError error={error} what="your schedule" onRetry={check} />;
  if (!reviews) return problem || <Loading>Loading your reviews…</Loading>;

  const mine = reviews.filter((r) => r.owner !== "friend");
  const friends = reviews.filter((r) => r.owner === "friend");
  const visible = !friends.length || filter === "all" ? reviews : filter === "me" ? mine : friends;
  const owners: { key: OwnerFilter; label: string; count: number }[] = [
    { key: "me", label: "Mine", count: mine.length },
    { key: "friend", label: "Friend’s", count: friends.length },
    { key: "all", label: "Everyone’s", count: reviews.length },
  ];

  return (
    <div className="space-y-16">
      <div>
        {problem && <div className="mb-6">{problem}</div>}
        {friends.length > 0 && (
          <div role="group" aria-label="Whose problems to show" className="mb-6 flex flex-wrap gap-1">
            {owners.map((o) => (
              <button
                key={o.key}
                type="button"
                aria-pressed={filter === o.key}
                onClick={() => setFilter(o.key)}
                className={cn(
                  "h-10 cursor-pointer rounded-lg px-3 font-semibold hover:bg-muted",
                  filter === o.key && "bg-primary text-primary-foreground hover:bg-primary",
                )}
              >
                {o.label} <span className="font-normal tabular-nums">{o.count}</span>
              </button>
            ))}
          </div>
        )}
        <TodayReview
          reviews={visible}
          checkedAt={checkedAt}
          checking={checking}
          onCheck={check}
          onNoteSaved={(id, note) => patch(id, { note })}
        />
      </div>
      {visible.length > 0 && (
        <ReviewScheduleTable
          reviews={visible}
          onNoteSaved={(id, note) => patch(id, { note })}
          onOwnerChanged={(id, owner) => patch(id, { owner })}
        />
      )}
    </div>
  );
}
