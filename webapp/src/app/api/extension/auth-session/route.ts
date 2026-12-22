import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createApiKey } from "@/lib/api-keys";
import { rateLimitResponse } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const limit = rateLimitResponse(request, 10, 60 * 1000);
  if (!limit.success && limit.response) return limit.response;

  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, githubLogin: true },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Each install has its own session. A second tab or device cannot
    // invalidate an already connected browser.
    const { apiKey, expiresAt } = await createApiKey(user.id);
    return NextResponse.json(
      { apiKey, userId: user.id, login: user.githubLogin, expiresAt },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (error) {
    console.error("Extension session auth error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
