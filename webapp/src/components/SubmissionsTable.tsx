import { Check, X } from "lucide-react";
import { Difficulty } from "@/components/Difficulty";
import { EXTENSION_URL } from "@/lib/links";

export interface Submission {
  id: string;
  problemName: string;
  titleSlug: string;
  difficulty: "Easy" | "Medium" | "Hard";
  language: string;
  status: string;
  runtime: number | null;
  memory: number | null;
  submittedAt: string;
  url: string;
}

function Status({ value }: { value: string }) {
  const ok = value === "Accepted";
  const Icon = ok ? Check : X;
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap ${ok ? "font-semibold" : "text-late"}`}>
      <Icon aria-hidden className="size-4" strokeWidth={2.75} /> {value}
    </span>
  );
}

const when = (value: string) => new Date(value).toLocaleString("en-US", {
  month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit",
});
const amount = (value: number | null, unit: string) => (value === null ? "" : `${value} ${unit}`);

export function SubmissionsTable({ submissions, notes }: { submissions: Submission[]; notes?: Record<string, string> }) {
  if (submissions.length === 0) {
    return (
      <p className="max-w-prose border-y py-6">
        No attempts yet. <a className="font-semibold text-primary underline underline-offset-4" href={EXTENSION_URL}>Download the extension</a>, sign in from its icon, then submit a solution on LeetCode.
      </p>
    );
  }
  const head = "py-2.5 pr-4 font-semibold whitespace-nowrap";
  const cell = "lg:py-3 lg:pr-4 lg:align-top";
  return (
    // Explicit roles survive the switch to stacked rows on small screens.
    <table role="table" className="block w-full text-left lg:table">
      <thead role="rowgroup" className="sr-only lg:not-sr-only lg:table-header-group">
        <tr role="row" className="border-b-2 border-foreground">
          <th role="columnheader" className={head}>Problem</th>
          <th role="columnheader" className={head}>Result</th>
          <th role="columnheader" className={head}>Language</th>
          <th role="columnheader" className={`${head} lg:text-right`}>Runtime</th>
          <th role="columnheader" className={`${head} lg:text-right`}>Memory</th>
          <th role="columnheader" className={head}>Submitted</th>
          {notes && <th role="columnheader" className={head}>Note</th>}
        </tr>
      </thead>
      <tbody role="rowgroup" className="block border-t lg:table-row-group lg:border-0">
        {submissions.map((s) => (
          <tr role="row" key={s.id} className="flex flex-wrap gap-x-4 gap-y-1 border-b py-3.5 lg:table-row lg:py-0">
            <td role="cell" className={`w-full lg:w-auto ${cell}`}>
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="font-semibold underline decoration-input underline-offset-4 hover:decoration-2 hover:decoration-primary">
                {s.problemName}
              </a>
              <Difficulty value={s.difficulty} className="mt-0.5 flex text-muted-foreground" />
            </td>
            <td role="cell" className={cell}><Status value={s.status} /></td>
            <td role="cell" className={cell}>{s.language}</td>
            <td role="cell" className={`whitespace-nowrap text-muted-foreground tabular-nums empty:hidden lg:empty:table-cell lg:text-right ${cell}`}>{amount(s.runtime, "ms")}</td>
            <td role="cell" className={`whitespace-nowrap text-muted-foreground tabular-nums empty:hidden lg:empty:table-cell lg:text-right ${cell}`}>{amount(s.memory, "MB")}</td>
            <td role="cell" className={`text-muted-foreground tabular-nums lg:whitespace-nowrap ${cell}`}>{when(s.submittedAt)}</td>
            {notes && (
              <td role="cell" className={`w-full text-muted-foreground empty:hidden lg:w-1/5 lg:empty:table-cell ${cell}`}>
                {notes[s.titleSlug] && <span className="line-clamp-2 break-words" title={notes[s.titleSlug]}>{notes[s.titleSlug]}</span>}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
