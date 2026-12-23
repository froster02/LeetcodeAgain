"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import type { QuestState } from "@/lib/quest/types";
import { getJson, toApiError, type ApiError } from "@/lib/use-api";
import { celebrate } from "./celebrate";

export type Act = (body: { action: string; [key: string]: unknown }) => Promise<boolean>;

const POLL = 20000;

export function useQuest() {
  const [quest, setQuest] = useState<QuestState | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [busy, setBusy] = useState(false);
  const latest = useRef<QuestState | null>(null);
  const turn = useRef(0); // Drops answers that a newer request has overtaken.
  const acting = useRef(false);

  const show = useCallback((next: QuestState) => {
    const before = latest.current;
    latest.current = next;
    setQuest(next);
    setError(null);
    celebrate(before, next);
    if (next.achievements.some((a) => a.isNew)) {
      void fetch("/api/quest", { method: "POST", headers: { "Content-Type": "application/json" }, body: '{"action":"seen"}' });
    }
  }, []);

  const refresh = useCallback(async () => {
    if (acting.current) return;
    const mine = ++turn.current;
    try {
      const next = await getJson<QuestState>("/api/quest");
      if (mine === turn.current) show(next);
    } catch (e) {
      if (mine === turn.current) setError(toApiError(e));
    }
  }, [show]);

  const act: Act = useCallback(async (body) => {
    if (acting.current) return false;
    acting.current = true;
    turn.current++;
    setBusy(true);
    try {
      const res = await fetch("/api/quest", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      if (res.status === 401) { setError("signed-out"); return false; }
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        toast.error(res.status === 409 && data?.error ? data.error : "That didn’t save. Check your connection and try again.");
        return false;
      }
      show(data);
      return true;
    } catch {
      toast.error("That didn’t save. Check your connection and try again.");
      return false;
    } finally {
      acting.current = false;
      setBusy(false);
    }
  }, [show]);

  useEffect(() => {
    const first = window.setTimeout(refresh);
    const timer = window.setInterval(() => { if (!document.hidden) void refresh(); }, POLL);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [refresh]);

  return { quest, error, busy, act, refresh };
}
