"use client";

import { useCallback, useEffect, useState } from "react";

export type ApiError = "signed-out" | "failed";

interface Result<T> {
  key: string;
  data?: T;
  error?: ApiError;
}

export async function getJson<T>(url: string): Promise<T> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(res.status === 401 ? "signed-out" : "failed");
  return res.json();
}

export const toApiError = (e: unknown): ApiError =>
  e instanceof Error && e.message === "signed-out" ? "signed-out" : "failed";

// GET with real error states. The previous data stays available while a new
// URL loads, so paging does not blank the screen.
export function useApi<T>(url: string) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T> | null>(null);
  const key = `${attempt}:${url}`;

  useEffect(() => {
    let live = true;
    getJson<T>(url)
      .then((data) => live && setResult({ key, data }))
      .catch((e) => live && setResult({ key, error: toApiError(e) }));
    return () => { live = false; };
  }, [key, url]);

  return {
    data: result?.data,
    error: result?.key === key ? result.error : undefined,
    loading: result?.key !== key,
    retry: useCallback(() => setAttempt((n) => n + 1), []),
  };
}
