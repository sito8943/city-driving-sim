import { DriverCommand, type KeyBinding } from "./types";

/** By physical key, so WASD stays in place on every keyboard layout */
export const KEYS: Partial<Record<string, KeyBinding>> = {
  KeyW: { hold: "throttle" },
  ArrowUp: { hold: "throttle" },
  KeyS: { hold: "brake" },
  ArrowDown: { hold: "brake" },
  KeyA: { hold: "left" },
  ArrowLeft: { hold: "left" },
  KeyD: { hold: "right" },
  ArrowRight: { hold: "right" },
  Space: { hold: "handbrake" },
  KeyG: { hold: "horn" },
  KeyE: { command: DriverCommand.ShiftUp },
  KeyQ: { command: DriverCommand.ShiftDown },
  KeyR: { command: DriverCommand.Reset },
  KeyC: { command: DriverCommand.Camera },
  KeyT: { command: DriverCommand.Tuning },
  KeyZ: { command: DriverCommand.SignalLeft },
  KeyX: { command: DriverCommand.SignalRight },
  KeyH: { command: DriverCommand.Hazard },
  KeyL: { command: DriverCommand.Lights },
  KeyK: { command: DriverCommand.HighBeam },
  KeyM: { command: DriverCommand.Sound },
  Escape: { command: DriverCommand.Pause },
};

/** Standard gamepad: triggers for pedals, bumpers to shift, D-pad to signal */
export const PAD_BUTTONS = {
  throttle: 7,
  brake: 6,
  handbrake: 0,
  /** Press of the left stick */
  horn: 10,
  commands: [
    [5, DriverCommand.ShiftUp],
    [4, DriverCommand.ShiftDown],
    [3, DriverCommand.Camera],
    [8, DriverCommand.Reset],
    [9, DriverCommand.Pause],
    [14, DriverCommand.SignalLeft],
    [15, DriverCommand.SignalRight],
    [13, DriverCommand.Hazard],
    [12, DriverCommand.Lights],
  ],
} as const;

/** Shown in the controls list: [translation key, keys] */
export const CONTROL_HINTS = [
  ["throttle", "W / ↑"],
  ["brake", "S / ↓"],
  ["reverse", "S / ↓"],
  ["steer", "A D / ← →"],
  ["handbrake", "Space"],
  ["shift", "Q / E"],
  ["signals", "Z / X"],
  ["hazard", "H"],
  ["lights", "L / K"],
  ["horn", "G"],
  ["camera", "C"],
  ["sound", "M"],
  ["tuning", "T"],
  ["reset", "R"],
  ["pause", "Esc"],
] as const;
