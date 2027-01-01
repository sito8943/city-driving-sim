import type { Telemetry } from "./types";

/** Seconds between dashboard updates */
export const TELEMETRY_INTERVAL = 1 / 20;

export const IDLE_TELEMETRY: Telemetry = {
  speed: 0,
  rpm: 0,
  gear: 1,
  throttle: 0,
  brake: 0,
  handbrake: false,
  abs: false,
  tractionControl: false,
  lateralG: 0,
  forwardG: 0,
  wheels: Array.from({ length: 4 }, () => ({ load: 0, slide: 0 })),
};
