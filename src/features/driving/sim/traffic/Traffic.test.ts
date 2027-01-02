// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { createTrafficSim, leaveTown } from "@/test/citySim";
import { initPhysics } from "@/test/simHarness";
import { watchTraffic } from "@/test/watchTraffic";

beforeAll(initPhysics);

describe("traffic", () => {
  it("flows for two minutes, by the rules and without a crash", () => {
    const world = createTrafficSim(40, 80);
    leaveTown(world.sim);
    const report = watchTraffic(world, 2);
    expect(report).toMatchObject({
      crashes: 0,
      offRoad: 0,
      speeding: 0,
      ranRed: 0,
      ranStop: 0,
      runOver: 0,
      jaywalking: 0,
    });
    expect(report.turns).toBeGreaterThan(130);
    expect(report.crossings).toBeGreaterThan(200);
    expect(report.longestWait).toBeLessThan(90);
  });
});
