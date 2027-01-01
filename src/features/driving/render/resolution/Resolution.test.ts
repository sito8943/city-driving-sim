import { describe, expect, it } from "vitest";

import { Resolution } from ".";

const LIMITS = { targetFps: 60, minPixelRatio: 1, maxPixelRatio: 2 };

/**
 * Runs for a while on a device
 * @param fpsAt - its speed with a pixel ratio
 * @returns the ratio after every second
 */
const run = (
  resolution: Resolution,
  seconds: number,
  fpsAt: (ratio: number) => number,
) => {
  const ratios: number[] = [];
  for (let second = 0; second < seconds; second += 1) {
    for (let time = 0; time < 1; time += 1 / fpsAt(resolution.ratio))
      resolution.measure(1 / fpsAt(resolution.ratio));
    ratios.push(resolution.ratio);
  }
  return ratios;
};

describe("resolution", () => {
  it("starts as sharp as the screen, within the limits", () => {
    expect(new Resolution(LIMITS, 3).ratio).toBe(2);
    expect(new Resolution(LIMITS, 1.5).ratio).toBe(1.5);
    expect(new Resolution({ ...LIMITS, minPixelRatio: 1.2 }, 1).ratio).toBe(
      1.2,
    );
  });

  it("stays sharp on a device that keeps up", () => {
    const ratios = run(new Resolution(LIMITS, 2), 30, () => 60);
    expect(new Set(ratios)).toEqual(new Set([2]));
  });

  it("finds the sharpest picture a slow device can move, and settles", () => {
    // As many pixels per second as it can, up to the 60 Hz of the screen
    const device = (ratio: number) => Math.min(60, 150 / ratio ** 2);
    const ratios = run(new Resolution(LIMITS, 2), 400, device);
    expect(ratios[15]).toBe(1.5);
    const last = ratios.slice(-200);
    const settled = last.filter((ratio) => ratio === 1.5).length;
    expect(settled / last.length).toBeGreaterThan(0.95);
  });

  it("keeps the picture sharp when pixels are not what is slow", () => {
    const ratios = run(new Resolution(LIMITS, 2), 100, () => 30);
    const sharp = ratios.filter((ratio) => ratio === 2).length;
    expect(sharp / ratios.length).toBeGreaterThan(0.9);
  });

  it("gets the sharpness back when the device is free again", () => {
    const resolution = new Resolution(LIMITS, 2);
    run(resolution, 20, (ratio) => Math.min(60, 65 / ratio ** 2));
    expect(resolution.ratio).toBe(1);
    run(resolution, 200, () => 60);
    expect(resolution.ratio).toBe(2);
  });

  it("never goes below the limit, and ignores a hidden page", () => {
    const resolution = new Resolution(LIMITS, 2);
    run(resolution, 60, (ratio) => 20 / ratio ** 2);
    expect(resolution.ratio).toBe(1);
    resolution.configure(LIMITS);
    for (let frame = 0; frame < 20; frame += 1) resolution.measure(30);
    expect(resolution.ratio).toBe(2);
  });
});
