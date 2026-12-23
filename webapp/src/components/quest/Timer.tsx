"use client";

import { useEffect, useState } from "react";

export function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  return now;
}

export function clock(ms: number) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const parts = [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60];
  return (parts[0] ? parts : parts.slice(1)).map((n, i) => (i ? String(n).padStart(2, "0") : n)).join(":");
}

// Counts down to a time the server stored, so a refresh doesn't reset it.
export function Timer({ deadline, over }: { deadline: string; over: string }) {
  const left = Date.parse(deadline) - useNow();
  return left > 0
    ? <span role="timer" className="font-bold tabular-nums">{clock(left)} left</span>
    : <span className="font-semibold">{over}</span>;
}
