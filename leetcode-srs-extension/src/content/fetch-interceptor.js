import { extractProblemInfo, getLanguageFromEditor } from "./problem-extractor.js";
import { STATUS_MAP } from "../shared/status-map.js";
import { ACTIONS } from "../shared/messaging.js";

export function installInterceptorBridge() {
  window.addEventListener("message", (event) => {
    if (event.source !== window || event.origin !== location.origin) return;
    const d = event.data;
    if (d?.source !== "lcg-interceptor" || !Object.hasOwn(STATUS_MAP, d.status) ||
        !/^[a-z0-9-]+$/i.test(d.slug) || !/^\d+$/.test(d.submissionId)) return;
    const info = extractProblemInfo();
    const same = info.titleSlug === d.slug;
    const payload = {
      submissionId: d.submissionId,
      problemId: String(d.problemId || (same && info.problemId !== "0" ? info.problemId : d.slug)),
      problemName: same ? info.problemName : d.slug.replaceAll("-", " "),
      titleSlug: d.slug, difficulty: same ? info.difficulty : "Medium",
      url: "https://leetcode.com/problems/" + d.slug + "/",
      status: d.status, submittedAt: d.submittedAt,
      language: d.language || getLanguageFromEditor(),
    };
    if (typeof d.typedCode === "string") {
      payload.code = d.typedCode.slice(0, 100000);
      payload.codeLength = d.typedCode.length;
    }
    for (const key of ["runtime", "memory"]) {
      const value = parseFloat(d[key]);
      if (Number.isFinite(value)) payload[key] = Math.round(key === "memory" && value > 100000 ? value / 1048576 : value);
    }
    chrome.runtime.sendMessage({ action: ACTIONS.SUBMISSION_CAPTURED, payload }).catch(console.warn);
  });
}
