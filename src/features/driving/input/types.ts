export const DriverCommand = {
  ShiftUp: "shiftUp",
  ShiftDown: "shiftDown",
  Reset: "reset",
  Camera: "camera",
  Tuning: "tuning",
  SignalLeft: "signalLeft",
  SignalRight: "signalRight",
  Hazard: "hazard",
  Sound: "sound",
  Pause: "pause",
} as const;

export type DriverCommand = (typeof DriverCommand)[keyof typeof DriverCommand];

export type KeyAction = "throttle" | "brake" | "left" | "right" | "handbrake";

export type KeyBinding = { hold: KeyAction } | { command: DriverCommand };
