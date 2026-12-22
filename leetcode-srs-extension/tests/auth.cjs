const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const { buildSync } = require("esbuild");

const script = buildSync({
  entryPoints: ["src/background/auth.js"], bundle: true, write: false,
  globalName: "session", tsconfigRaw: {}, define: { "process.env.API_BASE": '"https://example.org"' },
}).outputFiles[0].text;

function setup(fetch) {
  const state = { auth: { userId: "alice", apiKey: "previous", expiresAt: Date.now() + 1000 } };
  const ctx = vm.createContext({
    console, AbortSignal, fetch, URL, crypto,
    chrome: { storage: { local: { get: async () => state, set: async patch => Object.assign(state, patch) } } },
  });
  vm.runInContext(script, ctx);
  return { state, session: ctx.session };
}

test("concurrent alarms renew once during the final week", async () => {
  let count = 0;
  const { session, state } = setup(async (_url, init) => {
    count++;
    assert.equal(JSON.parse(init.body).apiKey, "previous");
    return Response.json({ apiKey:"previous", expiresAt: Date.now() + 30 * 86400000 });
  });
  await Promise.all([session.ensureAuth(), session.ensureAuth(), session.ensureAuth()]);
  await session.ensureAuth();
  assert.equal(count, 1);
  assert.ok(state.auth.expiresAt > Date.now() + 7 * 86400000);
});

test("a delayed 401 cannot clear a newer login", async () => {
  const { session, state } = setup(async () => {
    state.auth = { userId: "bob", apiKey: "new" };
    return Response.json({}, { status: 401 });
  });
  await session.ensureAuth();
  await session.invalidateIfCurrent("previous");
  assert.equal(state.auth.apiKey, "new");
});

test("network failure preserves the session and expired keys preserve the queue owner", async () => {
  const { session, state } = setup(async () => { throw new Error("Offline"); });
  await session.ensureAuth();
  assert.equal(state.auth.apiKey, "previous");
  await session.invalidateIfCurrent("previous");
  assert.equal(state.auth.apiKey, null);
  assert.equal(state.auth.userId, "alice");
});
