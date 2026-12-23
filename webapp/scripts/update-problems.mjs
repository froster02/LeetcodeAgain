// Refreshes src/data/problems.json from LeetCode's public problem list. It
// needs no login. Run: node scripts/update-problems.mjs
import { writeFile } from "node:fs/promises";

const PAGE = 100; // LeetCode returns at most 100 per request
const query = `query ($skip: Int, $limit: Int) {
  list: questionList(categorySlug: "", limit: $limit, skip: $skip, filters: {}) {
    total: totalNum
    questions: data { title titleSlug difficulty isPaidOnly topicTags { slug } }
  }
}`;

const rows = [];
for (let skip = 0, total = 1; skip < total; skip += PAGE) {
  const res = await fetch("https://leetcode.com/graphql/", {
    method: "POST",
    headers: { "Content-Type": "application/json", Referer: "https://leetcode.com/problemset/" },
    body: JSON.stringify({ query, variables: { skip, limit: PAGE } }),
  });
  if (!res.ok) throw new Error(`LeetCode answered ${res.status}`);
  const { list } = (await res.json()).data;
  total = list.total;
  for (const q of list.questions) {
    // slug | title | E, M or H | 1 when paid | topics
    rows.push([q.titleSlug, q.title.replaceAll("|", "/"), q.difficulty[0], q.isPaidOnly ? 1 : 0, q.topicTags.map((t) => t.slug).join(",")].join("|"));
  }
  await new Promise((resolve) => setTimeout(resolve, 300));
  if (rows.length < Math.min(skip + PAGE, total)) throw new Error(`Got ${rows.length} problems, expected more`);
}
await writeFile(new URL("../src/data/problems.json", import.meta.url), JSON.stringify(rows, null, 0).replaceAll('","', '",\n"') + "\n");
console.log(`Saved ${rows.length} problems`);
