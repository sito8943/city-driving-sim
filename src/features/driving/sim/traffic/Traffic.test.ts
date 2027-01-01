// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { Control, LightColor, SurfaceKind } from "@/features/driving/sim";
import { createTrafficSim, leaveTown, PARKED } from "@/test/citySim";
import { initPhysics } from "@/test/simHarness";

import type { TrafficCar } from "./TrafficCar";

beforeAll(initPhysics);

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

describe("traffic", () => {
  it("flows for two minutes, by the rules and without a crash", () => {
    const { sim, traffic } = createTrafficSim(40, 80);
    leaveTown(sim);
    const { cars, people } = traffic;
    const still = cars.map(() => 0);
    const report = {
      crashes: 0,
      offRoad: 0,
      speeding: 0,
      ranRed: 0,
      ranStop: 0,
      turns: 0,
      longestWait: 0,
      runOver: 0,
      jaywalking: 0,
      crossings: 0,
      distance: 0,
    };
    for (let step = 0; step < 2 * 60 * 120; step += 1) {
      const before = cars.map(({ leg }) => leg);
      sim.step(PARKED);
      cars.forEach((car, index) => {
        report.distance += car.speed / 120;
        still[index] = car.speed < 0.1 ? still[index] + 1 / 120 : 0;
        report.longestWait = Math.max(report.longestWait, still[index]);
        const leg = before[index];
        // Changing lane is not crossing the line
        if (leg.kind !== "lane" || car.leg.kind === "lane") return;
        report.turns += 1;
        const light = sim.place.lightFor(leg.approach);
        if (light === LightColor.Red) report.ranRed += 1;
        if (leg.approach.control === Control.Stop && car.speed > 4)
          report.ranStop += 1;
      });
      if (step % 12 !== 0) continue;
      for (const walker of people.walkers) {
        const kind = sim.place.surfaceAt(walker.x, walker.z);
        const onRoad = kind === SurfaceKind.Asphalt;
        if (onRoad && walker.way.crossing) report.crossings += 1 / 10;
        if (onRoad && !walker.way.crossing) report.jaywalking += 1;
        for (const car of cars) {
          const [x, z] = [walker.x - car.x, walker.z - car.z];
          const along = x * car.heading.x + z * car.heading.z;
          const aside = x * car.heading.z - z * car.heading.x;
          if (Math.abs(along) < 2.05 && Math.abs(aside) < 0.9)
            report.runOver += 1;
        }
      }
      cars.forEach((car, index) => {
        if (sim.place.surfaceAt(car.x, car.z) !== SurfaceKind.Asphalt)
          report.offRoad += 1;
        const { leg } = car;
        const { street } = (leg.kind === "way" ? leg.from : leg).approach;
        if (car.speed * 3.6 > street.limitKmh + 5) report.speeding += 1;
        for (const other of cars.slice(index + 1))
          if (Math.abs(car.x - other.x) < 5 && overlap(car, other))
            report.crashes += 1;
      });
    }
    expect(report).toMatchObject({
      crashes: 0,
      offRoad: 0,
      speeding: 0,
      ranRed: 0,
      ranStop: 0,
      runOver: 0,
      jaywalking: 0,
    });
    expect(report.turns).toBeGreaterThan(130);
    expect(report.crossings).toBeGreaterThan(200);
    expect(report.longestWait).toBeLessThan(90);
  });
});
