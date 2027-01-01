// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { QUIET_SIM, STOCK_SIM, type SimOptions } from "@/features/driving/sim";
import { createTrafficSim, PARKED, withTraffic } from "@/test/citySim";
import {
  createSim,
  drive,
  driveUntil,
  initPhysics,
  pedals,
  speedKmh,
} from "@/test/simHarness";

beforeAll(initPhysics);

const withCar = (car: Partial<SimOptions["car"]>): SimOptions => ({
  ...QUIET_SIM,
  car: { ...QUIET_SIM.car, ...car },
});

const to60 = (options: SimOptions) => {
  const sim = createSim();
  sim.configure(options);
  return driveUntil(sim, pedals({ throttle: 1 }), () => speedKmh(sim) > 60);
};

describe("changing the simulation while it runs", () => {
  it("is the same car until something changes", () => {
    const [stock, same] = [createSim(), createSim()];
    same.configure(QUIET_SIM);
    for (const sim of [stock, same]) drive(sim, pedals({ throttle: 1 }), 4);
    expect(same.vehicle.forwardSpeed).toBe(stock.vehicle.forwardSpeed);
  });

  it("makes a heavier or weaker car slower", () => {
    const stock = to60(QUIET_SIM);
    // Not twice as slow: the stock car wastes some power spinning its wheels
    expect(to60(withCar({ mass: 2600 }))).toBeGreaterThan(stock * 1.3);
    const torque = STOCK_SIM.car.torque.map((value) => value / 2);
    expect(to60(withCar({ torque }))).toBeGreaterThan(stock * 1.5);
  });

  it("keeps a heavier car at the same height", () => {
    const sim = createSim();
    drive(sim, pedals({ brake: 1 }), 2);
    const height = sim.carPose.position.y;
    sim.configure(withCar({ mass: 1900 }));
    drive(sim, pedals({ brake: 1 }), 2);
    expect(sim.carPose.position.y).toBeCloseTo(height, 2);
  });

  it("needs more road to stop when the asphalt is wet", () => {
    const brakingDistance = (options: SimOptions) => {
      const sim = createSim();
      const fast = pedals({ throttle: 1 });
      driveUntil(sim, fast, () => speedKmh(sim) > 60);
      sim.configure(options);
      const from = sim.carPose.position.z;
      driveUntil(sim, pedals({ brake: 1 }), () => speedKmh(sim) < 0.5);
      return sim.carPose.position.z - from;
    };
    const dry = brakingDistance(QUIET_SIM);
    const wet = brakingDistance({
      ...QUIET_SIM,
      surfaces: { ...QUIET_SIM.surfaces, asphaltGrip: 0.6 },
    });
    expect(wet / dry).toBeGreaterThan(1.4);
    expect(wet / dry).toBeLessThan(2.2);
  });

  it("adds and removes cars and people", () => {
    const { sim, traffic } = createTrafficSim(5, 10);
    const count = () => [traffic.cars.length, traffic.people.walkers.length];
    sim.configure(withTraffic(25, 40));
    drive(sim, PARKED, 5);
    expect(count()).toEqual([25, 40]);
    expect(
      traffic.cars.filter(({ speed }) => speed > 1).length,
    ).toBeGreaterThan(10);
    sim.configure(withTraffic(3, 0));
    drive(sim, PARKED, 1);
    expect(count()).toEqual([3, 0]);
    sim.configure(withTraffic(0, 0));
    drive(sim, PARKED, 1);
    expect(count()).toEqual([0, 0]);
  });

  it("fits as many cars as the city can take, without an error", () => {
    const { sim, traffic } = createTrafficSim(120);
    drive(sim, PARKED, 1);
    expect(traffic.cars.length).toBeGreaterThan(80);
    expect(traffic.cars.length).toBeLessThanOrEqual(120);
  });

  it("changes how long the traffic lights last", () => {
    const { sim } = createTrafficSim(0);
    sim.configure({
      ...QUIET_SIM,
      trafficLights: { green: 3, amber: 1, allRed: 0 },
    });
    const light = sim.place.approaches.find((approach) =>
      sim.place.lightFor(approach),
    );
    if (!light) throw new Error("No traffic light");
    let changes = 0;
    let last = sim.place.lightFor(light);
    for (let step = 0; step < 16 * 120; step += 1) {
      sim.step(PARKED);
      const color = sim.place.lightFor(light);
      if (color !== last) changes += 1;
      last = color;
    }
    // Two cycles of 8 s, three colors each
    expect(changes).toBe(6);
  });
});
