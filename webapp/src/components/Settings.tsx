"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { LoadError } from "@/components/Notice";
import { EXTENSION_URL } from "@/lib/links";
import { ThemeChoices } from "@/components/ThemePicker";
import { Button, buttonVariants } from "@/components/ui/button";
import { useApi } from "@/lib/use-api";

interface GithubStatus {
  githubLogin: string | null;
  emailConfigured: boolean;
  repoSyncEnabled: boolean;
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-4 border-t py-10 md:grid-cols-[13rem_minmax(0,1fr)]">
      <h2 className="text-2xl">{title}</h2>
      <div className="max-w-2xl space-y-4">{children}</div>
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-x-6 sm:grid-cols-[8rem_minmax(0,1fr)]">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="font-semibold break-words">{children}</dd>
    </div>
  );
}

const link = "font-semibold text-primary underline underline-offset-4";

export function Settings({ account }: { account: { id: string; name?: string | null; email?: string | null } }) {
  const { data: github, error, retry } = useApi<GithubStatus>("/api/settings/github-status");
  const [rebuild, setRebuild] = useState<"idle" | "busy" | "done" | "failed">("idle");

  const rebuildSchedule = async () => {
    setRebuild("busy");
    try {
      const response = await fetch("/api/settings/logs", { method: "POST", headers: { "x-rebuild": "reviews" } });
      if (!response.ok) throw new Error();
      setRebuild("done");
    } catch {
      setRebuild("failed");
    }
  };

  return (
    <main className="page pt-8 pb-24">
      <Link href="/dashboard" className="-ml-2 inline-flex h-11 items-center gap-1 rounded-lg px-2 font-semibold hover:bg-muted">
        <ChevronLeft aria-hidden className="size-5" /> Dashboard
      </Link>
      <h1 className="mt-2 mb-8 text-4xl sm:text-5xl">Settings</h1>
      {error && <div className="mb-8"><LoadError error={error} what="your GitHub and email status" onRetry={retry} /></div>}

      <Section title="Color mode"><ThemeChoices /></Section>

      <Section title="Reminders">
        <dl className="space-y-3">
          <Row label="Chrome">After 9 AM India time, when reviews are due</Row>
          <Row label="Email">{github ? (github.emailConfigured ? "On, daily at 9 AM India time" : "Off. It needs setup in Vercel.") : error ? "Unknown" : "Checking…"}</Row>
        </dl>
        <p className="text-muted-foreground">Chrome reminders need the extension signed in and notifications allowed.</p>
      </Section>

      <Section title="Your data">
        <p>Rebuild the schedule if review dates look wrong after an upgrade. It recalculates them from your saved attempts and keeps your notes.</p>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" disabled={rebuild === "busy"} onClick={rebuildSchedule}>
            {rebuild === "busy" ? "Rebuilding…" : "Rebuild schedule"}
          </Button>
          <a className={buttonVariants({ variant: "outline" })} href="/api/settings/logs" download>Download my data (JSON)</a>
        </div>
        <p role="status" className={rebuild === "failed" ? "font-semibold text-late" : "font-semibold"}>
          {rebuild === "done" ? "Schedule rebuilt." : rebuild === "failed" ? "The rebuild failed. Your schedule is unchanged or partly updated, so try again." : ""}
        </p>
      </Section>

      <Section title="GitHub backup">
        {github?.repoSyncEnabled ? (
          <>
            <dl className="space-y-3">
              <Row label="Status">Connected</Row>
              <Row label="Repository">
                <a className={link} href={`https://github.com/${github.githubLogin}/leettracker02`} target="_blank" rel="noreferrer">
                  {github.githubLogin}/leettracker02
                </a>
              </Row>
            </dl>
            <p className="text-muted-foreground">
              The private repository is created with your first accepted solution. Each one is saved as{" "}
              <code className="break-words">{"{Difficulty}/{problem}/solution.{ext}"}</code> with a README.
            </p>
          </>
        ) : github ? (
          <p>Backup is off. Sign out, then sign in with GitHub and allow repository access. After that, every accepted solution is saved to leettracker02 on your account.</p>
        ) : (
          <p className="text-muted-foreground">{error ? "Status unknown." : "Checking…"}</p>
        )}
      </Section>

      <Section title="Chrome extension">
        <ol className="list-decimal space-y-2 pl-5">
          <li><a className={link} href={EXTENSION_URL}>Download the extension</a> and unzip it.</li>
          <li>In Chrome or Brave, open Extensions, turn on Developer mode, choose Load unpacked and select the unzipped folder.</li>
          <li>Click the extension icon and sign in with GitHub.</li>
          <li>Refresh your LeetCode tabs. New attempts now sync by themselves.</li>
        </ol>
        <p className="text-muted-foreground">
          The extension saves the problem, language, runtime, memory, result and code of each submission. If you’re offline, it keeps them and syncs later.
        </p>
      </Section>

      <Section title="Account">
        <dl className="space-y-3">
          <Row label="Name">{account.name ?? "Not set"}</Row>
          <Row label="Email">{account.email ?? "Not set"}</Row>
          <Row label="User ID">{account.id}</Row>
        </dl>
      </Section>
    </main>
  );
}
