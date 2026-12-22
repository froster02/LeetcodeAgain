import { test } from "node:test";
import assert from "node:assert/strict";
import { POST } from "../src/app/api/extension/refresh/route.ts";
import { createApiKey } from "../src/lib/api-keys.ts";
import { prisma } from "../src/lib/prisma.ts";

test("independent installs survive renewals, sign-out and revoked-key retries", async () => {
  const keys = new Map();
  prisma.apiKey.create = async ({ data }) => keys.set(data.keyHash, data);
  prisma.apiKey.updateMany = async ({ where, data }) => {
    assert.ok(where.keyHash);
    const item = keys.get(where.keyHash);
    if (!item || item.revoked || item.expiresAt <= where.expiresAt.gt) return { count: 0 };
    Object.assign(item, data);
    return { count: 1 };
  };
  const send = (key, signOut = false) => POST(new Request("https://example.org/api/extension/refresh", {
    method: "POST", body: JSON.stringify({ apiKey: key.apiKey, signOut }),
  }));
  const first = await createApiKey("same-user");
  const second = await createApiKey("same-user");
  assert.notEqual(first.apiKey, second.apiKey);
  assert.equal((await send(first)).status, 200);
  assert.equal((await send(first, true)).status, 200);
  assert.equal((await send(first)).status, 401);
  assert.equal((await send(second)).status, 200);
  for (const key of keys.values()) key.expiresAt = new Date(0);
  assert.equal((await send(second)).status, 401);
});
