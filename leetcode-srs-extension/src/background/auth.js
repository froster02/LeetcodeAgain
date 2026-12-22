import { getAuth, setAuth } from "../shared/storage.js";
import { apiPost } from "../shared/api-client.js";
import { AUTH_EXPIRY_BUFFER_MS, AUTH_TTL_MS } from "../config/constants.js";
import { API_BASE } from "../config/env.js";

// Serialize only storage mutations. A slow response for an old key must
// never replace a new connection or undo an explicit sign-out.
let writes = Promise.resolve();
function edit(fn) {
  const next = writes.then(fn);
  writes = next.catch(console.error);
  return next;
}

export function startSignIn() {
  return edit(async () => {
    const connect = crypto.randomUUID();
    await chrome.storage.session.set({ pairing: { connect, until: Date.now() + 600000 } });
    await chrome.tabs.create({ url: API_BASE + "/auth/extension?connect=" + connect });
    return { ok: true };
  });
}

let connecting;
export function connectTab(connect, sender) {
  const url = new URL(sender.url);
  if (url.origin !== API_BASE || url.pathname !== "/auth/extension" ||
      !sender.tab?.id || sender.frameId !== 0 || !connect || url.searchParams.get("connect") !== connect) {
    throw new Error("Start sign-in from the extension.");
  }
  if (connecting?.id === connect) return connecting.promise;
  const promise = finishConnection(connect, sender.tab.id).finally(() => {
    if (connecting?.id === connect) connecting = undefined;
  });
  connecting = { id: connect, promise };
  return promise;
}

async function checkPairing(connect) {
  const { pairing } = await chrome.storage.session.get("pairing");
  if (pairing?.connect !== connect || pairing.until < Date.now()) {
    throw new Error("This sign-in link expired. Click Sign in in the extension to try again.");
  }
}

async function finishConnection(connect, tabId) {
  await checkPairing(connect);
  // Fetch in the isolated world of the initiating tab. Only this same-origin
  // request uses the web session. All subsequent uploads use the extension key.
  const [frame] = await chrome.scripting.executeScript({
    target: { tabId },
    args: [API_BASE, connect],
    func: async (origin, id) => {
      if (location.origin !== origin || location.pathname !== "/auth/extension" ||
          new URL(location.href).searchParams.get("connect") !== id) return null;
      const res = await fetch("/api/extension/auth-session", {
        method: "POST", credentials: "same-origin", signal: AbortSignal.timeout(15000),
      });
      return res.ok ? res.json() : { status: res.status };
    },
  });
  const data = frame?.result;
  if (!data?.apiKey || !data.userId) {
    throw new Error(data?.status === 401 ? "Sign in to the dashboard, then reconnect." :
      "Could not connect. Check your network and reopen the extension.");
  }
  return edit(async () => {
    await checkPairing(connect);
    await setAuth({ apiKey: data.apiKey, userId: data.userId, login: data.login,
      expiresAt: data.expiresAt ?? Date.now() + AUTH_TTL_MS });
    await chrome.storage.session.remove("pairing");
    return { ok: true };
  });
}

export function invalidateIfCurrent(apiKey) {
  return edit(async () => {
    const current = await getAuth();
    if (current.apiKey === apiKey) {
      await setAuth({ ...current, apiKey: null, expiresAt: null });
    }
  });
}

export function signOut() {
  return edit(async () => {
    const { apiKey } = await getAuth();
    await chrome.storage.session.remove("pairing");
    await setAuth({ apiKey: null, userId: null, expiresAt: null });
    if (apiKey) apiPost("/api/extension/refresh", { apiKey, signOut: true }).catch(() => {});
    return { ok: true };
  });
}

let renewing;
export async function ensureAuth() {
  const auth = await getAuth();
  if (!auth.apiKey || auth.expiresAt > Date.now() + AUTH_EXPIRY_BUFFER_MS) return auth;
  if (renewing?.key === auth.apiKey) return renewing.promise;
  const promise = renew(auth).finally(() => {
    if (renewing?.key === auth.apiKey) renewing = undefined;
  });
  renewing = { key: auth.apiKey, promise };
  return promise;
}

async function renew(auth) {
  try {
    const res = await apiPost("/api/extension/refresh", { apiKey: auth.apiKey });
    if (res.status === 401) {
      await invalidateIfCurrent(auth.apiKey);
    } else if (res.ok) {
      const data = await res.json();
      if (data.apiKey) await edit(async () => {
        if ((await getAuth()).apiKey === auth.apiKey) {
          await setAuth({ ...auth, apiKey: data.apiKey, expiresAt: data.expiresAt ?? Date.now() + AUTH_TTL_MS });
        }
      });
    }
  } catch {
    // Offline is not a logout. Try the current key and renew on a later alarm.
  }
  return getAuth();
}
