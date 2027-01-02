import { beforeEach, expect, it } from "vitest";

import { STOCK_SIM, WeatherChoice } from "@/features/driving/sim";

import { loadSky, saveSky } from ".";
import { SKY_STORAGE_KEY } from "./constants";

beforeEach(() => localStorage.clear());

const CLEAR_DAY = {
  weather: WeatherChoice.Clear,
  hour: STOCK_SIM.weather.dayHour,
};

it("starts on a clear day, and then as the last time", () => {
  expect(loadSky()).toEqual(CLEAR_DAY);
  const wetNight = { weather: WeatherChoice.Rain, hour: 23.25 };
  saveSky(wetNight);
  expect(loadSky()).toEqual(wetNight);
});

it("ignores what makes no sense", () => {
  const store = (sky: unknown) =>
    localStorage.setItem(SKY_STORAGE_KEY, JSON.stringify(sky));
  store({ weather: "frogs", hour: 19 });
  expect(loadSky()).toEqual({ ...CLEAR_DAY, hour: 19 });
  store({ weather: WeatherChoice.Fog, hour: 31 });
  expect(loadSky()).toEqual({ ...CLEAR_DAY, weather: WeatherChoice.Fog });
});
