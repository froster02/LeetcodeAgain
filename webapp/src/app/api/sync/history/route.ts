import { attemptId } from "@/lib/schedule";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recalculateUserStats } from "@/lib/stats";
import { recalculateReviewsFromHistory } from "@/lib/reviews";
import { commitManyToGitHub } from "@/lib/github-sync";
import { rateLimitResponse } from "@/lib/rate-limit";
import { getUserIdFromRequest } from "@/lib/request-auth";
import { z } from "zod";

const syncItemSchema = z.object({
  submissionId: z.string().regex(/^\d{1,30}$/).optional(),
  problemId: z.string().min(1),
  problemName: z.string().min(1),
  titleSlug: z.string().min(1),
  difficulty: z.enum(["Easy", "Medium", "Hard"]),
  language: z.string().optional().default("Unknown"),
  status: z
    .enum([
      "Accepted",
      "Wrong Answer",
      "Time Limit Exceeded",
      "Memory Limit Exceeded",
      "Runtime Error",
      "Compile Error",
      "Output Limit Exceeded",
      "Pending",
      "Rejected",
    ])
    .optional()
    .default("Accepted"),
  code: z.string().max(100_000).optional(),
  lcNote: z.string().max(2000).optional(),
  url: z.string().url().optional(),
  submittedAt: z.string().datetime().optional(),
});

const syncBodySchema = z.object({
  submissions: z.array(syncItemSchema).max(1000),
});

export async function POST(request: Request) {
  const limit = rateLimitResponse(request, 60, 60 * 1000);
  if (!limit.success && limit.response) return limit.response;

  const userId = await getUserIdFromRequest(request);
  if (userId === "expired") {
    return NextResponse.json({ error: "api_key_expired" }, { status: 401 });
  }
  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = syncBodySchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid sync data", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const items = parsed.data.submissions.filter(
      (item) =>
        item.problemId !== "9999" &&
        !item.problemName.includes("SRS Test") &&
        !item.titleSlug.startsWith("srs-")
    );

    if (items.length === 0) {
      return NextResponse.json({ success: true, created: 0, skipped: 0 });
    }

    // Older clients stored random row IDs. Match these by exact attempt
    // second, slug and verdict when importing historical records.
    const legacy = await prisma.submission.findMany({
      where: { userId, titleSlug: { in: items.map(i => i.titleSlug) }, id: { startsWith: "c" , not: { startsWith: userId + "-" } } },
      select: { titleSlug: true, submittedAt: true, status: true },
    });
    const keys = new Set(legacy.map(r => [r.titleSlug, r.status, Math.floor(+r.submittedAt / 1000)].join(":")));
    const toCreate = await prisma.submission.createManyAndReturn({
        data: items.filter(i => !i.submittedAt || !keys.has([i.titleSlug, i.status, Math.floor(Date.parse(i.submittedAt) / 1000)].join(":"))).map((item) => ({
          id: attemptId(userId, item),
          userId,
          problemId: item.problemId,
          problemName: item.problemName,
          titleSlug: item.titleSlug,
          difficulty: item.difficulty,
          language: item.language,
          status: item.status,
          code: item.code ?? null,
          url: item.url ?? `https://leetcode.com/problems/${item.titleSlug}/`,
          submittedAt: item.submittedAt ? new Date(item.submittedAt) : new Date(),
        })),
        skipDuplicates: true,
      });

    await recalculateReviewsFromHistory(userId, [...new Set(items.map(i => i.titleSlug))]);
    await recalculateUserStats(userId);

    // Attach imported LeetCode notes to the matching review rows. Uses all
    // synced items (not just newly created) so a re-sync refreshes notes.
    // Never touches `note` (dashboard note) or `owner` (manual tag).
    const withNotes = items.filter((item) => item.lcNote?.trim());
    for (let i = 0; i < withNotes.length; i += 10) {
      await Promise.all(
        withNotes.slice(i, i + 10).map((item) =>
          prisma.problemReview.updateMany({
            where: { userId, titleSlug: item.titleSlug },
            data: { lcNote: item.lcNote!.trim() },
          })
        )
      );
    }

    // Commit newly-synced accepted solutions to the user's GitHub repo.
    // Fire-and-forget: repo sync must never fail the sync response.
    const toCommit = toCreate
      .filter((item) => item.status === "Accepted" && item.code)
      .map((item) => ({
        problemName: item.problemName,
        titleSlug: item.titleSlug,
        difficulty: item.difficulty,
        language: item.language,
        runtime: null,
        memory: null,
        code: item.code ?? null,
        url: item.url ?? `https://leetcode.com/problems/${item.titleSlug}/`,
        submittedAt: item.submittedAt ? new Date(item.submittedAt) : new Date(),
      }));
    if (toCommit.length > 0) {
      commitManyToGitHub(userId, toCommit).catch(console.error);
    }

    return NextResponse.json({
      success: true,
      created: toCreate.length,
      skipped: items.length - toCreate.length,
    });
  } catch (error) {
    console.error("Sync error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
