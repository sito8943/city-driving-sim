import { Quaternion, type Vector3 } from "three";

import { SurfaceKind, type TrafficCar } from "@/features/driving/sim";

import { createTrafficSim, PARKED } from "./citySim";

const touching = (a: TrafficCar, b: TrafficCar) =>
  Math.abs(a.y - b.y) < 2 &&
  [-1.3, 0, 1.3].some((i) =>
    [-1.3, 0, 1.3].some(
      (j) =>
        Math.hypot(
          a.x + a.heading.x * i - b.x - b.heading.x * j,
          a.z + a.heading.z * i - b.z - b.heading.z * j,
        ) < 1.5,
    ),
  );

const LEVELS = { rookies: 2, normals: 5, skilled: 2, reckless: 1 };

/** @param place - of the player, parked beside the road */
export const watchHighway = (place: Vector3, minutes: number) => {
  const { sim, traffic } = createTrafficSim(30, 0, LEVELS, 40);
  sim.vehicle.reset({ position: place, rotation: new Quaternion() });
  const { cars } = traffic;
  const report = {
    crashes: 0,
    offRoad: 0,
    jumps: 0,
    seen: 0,
    joined: 0,
    left: 0,
    changes: 0,
    intoCity: 0,
    outOfCity: 0,
    fastest: 0,
    onRight: 0,
    onLeft: 0,
    longestWait: 0,
  };
  const still = cars.map(() => 0);
  const where: string[] = [];
  const note = (what: string, step: number, car: TrafficCar) => {
    if (where.length < 8)
      where.push(
        `${what} at ${(step / 120).toFixed(1)} s in ${car.x.toFixed(1)}, ${car.z.toFixed(1)}: ${car.driver.level} on a ${car.leg.kind}`,
      );
  };
  for (let step = 0; step < minutes * 60 * 120; step += 1) {
    const before = cars.map(({ leg, x, z }) => ({ leg, x, z }));
    sim.step(PARKED);
    cars.forEach((car, index) => {
      const { leg, x, z } = before[index];
      const moved = Math.hypot(car.x - x, car.z - z);
      if (moved > 1) {
        // Moved to another place: nobody may see it appear or go
        const close = Math.min(
          Math.hypot(x - place.x, z - place.z),
          Math.hypot(car.x - place.x, car.z - place.z),
        );
        if (close < 400 && car.leg.kind === "strip") report.seen += 1;
        return;
      }
      // Farther away it may have been moved to a place nearby
      const isNear = Math.hypot(x - place.x, z - place.z) < 400;
      if (isNear && moved > (car.speed + 1) / 120 + 0.06) {
        report.jumps += 1;
        note(`jump of ${moved.toFixed(2)} m`, step, car);
      }
      still[index] = car.speed < 0.1 ? still[index] + 1 / 120 : 0;
      report.longestWait = Math.max(report.longestWait, still[index]);
      if (leg === car.leg) return;
      if (leg.kind === "strip" && car.leg.kind === "strip") {
        const isBeside = leg.left === car.leg || leg.right === car.leg;
        if (isBeside) report.changes += 1;
        if (isBeside && leg.slip) report.joined += 1;
        if (!leg.ramp && car.leg.ramp) report.left += 1;
      }
      if (leg.kind === "strip" && car.leg.kind === "lane") report.intoCity += 1;
      if (leg.kind === "way" && car.leg.kind === "strip") report.outOfCity += 1;
    });
    if (step % 12 !== 0) continue;
    cars.forEach((car, index) => {
      const { leg } = car;
      if (leg.kind === "strip") {
        report.fastest = Math.max(report.fastest, car.speed * 3.6);
        if (leg.right && !leg.right.slip) report.onLeft += 1;
        else if (leg.left && !leg.slip) report.onRight += 1;
      }
      if (sim.place.surfaceAt(car.x, car.z) !== SurfaceKind.Asphalt) {
        report.offRoad += 1;
        note("off road", step, car);
      }
      for (const other of cars.slice(index + 1))
        if (Math.abs(car.x - other.x) < 5 && touching(car, other)) {
          report.crashes += 1;
          note("crash", step, car);
        }
    });
  }
  return { report, where, traffic };
};
