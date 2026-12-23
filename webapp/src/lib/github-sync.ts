import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/crypto";
import { commitFiles, type RepoFile } from "@/lib/github-repo";

// Backs up accepted LeetCode solutions to the user's own GitHub repo
// (github.com/{login}/leettracker02). Postgres is the source: each backup
// writes the newest accepted solution per problem and language, so running it
// again is safe and fills in anything an earlier run missed. Call it inside
// `after()` so the server stays up until it ends. It logs failures and never
// throws, because GitHub must not block submission ingest.

const REPO_NAME = "leettracker02";

const LANG_EXT: Record<string, string> = {
  python: "py",
  python3: "py",
  javascript: "js",
  typescript: "ts",
  java: "java",
  "c++": "cpp",
  cpp: "cpp",
  c: "c",
  "c#": "cs",
  csharp: "cs",
  go: "go",
  golang: "go",
  rust: "rs",
  kotlin: "kt",
  swift: "swift",
  ruby: "rb",
  scala: "scala",
  php: "php",
  dart: "dart",
  elixir: "ex",
  erlang: "erl",
  racket: "rkt",
  mysql: "sql",
  mssql: "sql",
  oraclesql: "sql",
  postgresql: "sql",
  bash: "sh",
};

function extFor(language: string): string {
  return LANG_EXT[language.toLowerCase()] ?? "txt";
}

interface SolutionRow {
  problemName: string;
  titleSlug: string;
  difficulty: string;
  language: string;
  runtime: number | null;
  memory: number | null;
  code: string | null;
  url: string;
  submittedAt: Date;
}

function metadataReadme(sub: SolutionRow): string {
  const date = sub.submittedAt.toISOString().split("T")[0];
  return [
    `# ${sub.problemName}`,
    "",
    `| | |`,
    `|---|---|`,
    `| Difficulty | ${sub.difficulty} |`,
    `| Language | ${sub.language} |`,
    `| Runtime | ${sub.runtime != null ? `${sub.runtime} ms` : "—"} |`,
    `| Memory | ${sub.memory != null ? `${sub.memory} MB` : "—"} |`,
    `| Solved on | ${date} |`,
    `| Problem | [leetcode.com/problems/${sub.titleSlug}](${sub.url}) |`,
    "",
    `_Auto-committed by [LeetcodeAgain](https://leetcodeagain.vercel.app)._`,
    "",
  ].join("\n");
}

async function solutionFiles(userId: string, titleSlugs: string[]): Promise<RepoFile[]> {
  const rows: SolutionRow[] = await prisma.submission.findMany({
    where: { userId, titleSlug: { in: titleSlugs }, status: "Accepted", code: { not: null } },
    orderBy: { submittedAt: "desc" },
    select: {
      problemName: true, titleSlug: true, difficulty: true, language: true, runtime: true,
      memory: true, code: true, url: true, submittedAt: true,
    },
  });

  // Newest first, so the first row seen for a path is the one to keep.
  const newest = new Map<string, SolutionRow>();
  const files = new Map<string, string>();
  for (const row of rows) {
    if (!row.code) continue;
    if (!newest.has(row.titleSlug)) newest.set(row.titleSlug, row);
    const dir = `${newest.get(row.titleSlug)!.difficulty}/${row.titleSlug}`;
    const path = `${dir}/solution.${extFor(row.language)}`;
    if (!files.has(path)) files.set(path, row.code);
  }
  for (const row of newest.values()) {
    files.set(`${row.difficulty}/${row.titleSlug}/README.md`, metadataReadme(row));
  }
  return [...files].map(([path, content]) => ({ path, content }));
}

export async function backUpSolutions(userId: string, titleSlugs: string[], message: string): Promise<void> {
  try {
    if (!titleSlugs.length) return;
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { githubLogin: true, githubAccessToken: true },
    });
    if (!user?.githubLogin || !user.githubAccessToken) return;
    const token = await decrypt(user.githubAccessToken);
    if (!token) return;

    await commitFiles(
      {
        token, login: user.githubLogin, repo: REPO_NAME,
        description: "My LeetCode solutions, auto-committed by LeetcodeAgain 🚀",
      },
      message,
      () => solutionFiles(userId, titleSlugs),
    );
  } catch (error) {
    console.error(`[github-sync] backup failed for ${titleSlugs.length} problem(s):`, error);
  }
}
