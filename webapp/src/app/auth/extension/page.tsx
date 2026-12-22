"use client";

import { Suspense, useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";
import { Navbar } from "@/components/Navbar";
import { Loading } from "@/components/Notice";
import { EXTENSION_URL } from "@/lib/links";
import { AuthSessionProvider } from "@/components/SessionProvider";
import { Button } from "@/components/ui/button";

function ConnectExtension() {
  const { status } = useSession();
  const connection = useSearchParams().get("connect");
  const [result, setResult] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!connection || status !== "authenticated") return;

    function receive(event: MessageEvent) {
      if (event.source !== window || event.origin !== location.origin ||
          event.data?.type !== "LEETCODEAGAIN_RESULT" || event.data.connect !== connection) return;
      clearTimeout(timeout);
      if (event.data.ok) {
        setResult("Connected. You can return to LeetCode.");
        window.setTimeout(() => window.close(), 1400);
      } else {
        setError(event.data.error || "Reopen the extension and click Sign in again.");
      }
    }

    const timeout = window.setTimeout(() => {
      setError("The extension did not respond. Reload it in Extensions and start sign-in again.");
    }, 20000);
    window.addEventListener("message", receive);
    // The isolated extension script handles the session. The page receives
    // a completion status only, never the extension credential.
    window.postMessage({ type: "LEETCODEAGAIN_CONNECT", connect: connection }, location.origin);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("message", receive);
    };
  }, [connection, status]);

  if (!connection) return (
    <p>
      Install the <a className="font-semibold text-primary underline underline-offset-4" href={EXTENSION_URL}>latest extension</a>, then click its toolbar icon and choose Sign in with GitHub.
    </p>
  );
  if (error) return <p role="alert" className="border-l-4 border-late pl-4 font-semibold">{error}</p>;
  if (status === "unauthenticated") return (
    <>
      <p>Sign in to link this browser to your dashboard. GitHub asks for repository access so your solutions can be backed up.</p>
      <Button size="lg" className="mt-8" onClick={() => signIn("github", { redirectTo: window.location.href })}>
        Sign in with GitHub
      </Button>
    </>
  );
  return <p role="status">{result || "Connecting your extension…"}</p>;
}

export default function ExtensionAuthPage() {
  return (
    <>
      <Navbar signInLink={false} />
      <main className="page pt-14 pb-24 sm:pt-20">
        <h1 className="text-4xl sm:text-5xl">Connect the extension</h1>
        <div className="mt-4 max-w-prose text-lg">
          <Suspense fallback={<Loading>Connecting your extension…</Loading>}>
            <AuthSessionProvider><ConnectExtension /></AuthSessionProvider>
          </Suspense>
        </div>
      </main>
    </>
  );
}
