import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { recalculateReviewsFromHistory } from "@/lib/reviews";
import { day } from "@/lib/schedule";

export async function GET() {
  const userId = (await auth())?.user?.id;
  if (!userId) return new Response(null, { status: 401 });
  const where = { userId };
  const [reviews, profile, xp, runs, achievements, practice] = await Promise.all([
    prisma.problemReview.findMany({ where }), prisma.questProfile.findUnique({ where }), prisma.xpEvent.findMany({ where }),
    prisma.questRun.findMany({ where, include: { items: true } }), prisma.achievement.findMany({ where }), prisma.practiceResult.findMany({ where }),
  ]);
  // Stream code in batches so large histories don't need to fit in memory.
  const stream = new ReadableStream({
    async start(controller) {
      const encoder = new TextEncoder();
      const write = (chunk: string) => controller.enqueue(encoder.encode(chunk));
      write('{"reviews":' + JSON.stringify(reviews) + ',"quest":' + JSON.stringify({ profile, xp, runs, achievements, practice }) + ',"submissions":[');
      let cursor: string | undefined;
      for (;;) {
        const rows = await prisma.submission.findMany({
          where: { userId }, orderBy: { id: "asc" }, take: 50,
          ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        });
        for (const row of rows) {
          write((cursor ? "," : "") + JSON.stringify(row));
          cursor = row.id;
        }
        if (rows.length < 50) break;
      }
      write("]}");
      controller.close();
    },
  });
  return new Response(stream, { headers: {
    "Content-Type": "application/json",
    "Content-Disposition": 'attachment; filename="leetcodeagain-' + day() + '.json"',
    "Cache-Control": "private, no-store",
  } });
}

export async function POST(request: Request) {
  const userId = (await auth())?.user?.id;
  if (!userId || request.headers.get("x-rebuild") !== "reviews") {
    return new Response(null, { status: 403 });
  }
  await recalculateReviewsFromHistory(userId);
  return Response.json({ success: true });
}
