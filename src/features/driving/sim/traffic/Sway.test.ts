import { describe, expect, it } from "vitest";

import { STOCK_TRAFFIC } from "./options";
import { Sway } from "./Sway";

const GRAVITY = 9.81;
const DEGREES = 180 / Math.PI;

const run = (sway: Sway, forward: number, left: number, seconds: number) => {
  const reached = { pitch: 0, roll: 0 };
  for (let step = 0; step < seconds * 120; step += 1) {
    sway.step(STOCK_TRAFFIC, forward, left, 1 / 120);
    reached.pitch = Math.max(reached.pitch, sway.pitch * DEGREES);
    reached.roll = Math.max(reached.roll, sway.roll * DEGREES);
  }
  return reached;
};

describe("body on its suspension", () => {
  it("dips its nose while braking, and comes back with a swing", () => {
    const sway = new Sway();
    const { pitch } = run(sway, -GRAVITY, 0, 4);
    expect(pitch).toBeGreaterThan(STOCK_TRAFFIC.dive);
    expect(sway.pitch * DEGREES).toBeCloseTo(STOCK_TRAFFIC.dive, 1);
    run(sway, 0, 0, 0.35);
    expect(sway.pitch).toBeLessThan(0);
    run(sway, 0, 0, 4);
    expect(sway.pitch).toBeCloseTo(0, 4);
  });

  it("lifts its nose while it speeds up", () => {
    const sway = new Sway();
    run(sway, 2, 0, 4);
    expect(sway.pitch).toBeLessThan(0);
    expect(sway.roll).toBe(0);
  });

  it("leans to the outside of a turn", () => {
    const sway = new Sway();
    run(sway, 0, GRAVITY, 4);
    expect(sway.roll * DEGREES).toBeCloseTo(STOCK_TRAFFIC.lean, 1);
    run(sway, 0, -GRAVITY, 4);
    expect(sway.roll * DEGREES).toBeCloseTo(-STOCK_TRAFFIC.lean, 1);
  });

  it("stands level after moving the car", () => {
    const sway = new Sway();
    run(sway, -GRAVITY, GRAVITY, 1);
    sway.rest();
    expect([sway.pitch, sway.roll]).toEqual([0, 0]);
  });
});
