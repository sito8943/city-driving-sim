// @vitest-environment node
import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import type { DrivingSim } from "@/features/driving/sim";
import { createTrafficSim, leaveTown, PARKED } from "@/test/citySim";
import { initPhysics, pedals } from "@/test/simHarness";

beforeAll(initPhysics);

describe("around the player", () => {
  /** Puts the car behind another one, already moving */
  const sendTo = (
    sim: DrivingSim,
    {
      x,
      z,
      heading,
    }: { x: number; z: number; heading: { x: number; z: number } },
    distance: number,
    speed: number,
  ) => {
    const yaw = Math.atan2(heading.x, heading.z);
    sim.vehicle.reset({
      position: new Vector3(
        x - heading.x * distance,
        0.02,
        z - heading.z * distance,
      ),
      rotation: new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), yaw),
    });
    sim.vehicle.body.setLinvel(
      { x: heading.x * speed, y: 0, z: heading.z * speed },
      true,
    );
  };

  it("queues behind a parked car without touching it", () => {
    const { sim, traffic } = createTrafficSim(40);
    let closest = Infinity;
    for (let step = 0; step < 40 * 120; step += 1) {
      sim.step(PARKED);
      for (const { x, z } of traffic.cars)
        closest = Math.min(
          closest,
          Math.hypot(x - sim.carPose.position.x, z - sim.carPose.position.z),
        );
    }
    expect(traffic.cars.every(({ loose }) => loose === undefined)).toBe(true);
    // Side by side in the next lane, or one length behind
    expect(closest).toBeGreaterThan(3);
  });

  it("gets pushed by a hit, and both cars feel it", () => {
    const { sim, traffic } = createTrafficSim(1);
    const [other] = traffic.cars;
    for (let step = 0; step < 240; step += 1) sim.step(PARKED);
    sendTo(sim, other, 9, other.speed + 12);
    const before = other.speed;
    for (let step = 0; step < 120; step += 1) sim.step(pedals());
    expect(other.loose).toBeDefined();
    expect(other.signal).toBe("hazard");
    expect(Math.max(other.speed, 0)).toBeGreaterThan(before - 8);
    expect(sim.vehicle.forwardSpeed).toBeLessThan(before + 10);
    for (let step = 0; step < 5 * 120; step += 1) sim.step(PARKED);
    expect(other.speed).toBeLessThan(0.2);
    expect(other.pose.position.y).toBeGreaterThan(-0.2);
    expect(other.pose.position.y).toBeLessThan(0.4);
  });

  it("leaves the start free after going back to it", () => {
    const { sim, traffic } = createTrafficSim(40);
    leaveTown(sim);
    for (let step = 0; step < 20 * 120; step += 1) sim.step(PARKED);
    sim.reset();
    const { x, z } = sim.place.spawn.position;
    for (const car of traffic.cars)
      expect(Math.hypot(car.x - x, car.z - z)).toBeGreaterThan(10);
  });

  it("jumps out of the way of a bad driver", () => {
    const { sim, traffic } = createTrafficSim(0, 150);
    const { walkers } = traffic.people;
    const nose = { x: 0, z: 1 };
    let scares = 0;
    const hit = new Set<unknown>();
    // Up the avenue again and again, without looking at any light
    for (let run = 0; run < 4; run += 1) {
      sendTo(sim, { x: -5.4, z: -150, heading: nose }, 0, 13);
      for (let step = 0; step < 20 * 120; step += 1) {
        const speed = sim.vehicle.forwardSpeed;
        sim.step(pedals({ throttle: speed < 13 ? 0.5 : 0 }));
        for (const walker of walkers) {
          if (walker.escape.time > 0) scares += 1;
          if (walker.down > 0) hit.add(walker);
        }
      }
    }
    expect({ hit: hit.size, scares: scares > 0 }).toMatchObject({ hit: 0 });
  });

  it("gets up again after a fall", () => {
    const { sim, traffic } = createTrafficSim(0, 1);
    const [walker] = traffic.people.walkers;
    sim.step(PARKED);
    const yaw = { x: Math.sin(walker.yaw), z: Math.cos(walker.yaw) };
    sendTo(sim, { x: walker.x, z: walker.z, heading: yaw }, 2.3, 9);
    for (let step = 0; step < 12; step += 1) sim.step(PARKED);
    expect(walker.down).toBeGreaterThan(0);
    leaveTown(sim);
    const { walked } = walker;
    for (let step = 0; step < 9 * 120; step += 1) sim.step(PARKED);
    expect(walker.down).toBeLessThanOrEqual(0);
    expect(walker.walked).toBeGreaterThan(walked + 1);
  });
});
