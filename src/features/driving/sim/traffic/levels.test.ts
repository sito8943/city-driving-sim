// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { Weather } from "@/features/driving/sim/weather";
import { createTrafficSim, leaveTown, PARKED } from "@/test/citySim";
import { initPhysics } from "@/test/simHarness";

import { Driver } from "./Driver";
import { DriverLevel, levelFor, STOCK_LEVELS } from "./levels";
import { STOCK_TRAFFIC } from "./options";
import type { TrafficCar } from "./TrafficCar";

beforeAll(initPhysics);

const only = (level: DriverLevel) =>
  ({
    ...STOCK_LEVELS,
    ...Object.fromEntries(
      Object.values(DriverLevel).map((name) => [
        name,
        { ...STOCK_LEVELS[name], share: name === level ? 1 : 0 },
      ]),
    ),
  }) as typeof STOCK_LEVELS;

const driver = (level: DriverLevel) =>
  new Driver(
    {
      ...only(level),
      traffic: STOCK_TRAFFIC,
      conditions: new Weather().conditions,
    },
    0.5,
    0.5,
  );

const overlap = (a: TrafficCar, b: TrafficCar) =>
  [-1.3, 0, 1.3].some((i) =>
    [-1.3, 0, 1.3].some(
      (j) =>
        Math.hypot(
          a.x + a.heading.x * i - b.x - b.heading.x * j,
          a.z + a.heading.z * i - b.z - b.heading.z * j,
        ) < 1.5,
    ),
  );

describe("who drives", () => {
  it("shares out the levels as asked", () => {
    const count = (name: DriverLevel) =>
      Array.from({ length: 1000 }, (_, index) =>
        levelFor(index / 1000, STOCK_LEVELS),
      ).filter((level) => level === name).length;
    expect(Object.values(DriverLevel).map(count)).toEqual([200, 500, 200, 100]);
    expect(driver(DriverLevel.Skilled).level).toBe(DriverLevel.Skilled);
  });

  it("is normal when every level is at zero", () => {
    const none = { ...STOCK_LEVELS[DriverLevel.Normal], share: 0 };
    expect(
      levelFor(0.3, {
        rookies: none,
        normals: none,
        skilled: none,
        reckless: none,
      }),
    ).toBe(DriverLevel.Normal);
  });
});

describe("one driver", () => {
  const timeToGo = (level: DriverLevel) => {
    const person = driver(level);
    for (let time = 0; time < 10; time += 0.05)
      if (person.decide(1, true, 0.05) > 0) return time;
    return Infinity;
  };

  it("takes longer to get going the less it knows", () => {
    expect(timeToGo(DriverLevel.Rookie)).toBeGreaterThan(1.5);
    expect(timeToGo(DriverLevel.Normal)).toBeLessThan(0.6);
    expect(timeToGo(DriverLevel.Reckless)).toBeLessThan(0.1);
  });

  it("notices late that it has to brake, but never in an emergency", () => {
    const rookie = driver(DriverLevel.Rookie);
    for (let time = 0; time < 2; time += 0.05) rookie.decide(1, false, 0.05);
    expect(rookie.decide(-1.5, false, 0.05)).toBe(1);
    expect(rookie.decide(-6, false, 0.05)).toBe(-6);
    for (let time = 0; time < 1; time += 0.05) rookie.decide(-1.5, false, 0.05);
    expect(rookie.decide(-1.5, false, 0.05)).toBe(-1.5);
  });
});

describe("all of them together", () => {
  it("drive each in their own way, and never into each other", () => {
    const { sim, traffic } = createTrafficSim(60, 60, {
      rookies: 1,
      normals: 1,
      skilled: 1,
      reckless: 1,
    });
    leaveTown(sim);
    const { cars, people } = traffic;
    const fastest = { rookies: 0, normals: 0, skilled: 0, reckless: 0 };
    let crashes = 0;
    let offRoad = 0;
    let runOver = 0;
    let changes = 0;
    for (let step = 0; step < 60 * 120; step += 1) {
      const before = cars.map(({ changing }) => changing);
      sim.step(PARKED);
      cars.forEach((car, index) => {
        if (car.changing && !before[index]) changes += 1;
        const { leg } = car;
        const { street } = (leg.kind === "way" ? leg.from : leg).approach;
        const share = (car.speed * 3.6) / street.limitKmh;
        const { level } = car.driver;
        fastest[level] = Math.max(fastest[level], share);
      });
      if (step % 24 !== 0) continue;
      cars.forEach((car, index) => {
        if (sim.place.surfaceAt(car.x, car.z) !== "asphalt") offRoad += 1;
        for (const other of cars.slice(index + 1))
          if (Math.abs(car.x - other.x) < 5 && overlap(car, other))
            crashes += 1;
        for (const walker of people.walkers) {
          const [x, z] = [walker.x - car.x, walker.z - car.z];
          const along = x * car.heading.x + z * car.heading.z;
          const aside = x * car.heading.z - z * car.heading.x;
          if (Math.abs(along) < 2.05 && Math.abs(aside) < 0.9) runOver += 1;
        }
      });
    }
    expect({ crashes, offRoad, runOver }).toEqual({
      crashes: 0,
      offRoad: 0,
      runOver: 0,
    });
    expect(changes).toBeGreaterThan(3);
    expect(fastest.rookies).toBeLessThan(0.85);
    expect(fastest.normals).toBeLessThan(1.05);
    expect(fastest.reckless).toBeGreaterThan(1.15);
  });
});
