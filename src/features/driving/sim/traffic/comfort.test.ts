// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { createTrafficSim, leaveTown, PARKED } from "@/test/citySim";
import { initPhysics } from "@/test/simHarness";

import { STOCK_TRAFFIC } from "./options";

beforeAll(initPhysics);

const share = (values: number[], part: number) =>
  values.sort((a, b) => a - b)[Math.floor(values.length * part)];

describe("how other people drive", () => {
  it("brakes softly, without jerks or brake lights that flicker", () => {
    const { sim, traffic } = createTrafficSim(40, 80);
    leaveTown(sim);
    // Everybody appears standing still
    for (let step = 0; step < 5 * 120; step += 1) sim.step(PARKED);
    const drivers = traffic.cars.map((car) => ({
      car,
      speed: car.speed,
      acceleration: car.acceleration,
      hardest: 0,
      braking: car.braking,
      since: 0,
    }));
    const stops: number[] = [];
    const ends: number[] = [];
    let jerk = 0;
    let changes = 0;
    let flickers = 0;
    for (let step = 0; step < 90 * 120; step += 1) {
      sim.step(PARKED);
      for (const driver of drivers) {
        const { car } = driver;
        const acceleration = (car.speed - driver.speed) * 120;
        if (car.speed > 0.05 && driver.speed > 0.05)
          jerk = Math.max(
            jerk,
            Math.abs(acceleration - driver.acceleration) * 120,
          );
        if (car.speed <= 0.05 && driver.speed > 0.05) {
          stops.push(driver.hardest);
          ends.push(-driver.acceleration);
          driver.hardest = 0;
        }
        driver.hardest = Math.max(driver.hardest, -acceleration);
        driver.since += 1 / 120;
        if (car.braking !== driver.braking) {
          changes += 1;
          if (driver.since < 0.4) flickers += 1;
          driver.since = 0;
        }
        driver.braking = car.braking;
        driver.speed = car.speed;
        driver.acceleration = acceleration;
      }
    }
    expect(stops.length).toBeGreaterThan(60);
    expect(share(stops, 0.5)).toBeLessThan(2.4);
    expect(share(stops, 0.9)).toBeLessThan(3.5);
    expect(share(ends, 0.9)).toBeLessThan(0.5);
    expect(jerk).toBeLessThanOrEqual(STOCK_TRAFFIC.slam + 0.1);
    expect(flickers / changes).toBeLessThan(0.08);
  });
});
