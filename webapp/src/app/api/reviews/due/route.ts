import { endOfToday } from "@/lib/schedule";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getUserIdFromRequest } from "@/lib/request-auth";
import { rateLimitResponse } from "@/lib/rate-limit";

export async function GET(request: Request) {
  const limit = rateLimitResponse(request, 120, 60 * 1000);
  if (!limit.success && limit.response) return limit.response;

  const userId = await getUserIdFromRequest(request);
  if (!userId || userId === "expired") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const due = await prisma.problemReview.findMany({
      where: { userId, owner: "me", mastered: false, nextReviewAt: { lte: endOfToday() } },
      orderBy: { nextReviewAt: "asc" },
      select: {
        titleSlug: true,
        problemName: true,
        difficulty: true,
        url: true,
        stage: true,
        nextReviewAt: true,
      },
    });

    return NextResponse.json({ count: due.length, due });
  } catch (error) {
    console.error("Get due reviews error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
