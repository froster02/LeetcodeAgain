"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { ChevronLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

// A practice screen that takes the place of the quest until it is closed.
export function Page({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
  }, []);
  return (
    <div className="mx-auto max-w-3xl">
      <Button variant="ghost" className="-ml-3" onClick={onClose}><ChevronLeft aria-hidden className="size-5" /> Quest</Button>
      <h1 ref={heading} tabIndex={-1} className="mt-2 mb-6 text-4xl outline-none sm:text-5xl">{title}</h1>
      {children}
    </div>
  );
}
