import { NextResponse } from "next/server";
import { z } from "zod";
import { browse } from "@/lib/quest/service";
import { rateLimitResponse } from "@/lib/rate-limit";
import { getUserIdFromRequest } from "@/lib/request-auth";

const querySchema = z.object({
  topic: z.string().max(30).optional(),
  level: z.enum(["Easy", "Medium", "Hard"]).optional(),
  status: z.enum(["new", "solved", "all"]).default("all"),
  q: z.string().max(100).optional(),
  random: z.literal("1").optional(),
});

export async function GET(request: Request) {
  const limit = rateLimitResponse(request, 120, 60 * 1000);
  if (!limit.success && limit.response) return limit.response;
  const userId = await getUserIdFromRequest(request);
  if (!userId || userId === "expired") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const params = Object.fromEntries([...new URL(request.url).searchParams].filter(([, v]) => v));
  const parsed = querySchema.safeParse(params);
  if (!parsed.success) return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  try {
    return NextResponse.json(await browse(userId, { ...parsed.data, random: parsed.data.random === "1" }));
  } catch (error) {
    console.error("Quest problems error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
