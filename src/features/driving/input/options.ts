import { number, stockOf, type OptionValues } from "@/shared/lib/options";

export const CONTROL_OPTIONS = {
  /** Pedal travel per second while a key is down, and after it */
  pedalPress: number(3.5, 0.5, 50),
  pedalRelease: number(8, 0.5, 50),
  /** Gamepad stick: travel that does nothing */
  stickDeadzone: number(0.08, 0, 0.5),
  /** Gamepad stick: 1 = even, more = softer near the center */
  stickCurve: number(1.5, 1, 4),
  /** The brake pedal reverses the car below this speed (m/s) */
  reverseBelow: number(0.7, 0.1, 3),
} as const;

export type ControlOptions = OptionValues<typeof CONTROL_OPTIONS>;

export const STOCK_CONTROLS: ControlOptions = stockOf(CONTROL_OPTIONS);
