import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { githubLogin: true, githubAccessToken: true },
  });

  return NextResponse.json({
    githubLogin: user?.githubLogin ?? null,
    emailConfigured: Boolean(process.env.REMINDER_USER_ID === session.user.id &&
      process.env.CRON_SECRET && process.env.RESEND_API_KEY &&
      process.env.REMINDER_TO && process.env.REMINDER_FROM),
    repoSyncEnabled: Boolean(user?.githubLogin && user?.githubAccessToken),
  });
}
