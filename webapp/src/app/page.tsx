import { redirect } from "next/navigation";
import { CycleDemo } from "@/components/CycleDemo";
import { GitHubSignIn } from "@/components/GitHubSignIn";
import { Navbar } from "@/components/Navbar";
import { EXTENSION_URL } from "@/lib/links";
import { buttonVariants } from "@/components/ui/button";
import { auth } from "@/lib/auth";

const FACTS = [
  { title: "It records every attempt", text: "The Chrome extension picks up each submission with its result, runtime and memory." },
  { title: "It picks what to review", text: "Your oldest due problem comes first, with a goal of three a day and a morning reminder in Chrome." },
  { title: "It backs up your code", text: "Accepted solutions are committed to your own leettracker02 repository. That is why GitHub asks for repository access." },
];

export default async function Home() {
  const session = await auth();
  if (session?.user) redirect("/dashboard");

  return (
    <>
      <Navbar />
      <main className="page pt-14 pb-24 sm:pt-20">
        <h1 className="max-w-3xl text-5xl leading-[1.05] sm:text-7xl">Solve it once. Then solve it again.</h1>
        <p className="mt-6 max-w-2xl text-xl leading-relaxed text-muted-foreground">
          LeetcodeAgain tracks your LeetCode solutions and brings each problem back after 1, 3, 7, 14 and 30 days, so you still know it at the interview.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <GitHubSignIn />
          <a href={EXTENSION_URL} className={buttonVariants({ variant: "outline", size: "lg" })}>Download extension</a>
        </div>

        <CycleDemo />

        <dl className="mt-14 grid gap-x-10 gap-y-8 md:grid-cols-3">
          {FACTS.map((f) => (
            <div key={f.title}>
              <dt className="text-xl font-bold">{f.title}</dt>
              <dd className="mt-2 text-muted-foreground">{f.text}</dd>
            </div>
          ))}
        </dl>
      </main>
    </>
  );
}
