// Uses a fresh browser profile, fake LeetCode data and a local API only.
const { chromium } = require("playwright");
const { execFileSync } = require("node:child_process");
const { createServer } = require("node:http");
const { once } = require("node:events");
const path = require("node:path");
const test = require("node:test");
const assert = require("node:assert/strict");

test("pair once, reopen the popup, import history and distinguish the two sessions", { timeout: 50000 }, async t => {
  let issued = 0, uploaded = 0;
  let signedIn = true, leetcodeSignedIn = true;
  const server = createServer(async (req, res) => {
    const json = (data, code = 200) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    if (req.url.startsWith("/auth/extension?")) {
      res.writeHead(200, { "Content-Type": "text/html" });
      res.end(`<script>
        const connect = new URL(location.href).searchParams.get("connect");
        for(let i=0;i<2;i++) window.postMessage({type:"LEETCODEAGAIN_CONNECT",connect},location.origin);
        addEventListener("message", e => {
          if (e.data.type === "LEETCODEAGAIN_RESULT") document.body.textContent = e.data.ok ? "Connected" : e.data.error;
        });
      </script><body>Connecting</body>`);
      return;
    }
    if (req.url === "/api/extension/auth-session") {
      issued++;
      return json({ userId: "user1", apiKey: "lcg_fixture", login: "demo", expiresAt: Date.now() + 2592000000 });
    }
    if (req.headers["x-api-key"] !== "lcg_fixture" || !signedIn) return json({}, 401);
    if (req.url === "/api/reviews/due") return json({ count: 2, due: [] });
    if (req.url === "/api/sync/history") {
      let body = "";
      for await (const chunk of req) body += chunk;
      if (JSON.parse(body).submissions[0]?.titleSlug === "two-sum") uploaded++;
      return json({ success: true });
    }
    json({}, 404);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.closeAllConnections(); server.close(); });
  const base = "http://127.0.0.1:" + server.address().port;
  const ext = path.resolve("dist-browser-test");
  execFileSync(process.execPath, ["scripts/build.js", "--prod", "--test"], {
    env: { ...process.env, PROD_API_BASE: base },
  });

  const context = await chromium.launchPersistentContext("", {
    channel: "chromium", headless: true,
    args: ["--disable-extensions-except=" + ext, "--load-extension=" + ext],
  });
  t.after(() => context.close());
  context.setDefaultTimeout(8000);
  const worker = context.serviceWorkers()[0] || await context.waitForEvent("serviceworker");
  const popupURL = "chrome-extension://" + new URL(worker.url()).hostname + "/popup.html";

  await context.route("https://leetcode.com/**", route => {
    const url = new URL(route.request().url());
    if (url.pathname === "/api/problems/algorithms/") return route.fulfill({ json: { stat_status_pairs: [] } });
    if (url.pathname === "/api/submissions/") {
      if (!leetcodeSignedIn) return route.fulfill({ status: 401, json: {} });
      return route.fulfill({ json: { submissions_dump: [
        { id: 1, title_slug: "two-sum", status_display: "Accepted", title: "Two Sum", timestamp: Math.floor(Date.now() / 1000) },
      ], has_next: false } });
    }
    if (url.pathname === "/graphql/") return route.fulfill({ json: { data: {} } });
    return route.fulfill({ body: "<html>LeetCode fixture</html>", contentType: "text/html" });
  });

  let popup = await context.newPage();
  await popup.goto(popupURL);
  const page = context.waitForEvent("page");
  await popup.locator("#signIn").click();
  const link = await page;
  await popup.close();
  await link.getByText("Connected", { exact: true }).waitFor();
  assert.equal(issued, 1);
  popup = await context.newPage();
  await popup.goto(popupURL);
  await popup.getByText(/Review 2 problems/).waitFor();
  await popup.locator("summary").click();
  await popup.locator("#sync").click();
  await popup.getByText(/Open leetcode.com/).waitFor();

  const lc = await context.newPage();
  await lc.goto("https://leetcode.com/");
  await popup.locator("#sync").click();
  await popup.getByText(/History checked/).waitFor();
  await popup.reload();
  await popup.getByText(/History checked/).waitFor();
  assert.equal(uploaded, 1);
  leetcodeSignedIn = false;
  await popup.locator("summary").click();
  await popup.locator("#sync").click();
  await popup.getByText(/Your GitHub connection is unchanged/).waitFor();
  assert.match(await popup.locator("#status").innerText(), /Tracking enabled/);
  signedIn = false;
  await popup.reload();
  await popup.getByText("Reconnect with GitHub").waitFor();
  assert.equal(issued, 1);
});
