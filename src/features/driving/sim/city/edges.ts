import { GATE } from "@/features/driving/sim/highway";

import { CORNER_RADIUS, SIDEWALK_WIDTH } from "./constants";
import type { CityMap, Direction, Place } from "./map";
import type { Area, Outline } from "./types";

/** Out of the city on each side */
const SIDES: readonly Direction[] = [
  { x: 1, z: 0 },
  { x: -1, z: 0 },
  { x: 0, z: 1 },
  { x: 0, z: -1 },
];

/** One side of the city, and the avenue that leaves through it */
const sideOf = (map: CityMap, out: Direction) => {
  const alongX = out.x === 0;
  const [bands, others] = alongX
    ? [map.columns, map.rows]
    : [map.rows, map.columns];
  const last = out.x + out.z > 0 ? others.length - 1 : 0;
  const index = bands.findIndex(({ leaves }) => leaves);
  const { minX, maxX, minZ, maxZ } = map.area;
  const placeOf = (band: number): Place =>
    alongX ? [band, last] : [last, band];
  return {
    bands,
    index,
    /** Whether a street passes along this edge, at a column or row */
    hasRoad: (band: number) => map.isRoad(placeOf(band)),
    /** `beyond` is measured from the edge, and `along` is a coordinate */
    point: (beyond: number, along: number): [number, number] =>
      alongX
        ? [along, out.z * (Math.abs(out.z > 0 ? maxZ : minZ) + beyond)]
        : [out.x * (Math.abs(out.x > 0 ? maxX : minX) + beyond), along],
    alongX,
  };
};

/**
 * Sidewalks outside the last streets, open where the avenues leave
 * @returns outlines without dents, [x, z] points in order
 */
export const createOuterSidewalks = (map: CityMap): Outline[] =>
  SIDES.flatMap((out) => {
    const { bands, index, hasRoad, point, alongX } = sideOf(map, out);
    const box = (beyond: readonly [number, number], a: number, b: number) => [
      point(beyond[0], a),
      point(beyond[1], a),
      point(beyond[1], b),
      point(beyond[0], b),
    ];
    // Two of the sides also take the corners of the city
    const more = alongX ? SIDEWALK_WIDTH : 0;
    const limits = {
      min: bands[0].min - more,
      max: bands[bands.length - 1].max + more,
    };
    const gate = bands[index];
    return ([1, -1] as const).flatMap((side): Outline[] => {
      const kerb = side > 0 ? gate.max : gate.min;
      const corner = kerb + side * CORNER_RADIUS;
      const isRound = hasRoad(index + side);
      const pieces: Outline[] = [];
      for (let band = index + side; band in bands; band += side) {
        if (!hasRoad(band)) continue;
        const first = band;
        while (band + side in bands && hasRoad(band + side)) band += side;
        // Around the end of the street, where it does not reach the avenue
        const near = side > 0 ? bands[first].min : bands[first].max;
        const far = side > 0 ? bands[band].max : bands[band].min;
        const end = far + side * SIDEWALK_WIDTH;
        pieces.push(
          box(
            [0, SIDEWALK_WIDTH],
            first === index + side ? corner : near - side * SIDEWALK_WIDTH,
            side > 0 ? Math.min(end, limits.max) : Math.max(end, limits.min),
          ),
        );
      }
      const beside = kerb + side * SIDEWALK_WIDTH;
      if (!isRound) return [...pieces, box([0, GATE.start], kerb, beside)];
      const round = Array.from({ length: 7 }, (_, step) => {
        const angle = ((step / 6) * Math.PI) / 2;
        return point(
          CORNER_RADIUS * (1 - Math.cos(angle)),
          corner - side * CORNER_RADIUS * Math.sin(angle),
        );
      });
      const [first, ...others] = pieces;
      return [
        first,
        [...round, point(CORNER_RADIUS, corner)],
        box([CORNER_RADIUS, GATE.start], kerb, beside),
        ...others,
      ];
    });
  });

/** Asphalt between the round corners where the avenues leave the city */
export const createGateAreas = (map: CityMap): Area[] =>
  SIDES.map((out) => {
    const { bands, index, hasRoad, point } = sideOf(map, out);
    const { min, max } = bands[index];
    const from = hasRoad(index - 1) ? min - CORNER_RADIUS : min;
    const to = hasRoad(index + 1) ? max + CORNER_RADIUS : max;
    const [[ax, az], [bx, bz]] = [point(0, from), point(CORNER_RADIUS, to)];
    return {
      minX: Math.min(ax, bx),
      maxX: Math.max(ax, bx),
      minZ: Math.min(az, bz),
      maxZ: Math.max(az, bz),
    };
  });
