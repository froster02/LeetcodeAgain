"use client";

import type { ReactNode } from "react";
import { signIn } from "next-auth/react";
import { Button } from "@/components/ui/button";
import type { ApiError } from "@/lib/use-api";

export function LoadError({ error, what, onRetry }: { error: ApiError; what: string; onRetry: () => void }) {
  const signedOut = error === "signed-out";
  return (
    <div role="alert" className="flex flex-wrap items-center gap-x-4 gap-y-3 border-l-4 border-late py-1 pl-4">
      <p>
        <strong className="text-late">{signedOut ? "Your session has ended." : `Couldn’t load ${what}.`}</strong>{" "}
        {signedOut ? "Sign in again to continue." : "Check your connection, then try again."}
      </p>
      <Button variant="outline" size="sm" onClick={signedOut ? () => signIn("github") : onRetry}>
        {signedOut ? "Sign in with GitHub" : "Try again"}
      </Button>
    </div>
  );
}

export function Loading({ children, className = "h-40" }: { children: ReactNode; className?: string }) {
  return <p role="status" className={`text-muted-foreground ${className}`}>{children}</p>;
}
