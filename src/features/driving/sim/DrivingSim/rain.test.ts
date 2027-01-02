// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { STOCK_SIM, WeatherChoice } from "@/features/driving/sim";
import { createTrafficSim, PARKED } from "@/test/citySim";
import {
  createSim,
  driveUntil,
  initPhysics,
  pedals,
  speedKmh,
} from "@/test/simHarness";

beforeAll(initPhysics);

describe("in the rain", () => {
  it("needs half as much road again to stop from 100 km/h", () => {
    const sim = createSim();
    sim.setSky(WeatherChoice.Rain, STOCK_SIM.weather.dayHour);
    driveUntil(sim, pedals({ throttle: 1 }), () => speedKmh(sim) >= 100);
    const start = sim.carPose.position.z;
    driveUntil(sim, pedals({ brake: 1 }), () => speedKmh(sim) < 0.5);
    const distance = sim.carPose.position.z - start;
    // Dry it is 36 to 43 m. Good tires on wet asphalt: 50 to 65 m
    expect(distance).toBeGreaterThan(50);
    expect(distance).toBeLessThan(65);
  });

  it("turns lamps on by itself, and traffic goes slower without hits", () => {
    const meters = (weather: WeatherChoice) => {
      const { sim, traffic } = createTrafficSim(40);
      sim.setSky(weather, STOCK_SIM.weather.dayHour);
      let sum = 0;
      for (let step = 0; step < 50 * 120; step += 1) {
        sim.step(PARKED);
        for (const { speed } of traffic.cars) sum += speed / 120;
      }
      expect(traffic.cars.every(({ loose }) => loose === undefined)).toBe(true);
      return { sum, beam: sim.headlights.beam };
    };
    const [dry, wet] = [
      meters(WeatherChoice.Clear),
      meters(WeatherChoice.Rain),
    ];
    expect(wet.sum).toBeLessThan(dry.sum);
    expect([dry.beam, wet.beam]).toEqual(["off", "low"]);
  });
});
