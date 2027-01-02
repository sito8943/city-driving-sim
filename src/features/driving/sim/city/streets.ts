import { CORNER_RADIUS, CROSSING, LAMP_SPACING, POST_INSET } from "./constants";
import type { CityMap, Direction, Junction, RoadEnd } from "./map";
import {
  Control,
  type Approach,
  type Crossroads,
  type LimitSign,
  type Post,
} from "./types";

/** From a junction, or from the end of a street, to the first lamp (m) */
const LAMP_GAP = { junction: 15, end: 4 };

/** Ways into a junction, in the order that traffic lights count them */
const WAYS: readonly Direction[] = [
  { x: 0, z: 1 },
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: -1, z: 0 },
];

/** Who gives way, from the streets that meet */
const controlOf = (
  { arms, columnStreet, rowStreet }: Junction,
  { z }: Direction,
  goesOn: boolean,
): Control | undefined => {
  if (columnStreet.lanes > 1 || rowStreet.lanes > 1) return Control.Signal;
  // One bending street
  if (arms.length === 2) return undefined;
  // A street that ends here gives way; where none does, the ones along Z do
  if (arms.length === 3) return goesOn ? undefined : Control.Stop;
  return z === 0 ? undefined : Control.Stop;
};

const numberOf = ({ column, row }: Crossroads): Crossroads => ({ column, row });

const approachOf = (
  map: CityMap,
  junction: Junction,
  heading: Direction,
): Approach[] => {
  const { arms, columnStreet, rowStreet } = junction;
  const { column, row } = junction;
  const leavesBy = ({ x, z }: { x: number; z: number }) =>
    arms.some((arm) => arm.x === x && arm.z === z);
  const back = { x: -heading.x, z: -heading.z } as Direction;
  // No street on that side: nobody comes from there
  if (!leavesBy(back)) return [];
  const axis = heading.x === 0 ? "z" : "x";
  const [street, across] =
    axis === "z" ? [columnStreet, rowStreet] : [rowStreet, columnStreet];
  const goesOn = leavesBy(heading);
  const origin = map.follow(junction, back);
  const corner = across.half + CORNER_RADIUS;
  const line = corner + CROSSING.length + CROSSING.gap;
  const side = street.half + POST_INSET;
  return [
    {
      axis,
      junction: { column, row },
      before:
        origin.kind === "junction" ? numberOf(origin.junction) : undefined,
      fromHighway: origin.kind === "highway",
      heading: { x: heading.x, z: heading.z },
      street,
      control: controlOf(junction, heading, goesOn),
      exits: {
        // Left of the heading is (z, -x), and right (-z, x)
        left: leavesBy({ x: heading.z, z: -heading.x }),
        ahead: goesOn,
        right: leavesBy({ x: -heading.z, z: heading.x }),
      },
      stop: {
        x: columnStreet.at - heading.x * line,
        z: rowStreet.at - heading.z * line,
      },
      post: {
        x: columnStreet.at - heading.x * corner - heading.z * side,
        z: rowStreet.at - heading.z * corner + heading.x * side,
      },
      offset: ((column * 3 + row * 5) % 7) / 7,
    },
  ];
};

/** Every way into every junction */
export const createApproaches = (map: CityMap): Approach[] =>
  map.junctions.flatMap((junction) =>
    WAYS.flatMap((heading) => approachOf(map, junction, heading)),
  );

/** The limit is repeated after every junction with traffic lights */
export const createLimitSigns = (
  approaches: readonly Approach[],
): LimitSign[] =>
  approaches
    .filter(({ control }) => control === Control.Signal)
    .map(({ heading, street, stop }) => {
      // Cars coming out drive the other way, on the other side of this street
      const out = { x: -heading.x, z: -heading.z };
      const side = street.half + POST_INSET;
      return {
        x: stop.x + out.x * 9 - out.z * side,
        z: stop.z + out.z * 9 + out.x * side,
        yaw: Math.atan2(-out.x, -out.z),
        kmh: street.limitKmh,
      };
    });

/**
 * Crossings without traffic lights have their own sign. It stands on the left
 * where a stop sign already takes the right
 */
export const createCrossingSigns = (approaches: readonly Approach[]): Post[] =>
  approaches
    .filter(({ control }) => control !== Control.Signal)
    .map(({ heading, street, stop, control }) => {
      const side =
        (control === Control.Stop ? -1 : 1) * (street.half + POST_INSET);
      const ahead = CROSSING.gap - 0.3;
      return {
        x: stop.x + heading.x * ahead - heading.z * side,
        z: stop.z + heading.z * ahead + heading.x * side,
        yaw: Math.atan2(-heading.x, -heading.z),
      };
    });

/**
 * Where a piece of street begins or ends
 * @param end - one of its two ends
 * @param axis - of the street
 * @param onward - 1 at the start of the piece, and -1 at its end
 * @param gaps - to leave free after a junction, and after anything else (m)
 */
export const clearOf = (
  end: RoadEnd,
  axis: "x" | "z",
  onward: 1 | -1,
  gaps: { junction: number; end: number },
): number => {
  if (end.kind !== "junction") return end.at + onward * gaps.end;
  const { minX, maxX, minZ, maxZ } = end.junction.area;
  const [min, max] = axis === "z" ? [minZ, maxZ] : [minX, maxX];
  return (onward > 0 ? max : min) + onward * gaps.junction;
};

/** Street lamps on alternate sides, clear of the junctions */
export const createLamps = (map: CityMap): Post[] =>
  map.stretches.flatMap(({ street, axis, from: start, to: end }) => {
    const from = clearOf(start, axis, 1, LAMP_GAP);
    const to = clearOf(end, axis, -1, LAMP_GAP);
    const count = Math.max(1, Math.floor((to - from) / (LAMP_SPACING / 2)));
    return Array.from({ length: count + 1 }, (_, step): Post => {
      const along = from + ((to - from) * step) / count;
      const side = step % 2 === 0 ? 1 : -1;
      const across = street.at + side * (street.half + POST_INSET);
      return axis === "z"
        ? { x: across, z: along, yaw: (-side * Math.PI) / 2 }
        : { x: along, z: across, yaw: side > 0 ? Math.PI : 0 };
    });
  });
