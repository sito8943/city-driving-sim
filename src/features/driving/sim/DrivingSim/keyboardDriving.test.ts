// @vitest-environment node
import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { WHEEL_RADIUS } from "@/features/driving/sim";
import { followPath } from "@/test/keyboardDriver";
import {
  createSim,
  drive,
  driveUntil,
  initPhysics,
  pedals,
  speedKmh,
} from "@/test/simHarness";

beforeAll(initPhysics);

describe("keyboard driving", () => {
  it("keeps a brisk lap on the road", () => {
    const sim = createSim();
    const lap = sim.track.samples.map(({ point }) => point);
    const { seconds, worstError } = followPath(sim, lap, 0.5 * 9.81, 36);
    expect(seconds).toBeLessThan(90);
    expect(worstError).toBeLessThan(2.5);
  });

  it("weaves through the slalom at 35 km/h without touching a cone", () => {
    const sim = createSim();
    sim.vehicle.reset({
      position: new Vector3(38, 0, -139),
      rotation: new Quaternion(),
    });
    const path = Array.from({ length: 120 }, (_, index) => {
      const weaving = index >= 2 && index <= 110;
      const side = weaving ? 2.2 * Math.cos(((index - 11) / 18) * Math.PI) : 0;
      return new Vector3(38 + side, 0, -139 + index);
    });
    followPath(sim, path, 9, 35 / 3.6);
    sim.conePoses.forEach(({ position }, index) =>
      expect(position.distanceTo(sim.track.cones[index])).toBeLessThan(0.1),
    );
  });

  it("runs less wide with stability control when the throttle stays down", () => {
    const runWide = (stability: boolean) => {
      const sim = createSim({ stability });
      const lap = sim.track.samples.map(({ point }) => point);
      // Last corner, 50 m radius, taken from 70 km/h without lifting
      const path = lap.slice(-200, -40);
      const along = path[1].clone().sub(path[0]).normalize();
      sim.vehicle.reset({
        position: path[0].clone(),
        rotation: new Quaternion().setFromAxisAngle(
          new Vector3(0, 1, 0),
          Math.atan2(along.x, along.z),
        ),
      });
      const speed = 70 / 3.6;
      sim.vehicle.body.setLinvel(along.multiplyScalar(speed), true);
      for (const wheel of sim.vehicle.wheels)
        wheel.angularSpeed = speed / WHEEL_RADIUS;
      return followPath(sim, path, Infinity, 99).worstError;
    };
    expect(runWide(true)).toBeLessThan(runWide(false) - 1);
  });

  it("does not push the front tires far past their grip at 30 km/h", () => {
    const sim = createSim();
    driveUntil(sim, pedals({ throttle: 1 }), () => speedKmh(sim) >= 30);
    drive(sim, pedals({ throttle: 0.3, steer: 1 }), 1);
    expect(sim.vehicle.wheels[1].slide).toBeLessThan(1.5);
  });
});
