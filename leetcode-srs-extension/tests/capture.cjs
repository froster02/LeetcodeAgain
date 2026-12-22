const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");

test("relative REST URLs, parallel submissions, repeated checks and sample runs", async () => {
  const events = [];
  const location = new URL("https://leetcode.com/problems/two-sum/");
  const window = {
    location,
    fetch: async (_, init) => Response.json(init.response),
    postMessage: data => events.push(data),
  };
  const context = vm.createContext({location, window, URL, XMLHttpRequest: class {}});
  vm.runInContext(fs.readFileSync("dist/content-main.js","utf8"), context);
  const submit = (id, code) => window.fetch("/problems/two-sum/submit/", {
    body: JSON.stringify({typed_code: code}), response: {submission_id: id}
  });
  const check = (id, status_msg) => window.fetch("/submissions/detail/"+id+"/check/", {response:{status_msg}});
  await submit(10, "first");
  await submit(11, "second");
  await check(10,"Wrong Answer");
  await check(11,"Accepted");
  await check(11,"Accepted");
  await check(12,"Accepted");
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(events.map(e => [e.status,e.typedCode]), [["Wrong Answer","first"],["Accepted","second"]]);
});

test("morning reminder fires once across concurrent checks", async () => {
  const esbuild = require("esbuild");
  const script = esbuild.buildSync({entryPoints:["src/background/review-reminder.js"],
    bundle:true,tsconfigRaw:{},write:false,globalName:"reminders",define:{"process.env.API_BASE":'"https://example.org"'}});
  const state = { auth: {apiKey:"test", userId:"user", expiresAt:Date.parse("2026-02-01")} };
  const notifications = [];
  let now = Date.parse("2026-01-01T03:29:00Z");
  const ctx = vm.createContext({
    AbortSignal,
    Date: class extends Date { static now(){ return now; } },
    chrome: {storage:{local:{get: async () => state, set: async obj => Object.assign(state,obj)}},
      notifications:{create:async (...args) => notifications.push(args)}},
    fetch: async () => Response.json({count:1,due:[{problemName:"Two Sum",url:"https://leetcode.com/problems/two-sum/"}]}),
  });
  vm.runInContext(script.outputFiles[0].text,ctx);
  const check = ctx.reminders.checkDueReviews;
  await check();
  assert.equal(notifications.length,0);
  now += 60000;
  await Promise.all([check(),check()]);
  await check();
  assert.equal(notifications.length,1);
  assert.match(notifications[0][1].message,/Two Sum/);
});
