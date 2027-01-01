// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { DriveLayout } from "@/features/driving/sim";
import {
  createSim,
  drive,
  driveUntil,
  initPhysics,
  pedals,
  speedKmh,
} from "@/test/simHarness";

beforeAll(initPhysics);

const stopFrom100 = (abs: boolean) => {
  const sim = createSim({ abs });
  driveUntil(sim, pedals({ throttle: 1 }), () => speedKmh(sim) >= 100);
  const start = sim.carPose.position.z;
  driveUntil(sim, pedals({ brake: 1 }), () => speedKmh(sim) < 0.5);
  return sim.carPose.position.z - start;
};

describe("straight line", () => {
  it.each(Object.values(DriveLayout))(
    "reaches 100 km/h like a 150 hp hatchback (%s)",
    (layout) => {
      const sim = createSim({ layout });
      const time = driveUntil(
        sim,
        pedals({ throttle: 1 }),
        () => speedKmh(sim) >= 100,
      );
      expect(time).toBeGreaterThan(7);
      expect(time).toBeLessThan(10);
    },
  );

  it("stops from 100 km/h in a realistic distance, shorter with ABS", () => {
    const withAbs = stopFrom100(true);
    expect(withAbs).toBeGreaterThan(36);
    expect(withAbs).toBeLessThan(43);
    expect(withAbs).toBeLessThan(stopFrom100(false));
  });

  it("does not upshift while braking", () => {
    const sim = createSim();
    driveUntil(sim, pedals({ throttle: 1 }), () => speedKmh(sim) >= 80);
    const { gear } = sim.vehicle.powertrain;
    let highest = 0;
    driveUntil(sim, pedals({ brake: 0.6 }), () => {
      highest = Math.max(highest, sim.vehicle.powertrain.gear);
      return speedKmh(sim) < 1;
    });
    expect(highest).toBeLessThanOrEqual(gear);
  });

  it("creeps forward in automatic when the brake is released", () => {
    const sim = createSim();
    drive(sim, pedals(), 5);
    expect(speedKmh(sim)).toBeGreaterThan(3);
    expect(speedKmh(sim)).toBeLessThan(10);
  });
});
