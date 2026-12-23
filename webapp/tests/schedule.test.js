import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAccepted, day, attemptId, QUEST_START, scheduleDays } from "../src/lib/schedule.ts";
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
test("problems first solved from launch day follow the longer schedule and keep its gaps", () => {
  const start = Date.parse(QUEST_START + "T10:00:00Z");
  const on = (state, days) => applyAccepted(state, new Date(start + days * 86400000));
  const offset = (s) => Math.round((Date.parse(day(s.nextReviewAt)) - Date.parse(QUEST_START)) / 86400000);
  let s = on(null, 0);
  for (const due of [1, 3, 7, 14, 30]) { assert.equal(offset(s), due); s = on(s, due); }
  assert.equal(s.mastered, true);
  const late = on(on(null, 0), 10); // nine days late for day 1
  assert.equal(offset(late), 12);
  assert.equal(offset(on(late, 12)), 16);
  assert.deepEqual(scheduleDays(new Date(start - 86400000)), [7, 14, 21]);
});
