import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { availableParallelism, tmpdir } from "node:os";
import { join } from "node:path";
import { BUGS } from "../src/data/bugs.ts";

// Expressions that must all be true for correct code.
const CHECKS = {
  "j-bs": ["search(new int[]{5}, 5) == 0", "search(new int[]{1,3,5}, 5) == 2", "search(new int[]{1,3}, 4) == -1"],
  "j-kadane": ["maxSubArray(new int[]{-3,-1,-2}) == -1", "maxSubArray(new int[]{-2,1,-3,4,-1,2,1,-5,4}) == 6"],
  "j-longest": ["longest(\"abba\") == 2", "longest(\"abcabcbb\") == 3", "longest(\"\") == 0"],
  "j-equals": ["same(List.of(1000, 5), List.of(1000, 6)) == 1", "same(List.of(1), List.of(1)) == 1"],
  "j-comparator": ["Arrays.equals(sorted(new Integer[]{Integer.MAX_VALUE, -5, 3}), new Integer[]{-5, 3, Integer.MAX_VALUE})"],
  "j-subsets": ["all(new int[]{1,2}).equals(List.of(List.of(), List.of(1), List.of(1,2), List.of(2)))"],
  "j-prefix": ["count(new int[]{1,2,3}, 3) == 2", "count(new int[]{1,-1,0}, 0) == 3"],
  "j-knapsack": ["knapsack(new int[]{1,3}, new int[]{10,15}, 3) == 15", "knapsack(new int[]{1,2,3}, new int[]{6,10,12}, 5) == 22"],
  "j-islands": ["area(new int[][]{{1,1,0},{0,1,0},{1,0,0}}, 0, 0) == 3"],
  "j-topk": ["kthLargest(new int[]{3,2,1,5,6,4}, 2) == 5"],
  "j-merge": ["show(merge(new int[][]{{1,10},{2,3},{12,13}})).equals(\"[1, 10][12, 13]\")"],
  "j-coins": ["coins(new int[]{2}, 3) == -1", "coins(new int[]{1,2,5}, 11) == 3"],
  "c-bs": ["lowerBound({1,3,5,7}, 3) == 1", "lowerBound({1,3,5,7}, 4) == 2", "lowerBound({1,2}, 9) == 2", "lowerBound({}, 1) == 0"],
  "c-size": ["isSorted({})", "isSorted({1,2,2})", "!isSorted({2,1})"],
  "c-reverse": ["reverseList(new Node{1, new Node{2, nullptr}}) != nullptr", "reverseList(new Node{1, new Node{2, nullptr}})->val == 2", "reverseList(nullptr) == nullptr"],
  "c-window": ["shortest({1,1,1,1,7}, 7) == 1", "shortest({2,3,1,2,4,3}, 7) == 2", "shortest({1}, 5) == 0"],
  "c-bst": ["!valid(new Tree{5, new Tree{3}, new Tree{8, new Tree{4}, nullptr}}, LONG_MIN, LONG_MAX)", "valid(new Tree{5, new Tree{3}, new Tree{8}}, LONG_MIN, LONG_MAX)"],
  "c-overflow": ["root(2147395600) == 46340", "root(INT_MAX) == 46340", "root(8) == 2", "root(0) == 0"],
  "c-byvalue": ["fibAndMemo(30)", "fibAndMemo(5)"],
  "c-heap": ["(dijkstra({{{1,4},{2,1}},{},{{1,2}}}) == vector<int>{0,3,1})", "(dijkstra({{{1,1},{2,5}},{{2,4}},{}}) == vector<int>{0,1,5})", "(dijkstra({{{1,9},{2,3}},{},{{1,8}}}) == vector<int>{0,9,3})"],
  "c-topo": ["canFinish(3, {{2,0},{2,1}})", "!canFinish(2, {{0,1},{1,0}})", "canFinish(4, {{1,0},{2,0},{3,1},{3,2}})"],
  "c-brackets": ["balanced(\"([])\")", "!balanced(\"((\")", "!balanced(\"(]\")"],
  "c-lcs": ["lcs(\"abcde\", \"ace\") == 3", "lcs(\"abc\", \"def\") == 0"],
  "c-find": ["joined()"],
};
const EXTRA = {
  "j-subsets": "static List<List<Integer>> all(int[] a) { List<List<Integer>> out = new ArrayList<>(); subsets(a, 0, new ArrayList<>(), out); return out; }",
  "j-merge": "static String show(List<int[]> l) { StringBuilder b = new StringBuilder(); for (int[] x : l) b.append(Arrays.toString(x)); return b.toString(); }",
  "c-byvalue": "bool fibAndMemo(int n) { vector<long long> m(n + 1); long long f = fib(n, m); return m[n] == f && f > 0; }",
  "c-find": "bool joined() { vector<int> p{0,1,2,3}; join(p, 0, 1); join(p, 0, 2); return findRoot(p, 1) == findRoot(p, 2) && !join(p, 1, 2); }",
};

