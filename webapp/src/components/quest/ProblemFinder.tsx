"use client";

import { useState } from "react";
import { Check, Dices, ExternalLink, Search } from "lucide-react";
import { toast } from "sonner";
import { Button, buttonVariants } from "@/components/ui/button";
import { Difficulty } from "@/components/Difficulty";
import { LoadError, Loading } from "@/components/Notice";
import { TOPICS, topicLabel } from "@/lib/quest/topics";
import { getJson, useApi } from "@/lib/use-api";

interface Problem { slug: string; name: string; url: string; difficulty: string; topics: string[]; solved: boolean; classic: boolean }
interface Answer { total: number; problems: Problem[] }

const select = "h-11 rounded-lg border border-input bg-card px-3";

export function ProblemFinder({ topic, onTopic, stamp }: { topic: string; onTopic: (key: string) => void; stamp: number }) {
  const [level, setLevel] = useState("");
  const [status, setStatus] = useState("new");
  const [q, setQ] = useState("");
  const [spun, setSpun] = useState<{ problem: Problem; filters: string } | null>(null);
  const [spinning, setSpinning] = useState(false);
  const params = new URLSearchParams({ topic, level, status, q: q.trim() });
  // A result only makes sense for the filters it was drawn from.
  const drawn = spun?.filters === params.toString() ? spun.problem : null;
  // `stamp` changes after a solve, so the solved marks stay right.
  const { data, error, loading, retry } = useApi<Answer>(`/api/quest/problems?${params}&v=${stamp}`);

  const spin = async () => {
    setSpinning(true);
    try {
      const { problems } = await getJson<Answer>(`/api/quest/problems?${params}&random=1`);
      if (problems[0]) setSpun({ problem: problems[0], filters: params.toString() });
      else toast.error("No problem fits these filters.");
    } catch {
      toast.error("The wheel didn’t spin. Check your connection and try again.");
    } finally {
      setSpinning(false);
    }
  };

  return (
    <section id="find" tabIndex={-1} aria-labelledby="find-heading" className="scroll-mt-24 outline-none">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="find-heading" className="text-3xl">Find a problem</h2>
        <Button onClick={spin} disabled={spinning}><Dices aria-hidden /> {spinning ? "Spinning…" : drawn ? "Spin again" : "Spin the roulette"}</Button>
      </div>
      <div className="mt-5 flex flex-wrap gap-3">
        <select aria-label="Topic" value={topic} onChange={(e) => onTopic(e.target.value)} className={select}>
          <option value="">All topics</option>
          {TOPICS.map((t) => <option key={t.key} value={t.key}>{t.label}</option>)}
        </select>
        <select aria-label="Difficulty" value={level} onChange={(e) => setLevel(e.target.value)} className={select}>
          <option value="">Any difficulty</option><option>Easy</option><option>Medium</option><option>Hard</option>
        </select>
        <select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)} className={select}>
          <option value="new">Not solved</option><option value="solved">Solved</option><option value="all">Solved or not</option>
        </select>
        <label className="relative grow basis-48">
          <span className="sr-only">Search by name</span>
          <Search aria-hidden className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input type="search" value={q} maxLength={100} onChange={(e) => setQ(e.target.value)} placeholder="Search by name" className="h-11 w-full rounded-lg border border-input bg-card pr-3 pl-9 placeholder:text-muted-foreground" />
        </label>
      </div>

      <div aria-live="polite">
        {drawn && (
          <div key={drawn.slug} className="focus-panel mt-5 flex flex-wrap items-center justify-between gap-4 rounded-xl p-5 duration-500 animate-in zoom-in-95">
            <p>
              <strong className="block text-2xl">{drawn.name}</strong>
              <span className="mt-1 flex flex-wrap gap-x-4 text-focus-muted"><Difficulty value={drawn.difficulty} />{drawn.topics.map(topicLabel).join(", ")}</span>
            </p>
            <a href={drawn.url} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "mark", size: "lg" })}>Solve on LeetCode <ExternalLink aria-hidden /></a>
          </div>
        )}
      </div>

      <div className="mt-5">
        {error ? <LoadError error={error} what="the problem list" onRetry={retry} /> : !data ? <Loading>Loading problems…</Loading> : data.problems.length === 0 ? (
          <p className="border-y py-6">No problem fits these filters. Try another topic or difficulty.</p>
        ) : (
          <>
            <ul aria-busy={loading} className="max-h-[27rem] divide-y overflow-y-auto border-y pr-3">
              {data.problems.map((p) => (
                <li key={p.slug} className="grid grid-cols-[1fr_auto] items-baseline gap-x-4 py-3 sm:grid-cols-[minmax(0,2fr)_6rem_minmax(0,1fr)_5rem]">
                  <a href={p.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-input underline-offset-4 hover:decoration-2 hover:decoration-primary">{p.name}</a>
                  <Difficulty value={p.difficulty} className="text-muted-foreground" />
                  <span className="text-muted-foreground max-sm:col-span-2">{p.topics.map(topicLabel).join(", ")}</span>
                  {p.solved && <span className="flex items-center gap-1 text-sm font-semibold"><Check aria-hidden className="size-4" /> Solved</span>}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm text-muted-foreground">
              {data.total > data.problems.length ? `Showing ${data.problems.length} of ${data.total.toLocaleString("en-US")}. Interview classics come first.` : `${data.total} found.`}
            </p>
          </>
        )}
      </div>
    </section>
  );
}
