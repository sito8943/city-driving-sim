// @vitest-environment node
import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { createTrafficSim, leaveTown, PARKED } from "@/test/citySim";
import { initPhysics, pedals } from "@/test/simHarness";

import { Offense } from "@/features/driving/sim/rules";
import type { RoadUser } from "@/features/driving/sim/traffic";

import { Sight } from "./Sight";
import { PoliceStatus } from "./types";

beforeAll(initPhysics);

/** One police car in an empty city, and the player in front of it */
const meetPolice = (distance: number) => {
  const { sim, traffic } = createTrafficSim(1, 0, undefined, 0, 1);
  const { police } = sim;
  const [officer] = traffic.cars;
  if (!police) throw new Error("No police");
  leaveTown(sim);
  const isReady = () =>
    officer.leg.kind === "lane" &&
    officer.at > 8 &&
    officer.toEnd > distance + 45;
  for (let step = 0; step < 120 * 120 && !isReady(); step += 1)
    sim.step(PARKED);
  const { heading } = officer;
  sim.vehicle.reset({
    position: new Vector3(
      officer.x + heading.x * distance,
      0.05,
      officer.z + heading.z * distance,
    ),
    rotation: new Quaternion().setFromAxisAngle(
      new Vector3(0, 1, 0),
      officer.yaw,
    ),
  });
  const direction = { ...heading };
  /** Pushes the car along, at a fixed speed */
  const roll = (kmh: number, seconds: number) => {
    for (let step = 0; step < seconds * 120; step += 1) {
      const { y } = sim.vehicle.body.linvel();
      const speed = kmh / 3.6;
      sim.vehicle.body.setLinvel(
        { x: direction.x * speed, y, z: direction.z * speed },
        true,
      );
      sim.step(pedals());
    }
  };
  const stop = (seconds: number) => {
    for (let step = 0; step < seconds * 120; step += 1) sim.step(PARKED);
  };
  return { sim, police, officer, roll, stop };
};

describe("the police", () => {
  it("ignore a driver who keeps the limit", () => {
    const { police, roll } = meetPolice(20);
    roll(28, 4);
    expect(police.report.status).toBe(PoliceStatus.Calm);
    expect(police.unseen).toBe(0);
  });

  it("chase who they see, and only write it down once they catch it", () => {
    const { sim, police, officer, roll, stop } = meetPolice(20);
    roll(60, 1.9);
    expect(police.report.status).toBe(PoliceStatus.Chase);
    expect(officer.duty).toBeDefined();
    expect(police.record).toEqual([]);
    stop(12);
    expect(police.report).toMatchObject({
      status: PoliceStatus.Calm,
      outcome: { kind: "caught" },
    });
    expect(officer.duty).toBeUndefined();
    expect(police.record[0]).toMatchObject({ kind: Offense.Speeding });
    // Once paid for, it does not start again
    stop(5);
    expect(police.report.status).toBe(PoliceStatus.Calm);
    expect(sim.summary.deeds).toEqual(police.record);
  });

  it("lose a driver they do not see for a while, who pays nothing", () => {
    const { sim, police, roll, stop } = meetPolice(20);
    roll(60, 1.9);
    expect(police.report.status).toBe(PoliceStatus.Chase);
    leaveTown(sim);
    stop(15);
    expect(police.report.status).toBe(PoliceStatus.Chase);
    expect(police.report.lost).toBeGreaterThan(0.5);
    stop(7);
    expect(police.report).toMatchObject({
      status: PoliceStatus.Calm,
      outcome: { kind: "escaped" },
    });
    expect(police.record).toEqual([]);
    expect(police.unseen).toBeGreaterThan(0);
  });

  it("never know what nobody saw", () => {
    const { sim, police, stop } = meetPolice(20);
    leaveTown(sim);
    for (let step = 0; step < 240; step += 1) {
      sim.vehicle.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      sim.step(PARKED);
    }
    police.reset();
    // Far away, along the highway and against it
    sim.vehicle.reset({
      position: new Vector3(1300, 0.05, -7.75),
      rotation: new Quaternion().setFromAxisAngle(
        new Vector3(0, 1, 0),
        Math.PI / 2,
      ),
    });
    for (let step = 0; step < 6 * 120; step += 1) {
      const { y } = sim.vehicle.body.linvel();
      sim.vehicle.body.setLinvel({ x: 25, y, z: 0 }, true);
      sim.step(pedals());
    }
    stop(1);
    expect(police.report.status).toBe(PoliceStatus.Calm);
    expect(police.unseen).toBe(1);
  });

  it("catch who goes back to the start, or ends the drive, in a chase", () => {
    const { sim, police, roll } = meetPolice(20);
    roll(60, 1.9);
    expect(sim.finish().deeds).toHaveLength(1);
    sim.startOver();
    expect(police.record).toEqual([]);
    expect(sim.summary).toMatchObject({ seconds: 0, deeds: [], unseen: 0 });
  });

  it("do nothing when they are switched off", () => {
    const { police, roll } = meetPolice(20);
    police.enabled = false;
    roll(60, 1.9);
    expect(police.report.status).toBe(PoliceStatus.Calm);
  });
});

