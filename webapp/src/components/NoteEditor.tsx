"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { ReviewItem } from "@/lib/review-view";

const NOTE_MAX = 300;

interface Props {
  item: ReviewItem;
  onSaved: (id: string, note: string | null) => void;
  onClose: () => void;
}

export function NoteEditor({ item, onSaved, onClose }: Props) {
  const [draft, setDraft] = useState(item.note ?? "");
  const [saving, setSaving] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  // The editor goes away when it closes, so hand focus back to the button that opens it.
  const close = () => {
    const parent = root.current?.closest("td, article");
    onClose();
    requestAnimationFrame(() => parent?.querySelector<HTMLElement>("[data-note-button]")?.focus());
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/reviews/${item.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: draft }),
      });
      if (!res.ok) throw new Error();
      const json = await res.json();
      onSaved(item.id, json.review?.note ?? null);
      toast.success(draft.trim() ? "Note saved" : "Note cleared");
      close();
    } catch {
      toast.error("Couldn’t save the note. Your text is still here, so try again.");
      setSaving(false);
    }
  };

  return (
    <div ref={root} className="space-y-2">
      <Textarea
        autoFocus
        value={draft}
        maxLength={NOTE_MAX}
        rows={3}
        aria-label={`Note for ${item.problemName}`}
        placeholder="Approach, pitfalls, pattern"
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Escape") close();
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void save();
        }}
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={save} disabled={saving}>{saving ? "Saving…" : "Save note"}</Button>
        <Button size="sm" variant="ghost" onClick={close} disabled={saving}>Cancel</Button>
        <span className="ml-auto text-sm tabular-nums text-muted-foreground">{draft.length}/{NOTE_MAX}</span>
      </div>
    </div>
  );
}
