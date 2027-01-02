// @vitest-environment node
import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { STOCK_SIM } from "@/features/driving/sim";
import { createTrafficSim, leaveTown, PARKED } from "@/test/citySim";
import { initPhysics } from "@/test/simHarness";

import { HORN } from "./constants";
import { Driver } from "./Driver";
import { Horn } from "./Horn";

beforeAll(initPhysics);

describe("the horn of a car", () => {
  const listen = (blocked: boolean, scared: boolean, seconds: number) => {
    const horn = new Horn();
    let [honks, time] = [0, 0];
    for (let past = 0; past < seconds; past += 0.05) {
      const before = horn.on;
      horn.step({ blocked, scared }, 5, 0.05);
      if (horn.on && !before) honks += 1;
      if (horn.on) time += 0.05;
    }
    return { honks, time };
  };

  it("waits as long as its driver can, every time", () => {
    expect(listen(true, false, 4.5).honks).toBe(0);
    expect(listen(true, false, 5.5).honks).toBe(1);
    expect(listen(true, false, 16).honks).toBe(3);
    expect(listen(false, false, 60).honks).toBe(0);
  });

  it("sounds at once and for longer in a scare", () => {
    expect(listen(false, true, 1.5)).toMatchObject({ honks: 1 });
    expect(listen(false, true, 1.5).time).toBeCloseTo(HORN.long, 1);
  });
});

it("wakes up a driver who dreams at a free road", () => {
  const starts = (honk: boolean) => {
    const rules = {
      ...STOCK_SIM,
      conditions: { speed: 1, headway: 1, grip: 1 },
      rookies: { ...STOCK_SIM.rookies, share: 1, reaction: 0 },
    };
    const driver = new Driver(rules, 0, 0.5);
    for (let time = 0; time < 10; time += 0.05) {
      if (driver.decide(1, true, 0.05) > 0) return time;
      if (honk) driver.hearHorn();
    }
    return Infinity;
  };
  expect(starts(false)).toBeGreaterThan(1.5);
  expect(starts(true)).toBeLessThan(0.1);
});

describe("other drivers", () => {
  const count = (
    { sim, traffic }: ReturnType<typeof createTrafficSim>,
    seconds: number,
  ) => {
    const honking = new Set<unknown>();
    let honks = 0;
    for (let step = 0; step < seconds * 120; step += 1) {
      sim.step(PARKED);
      for (const car of traffic.cars)
        if (!car.horn.on) honking.delete(car);
        else if (!honking.has(car)) {
          honking.add(car);
          honks += 1;
        }
    }
    return honks;
  };

  it("honk at a player who blocks the street, unless it is switched off", () => {
    const city = createTrafficSim(40);
    expect(count(city, 50)).toBeGreaterThan(0);
    city.traffic.hornsEnabled = false;
    expect(count(city, 15)).toBe(0);
  });

  it("have no reason to honk when everybody drives well", () => {
    const city = createTrafficSim(40, 60);
    leaveTown(city.sim);
    expect(count(city, 60)).toBe(0);
  });

  it("honk at who appears right in front of them", () => {
    const { sim, traffic } = createTrafficSim(1);
    leaveTown(sim);
    const [car] = traffic.cars;
    for (let step = 0; step < 60 * 120; step += 1) {
      sim.step(PARKED);
      if (car.speed > 7 && car.leg.kind === "lane" && car.toEnd > 40) break;
    }
    const yaw = Math.atan2(car.heading.x, car.heading.z);
    sim.vehicle.reset({
      position: new Vector3(
        car.x + car.heading.x * 11,
        0.02,
        car.z + car.heading.z * 11,
      ),
      rotation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw),
    });
    let honked = false;
    for (let step = 0; step < 60; step += 1) {
      sim.step(PARKED);
      honked ||= car.horn.on;
    }
    expect(honked).toBe(true);
  });
});
