import { DayTime, WeatherChoice } from "@/features/driving/sim";
import { fromLocalObject, toLocal } from "@/shared/lib/storage";

import { SKY_STORAGE_KEY } from "./constants";

export type Sky = { weather: WeatherChoice; time: DayTime };

const STOCK_SKY: Sky = { weather: WeatherChoice.Clear, time: DayTime.Day };

/** @returns weather and time of day of the last visit, or a clear day */
export const loadSky = (): Sky => {
  let stored: unknown;
  try {
    stored = fromLocalObject(SKY_STORAGE_KEY);
  } catch (error) {
    console.warn("The stored weather could not be read", error);
  }
  if (typeof stored !== "object" || stored === null) return STOCK_SKY;
  const { weather, time } = stored as Partial<Record<keyof Sky, unknown>>;
  return {
    weather:
      Object.values(WeatherChoice).find((value) => value === weather) ??
      STOCK_SKY.weather,
    time:
      Object.values(DayTime).find((value) => value === time) ?? STOCK_SKY.time,
  };
};

/** @param sky - weather and time of day to start with next time */
export const saveSky = (sky: Sky): void => {
  try {
    toLocal(SKY_STORAGE_KEY, sky);
  } catch (error) {
    // Private mode or full storage: the choice still works for this visit
    console.warn("The weather could not be saved", error);
  }
};
