"use client";

import { useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { BookOpen, Monitor, Moon, Sun } from "lucide-react";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

const MODES = [
  { value: "read", label: "Read mode", hint: "Warm paper, low glare", icon: BookOpen },
  { value: "system", label: "System default", hint: "Follows your device", icon: Monitor },
  { value: "light", label: "Light", hint: "Bright and crisp", icon: Sun },
  { value: "dark", label: "Dark", hint: "For low light", icon: Moon },
] as const;

const subscribe = () => () => {};

// The saved choice is only known in the browser, so it is undefined on the server.
function useColorMode() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  return { mode: mounted ? theme : undefined, setMode: setTheme };
}

export function ThemePicker() {
  const { mode, setMode } = useColorMode();
  const current = MODES.find((m) => m.value === mode);
  const Icon = current?.icon ?? Monitor;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={current ? `Color mode: ${current.label}` : "Color mode"}
        className="inline-flex h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 font-semibold hover:bg-muted aria-expanded:bg-muted"
      >
        <Icon aria-hidden className={cn("size-5", !current && "opacity-0")} />
        <span className="hidden sm:inline">{current?.label ?? "Color mode"}</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuRadioGroup aria-label="Color mode" value={mode} onValueChange={setMode}>
          {MODES.map((m) => (
            <DropdownMenuRadioItem key={m.value} value={m.value} closeOnClick>
              <m.icon aria-hidden className="size-5" />
              <span>
                <span className="block font-semibold">{m.label}</span>
                <span className="block text-sm text-muted-foreground">{m.hint}</span>
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function ThemeChoices() {
  const { mode, setMode } = useColorMode();
  return (
    <fieldset>
      <legend className="sr-only">Color mode</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {MODES.map((m) => (
          <label
            key={m.value}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-input bg-card px-4 py-3 hover:bg-muted has-checked:border-primary has-checked:ring-1 has-checked:ring-primary has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
          >
            <input
              type="radio"
              name="color-mode"
              value={m.value}
              checked={mode === m.value}
              onChange={() => setMode(m.value)}
              className="size-4 accent-primary outline-none"
            />
            <m.icon aria-hidden className="size-5" />
            <span>
              <span className="block font-semibold">{m.label}</span>
              <span className="block text-sm text-muted-foreground">{m.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
