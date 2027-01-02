import { describe, expect, it } from "vitest";

import { SurfaceKind } from "@/features/driving/sim/surface";

import {
  DayTime,
  heightOf,
  hourOf,
  timeAt,
  STOCK_WEATHER,
  Weather,
  WeatherChoice,
  WeatherKind,
} from ".";

const pass = (weather: Weather, seconds: number) => {
  for (let time = 0; time < seconds; time += 0.5) weather.step(0.5);
};

describe("Weather", () => {
  it("starts on a clear day that changes nothing", () => {
    const weather = new Weather();
    pass(weather, 60);
    expect(weather.conditions).toEqual({ speed: 1, headway: 1, grip: 1 });
    expect(weather.gripOn(SurfaceKind.Asphalt, 40)).toBe(1);
    expect(weather.lampsNeeded).toBe(false);
  });

  it("has the sun highest at noon, and under the horizon at night", () => {
    const at = (time: DayTime) => {
      const weather = new Weather({ ...STOCK_WEATHER, dayHour: 14 });
      weather.setHour(hourOf(time, { ...STOCK_WEATHER, dayHour: 14 }));
      return { height: heightOf(weather.sun), dark: weather.dark };
    };
    expect(at(DayTime.Day).height).toBeCloseTo(STOCK_WEATHER.sunHeight, 3);
    expect(at(DayTime.Night).dark).toBe(1);
    for (const time of [DayTime.Dawn, DayTime.Dusk]) {
      expect(at(time).height).toBeGreaterThan(0);
      expect(at(time).height).toBeLessThan(10);
      expect(at(time).dark).toBe(0);
    }
  });

  it("moves the clock at the speed of the options", () => {
    const options = { ...STOCK_WEATHER, dayMinutes: 48 };
    const weather = new Weather(options);
    pass(weather, 120);
    expect(weather.hour).toBeCloseTo(STOCK_WEATHER.dayHour + 1, 2);
    options.dayMinutes = 24;
    pass(weather, 24 * 60);
    expect(weather.hour).toBeCloseTo(STOCK_WEATHER.dayHour + 1, 2);
    options.dayMinutes = 0;
    pass(weather, 60);
    expect(weather.hour).toBeCloseTo(STOCK_WEATHER.dayHour + 1, 2);
    weather.clockOn = false;
    pass(weather, 60);
    expect(weather.hour).toBe(STOCK_WEATHER.dayHour);
  });

  it("goes through dawn, day, dusk and night, in that order", () => {
    const weather = new Weather();
    const seen: DayTime[] = [];
    weather.setHour(hourOf(DayTime.Dawn, STOCK_WEATHER));
    for (let time = 0; time < STOCK_WEATHER.dayMinutes * 60 - 1; time += 1) {
      const now = timeAt(weather.hour, STOCK_WEATHER);
      if (seen.at(-1) !== now) seen.push(now);
      weather.step(1);
    }
    const { Dawn, Day, Dusk, Night } = DayTime;
    expect(seen).toEqual([Dawn, Day, Dusk, Night, Dawn]);
    for (const time of Object.values(DayTime))
      expect(timeAt(hourOf(time, STOCK_WEATHER), STOCK_WEATHER)).toBe(time);
  });

  it("has the same clouds at the same hour, however it got there", () => {
    const [driven, chosen] = [new Weather(), new Weather()];
    pass(driven, 300);
    chosen.setHour(driven.hour);
    for (const part of ["x", "z", "shape"] as const)
      expect(chosen.clouds[part]).toBeCloseTo(driven.clouds[part], 3);
    const other = new Weather({ ...STOCK_WEATHER, cloudSeed: 8 });
    other.setHour(driven.hour);
    expect(other.clouds.x).not.toBeCloseTo(driven.clouds.x, 0);
  });

  it("carries the clouds with the wind, also when the clock stands still", () => {
    const weather = new Weather({
      ...STOCK_WEATHER,
      cloudWind: 10,
      cloudDirection: 90,
    });
    weather.clockOn = false;
    const { x, z } = weather.clouds;
    pass(weather, 60);
    expect(weather.clouds.x - x).toBeCloseTo(600, 3);
    expect(weather.clouds.z - z).toBeCloseTo(0, 3);
  });

  it("leaves less grip on a wet road, and much less when tires float", () => {
    const weather = new Weather();
    weather.setWeather(WeatherChoice.Rain);
    const grip = (kmh: number) =>
      weather.gripOn(SurfaceKind.Asphalt, kmh / 3.6);
    expect(grip(50)).toBeCloseTo(STOCK_WEATHER.wetAsphalt, 5);
    expect(grip(120)).toBeLessThan(grip(50));
    expect(grip(200)).toBeCloseTo(
      STOCK_WEATHER.wetAsphalt * STOCK_WEATHER.floatGrip,
      5,
    );
    expect(weather.conditions.speed).toBeLessThan(1);
    expect(weather.conditions.headway).toBeGreaterThan(1);
  });

  it("changes by itself, and little by little", () => {
    const weather = new Weather({ ...STOCK_WEATHER, changeTime: 1 });
    weather.setWeather(WeatherChoice.Changing);
    const seen = new Set<WeatherKind>();
    let last = { ...weather.air };
    for (let time = 0; time < 3600; time += 0.5) {
      weather.step(0.5);
      seen.add(weather.now);
      for (const name of ["clouds", "rain", "fog"] as const)
        expect(Math.abs(weather.air[name] - last[name])).toBeLessThan(0.02);
      last = { ...weather.air };
    }
    expect(seen.size).toBe(4);
  });

  it("dries slower than it gets wet", () => {
    const weather = new Weather();
    weather.setWeather(WeatherChoice.Rain);
    weather.weatherOn = false;
    pass(weather, 60);
    expect(weather.water).toBeGreaterThan(0.5);
    pass(weather, 300);
    expect(weather.water).toBe(0);
  });
});
