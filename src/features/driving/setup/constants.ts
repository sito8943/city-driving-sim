import type { NumericSetting, SettingRange } from "./types";

export const SETUP_STORAGE_KEY = "city-driving-sim:setup";
export const PLACE_STORAGE_KEY = "city-driving-sim:place";
export const SKY_STORAGE_KEY = "city-driving-sim:sky";
export const SOUND_STORAGE_KEY = "city-driving-sim:sound";

/** Driver aids the player can switch */
export const AIDS = ["abs", "tractionControl", "stability"] as const;

export const SETTING_RANGES: Record<NumericSetting, SettingRange> = {
  grip: { min: 0.6, max: 1.4, step: 0.05 },
  power: { min: 0.5, max: 2.5, step: 0.05 },
  brakes: { min: 0.5, max: 1.5, step: 0.05 },
  brakeBias: { min: 0.4, max: 0.85, step: 0.01 },
  springs: { min: 0.5, max: 2, step: 0.05 },
  dampers: { min: 0.3, max: 2, step: 0.05 },
  antiRoll: { min: 0, max: 2.5, step: 0.05 },
  steeringSpeed: { min: 0.5, max: 2, step: 0.05 },
};
