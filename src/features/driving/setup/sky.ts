import { STOCK_SIM, WeatherChoice } from "@/features/driving/sim";
import { fromLocalObject, toLocal } from "@/shared/lib/storage";

import { SKY_STORAGE_KEY } from "./constants";

export type Sky = {
  weather: WeatherChoice;
  /** Of the day, 0 to 24 */
  hour: number;
};

const STOCK_SKY: Sky = {
  weather: WeatherChoice.Clear,
  hour: STOCK_SIM.weather.dayHour,
};

/** @returns weather and hour where the last drive was left, or a clear day */
export const loadSky = (): Sky => {
  let stored: unknown;
  try {
    stored = fromLocalObject(SKY_STORAGE_KEY);
  } catch (error) {
    console.warn("The stored weather could not be read", error);
  }
  if (typeof stored !== "object" || stored === null) return STOCK_SKY;
  const { weather, hour } = stored as Partial<Record<keyof Sky, unknown>>;
  return {
    weather:
      Object.values(WeatherChoice).find((value) => value === weather) ??
      STOCK_SKY.weather,
    hour:
      typeof hour === "number" && hour >= 0 && hour < 24
        ? hour
        : STOCK_SKY.hour,
  };
};

/** @param sky - weather and hour to start with next time */
export const saveSky = (sky: Sky): void => {
  try {
    toLocal(SKY_STORAGE_KEY, sky);
  } catch (error) {
    // Private mode or full storage: the choice still works for this visit
    console.warn("The weather could not be saved", error);
  }
};
