import { prisma } from "@/lib/prisma";

import { applyAccepted, type ReviewState } from "./schedule";

// Replays the user's full Accepted history chronologically and upserts the
// final state per problem. Deterministic and idempotent — used after bulk
// history sync where items can arrive in any order.
export async function recalculateReviewsFromHistory(userId: string, slugs?: string[]): Promise<void> {
  const accepted = await prisma.submission.findMany({
    where: {
      userId,
      status: "Accepted",
      titleSlug: slugs ? { in: slugs } : undefined,
      NOT: [
        { problemId: "9999" },
        { problemName: { contains: "SRS Test", mode: "insensitive" as const } },
        { titleSlug: { startsWith: "srs-", mode: "insensitive" as const } },
      ],
    },
    orderBy: { submittedAt: "asc" },
    select: {
      problemId: true,
      problemName: true,
      titleSlug: true,
      difficulty: true,
      url: true,
      submittedAt: true,
    },
  });

  const states = new Map<string, { state: ReviewState; sub: (typeof accepted)[0] }>();
  for (const sub of accepted) {
    const entry = states.get(sub.titleSlug);
    const next = applyAccepted(entry?.state ?? null, sub.submittedAt);
    if (next) states.set(sub.titleSlug, { state: next, sub: entry?.sub ?? sub });
  }

  for (const [titleSlug, { state, sub }] of states) {
    await prisma.problemReview.upsert({
      where: { userId_titleSlug: { userId, titleSlug } },
      update: {
        stage: state.stage,
        mastered: state.mastered,
        firstSolvedAt: state.firstSolvedAt,
        lastSolvedAt: state.lastSolvedAt,
        nextReviewAt: state.nextReviewAt,
      },
      create: {
        userId,
        titleSlug,
        problemId: sub.problemId,
        problemName: sub.problemName,
        difficulty: sub.difficulty,
        url: sub.url,
        stage: state.stage,
        mastered: state.mastered,
        firstSolvedAt: state.firstSolvedAt,
        lastSolvedAt: state.lastSolvedAt,
        nextReviewAt: state.nextReviewAt,
      },
    });
  }
}
