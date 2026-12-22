import { cn } from "@/lib/utils";

const LEVEL: Record<string, number> = { Easy: 1, Medium: 2, Hard: 3 };

// Rising bars plus the word, so difficulty never depends on color.
export function Difficulty({ value, className }: { value: string; className?: string }) {
  const level = LEVEL[value] ?? 2;
  return (
    <span className={cn("inline-flex items-baseline gap-1.5 whitespace-nowrap", className)}>
      <svg aria-hidden viewBox="0 0 13 11" className="h-[0.7em] w-[0.85em] shrink-0" fill="currentColor">
        {[1, 2, 3].map((n) => (
          <rect key={n} x={(n - 1) * 5} y={11 - n * 3 - 2} width="3" height={n * 3 + 2} opacity={n <= level ? 1 : 0.3} />
        ))}
      </svg>
      {value}
    </span>
  );
}
