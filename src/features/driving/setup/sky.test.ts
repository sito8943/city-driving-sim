import { beforeEach, expect, it } from "vitest";

import { DayTime, WeatherChoice } from "@/features/driving/sim";

import { loadSky, saveSky } from ".";
import { SKY_STORAGE_KEY } from "./constants";

beforeEach(() => localStorage.clear());

const CLEAR_DAY = { weather: WeatherChoice.Clear, time: DayTime.Day };

it("starts on a clear day, and then as the last time", () => {
  expect(loadSky()).toEqual(CLEAR_DAY);
  const wetNight = { weather: WeatherChoice.Rain, time: DayTime.Night };
  saveSky(wetNight);
  expect(loadSky()).toEqual(wetNight);
});

it("ignores what makes no sense", () => {
  localStorage.setItem(
    SKY_STORAGE_KEY,
    JSON.stringify({ weather: "frogs", time: DayTime.Dusk }),
  );
  expect(loadSky()).toEqual({ ...CLEAR_DAY, time: DayTime.Dusk });
});
