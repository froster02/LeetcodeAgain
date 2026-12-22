import { NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";

const lifetime = 30 * 86400000;

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  const apiKey = body?.apiKey;
  if (typeof apiKey !== "string" || !apiKey.startsWith("lcg_")) {
    return NextResponse.json({ error: "Missing API key" }, { status: 400 });
  }

  // Renew just this active session. Retrying after a lost response must work
  // with the original credential. Never resurrect expired or revoked sessions.
  const now = new Date();
  const expiresAt = new Date(now.getTime() + lifetime);
  const keyHash = crypto.createHash("sha256").update(apiKey).digest("hex");
  const { count } = await prisma.apiKey.updateMany({
    where: { keyHash, revoked: false, expiresAt: { gt: now }, name: "Chrome Extension" },
    data: body.signOut === true ? { revoked: true } : { expiresAt, lastUsedAt: now },
  });
  if (!count) return NextResponse.json({ error: "api_key_expired" }, { status: 401 });

  return NextResponse.json(
    body.signOut === true ? { signedOut: true } : { apiKey, expiresAt: expiresAt.getTime() },
    { headers: { "Cache-Control": "no-store" } }
  );
}
