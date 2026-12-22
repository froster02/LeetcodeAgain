export const DAYS = [7, 14, 21] as const;
const DAY = 86400000;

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

// Use calendar days in India. Late reviews can catch up one stage per day.
export function applyAccepted(state: ReviewState | null, submittedAt: Date): ReviewState | null {
  if (state && (!state.nextReviewAt || day(submittedAt) < day(state.nextReviewAt))) return null;
  const firstSolvedAt = state?.firstSolvedAt ?? submittedAt;
  const stage = state ? state.stage + 1 : 0;
  const mastered = stage === DAYS.length;
  return {
    firstSolvedAt, stage, mastered, lastSolvedAt: submittedAt,
    nextReviewAt: mastered ? null : new Date(Math.max(
      firstSolvedAt.getTime() + DAYS[stage] * DAY,
      submittedAt.getTime() + DAY
    )),
  };
}

export function attemptId(userId: string, item: {
  submissionId?: string; titleSlug: string; status: string; submittedAt?: string;
}) {
  if (item.submissionId) return userId + "-lc-" + item.submissionId;
  if (item.submittedAt) return [userId, item.titleSlug, item.status, Date.parse(item.submittedAt)].join(":");
}
