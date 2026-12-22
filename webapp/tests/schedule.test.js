import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAccepted, day, attemptId } from "../src/lib/schedule.ts";
const solve = (state, days) => applyAccepted(state, new Date(Date.UTC(2026,0,1 + days,10)));
test("fixed dates and mastery", () => {
  let s = solve(null, 0);
  for (const offset of [7,14,21]) {
    assert.equal(day(s.nextReviewAt), "2026-01-" + String(offset + 1).padStart(2,"0"));
    assert.equal(solve(s,offset-1),null);
    s = solve(s,offset);
  }
  assert.equal(s.mastered,true);
  assert.equal(s.nextReviewAt,null);
  assert.equal(solve(s,28),null);
});
test("missed days, one stage per local day", () => {
  const late = solve(solve(null,0),24);
  assert.equal(solve(late,24),null);
  assert.equal(day(late.nextReviewAt),"2026-01-26");
  assert.equal(solve(solve(late,25),26).mastered,true);
  assert.equal(day("2026-01-01T18:30:00Z"),"2026-01-02");
});
test("submission identities survive retries and separate users and attempts", () => {
  const item = {submissionId:"123", status:"Wrong Answer", titleSlug:"two-sum"};
  assert.equal(attemptId("a",item),attemptId("a",{...item,submittedAt:new Date().toISOString()}));
  assert.notEqual(attemptId("a",item),attemptId("b",item));
  assert.notEqual(attemptId("a",item),attemptId("a",{...item,submissionId:"124",status:"Accepted"}));
});
