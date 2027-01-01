// @vitest-environment node
import { Quaternion, Vector3 } from "three";
import { beforeAll, expect, it } from "vitest";

import { DriveLayout, GearboxMode } from "@/features/driving/sim";
import {
  createSim,
  driveUntil,
  initPhysics,
  pedals,
  speedKmh,
} from "@/test/simHarness";

beforeAll(initPhysics);

/** Keys from a real drive that ended in a spin: [until second, steer, throttle] */
const RECORDED: ReadonlyArray<readonly [number, number, number]> = [
  [0.1, 0, 0.8],
  [0.47, -1, 0],
  [0.51, 0, 0],
  [0.7, -1, 0],
  [0.76, 0, 0],
  [1.12, 0, 0.7],
  [1.21, -1, 0.3],
  [1.51, 0, 0.1],
  [2.01, 1, 0],
  [4, 0, 0],
];

it.each(Object.values(DriveLayout))(
  "settles when the keys are released after a quick S turn (%s)",
  (layout) => {
    const gearbox = GearboxMode.Manual;
    const sim = createSim({ layout, gearbox });
    const { body, powertrain } = sim.vehicle;

    // Reach the recorded speed and gear for real, then move to that corner
    driveUntil(sim, pedals({ throttle: 1 }), () => speedKmh(sim) >= 50);
    powertrain.shift(1, gearbox, sim.vehicle.forwardSpeed);
    driveUntil(sim, pedals({ throttle: 1 }), () => speedKmh(sim) >= 67);
    expect(speedKmh(sim)).toBeGreaterThanOrEqual(67);
    expect(powertrain.gear).toBe(2);
    const along = new Vector3(0.68, 0, -0.73).normalize();
    const heading = Math.atan2(along.x, along.z);
    const { y } = body.translation();
    body.setTranslation({ x: 137.5, y, z: 87.8 }, true);
    body.setRotation(
      new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), heading),
      true,
    );
    body.setLinvel(along.multiplyScalar(67 / 3.6), true);
    body.setAngvel({ x: 0, y: 0, z: 0 }, true);

    let start = 0;
    let worstDrift = 0;
    for (const [end, steer, throttle] of RECORDED) {
      driveUntil(
        sim,
        pedals({ steer, throttle }),
        () => {
          worstDrift = Math.max(worstDrift, Math.abs(sim.vehicle.drift));
          return false;
        },
        end - start,
      );
      start = end;
    }
    expect(worstDrift).toBeLessThan((12 * Math.PI) / 180);
    expect(Math.abs(sim.vehicle.body.angvel().y)).toBeLessThan(0.05);
  },
);
