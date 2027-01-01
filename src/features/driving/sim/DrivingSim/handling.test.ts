// @vitest-environment node
import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { HILL } from "@/features/driving/sim/track";
import {
  createSim,
  drive,
  driveUntil,
  initPhysics,
  pedals,
  speedKmh,
} from "@/test/simHarness";

beforeAll(initPhysics);

describe("handling", () => {
  it("rests still on its springs with the weight on the front", () => {
    const sim = createSim();
    drive(sim, pedals({ brake: 1 }), 2);
    const start = sim.carPose.position.clone();
    drive(sim, pedals({ brake: 1 }), 5);
    const [front, , rear] = sim.vehicle.wheels;
    expect(start.distanceTo(sim.carPose.position)).toBeLessThan(0.01);
    expect(front.load / (front.load + rear.load)).toBeCloseTo(0.6, 2);
  });

  it("corners near 0.9 g and leans out of the turn", () => {
    const sim = createSim();
    driveUntil(sim, pedals({ throttle: 1 }), () => speedKmh(sim) >= 80);
    drive(sim, pedals({ steer: 1, throttle: 0.3 }), 1.2);
    const [insideWheel, outsideWheel] = sim.vehicle.wheels;
    expect(sim.vehicle.acceleration.left).toBeGreaterThan(0.8);
    expect(sim.vehicle.acceleration.left).toBeLessThan(1.05);
    expect(outsideWheel.load).toBeGreaterThan(insideWheel.load * 1.5);
  });

  it("loses grip on grass", () => {
    const sim = createSim();
    sim.vehicle.reset({
      position: new Vector3(-60, 0, -100),
      rotation: new Quaternion(),
    });
    const time = driveUntil(
      sim,
      pedals({ throttle: 1 }),
      () => speedKmh(sim) >= 50,
    );
    expect(time).toBeGreaterThan(5);
  });

  it("holds on a 15% hill with the brake and then climbs it", () => {
    const sim = createSim();
    const slope = Math.atan(HILL.height / HILL.slope);
    sim.vehicle.reset({
      position: new Vector3(HILL.x, 1.6, HILL.z - 15),
      rotation: new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -slope),
    });
    drive(sim, pedals({ brake: 1 }), 2);
    const start = sim.carPose.position.clone();
    drive(sim, pedals({ brake: 1 }), 5);
    expect(start.distanceTo(sim.carPose.position)).toBeLessThan(0.05);
    drive(sim, pedals({ throttle: 0.8 }), 3);
    expect(sim.carPose.position.y).toBeGreaterThan(start.y + 0.5);
  });

  it("stays out of walls and right side up after a crash", () => {
    const sim = createSim();
    sim.vehicle.reset({
      position: new Vector3(-4, 0, -60),
      rotation: new Quaternion().setFromAxisAngle(
        new Vector3(0, 1, 0),
        -Math.PI / 2,
      ),
    });
    drive(sim, pedals({ throttle: 1 }), 5);
    expect(sim.carPose.position.x).toBeGreaterThan(-12);
    expect(sim.carPose.position.y).toBeLessThan(1.5);
  });
});