const run = (cmd, args, options) => new Promise((resolve) =>
  execFile(cmd, args, { timeout: 60000, ...options }, (error, stdout, stderr) => resolve({ ok: !error, stdout, stderr })));

const source = (bug, code) => {
  const checks = CHECKS[bug.id];
  if (bug.lang === "java") {
    return `import java.util.*;\npublic class Main {\n${code}\n${EXTRA[bug.id] ?? ""}\npublic static void main(String[] x) {\n${checks.map((c) => `if (!(${c})) { System.out.print("WRONG"); return; }`).join("\n")}\nSystem.out.print("RIGHT"); } }`;
  }
  return `#include <vector>\n#include <string>\n#include <queue>\n#include <stack>\n#include <climits>\n#include <algorithm>\n#include <iostream>\nusing namespace std;\nstruct Node { int val; Node* next; };\nstruct Tree { int val; Tree* left = nullptr; Tree* right = nullptr; };\n${code}\n${EXTRA[bug.id] ?? ""}\nint main() {\n${checks.map((c) => `if (!(${c})) { cout << "WRONG"; return 0; }`).join("\n")}\ncout << "RIGHT"; }`;
};

test("every broken snippet fails and every fix passes", async (t) => {
  if (!(await run("javac", ["-version"])).ok || !(await run("c++", ["--version"])).ok) return t.skip("needs javac and c++");
  const root = await mkdtemp(join(tmpdir(), "bugs-"));
  const jobs = BUGS.flatMap((bug) => [false, true].map((fixed) => ({ bug, fixed })));
  const problems = [];
  const worker = async () => {
    for (let job; (job = jobs.pop());) {
      const { bug, fixed } = job;
      const lines = bug.code.split("\n");
      assert.notEqual(lines[bug.line - 1], bug.fix, `${bug.id}: the fix changes nothing`);
      if (fixed) lines[bug.line - 1] = bug.fix;
      const dir = join(root, `${bug.id}-${fixed}`);
      await mkdir(dir);
      const java = bug.lang === "java";
      const file = join(dir, java ? "Main.java" : "main.cpp");
      await writeFile(file, source(bug, lines.join("\n")));
      const built = java ? await run("javac", ["-d", dir, file]) : await run("c++", ["-std=c++17", "-o", join(dir, "a.out"), file]);
      if (!built.ok) { problems.push(`${bug.id} ${fixed ? "fix" : "bug"} doesn't compile: ${built.stderr.slice(0, 400)}`); continue; }
      const ran = java ? await run("java", ["-cp", dir, "Main"], { timeout: 8000 }) : await run(join(dir, "a.out"), [], { timeout: 4000 });
      const right = ran.ok && ran.stdout === "RIGHT";
      if (right !== fixed) problems.push(`${bug.id}: ${fixed ? "the fix is wrong" : "the bug doesn't show"} (${ran.stdout})`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, worker));
  await rm(root, { recursive: true });
  assert.deepEqual(problems, []);
  assert.equal(BUGS.filter((b) => b.lang === "java").length, 12);
  assert.equal(BUGS.filter((b) => b.lang === "cpp").length, 12);
});
