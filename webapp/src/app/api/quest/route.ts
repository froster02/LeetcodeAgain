import { NextResponse } from "next/server";
import { z } from "zod";
import {
  answerHints, endMock, getQuest, markSeen, QuestError, saveRound, saveSettings, setConfidence, startBoss, startMock, swapItem,
} from "@/lib/quest/service";
import { rateLimitResponse } from "@/lib/rate-limit";
import { getUserIdFromRequest } from "@/lib/request-auth";

const slug = z.string().min(1).max(200);
const rating = z.number().int().min(1).max(5);
const actionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("settings"),
    minutes: z.union([z.literal(5), z.literal(15), z.literal(30), z.literal(60)]).optional(),
    language: z.enum(["java", "cpp"]).optional(),
    sound: z.boolean().optional(),
    title: z.string().max(50).nullable().optional(),
  }),
  z.object({ action: z.literal("swap"), itemId: z.string().max(50) }),
  z.object({ action: z.literal("confidence"), slug, confidence: z.enum(["confident", "revise", "struggling"]).nullable() }),
  z.object({ action: z.literal("hints"), slug, used: z.boolean() }),
  z.object({ action: z.literal("boss"), minutes: z.union([z.literal(60), z.literal(90), z.literal(120)]).nullable() }),
  z.object({ action: z.literal("mock"), level: z.enum(["Medium", "Hard"]) }),
  z.object({
    action: z.literal("endMock"), id: z.string().max(50),
    review: z.object({ clarify: rating, approach: rating, code: rating, test: rating, notes: z.string().max(1000) }).nullable(),
  }),
  z.object({ action: z.literal("seen") }),
  z.object({
    action: z.literal("round"), mode: z.enum(["warmup", "cards", "pattern", "debug"]),
    results: z.array(z.object({ card: z.string().max(30), correct: z.boolean() })).min(1).max(20),
  }),
]);

async function run(userId: string, body: z.infer<typeof actionSchema>) {
  switch (body.action) {
    case "settings": return saveSettings(userId, { minutes: body.minutes, language: body.language, sound: body.sound, title: body.title });
    case "swap": return swapItem(userId, body.itemId);
    case "confidence": return setConfidence(userId, body.slug, body.confidence);
    case "hints": return answerHints(userId, body.slug, body.used);
    case "boss": return startBoss(userId, body.minutes);
    case "mock": return startMock(userId, body.level);
    case "endMock": return endMock(userId, body.id, body.review);
    case "seen": return markSeen(userId);
    case "round": return saveRound(userId, body.mode, body.results);
  }
}

async function handle(request: Request, act?: (userId: string) => Promise<Response | void>) {
  const limit = rateLimitResponse(request, 120, 60 * 1000);
  if (!limit.success && limit.response) return limit.response;
  const userId = await getUserIdFromRequest(request);
  if (!userId || userId === "expired") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const early = await act?.(userId);
    return early ?? NextResponse.json(await getQuest(userId));
  } catch (error) {
    if (error instanceof QuestError) return NextResponse.json({ error: error.message }, { status: 409 });
    console.error("Quest error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export const GET = (request: Request) => handle(request);

// Runs one action, then answers with the whole new state.
export const POST = (request: Request) => handle(request, async (userId) => {
  const parsed = actionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Invalid input", details: parsed.error.issues }, { status: 400 });
  await run(userId, parsed.data);
});
