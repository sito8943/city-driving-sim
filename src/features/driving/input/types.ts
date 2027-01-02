export const DriverCommand = {
  ShiftUp: "shiftUp",
  ShiftDown: "shiftDown",
  Reset: "reset",
  Camera: "camera",
  Tuning: "tuning",
  SignalLeft: "signalLeft",
  SignalRight: "signalRight",
  Hazard: "hazard",
  Lights: "lights",
  HighBeam: "highBeam",
  Sound: "sound",
  Pause: "pause",
} as const;

export type DriverCommand = (typeof DriverCommand)[keyof typeof DriverCommand];

export type KeyAction =
  "throttle" | "brake" | "left" | "right" | "handbrake" | "horn";

export type KeyBinding = { hold: KeyAction } | { command: DriverCommand };
