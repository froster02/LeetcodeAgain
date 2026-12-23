import { afterEach, test } from "node:test";
import assert from "node:assert/strict";
import { commitFiles } from "../src/lib/github-repo.ts";

const target = { token: "t", login: "me", repo: "r", description: "d" };
const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });
const noWait = async () => {};

// Keeps commits and trees in memory, and refuses updates that don't build on
// the current head, as GitHub does.
function fakeGitHub({ exists = true, empty = false } = {}) {
  let n = 0;
  const trees = new Map([["t0", {}]]);
  const commits = new Map([["c0", { tree: "t0", parent: null }]]);
  const gh = { exists, head: empty ? null : "c0", calls: [], before: null, log: [] };
  gh.files = () => trees.get(commits.get(gh.head).tree);
  const commit = (tree, parent) => { const id = `c${++n}`; commits.set(id, { tree, parent }); return id; };
  const addTree = (files) => {
    const text = JSON.stringify(Object.entries(files).sort());
    for (const [id, t] of trees) if (JSON.stringify(Object.entries(t).sort()) === text) return id;
    const id = `t${++n}`; trees.set(id, files); return id;
  };
  gh.push = (files) => { gh.head = commit(addTree({ ...gh.files(), ...files }), gh.head); };
  globalThis.fetch = async (url, { method, body }) => {
    const path = new URL(url).pathname;
    gh.calls.push(`${method} ${path}`);
    const early = await gh.before?.(method, path);
    if (early) return early;
    const data = body && JSON.parse(body);
    const json = (value, status = 200) => Response.json(value, { status });
    if (path === "/repos/me/r") return gh.exists ? json({ default_branch: "main" }) : json({}, 404);
    if (path === "/user/repos") {
      if (gh.exists) return json({ message: "name already exists" }, 422);
      gh.exists = true; return json({ default_branch: "main" }, 201);
    }
    if (path.endsWith("/git/ref/heads/main")) return gh.head ? json({ object: { sha: gh.head } }) : json({}, 409);
    if (path.endsWith("/contents/README.md")) {
      if (gh.head) return json({}, 409);
      gh.head = commit(addTree({ "README.md": "x" }), null); return json({ commit: { sha: gh.head } }, 201);
    }
    if (path.includes("/git/commits/")) return json({ tree: { sha: commits.get(path.split("/").pop()).tree } });
    if (path.endsWith("/git/trees")) {
      return json({ sha: addTree({ ...trees.get(data.base_tree), ...Object.fromEntries(data.tree.map((f) => [f.path, f.content])) }) });
    }
    if (path.endsWith("/git/commits")) return json({ sha: commit(data.tree, data.parents[0]) });
    if (path.endsWith("/git/refs/heads/main")) {
      if (commits.get(data.sha).parent !== gh.head) return json({ message: "not a fast forward" }, 422);
      gh.head = data.sha; gh.log.push(data.sha); return json({});
    }
    throw new Error(`unexpected ${method} ${path}`);
  };
  return gh;
}
const file = (path, content = path) => async () => [{ path, content }];

test("a commit that loses a race is redone from the new head with fresh files", async () => {
  const gh = fakeGitHub();
  let reads = 0, raced = false;
  gh.before = (method) => { if (method === "PATCH" && !raced) { raced = true; gh.push({ "other.py": "kept" }); } };
  await commitFiles(target, "m", async () => [{ path: "a.py", content: `v${++reads}` }], noWait);
  assert.deepEqual(gh.files(), { "other.py": "kept", "a.py": "v2" });
});

test("simultaneous batches keep every file", async () => {
  const gh = fakeGitHub();
  await Promise.all([1, 2, 3, 4, 5].map((i) => commitFiles(target, "m", file(`${i}.py`), noWait)));
  assert.deepEqual(Object.keys(gh.files()).sort(), ["1.py", "2.py", "3.py", "4.py", "5.py"]);
});

test("unchanged files make no commit", async () => {
  const gh = fakeGitHub();
  await commitFiles(target, "m", file("a.py"), noWait);
  await commitFiles(target, "m", file("a.py"), noWait);
  assert.equal(gh.log.length, 1);
});

test("creates a missing repo, even when two backups try at once", async () => {
  const gh = fakeGitHub({ exists: false });
  await Promise.all([commitFiles(target, "m", file("a.py"), noWait), commitFiles(target, "m", file("b.py"), noWait)]);
  assert.deepEqual(gh.files(), { "a.py": "a.py", "b.py": "b.py" });
});

test("starts an empty repo", async () => {
  const gh = fakeGitHub({ empty: true });
  await commitFiles(target, "m", file("a.py"), noWait);
  assert.equal(gh.files()["a.py"], "a.py");
});

test("waits as long as GitHub asks, but not past the limit", async () => {
  const gh = fakeGitHub();
  const waits = [];
  const limitOnce = (seconds) => {
    let sent = false;
    return () => sent ? undefined : (sent = true, new Response("slow down", { status: 429, headers: { "retry-after": seconds } }));
  };
  gh.before = limitOnce("7");
  await commitFiles(target, "m", file("a.py"), async (ms) => { waits.push(ms); });
  assert.deepEqual(waits, [7000]);
  gh.before = limitOnce("3600");
  await assert.rejects(commitFiles(target, "m", file("b.py"), noWait), /429/);
});

test("a refused token fails at once, and a broken server stops after 8 tries", async () => {
  const gh = fakeGitHub();
  gh.before = () => new Response("Bad credentials", { status: 401 });
  await assert.rejects(commitFiles(target, "m", file("a.py"), noWait), /401/);
  assert.equal(gh.calls.length, 1);
  gh.before = () => new Response("", { status: 502 });
  await assert.rejects(commitFiles(target, "m", file("a.py"), noWait), /502/);
  assert.equal(gh.calls.length, 9);
});
