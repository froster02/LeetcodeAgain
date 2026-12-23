import { toast } from "sonner";
import type { QuestState } from "@/lib/quest/types";

let audio: AudioContext | null = null;

// Short notes made in the browser, so there are no sound files to load.
export function playNotes(notes: number[]) {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    notes.forEach((frequency, i) => {
      const at = audio!.currentTime + i * 0.11;
      const tone = audio!.createOscillator(), volume = audio!.createGain();
      tone.type = "triangle";
      tone.frequency.value = frequency;
      volume.gain.setValueAtTime(0.0001, at);
      volume.gain.exponentialRampToValueAtTime(0.12, at + 0.02);
      volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.3);
      tone.connect(volume).connect(audio!.destination);
      tone.start(at);
      tone.stop(at + 0.32);
    });
  } catch {
    // Sound is a bonus. Some browsers block it until the page is clicked.
  }
}

export const SOUNDS = { xp: [523, 659], quest: [523, 659, 784, 1047], level: [392, 523, 659, 784, 1047] };

// Says what changed between two states. The first load stays quiet.
export function celebrate(before: QuestState | null, now: QuestState) {
  if (!before) return;
  const gained = now.xp.total - before.xp.total;
  const levelUp = gained > 0 && now.xp.level !== before.xp.level;
  const finished = !before.daily.finishedAt && !!now.daily.finishedAt && before.daily.id === now.daily.id;
  const boss = !!before.boss.run && !before.boss.run.finishedAt && !!now.boss.run?.finishedAt;

  if (levelUp) toast.success(`Level up: ${now.xp.level}`, { description: `You have ${now.xp.total.toLocaleString("en-US")} XP.` });
  else if (boss) toast.success("Boss beaten", { description: `+${gained} XP` });
  else if (gained > 0) toast.success(`+${gained} XP`, finished ? { description: "Today’s quest is complete." } : undefined);

  for (const a of now.achievements) {
    if (a.isNew && !before.achievements.find((b) => b.key === a.key)?.unlockedAt) {
      toast.success(a.name, { description: `Achievement unlocked. New title: ${a.title}` });
    }
  }
  if (now.profile.sound && gained > 0) playNotes(levelUp ? SOUNDS.level : finished || boss ? SOUNDS.quest : SOUNDS.xp);
}
