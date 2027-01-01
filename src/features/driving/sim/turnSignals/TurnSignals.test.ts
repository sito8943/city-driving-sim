// @vitest-environment node
import RAPIER from "@dimforge/rapier3d-compat";
import { Vector3 } from "three";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { City, DrivingSim, STOCK_SETUP } from "@/features/driving/sim";
import { followPath } from "@/test/keyboardDriver";
import { drive, driveUntil, initPhysics, pedals } from "@/test/simHarness";

import { TurnSignal, TurnSignals } from ".";

const PARKED = { yawRate: 0, forwardSpeed: 0, steerAngle: 0 };

describe("switch", () => {
  let signals: TurnSignals;
  beforeEach(() => {
    signals = new TurnSignals();
  });

  it("turns off with the same side and changes with the other", () => {
    signals.toggle(TurnSignal.Left);
    expect(signals.active).toBe(TurnSignal.Left);
    expect(signals.lit).toEqual({ left: true, right: false });
    signals.toggle(TurnSignal.Right);
    expect(signals.active).toBe(TurnSignal.Right);
    signals.toggle(TurnSignal.Right);
    expect(signals.active).toBe(TurnSignal.Off);
    expect(signals.lit).toEqual({ left: false, right: false });
  });

  it("goes back to the lever after the hazard lights", () => {
    signals.toggle(TurnSignal.Left);
    signals.toggle(TurnSignal.Hazard);
    expect(signals.lit).toEqual({ left: true, right: true });
    signals.toggle(TurnSignal.Hazard);
    expect(signals.active).toBe(TurnSignal.Left);
  });

  it("blinks between 60 and 120 times per minute", () => {
    signals.toggle(TurnSignal.Right);
    let blinks = 0;
    let last = false;
    for (let step = 0; step < 60 * 120; step += 1) {
      const { right } = signals.lit;
      if (right && !last) blinks += 1;
      last = right;
      signals.advance(1 / 120, PARKED);
    }
    expect(blinks).toBeGreaterThanOrEqual(60);
    expect(blinks).toBeLessThanOrEqual(120);
  });
});

describe("in the car", () => {
  beforeAll(initPhysics);
  const createCitySim = () => new DrivingSim(RAPIER, STOCK_SETUP, new City());

  /** From the avenue into the near lane of the crossing one, 90 degrees */
  const turnInto = (side: 1 | -1) => {
    const { x, z } = new City().spawn.position;
    const radius = 9;
    const lane = side * 3.6;
    const corner = lane - radius;
    const path: Vector3[] = [];
    for (let at = z; at < corner; at += 1) path.push(new Vector3(x, 0, at));
    for (let share = 0; share < 1; share += 1 / 14) {
      const angle = (share * Math.PI) / 2;
      path.push(
        new Vector3(
          x + side * radius * (1 - Math.cos(angle)),
          0,
          corner + radius * Math.sin(angle),
        ),
      );
    }
    for (let out = radius; out < 30; out += 1)
      path.push(new Vector3(x + side * out, 0, lane));
    return path;
  };

  it.each([
    [TurnSignal.Left, 1],
    [TurnSignal.Right, -1],
  ] as const)("cancels after a turn, not during it (%s)", (signal, side) => {
    const sim = createCitySim();
    sim.signals.toggle(signal);
    const nose = new Vector3();
    let cancelledAt: number | undefined;
    const step = sim.step.bind(sim);
    sim.step = (input) => {
      step(input);
      if (cancelledAt !== undefined || sim.signals.active === signal) return;
      nose.set(0, 0, 1).applyQuaternion(sim.carPose.rotation);
      cancelledAt = (Math.atan2(nose.x * side, nose.z) * 180) / Math.PI;
    };
    followPath(sim, turnInto(side), 3.5, 30 / 3.6);
    expect(cancelledAt).toBeGreaterThan(70);
    expect(sim.signals.active).toBe(TurnSignal.Off);
  });

  it("stays on while waiting and through a small correction", () => {
    const sim = createCitySim();
    sim.signals.toggle(TurnSignal.Right);
    drive(sim, pedals(), 5);
    driveUntil(
      sim,
      pedals({ throttle: 1 }),
      () => sim.vehicle.forwardSpeed > 8,
    );
    drive(sim, pedals({ steer: -1 }), 0.25);
    drive(sim, pedals({ steer: 1 }), 0.25);
    drive(sim, pedals(), 1.5);
    expect(sim.signals.active).toBe(TurnSignal.Right);
  });

  it("is off again after going back to the start", () => {
    const sim = createCitySim();
    sim.signals.toggle(TurnSignal.Hazard);
    sim.reset();
    expect(sim.signals.active).toBe(TurnSignal.Off);
  });
});
