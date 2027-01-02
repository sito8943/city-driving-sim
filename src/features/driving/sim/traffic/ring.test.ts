// @vitest-environment node
import { Vector3 } from "three";
import { beforeAll, expect, it } from "vitest";

import { watchHighway } from "@/test/highwayTraffic";
import { initPhysics } from "@/test/simHarness";

/** Minutes of traffic take long on a busy computer (ms) */
const timeout = 180_000;

beforeAll(initPhysics);

it("traffic gets on the ring, passes, and gets out", { timeout }, () => {
  const { report, where, traffic } = watchHighway(
    new Vector3(300, 0.05, 300),
    3,
  );
  expect(where).toEqual([]);
  expect(report).toMatchObject({
    crashes: 0,
    offRoad: 0,
    jumps: 0,
    seen: 0,
  });
  expect(report.joined).toBeGreaterThan(5);
  expect(report.left).toBeGreaterThan(5);
  expect(report.changes).toBeGreaterThan(20);
  expect(report.intoCity).toBeGreaterThan(3);
  expect(report.outOfCity).toBeGreaterThan(3);
  expect(report.longestWait).toBeLessThan(90);
  // As many as asked for, in both places
  const { cars } = traffic;
  expect(cars.length).toBe(70);
  const inCity = cars.filter(({ leg }) => leg.kind !== "strip").length;
  expect(Math.abs(inCity - 30)).toBeLessThan(10);
});
