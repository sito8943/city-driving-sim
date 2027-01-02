import { describe, expect, it } from "vitest";

import { Follower } from "./Follower";

const run = (fps: number, seconds: number) => {
  const follower = new Follower(28);
  return Array.from({ length: Math.round(fps * seconds) }, () =>
    follower.follow(1, 1 / fps),
  );
};

describe("follower", () => {
  it("starts softly, arrives soon and does not swing", () => {
    const values = run(60, 0.5);
    const steps = values.map(
      (value, index) => value - (values[index - 1] ?? 0),
    );
    expect(steps[0]).toBeLessThan(Math.max(...steps) * 0.8);
    expect(values[11]).toBeGreaterThan(0.95);
    expect(Math.max(...values)).toBeLessThanOrEqual(1);
  });

  it("moves the same at any frame rate", () => {
    expect(run(30, 0.1).at(-1)).toBeCloseTo(run(120, 0.1).at(-1) ?? 0, 5);
  });
});
