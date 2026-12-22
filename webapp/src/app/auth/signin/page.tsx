import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { GitHubSignIn } from "@/components/GitHubSignIn";
import { Navbar } from "@/components/Navbar";
import { buttonVariants } from "@/components/ui/button";
import { auth, signIn } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function SignInPage() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <>
      <Navbar signInLink={false} />
      <main className="page pt-14 pb-24 sm:pt-20">
        <h1 className="text-4xl sm:text-5xl">Sign in</h1>
        <p className="mt-4 max-w-prose text-lg text-muted-foreground">
          Use GitHub to open your review schedule. GitHub asks for repository access so your accepted solutions can be backed up to leettracker02.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <GitHubSignIn />
          {process.env.NODE_ENV === "development" && (
            <form
              action={async () => {
                "use server";
                await signIn("credentials", { redirectTo: "/dashboard" }, { name: "Test User" });
              }}
            >
              <button type="submit" className={buttonVariants({ variant: "outline", size: "lg", className: "cursor-pointer border-dashed" })}>
                Dev: Sign in as Test User
              </button>
            </form>
          )}
        </div>
      </main>
    </>
  );
}
