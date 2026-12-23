const DAY = 86400000;

// Problems first solved on or after this day follow the longer schedule.
// Older ones keep the original one, so their dates never move. Set it to the
// release day and leave it alone after that: replays depend on it.
export const QUEST_START = "2026-12-23";
export const CLASSIC_DAYS: readonly number[] = [7, 14, 21];
export const QUEST_DAYS: readonly number[] = [1, 3, 7, 14, 30];

export function scheduleDays(firstSolvedAt: Date | string) {
  return day(firstSolvedAt) < QUEST_START ? CLASSIC_DAYS : QUEST_DAYS;
}

// The least time between review `stage` and the one before it. A late classic
// review can catch up the next day. The longer schedule keeps its spacing.
export function minimumGap(days: readonly number[], stage: number) {
  return days === CLASSIC_DAYS ? 1 : days[stage] - (days[stage - 1] ?? 0);
}

export function day(value: Date | string = new Date()) {
  return new Date(new Date(value).getTime() + 330 * 60000).toISOString().slice(0, 10);
}

export function endOfToday() {
  return new Date(day() + "T23:59:59.999+05:30");
}

export interface ReviewState {
  stage: number;
  mastered: boolean;
  firstSolvedAt: Date;
  lastSolvedAt: Date;
  nextReviewAt: Date | null;
}

// Use calendar days in India.
export function applyAccepted(state: ReviewState | null, submittedAt: Date): ReviewState | null {
  if (state && (!state.nextReviewAt || day(submittedAt) < day(state.nextReviewAt))) return null;
  const firstSolvedAt = state?.firstSolvedAt ?? submittedAt;
  const stage = state ? state.stage + 1 : 0;
  const days = scheduleDays(firstSolvedAt);
  const mastered = stage === days.length;
  return {
    firstSolvedAt, stage, mastered, lastSolvedAt: submittedAt,
    nextReviewAt: mastered ? null : new Date(Math.max(
      firstSolvedAt.getTime() + days[stage] * DAY,
      submittedAt.getTime() + minimumGap(days, stage) * DAY
    )),
  };
}

export function attemptId(userId: string, item: {
  submissionId?: string; titleSlug: string; status: string; submittedAt?: string;
}) {
  if (item.submissionId) return userId + "-lc-" + item.submissionId;
  if (item.submittedAt) return [userId, item.titleSlug, item.status, Date.parse(item.submittedAt)].join(":");
}
