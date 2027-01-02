import { createHash } from "node:crypto";

import type { City } from "@/features/driving/sim";
import { createFootpaths } from "@/features/driving/sim/traffic/footpaths";
import { createRoads } from "@/features/driving/sim/traffic/roads";
import { createStrips } from "@/features/driving/sim/traffic/strips";

type Spot = { x: number; z: number };

/** As far as it matters: a thousandth of a millimeter */
const plain = (value: unknown): unknown =>
  JSON.parse(
    JSON.stringify(value, (_, inner: unknown) => {
      if (inner instanceof Float32Array) return Array.from(inner);
      if (typeof inner === "number") return Math.round(inner * 1e6) / 1e6 || 0;
      return inner;
    }),
  );

const ends = ({ path }: { path: { samples: readonly Spot[] } }) =>
  path.samples.map(({ x, z }) => [x, z]);

/** @returns where cars and people of a city move */
export const networkOf = (city: City) => {
  const { ways: footways, crossings } = createFootpaths(city);
  const { strips, waysOut, waysIn } = createStrips(
    city.highway,
    city.approaches,
    crossings,
  );
  const lanes = createRoads(city.approaches, crossings, waysOut, waysIn);
  return { lanes, strips, footways, crossings };
};

/**
 * Everything a city has, as plain data that two builds can compare
 * @param city - what drivers and the drawing see, and where others move
 */
export const pictureOf = (city: City): Record<string, unknown> => {
  const { lanes, footways, crossings } = networkOf(city);
  const grid: unknown[] = [];
  for (let x = -230; x <= 230; x += 2.3)
    for (let z = -230; z <= 230; z += 2.3)
      grid.push([
        city.surfaceAt(x, z),
        city.distanceToCenter(x, z),
        [
          { x: 0, z: 1 },
          { x: -1, z: 0 },
        ].map((heading) => {
          const spot = city.streetAt({ x, z }, heading);
          return spot && [spot.street.name, spot.right, spot.junction];
        }),
      ]);
  return plain({
    spawn: [city.spawn.position, city.spawn.rotation.toArray()],
    buildings: city.buildings,
    approaches: city.approaches.map((one) => ({
      axis: one.axis,
      junction: one.junction,
      heading: one.heading,
      street: one.street.name,
      limitKmh: one.street.limitKmh,
      control: one.control,
      exits: one.exits,
      stop: one.stop,
      post: one.post,
      offset: one.offset,
    })),
    limitSigns: city.limitSigns,
    crossingSigns: city.crossingSigns,
    namePlates: city.namePlates,
    lamps: city.lamps,
    trees: city.trees,
    outerSidewalks: city.outerSidewalks,
    gateAreas: city.gateAreas,
    solids: city.solids,
    hulls: city.hulls,
    grid,
    lanes: lanes.map((lane) => ({
      limitKmh: lane.limitKmh,
      path: ends(lane),
      ways: lane.ways.map((way) => ({
        turn: way.turn,
        rank: way.rank,
        radius: way.radius,
        conflicts: way.conflicts.size,
        path: ends(way),
      })),
    })),
    footways: footways.map((way) => [ends(way), way.crossing !== undefined]),
    crossings: crossings.size,
  }) as Record<string, unknown>;
};

/** Short proof of a picture: how many things of each kind, and a digest */
export const digestOf = (picture: Record<string, unknown>) =>
  Object.fromEntries(
    Object.entries(picture).map(([part, value]) => [
      part,
      [
        Array.isArray(value) ? value.length : value,
        createHash("sha256")
          .update(JSON.stringify(value))
          .digest("hex")
          .slice(0, 16),
      ],
    ]),
  );
