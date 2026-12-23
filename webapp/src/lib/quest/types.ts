export type Level = "Easy" | "Medium" | "Hard";
export type Minutes = 5 | 15 | 30 | 60;
export type Confidence = "confident" | "revise" | "struggling";
export type Role = "revise" | "familiar" | "easy" | "medium" | "hard" | "cards";
export type PracticeMode = "warmup" | "cards" | "pattern" | "debug";

export interface QuestItemView {
  id: string;
  slug: string;
  role: Role;
  name: string;
  url: string | null;
  difficulty: Level | null;
  topics: string[];
  reason: string | null;
  finishedAt: string | null;
}

export interface RunView {
  id: string;
  startedAt: string;
  deadline: string | null;
  finishedAt: string | null;
  items: QuestItemView[];
}

export interface TopicView {
  key: string;
  label: string;
  score: number;
  easy: number;
  medium: number;
  hard: number;
  reviewsDone: number;
  reviewsDue: number;
  struggling: number;
}

export interface Measure { key: string; label: string; value: number; target: number; hint: string }

export interface AchievementView {
  key: string;
  name: string;
  text: string;
  title: string;
  value: number;
  target: number;
  unlockedAt: string | null;
  isNew: boolean;
}

export interface MockReview { clarify: number; approach: number; code: number; test: number; notes: string }

export interface QuestState {
  today: string;
  profile: { minutes: Minutes; language: "java" | "cpp"; sound: boolean; title: string | null };
  xp: { total: number; today: number; level: string; from: number; next: number | null; nextLevel: string | null };
  activity: { counts: Record<string, number>; week: number; streak: number; best: number; weekStreak: number; total: number };
  comeback: { step: 1 | 2 | 3; away: number } | null;
  daily: RunView;
  debrief: { slug: string; name: string; askHints: boolean; xp: number }[];
  boss: { endsOn: string; daysLeft: number; run: RunView | null };
  mock: RunView | null;
  lastMock: { name: string; review: MockReview } | null;
  topics: TopicView[];
  focus: string[];
  upcoming: { slug: string; name: string; url: string; difficulty: Level; on: string; marked: boolean }[];
  readiness: { score: number; measures: Measure[] };
  achievements: AchievementView[];
  practisedToday: PracticeMode[];
  hasHistory: boolean;
}
