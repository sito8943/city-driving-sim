import { STOCK_FEATURES, STOCK_TUNING } from "@/features/driving/sim";

import type { CarFlags } from "./types";

export const FLAGS_URL = `${import.meta.env.BASE_URL}car-flags.json`;

export const STOCK_FLAGS: CarFlags = {
  features: {
    ...STOCK_FEATURES,
    abs: true,
    tractionControl: true,
    stability: true,
    reverseOnBrake: true,
    signAlert: true,
    mirrors: true,
    turnSignals: true,
    horn: true,
    traffic: true,
    police: true,
    pedestrians: true,
    weather: true,
    dayNight: true,
    autoLights: true,
    sound: true,
  },
  tuning: STOCK_TUNING,
  setup: {},
};

/** Values outside would make the car undrivable or the physics unstable */
export const TUNING_RANGES: Record<
  keyof CarFlags["tuning"],
  readonly [min: number, max: number]
> = {
  steerRate: [0.3, 6],
  steerSlip: [0, 2],
  selfSteer: [0, 1.5],
  selfSteerFree: [0, 0.5],
  absSlip: [0.03, 0.5],
  tractionSlip: [0.03, 0.5],
  stabilityStart: [0.1, 2],
  stabilityFull: [0.2, 3],
};
