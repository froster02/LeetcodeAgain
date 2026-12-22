"use client";

import { Suspense, useEffect, useState } from "react";
import { useSession, signIn } from "next-auth/react";
import { useSearchParams } from "next/navigation";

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
    <p>Install the <a className="underline" href="https://github.com/froster02/LeetcodeAgain/releases/latest/download/LeetcodeAgain-Chrome.zip">latest extension</a> and start sign-in from its toolbar icon.</p>
  );
  if (error) return <p role="alert">{error}</p>;
  if (status === "unauthenticated") return (
    <>
      <p>Connect this browser to your dashboard. GitHub repository access enables solution backups.</p>
      <button className="rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground"
        onClick={() => signIn("github", { redirectTo: window.location.href })}>
        Sign in with GitHub
      </button>
    </>
  );
  return <p role="status">{result || "Connecting your extension…"}</p>;
}

export default function ExtensionAuthPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center gap-5 px-4 text-center">
      <h1 className="text-2xl font-bold">LeetcodeAgain</h1>
      <Suspense fallback={<p>Connecting…</p>}><ConnectExtension /></Suspense>
    </main>
  );
}
