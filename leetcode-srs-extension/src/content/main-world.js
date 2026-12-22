// Only follow verdicts for submissions made in this tab. Looking at an old
// result or running sample tests must never advance the revision schedule.
const pending = new Map();
const source = "lcg-interceptor";

function observe(input, body) {
  const url = new URL(input, location.href);
  if (url.origin !== location.origin) return;
  const submit = url.pathname.match(/\/problems\/([^/]+)\/submit\/?$/);
  const check = url.pathname.match(/^\/submissions\/detail\/(\d+)\/check\/?$/);
  const graphql = /^\/graphql\/?$/.test(url.pathname);
  if (!submit && !check && !graphql) return;
  let payload = {};
  if (typeof body === "string") {
    try { payload = JSON.parse(body); } catch { return; }
  }
  if (graphql && !/submit|checkSubmission/i.test(payload?.query ?? "")) return;
  const variables = payload?.variables ?? payload ?? {};
  const slug = submit?.[1] ?? variables.titleSlug ?? location.pathname.match(/\/problems\/([^/]+)/)?.[1];
  if (!slug) return;
  const started = new Date().toISOString();
  return (data) => {
    const result = data?.data?.checkSubmission ?? data?.data?.submit?.submission ?? data;
    const id = String(check?.[1] ?? result?.submission_id ?? result?.submissionId ??
      result?.id ?? data?.data?.submit?.submissionId ?? variables.submissionId ?? "");
    if (!/^\d+$/.test(id)) return;
    if (submit || data?.data?.submit) {
      if (pending.size >= 50) pending.delete(pending.keys().next().value);
      pending.set(id, {
        slug, submittedAt: started, submissionId: id,
        typedCode: variables.typed_code ?? variables.typedCode,
        language: variables.lang, problemId: variables.question_id ?? variables.questionId,
      });
    }
    const attempt = pending.get(id);
    const status = result?.status_msg ?? result?.statusDisplay;
    if (!attempt || !status || status === "Pending" || status === "Judging") return;
    pending.delete(id);
    window.postMessage({ source, ...attempt, status, runtime: result.status_runtime ?? result.runtime,
      memory: result.status_memory ?? result.memory }, location.origin);
  };
}

const original = window.fetch;
window.fetch = function(input, init) {
  const response = original.apply(this, arguments);
  try {
    const relay = observe(input.url ?? input, init?.body);
    if (relay) response.then(r => r.clone().json()).then(relay).catch(() => {});
  } catch { /* Observation must never retry or interrupt the user's request. */ }
  return response;
};

const { open, send } = XMLHttpRequest.prototype;
const urls = new WeakMap();
XMLHttpRequest.prototype.open = function(method, url) {
  urls.set(this, url);
  return open.apply(this, arguments);
};
XMLHttpRequest.prototype.send = function(body) {
  try {
    const relay = observe(urls.get(this), body);
    if (relay) this.addEventListener("load", () => {
      try { relay(this.responseType === "json" ? this.response : JSON.parse(this.responseText)); } catch {}
    }, { once: true });
  } catch {}
  return send.apply(this, arguments);
};
