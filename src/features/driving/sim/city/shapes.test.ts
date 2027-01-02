// @vitest-environment node
import { beforeAll, describe, expect, it } from "vitest";

import { SurfaceKind } from "@/features/driving/sim/surface";
import { networkOf } from "@/test/cityPicture";
import { createTrafficSim, leaveTown } from "@/test/citySim";
import { createGarden } from "@/test/gardenCity";
import { initPhysics } from "@/test/simHarness";
import { watchTraffic } from "@/test/watchTraffic";

import { Control } from ".";

const city = createGarden();
const network = networkOf(city);

beforeAll(initPhysics);

const kinds = (spots: ReadonlyArray<{ x: number; z: number }>) =>
  new Set(spots.map(({ x, z }) => city.surfaceAt(x, z)));

describe("a city that is not a grid", () => {
  it("has junctions of every shape, and a dead end", () => {
    const shapes = city.map.junctions.map(({ arms }) => arms.length);
    expect(shapes.filter((arms) => arms === 2)).toHaveLength(4);
    expect(shapes.filter((arms) => arms === 3).length).toBeGreaterThan(5);
    expect(shapes).toContain(4);
    const ends = city.map.stretches.flatMap(({ from, to }) => [from, to]);
    expect(ends.filter(({ kind }) => kind === "end")).toHaveLength(1);
  });

  it("only sends drivers to streets that exist", () => {
    for (const { stop, heading, street, exits } of city.approaches) {
      const isStreet = (x: number, z: number) =>
        city.surfaceAt(
          stop.x + heading.x * 11 + x,
          stop.z + heading.z * 11 + z,
        ) === SurfaceKind.Asphalt;
      const far = street.half + 30;
      expect(isStreet(heading.z * far, -heading.x * far)).toBe(exits.left);
      expect(isStreet(-heading.z * far, heading.x * far)).toBe(exits.right);
      expect(isStreet(heading.x * 30, heading.z * 30)).toBe(exits.ahead);
    }
  });

  it("makes the street that ends give way", () => {
    for (const { control, exits, street } of city.approaches) {
      if (control !== Control.Stop) continue;
      expect(exits.ahead).toBe(false);
      expect(street.lanes).toBe(1);
    }
    const stops = city.approaches.filter((one) => one.control === Control.Stop);
    expect(stops.length).toBeGreaterThan(1);
  });

  it("keeps posts and houses on solid ground, clear of each other", () => {
    const posts = [
      ...city.lamps,
      ...city.limitSigns,
      ...city.crossingSigns,
      ...city.approaches.filter(({ control }) => control).map((a) => a.post),
    ];
    expect(kinds(posts)).toEqual(new Set([SurfaceKind.Sidewalk]));
    posts.forEach(({ x, z }, index) => {
      for (const other of posts.slice(index + 1))
        expect(Math.hypot(x - other.x, z - other.z)).toBeGreaterThan(0.5);
    });
    for (const { minX, maxX, minZ, maxZ } of city.buildings)
      for (const x of [minX, (minX + maxX) / 2, maxX])
        for (const z of [minZ, (minZ + maxZ) / 2, maxZ])
          expect(city.surfaceAt(x, z)).toBe(SurfaceKind.Sidewalk);
    expect(kinds(city.trees.map(([x, z]) => ({ x, z })))).toEqual(
      new Set([SurfaceKind.Grass]),
    );
  });

  it("puts every street name beside its street", () => {
    expect(city.namePlates.length).toBeGreaterThan(20);
    for (const { x, z, yaw, name } of city.namePlates) {
      const out = { x: Math.sin(yaw) * 5, z: Math.cos(yaw) * 5 };
      const along = { x: Math.abs(out.z) > 1 ? 1 : 0, z: 0 };
      along.z = 1 - along.x;
      const spot = city.streetAt({ x: x + out.x, z: z + out.z }, along);
      expect(spot?.street.name).toBe(name);
    }
  });

  it("leaves the trees of the highway out of the streets", () => {
    const { minX, maxX, minZ, maxZ } = city.map.area;
    for (const [x, z] of city.highway.trees)
      expect(x < minX || x > maxX || z < minZ || z > maxZ).toBe(true);
  });

  it("has lanes on the asphalt, and nobody is sent to the dead end", () => {
    const { lanes } = network;
    for (const { path, ways, approach } of lanes) {
      expect(kinds(path.samples)).toEqual(new Set([SurfaceKind.Asphalt]));
      expect(ways.length).toBeGreaterThan(0);
      expect(approach.before ?? approach.fromHighway).toBeTruthy();
      for (const way of ways)
        expect(kinds(way.path.samples)).toEqual(new Set([SurfaceKind.Asphalt]));
    }
    // Every street leads to all the others, without the highway
    const streets = lanes.filter(({ approach }) => approach.street.lanes === 1);
    const seen = new Set([streets[0]]);
    for (const lane of seen)
      for (const { to } of lane.ways) if (to.kind === "lane") seen.add(to);
    for (const street of streets) expect(seen).toContain(street);
  });

  it("lets people walk from any sidewalk to any other", () => {
    const { footways } = network;
    for (const { path, crossing } of footways)
      if (!crossing)
        expect(kinds(path.samples)).toEqual(new Set([SurfaceKind.Sidewalk]));
    const nodes = new Set(footways.flatMap(({ ends }) => ends));
    const seen = new Set([...nodes].slice(0, 1));
    for (const node of seen)
      for (const { ends } of node.ways) for (const end of ends) seen.add(end);
    expect(seen.size).toBe(nodes.size);
  });

  it("has traffic that flows, by the rules and without a crash", () => {
    const world = createTrafficSim(24, 60, undefined, 0, 0, createGarden());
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
    expect(report.turns).toBeGreaterThan(60);
    expect(report.crossings).toBeGreaterThan(50);
    expect(report.longestWait).toBeLessThan(90);
  });
});
