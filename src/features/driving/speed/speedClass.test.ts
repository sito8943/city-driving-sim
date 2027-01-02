import { expect, it } from "vitest";

import { speedClassOf } from ".";

it("names speeds from a walk to a hypercar", () => {
  const speeds = [0, 20, 20.4, 21, 50, 90, 120, 160, 200, 300, 400, 401];
  expect(speeds.map(speedClassOf)).toEqual([
    "verySlow",
    "verySlow",
    "verySlow",
    "slow",
    "slow",
    "moderate",
    "high",
    "veryHigh",
    "sporty",
    "extreme",
    "supercar",
    "hypercar",
  ]);
  expect(speedClassOf(-15)).toBe("verySlow");
});
