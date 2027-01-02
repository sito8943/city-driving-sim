// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { createTrafficSim, leaveTown, PARKED } from "@/test/citySim";
import { initPhysics } from "@/test/simHarness";

import { laneBeside } from "./overtaking";
import type { Lane } from "./types";

beforeAll(initPhysics);

describe("a car that moves into the lane", () => {
  it("is given room before it is in front", () => {
    const { sim, traffic } = createTrafficSim(12);
    leaveTown(sim);
    const lanes = traffic.cars
      .map(({ leg }) => leg)
      .filter((leg): leg is Lane => leg.kind === "lane");
    const lane = lanes.find((one) => laneBeside(one) && one.path.length > 50);
    const beside = lane && laneBeside(lane);
    if (!lane || !beside) throw new Error("No avenue");
    const [behind, slow, ...rest] = traffic.cars;
    // Nobody else close
    const far = lanes.filter((one) => one !== lane && one !== beside);
    rest.forEach((car, index) =>
      car.place(far[index % far.length], 5 + index * 0.1, undefined),
    );
    behind.place(lane, 10, undefined);
    slow.place(beside, 20, undefined);
    behind.speed = 8;
    slow.speed = 3;
    slow.changeLane(lane, undefined, 20);
    // Time to notice it
    for (let step = 0; step < 72; step += 1) sim.step(PARKED);
    const aside = Math.abs(
      (slow.x - behind.x) * behind.heading.z -
        (slow.z - behind.z) * behind.heading.x,
    );
    expect(aside).toBeGreaterThan(2.5);
    expect(behind.wanted).toBeLessThan(-1);
  });
});
