import { Beam, STOCK_SIM, TurnSignal } from "@/features/driving/sim";

import type { Telemetry } from "./types";

/** Longest frame that counts: after a pause, time does not jump (s) */
export const LONGEST_FRAME = 0.1;

/** Pedal travel that turns the brake lights on */
export const BRAKE_LIGHTS = 0.02;

export const IDLE_TELEMETRY: Telemetry = {
  speed: 0,
  rpm: 0,
  limiterRpm: STOCK_SIM.car.limiterRpm,
  gear: 1,
  throttle: 0,
  brake: 0,
  handbrake: false,
  abs: false,
  tractionControl: false,
  stability: false,
  signal: TurnSignal.Off,
  arrows: { left: false, right: false },
  beam: Beam.Off,
  hour: STOCK_SIM.weather.dayHour,
  notice: undefined,
  tooFast: false,
  police: undefined,
  inside: false,
  lateralG: 0,
  forwardG: 0,
  held: [],
  wheels: Array.from({ length: 4 }, () => ({ load: 0, slide: 0 })),
};
