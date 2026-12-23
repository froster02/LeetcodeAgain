import rows from "../../data/problems.json";
import { STAPLES } from "./staples";
import { topicsOf } from "./topics";
import type { Level } from "./types";

export interface CatalogueProblem {
  slug: string;
  name: string;
  difficulty: Level;
  paid: boolean;
  topics: string[];
}

const LEVEL: Record<string, Level> = { E: "Easy", M: "Medium", H: "Hard" };

// Server only: the list is about 440 KB. scripts/update-problems.mjs writes it.
export const PROBLEMS = new Map<string, CatalogueProblem>(
  (rows as string[]).map((row) => {
    const [slug, name, level, paid, tags] = row.split("|");
    return [slug, { slug, name, difficulty: LEVEL[level], paid: paid === "1", topics: topicsOf(tags ? tags.split(",") : []) }];
  }),
);

// Well-known interview problems, used when a quest needs something new.
export const NEW_PROBLEMS = STAPLES.map((slug) => PROBLEMS.get(slug)).filter((p): p is CatalogueProblem => !!p && !p.paid);

export const problemUrl = (slug: string) => `https://leetcode.com/problems/${encodeURIComponent(slug)}/`;
