import type { KeyAction } from "@/features/driving/input";

export const KEY_CAPS: ReadonlyArray<{ action: KeyAction; label: string }> = [
  { action: "throttle", label: "W" },
  { action: "left", label: "A" },
  { action: "brake", label: "S" },
  { action: "right", label: "D" },
  { action: "handbrake", label: "Space" },
];
