"use client";

import { useState, type KeyboardEvent } from "react";
import { HistoryTable } from "@/components/HistoryTable";
import { Navbar, type NavUser } from "@/components/Navbar";
import { OverviewPanel } from "@/components/OverviewPanel";
import { QuestPanel } from "@/components/quest/QuestPanel";
import { ReviewsPanel } from "@/components/ReviewsPanel";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "quest", label: "Quest" },
  { key: "reviews", label: "Reviews" },
  { key: "overview", label: "Overview" },
  { key: "history", label: "History" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export function Dashboard({ user }: { user: NavUser }) {
  const [tab, setTab] = useState<TabKey>("quest");
  const [visited, setVisited] = useState<Set<TabKey>>(new Set(["quest", "reviews"]));
  const [dueCount, setDueCount] = useState(0);

  const selectTab = (key: TabKey) => {
    setTab(key);
    setVisited((prev) => (prev.has(key) ? prev : new Set(prev).add(key)));
  };

  const onKeyDown = (e: KeyboardEvent) => {
    const i = TABS.findIndex((t) => t.key === tab);
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: TABS.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const key = TABS[(next + TABS.length) % TABS.length].key;
    selectTab(key);
    document.getElementById(`tab-${key}`)?.focus();
  };

  // Panels stay mounted once visited so switching tabs doesn't re-fetch or
  // reset them. They are only toggled with `hidden`.
  const panel = (key: TabKey) => ({
    id: `panel-${key}`,
    role: "tabpanel",
    "aria-labelledby": `tab-${key}`,
    hidden: tab !== key,
  });

  return (
    <>
      <Navbar user={user} />
      <div className="border-b">
        <div className="page">
          <div role="tablist" aria-label="Dashboard" onKeyDown={onKeyDown} className="-mx-3 flex">
            {TABS.map((t) => (
              <button
                key={t.key}
                id={`tab-${t.key}`}
                type="button"
                role="tab"
                aria-selected={tab === t.key}
                aria-controls={`panel-${t.key}`}
                tabIndex={tab === t.key ? 0 : -1}
                onClick={() => selectTab(t.key)}
                className={cn(
                  "group relative flex h-12 cursor-pointer items-center gap-2 px-3 font-semibold -outline-offset-2 hover:text-foreground",
                  tab === t.key ? "text-foreground after:absolute after:inset-x-3 after:bottom-0 after:h-1 after:bg-primary" : "text-muted-foreground",
                )}
              >
                {t.label}
                {t.key === "reviews" && dueCount > 0 && (
                  <span className="rounded-sm bg-mark px-1.5 text-sm font-bold text-mark-foreground tabular-nums">
                    {dueCount}<span className="sr-only"> due</span>
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>
      </div>
      <main className="page pt-10 pb-24">
        <div {...panel("quest")}><QuestPanel /></div>
        <div {...panel("reviews")}><ReviewsPanel onDue={setDueCount} /></div>
        <div {...panel("overview")}>
          {visited.has("overview") && <OverviewPanel dueCount={dueCount} onGoToReviews={() => selectTab("reviews")} />}
        </div>
        <div {...panel("history")}>{visited.has("history") && <HistoryTable />}</div>
      </main>
    </>
  );
}
