export interface Topic { key: string; label: string; tags: string[]; target: number }

// `target` is how many points of solved work fill the "solved" part of a topic
// (Easy 1, Medium 2, Hard 3).
export const TOPICS: Topic[] = [
  { key: "arrays", label: "Arrays and hashing", tags: ["prefix-sum", "counting"], target: 24 },
  { key: "two-pointers", label: "Two pointers", tags: ["two-pointers"], target: 16 },
  { key: "sliding-window", label: "Sliding window", tags: ["sliding-window"], target: 16 },
  { key: "stack", label: "Stacks and queues", tags: ["stack", "monotonic-stack", "queue", "monotonic-queue"], target: 16 },
  { key: "binary-search", label: "Binary search", tags: ["binary-search"], target: 16 },
  { key: "linked-list", label: "Linked lists", tags: ["linked-list", "doubly-linked-list"], target: 14 },
  { key: "trees", label: "Trees and tries", tags: ["tree", "binary-tree", "binary-search-tree", "trie"], target: 24 },
  { key: "heap", label: "Heaps", tags: ["heap-priority-queue"], target: 14 },
  { key: "recursion", label: "Recursion and backtracking", tags: ["recursion", "backtracking", "divide-and-conquer"], target: 18 },
  { key: "graphs", label: "Graphs", tags: ["graph", "union-find", "topological-sort", "shortest-path", "depth-first-search", "breadth-first-search"], target: 24 },
  { key: "dp", label: "Dynamic programming", tags: ["dynamic-programming", "memoization"], target: 28 },
  { key: "greedy", label: "Greedy", tags: ["greedy"], target: 16 },
];

const NOT_DSA = ["database", "shell", "concurrency"];
const label = new Map(TOPICS.map((t) => [t.key, t.label]));
export const topicLabel = (key: string) => label.get(key) ?? "Other";

// Almost everything is tagged "array", so that topic only takes problems with
// no more specific one. Tree walks are tagged as graph searches, but belong to trees.
export function topicsOf(tags: string[]): string[] {
  if (!tags.length || tags.some((t) => NOT_DSA.includes(t))) return [];
  const isTree = tags.some((t) => ["tree", "binary-tree", "binary-search-tree"].includes(t)) && !tags.includes("graph");
  const found = TOPICS.filter((t) => t.key !== "arrays" && !(isTree && t.key === "graphs") && t.tags.some((x) => tags.includes(x)));
  return found.length ? found.map((t) => t.key) : ["arrays"];
}
