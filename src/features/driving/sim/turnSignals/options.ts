import { number, stockOf, type OptionValues } from "@/shared/lib/options";

export const SIGNAL_OPTIONS = {
  /** Seconds on, and the same off: 90 blinks per minute, as the law asks */
  blinkTime: number(0.333, 0.15, 1),
  /** Less turning than this is a lane change, and the signal stays (rad) */
  turnAngle: number(0.6, 0.1, 3),
  /** The turn is over after this much straight road (m) */
  straightDistance: number(2, 0, 50),
} as const;

export type SignalOptions = OptionValues<typeof SIGNAL_OPTIONS>;

export const STOCK_SIGNALS: SignalOptions = stockOf(SIGNAL_OPTIONS);
