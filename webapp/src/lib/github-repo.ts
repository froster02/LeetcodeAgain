// Writes files to a GitHub repo as one commit through the Git data API.
// Several backups can run at once. GitHub only accepts a commit that builds on
// the current head, so the loser of a race starts again from the new head.

const API = "https://api.github.com";
const ATTEMPTS = 8;
const MAX_WAIT_MS = 60_000;

export interface RepoTarget {
  token: string;
  login: string;
  repo: string;
  description: string;
}

export interface RepoFile {
  path: string;
  content: string;
}

class GitHubError extends Error {
  readonly retry: boolean;
  readonly status?: number;
  readonly waitMs?: number;
  constructor(message: string, retry: boolean, status?: number, waitMs?: number) {
    super(message);
    this.retry = retry;
    this.status = status;
    this.waitMs = waitMs;
  }
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function rateLimitWait(res: Response): number | undefined {
  const after = Number(res.headers.get("retry-after"));
  if (after > 0) return after * 1000;
  if (res.headers.get("x-ratelimit-remaining") !== "0") return undefined;
  return Math.max(0, Number(res.headers.get("x-ratelimit-reset")) * 1000 - Date.now());
}

async function request<T>(token: string, method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) {
    throw new GitHubError(`GitHub ${method} ${path} failed: ${error}`, true);
  }
  if (res.ok) return res.json();

  const text = (await res.text().catch(() => "")).slice(0, 200);
  let limited = res.status === 403 || res.status === 429 ? rateLimitWait(res) : undefined;
  if (limited === undefined && /secondary rate limit/i.test(text)) limited = MAX_WAIT_MS;
  const moved = res.status === 409 || (res.status === 422 && method === "PATCH");
  const retry = moved || limited !== undefined || res.status === 429 || res.status >= 500;
  throw new GitHubError(`GitHub ${method} ${path} failed (${res.status}): ${text}`, retry, res.status, limited);
}

const failedWith = (error: unknown, status: number) => error instanceof GitHubError && error.status === status;

async function defaultBranch({ token, login, repo, description }: RepoTarget): Promise<string> {
  type Repo = { default_branch: string };
  try {
    return (await request<Repo>(token, "GET", `/repos/${login}/${repo}`)).default_branch;
  } catch (error) {
    if (!failedWith(error, 404)) throw error;
  }
  try {
    const body = { name: repo, description, private: true, auto_init: true };
    return (await request<Repo>(token, "POST", "/user/repos", body)).default_branch;
  } catch (error) {
    // Another backup created the repo first. Look it up on the next attempt.
    if (failedWith(error, 422)) throw new GitHubError(String(error), true, 422);
    throw error;
  }
}

async function headCommit(target: RepoTarget, branch: string): Promise<string> {
  const { token, login, repo, description } = target;
  try {
    const ref = await request<{ object: { sha: string } }>(token, "GET", `/repos/${login}/${repo}/git/ref/heads/${branch}`);
    return ref.object.sha;
  } catch (error) {
    if (!failedWith(error, 409)) throw error;
  }
  // GitHub answers 409 for a repo with no commits, and the Git data API can't
  // write to it. The contents API can make the first commit.
  const first = await request<{ commit: { sha: string } }>(token, "PUT", `/repos/${login}/${repo}/contents/README.md`, {
    message: "Initial commit",
    content: Buffer.from(`# ${repo}\n\n${description}\n`).toString("base64"),
  });
  return first.commit.sha;
}

async function commitOnce(target: RepoTarget, message: string, readFiles: () => Promise<RepoFile[]>) {
  const { token, login, repo } = target;
  const branch = encodeURI(await defaultBranch(target));
  const git = `/repos/${login}/${repo}/git`;

  const parent = await headCommit(target, branch);
  // Read after the head. If a newer backup lands meanwhile, this commit is
  // refused and the files are read again, so old code never replaces new code.
  const files = await readFiles();
  if (!files.length) return;

  const base = await request<{ tree: { sha: string } }>(token, "GET", `${git}/commits/${parent}`);
  const tree = await request<{ sha: string }>(token, "POST", `${git}/trees`, {
    base_tree: base.tree.sha,
    tree: files.map((f) => ({ path: f.path, mode: "100644", type: "blob", content: f.content })),
  });
  if (tree.sha === base.tree.sha) return; // Everything is already backed up.

  const commit = await request<{ sha: string }>(token, "POST", `${git}/commits`, {
    message, tree: tree.sha, parents: [parent],
  });
  await request(token, "PATCH", `${git}/refs/heads/${branch}`, { sha: commit.sha, force: false });
}

export async function commitFiles(
  target: RepoTarget,
  message: string,
  readFiles: () => Promise<RepoFile[]>,
  wait: (ms: number) => Promise<void> = sleep,
): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await commitOnce(target, message, readFiles);
    } catch (error) {
      if (!(error instanceof GitHubError) || !error.retry || attempt === ATTEMPTS) throw error;
      const delay = error.waitMs ?? Math.min(500 * 2 ** (attempt - 1), 15_000) * (0.5 + Math.random());
      if (delay > MAX_WAIT_MS) throw error;
      await wait(delay);
    }
  }
}