describe("chases", () => {
  it("find the way to somebody in another street", () => {
    const { sim, traffic } = createTrafficSim(1, 0, undefined, 0, 1);
    leaveTown(sim);
    for (let step = 0; step < 600; step += 1) sim.step(PARKED);
    const [officer] = traffic.cars;
    for (const [x, z] of [
      [-5.4, 40],
      [80, -40],
      [-40, 94],
    ]) {
      sim.vehicle.reset({
        position: new Vector3(x, 0.05, z),
        rotation: new Quaternion(),
      });
      const away = () => Math.hypot(officer.x - x, officer.z - z);
      let time = 0;
      while (away() > 15 && time < 75) {
        traffic.chase(officer, traffic.player);
        sim.step(PARKED);
        time += 1 / 120;
        expect(sim.place.surfaceAt(officer.x, officer.z)).toBe("asphalt");
      }
      expect(away(), `to ${x}, ${z}`).toBeLessThan(15);
    }
  });

  it("also stop reckless drivers, who drive better for a while", () => {
    const { sim, traffic } = createTrafficSim(
      24,
      0,
      { normals: 2, reckless: 2 },
      0,
      4,
    );
    leaveTown(sim);
    const { police } = sim;
    if (!police) throw new Error("No police");
    let stopped = 0;
    for (
      let step = 0;
      step < 90 * 120 && police.patrols.fined === 0;
      step += 1
    ) {
      sim.step(PARKED);
      for (const car of traffic.cars)
        if (car.pulled && car.speed === 0) stopped += 1;
    }
    expect(police.patrols.fined).toBe(1);
    expect(stopped).toBeGreaterThan(120);
    expect(traffic.cars.some(({ driver }) => driver.calm > 0)).toBe(true);
  });
});

describe("sight", () => {
  const at = (x: number, z: number): RoadUser => ({
    x,
    y: 0,
    z,
    heading: { x: 0, z: 1 },
    velocity: { x: 0, z: 0 },
  });
  const sight = new Sight([{ minX: 5, maxX: 15, minZ: 5, maxZ: 15 }]);

  it("ends at houses", () => {
    expect(sight.sees(at(0, 0), at(20, 20), 75)).toBe(false);
    expect(sight.sees(at(0, 0), at(0, 40), 75)).toBe(true);
    expect(sight.sees(at(0, 0), at(20, 2), 75)).toBe(true);
  });

  it("is shorter in the mirrors", () => {
    expect(sight.sees(at(0, 0), at(0, -25), 75, 30)).toBe(true);
    expect(sight.sees(at(0, 0), at(0, -40), 75, 30)).toBe(false);
  });
});
