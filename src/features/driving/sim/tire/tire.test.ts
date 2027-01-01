import { describe, expect, it } from "vitest";

import { gripCurve, PEAK_SLIP_RATIO, relaxSlip, tireForce } from ".";

const rolling = { forwardSpeed: 20, leftSpeed: 0, treadSpeed: 20 };

describe("tire", () => {
  it("peaks at a slip of 1 and keeps most grip while sliding", () => {
    expect(gripCurve(1)).toBeCloseTo(1, 5);
    expect(gripCurve(0.5)).toBeLessThan(1);
    expect(gripCurve(5)).toBeLessThan(0.95);
    expect(gripCurve(5)).toBeGreaterThan(0.75);
  });

  it("shares one friction circle between braking and turning", () => {
    const turning = tireForce({ long: 0, lat: 0.13 }, rolling, 3300, 1);
    const both = tireForce({ long: -0.1, lat: 0.13 }, rolling, 3300, 1);
    expect(both.lat).toBeLessThan(turning.lat * 0.8);
    expect(Math.hypot(both.long, both.lat)).toBeLessThanOrEqual(3300);
  });

  it("gives no force in the air", () => {
    expect(tireForce({ long: 1, lat: 1 }, rolling, 0, 1)).toEqual({
      long: 0,
      lat: 0,
    });
  });

  it("settles at the steady slip ratio", () => {
    const slip = { long: 0, lat: 0 };
    const driving = { ...rolling, treadSpeed: 20 * (1 + PEAK_SLIP_RATIO) };
    for (let step = 0; step < 960; step += 1) relaxSlip(slip, driving, 1 / 960);
    expect(slip.long).toBeCloseTo(PEAK_SLIP_RATIO, 3);
  });
});
