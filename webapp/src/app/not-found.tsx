import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <>
      <Navbar signInLink={false} />
      <main className="page pt-14 pb-24 sm:pt-20">
        <h1 className="text-4xl sm:text-5xl">This page doesn’t exist</h1>
        <p className="mt-4 text-lg text-muted-foreground">The link may be old. Your reviews are on the dashboard.</p>
        <Link href="/dashboard" className={buttonVariants({ size: "lg", className: "mt-8" })}>Open dashboard</Link>
      </main>
    </>
  );
}
