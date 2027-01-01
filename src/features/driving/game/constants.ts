import { TurnSignal } from "@/features/driving/sim";

import type { Telemetry } from "./types";

/** Seconds between dashboard updates */
export const TELEMETRY_INTERVAL = 1 / 20;

/** Other cars and people in the city */
export const TRAFFIC = { cars: 40, people: 80 };

/** Excess allowed before the sign blinks (km/h) */
export const SPEED_TOLERANCE = 3;

export const IDLE_TELEMETRY: Telemetry = {
  speed: 0,
  rpm: 0,
  gear: 1,
  throttle: 0,
  brake: 0,
  handbrake: false,
  abs: false,
  tractionControl: false,
  stability: false,
  signal: TurnSignal.Off,
  arrows: { left: false, right: false },
  notice: undefined,
  tooFast: false,
  inside: false,
  lateralG: 0,
  forwardG: 0,
  held: [],
  wheels: Array.from({ length: 4 }, () => ({ load: 0, slide: 0 })),
};
