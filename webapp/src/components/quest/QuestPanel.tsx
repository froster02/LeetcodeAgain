"use client";

import { useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LoadError, Loading } from "@/components/Notice";
import { Achievements } from "./Achievements";
import { BossBattle } from "./BossBattle";
import { playNotes, SOUNDS } from "./celebrate";
import { DailyQuest } from "./DailyQuest";
import { Debrief } from "./Debrief";
import { LevelBar } from "./LevelBar";
import { MockInterview } from "./MockInterview";
import { PracticeRound } from "./PracticeRound";
import { ProblemFinder } from "./ProblemFinder";
import { Readiness, Upcoming, Weeks } from "./Progress";
import { QuickPractice, type View } from "./QuickPractice";
import { TopicMastery } from "./TopicMastery";
import { useQuest } from "./useQuest";

export function QuestPanel() {
  const { quest, error, busy, act, refresh } = useQuest();
  const [view, setView] = useState<View | null>(null);
  const [topic, setTopic] = useState("");

  const problem = error && <LoadError error={error} what="your quest" onRetry={refresh} />;
  if (!quest) return problem || <Loading>Loading your quest…</Loading>;

  const find = (key?: string) => {
    if (key !== undefined) setTopic(key);
    const section = document.getElementById("find");
    section?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    section?.focus({ preventScroll: true });
  };
  const open = (next: View) => (next === "roulette" ? find("") : setView(next));
  const close = () => setView(null);

  if (view === "mock") return <>{problem}<MockInterview quest={quest} busy={busy} act={act} onClose={close} /></>;
  if (view && view !== "roulette") return <>{problem}<PracticeRound key={view} mode={view} quest={quest} busy={busy} act={act} onClose={close} /></>;

  const { sound } = quest.profile;
  return (
    <div className="space-y-14">
      <div className="space-y-6">
        {problem}
        <LevelBar quest={quest} />
        {quest.debrief[0] && <Debrief key={quest.debrief[0].slug} item={quest.debrief[0]} busy={busy} act={act} />}
        <DailyQuest quest={quest} busy={busy} act={act} onCards={() => setView("warmup")} onMore={() => find()} />
      </div>
      <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2">
        <BossBattle boss={quest.boss} busy={busy} act={act} />
        <QuickPractice quest={quest} onOpen={open} />
      </div>
      <TopicMastery quest={quest} onTopic={find} />
      <ProblemFinder topic={topic} onTopic={setTopic} stamp={quest.xp.total} />
      <div className="grid gap-x-12 gap-y-14 lg:grid-cols-2">
        <Upcoming quest={quest} />
        <Weeks quest={quest} />
      </div>
      <Readiness quest={quest} />
      <Achievements quest={quest} busy={busy} act={act} />
      <Button
        variant="outline" aria-pressed={sound} disabled={busy}
        onClick={async () => { if (!sound) playNotes(SOUNDS.xp); await act({ action: "settings", sound: !sound }); }}
      >
        {sound ? <Volume2 aria-hidden /> : <VolumeX aria-hidden />} Sound effects {sound ? "on" : "off"}
      </Button>
    </div>
  );
}
