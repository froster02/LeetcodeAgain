import { test } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/api/cron/reviews/route.ts";
import { prisma } from "../src/lib/prisma.ts";

test("email requires authentication, skips empty days and sends a scoped digest", async t => {
  Object.assign(process.env, { CRON_SECRET: "test", RESEND_API_KEY: "stub",
    REMINDER_FROM: "sender@example.org", REMINDER_TO: "owner@example.org", REMINDER_USER_ID: "owner" });
  const request = new Request("https://example.org", { headers: { Authorization: "Bearer test" } });
  assert.equal((await GET(new Request("https://example.org"))).status,401);
  let due = [];
  const calls = [];
  t.mock.method(globalThis, "fetch", async (_, options) => {
    calls.push(options);
    return Response.json({ id: "mock" });
  });
  prisma.user.findUnique = async () => ({id:"owner"});
  prisma.problemReview.findMany = async ({where}) => {
    assert.equal(where.owner,"me");
    assert.equal(where.userId,"owner");
    assert.equal(where.mastered,false);
    return due;
  };
  await GET(request);
  assert.equal(calls.length,0);
  due = [{stage:1,problemName:"Two Sum",titleSlug:"two-sum",firstSolvedAt:new Date("2026-01-01")}];
  await GET(request);
  await GET(request);
  assert.equal(calls[0].headers["Idempotency-Key"],calls[1].headers["Idempotency-Key"]);
  const email = JSON.parse(calls[0].body);
  assert.deepEqual(email.to,["owner@example.org"]);
  assert.match(email.text,/Day 14 · Two Sum/);
});
