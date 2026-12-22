import { ACTIONS, sendMessage } from "../shared/messaging.js";
import { API_BASE } from "../config/env.js";

// Run only on the dashboard's connection page. The page can request a
// connection but cannot choose another extension as the recipient of a key.
const connect = new URL(location.href).searchParams.get("connect");
let linking;
window.addEventListener("message", async (event) => {
  if (!connect || location.origin !== API_BASE || event.source !== window ||
      event.origin !== location.origin || event.data?.type !== "LEETCODEAGAIN_CONNECT" ||
      event.data.connect !== connect) return;
  linking ??= sendMessage({ action: ACTIONS.CONNECT, connect }, 18000);
  const { ok, error } = await linking;
  window.postMessage({ type: "LEETCODEAGAIN_RESULT", connect, ok, error }, location.origin);
});
