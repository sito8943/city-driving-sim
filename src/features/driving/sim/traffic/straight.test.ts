// @vitest-environment node
import { Vector3 } from "three";
import { beforeAll, expect, it } from "vitest";

import { watchHighway } from "@/test/highwayTraffic";
import { initPhysics } from "@/test/simHarness";

/** Minutes of traffic take long on a busy computer (ms) */
const timeout = 180_000;

beforeAll(initPhysics);

it(
  "traffic is also there on the long straight, at highway speed",
  { timeout },
  () => {
    const place = new Vector3(2400, 0.05, 60);
    const { report, where, traffic } = watchHighway(place, 2.5);
    expect(where).toEqual([]);
    expect(report).toMatchObject({
      crashes: 0,
      offRoad: 0,
      jumps: 0,
      seen: 0,
    });
    const near = traffic.cars.filter(
      ({ x, z }) => Math.hypot(x - place.x, z - place.z) < 800,
    );
    expect(near.length).toBeGreaterThan(15);
    expect(report.fastest).toBeGreaterThan(115);
    // The left lane is only to pass
    expect(report.onRight).toBeGreaterThan(report.onLeft * 2);
  },
);
