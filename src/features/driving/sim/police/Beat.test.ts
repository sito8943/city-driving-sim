// @vitest-environment node
import { beforeAll, expect, it } from "vitest";

import { createTrafficSim, PARKED } from "@/test/citySim";
import { initPhysics } from "@/test/simHarness";

import { Beat } from "./Beat";
import { STOCK_POLICE } from "./options";
import { Sight } from "./Sight";

beforeAll(initPhysics);

const OPTIONS = { ...STOCK_POLICE, meetTime: 10 };

/** City where nobody sees anybody, or everybody does */
const watch = (walls: ConstructorParameters<typeof Sight>[0]) => {
  const { sim, traffic } = createTrafficSim(30, 0, undefined, 0, 3);
  for (let step = 0; step < 120; step += 1) sim.step(PARKED);
  const before = [...traffic.officers];
  const beat = new Beat(traffic, new Sight(walls), OPTIONS);
  const pass = (seconds: number) => {
    for (let second = 0; second < seconds; second += 1) beat.step(1);
  };
  const away = ({ x, z }: { x: number; z: number }) =>
    Math.hypot(x - traffic.player.x, z - traffic.player.z);
  return { traffic, before, pass, away };
};

/** One house over the whole city */
const DARK = [{ minX: -500, maxX: 500, minZ: -500, maxZ: 500 }];

it("gives the work of the farthest police car to one closer, out of sight", () => {
  const { traffic, before, pass, away } = watch(DARK);
  pass(9);
  expect(traffic.officers).toEqual(before);
  pass(1);
  const now = traffic.officers;
  expect(now).toHaveLength(before.length);
  const [old] = before.filter((car) => !now.includes(car));
  const [next] = now.filter((car) => !before.includes(car));
  expect(away(next)).toBeLessThan(away(old));
  expect(next.driver.officer).toBe(true);
  expect(old.driver.officer).toBe(false);
  // Not every moment: the time begins again
  pass(9);
  expect(traffic.officers).toEqual(now);
});

it("never changes a car that the player can see", () => {
  const { traffic, before, pass } = watch([]);
  pass(60);
  expect(traffic.officers).toEqual(before);
});
