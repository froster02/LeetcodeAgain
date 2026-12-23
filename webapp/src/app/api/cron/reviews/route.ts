import { prisma } from "@/lib/prisma";
import { day, endOfToday, scheduleDays } from "@/lib/schedule";

export async function GET(request: Request) {
  const { CRON_SECRET, RESEND_API_KEY, REMINDER_FROM, REMINDER_TO, REMINDER_USER_ID } = process.env;
  if (!CRON_SECRET || request.headers.get("authorization") !== "Bearer " + CRON_SECRET) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!RESEND_API_KEY || !REMINDER_FROM || !REMINDER_TO || !REMINDER_USER_ID) {
    return Response.json({ error: "Missing reminder settings" }, { status: 503 });
  }
  const user = await prisma.user.findUnique({
    where: { id: REMINDER_USER_ID }, select: { id: true },
  });
  if (!user) return Response.json({ error: "Account not found" }, { status: 404 });
  const due = await prisma.problemReview.findMany({
    where: { userId: user.id, owner: "me", mastered: false, nextReviewAt: { lte: endOfToday() } },
    orderBy: [{ nextReviewAt: "asc" }, { titleSlug: "asc" }],
    select: { problemName: true, titleSlug: true, stage: true, firstSolvedAt: true },
  });
  if (!due.length) return Response.json({ sent: false, count: 0 });
  const dashboard = new URL("/dashboard", process.env.NEXTAUTH_URL || process.env.AUTH_URL ||
    "https://leetcodeagain.vercel.app");
  const text = [
    "Start with the oldest review. Try it from memory before opening your notes.",
    ...due.slice(0, 3).map(r => "Day " + scheduleDays(r.firstSolvedAt)[r.stage] + " · " + r.problemName +
      "\nhttps://leetcode.com/problems/" + encodeURIComponent(r.titleSlug) + "/"),
    "All reviews · " + dashboard,
  ].join("\n\n");
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + RESEND_API_KEY,
      "Content-Type": "application/json",
      "Idempotency-Key": "reviews-" + user.id + "-" + day(),
    },
    body: JSON.stringify({
      from: REMINDER_FROM, to: [REMINDER_TO], text,
      subject: due.length + " LeetCode review" + (due.length === 1 ? "" : "s") + " due",
    }),
  });
  console.info("Daily review email", { date: day(), due: due.length, status: response.status });
  return Response.json({ sent: response.ok, count: due.length }, { status: response.ok ? 200 : 502 });
}
