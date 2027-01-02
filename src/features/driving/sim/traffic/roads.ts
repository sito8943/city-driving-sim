import {
  Control,
  type Approach,
  type Crossroads,
} from "@/features/driving/sim/city";

import type { Crossing } from "./footpaths";
import { Path, type Spot } from "./Path";
import type { WayIn, WayOut } from "./strips";
import {
  Turn,
  type Junction,
  type Lane,
  type Road,
  type Strip,
  type Way,
} from "./types";

/** Paths closer than this touch: two cars and some air (m) */
const TOO_CLOSE = 2.3;

/** Widest turn that keeps clear of the kerb (m) */
const TURN_RADIUS = { left: 12, right: 7.5 };

type Draft = Lane & { share: number };

/** Lane that starts at a junction, in the city or out of it */
type Exit = {
  road: Lane | Strip;
  share: number;
  heading: Spot;
  from: Crossroads | undefined;
};

const keyOf = ({ column, row }: Crossroads) => `${column},${row}`;

const offset = (
  { stop, heading }: Approach,
  right: number,
  ahead = 0,
): Spot => ({
  x: stop.x - heading.z * right + heading.x * ahead,
  z: stop.z + heading.x * right + heading.z * ahead,
});

/** Lanes of an approach. `share` is the place across its half of the street */
const sharesOf = ({ street }: Approach) =>
  street.lanes > 1 ? [0.25, 0.75] : [0.5];

/** Straight, then a round corner, then straight */
const turnPath = (from: Spot, corner: Spot, to: Spot, widest: number) => {
  const unit = (spot: Spot) => {
    const [x, z] = [spot.x - corner.x, spot.z - corner.z];
    const length = Math.hypot(x, z);
    return { x: x / length, z: z / length, length };
  };
  const [back, out] = [unit(from), unit(to)];
  const radius = Math.min(widest, back.length - 0.5, out.length - 0.5);
  const points = [from];
  for (let step = 0; step <= 12; step += 1) {
    const angle = (step / 12) * (Math.PI / 2);
    const [near, far] = [1 - Math.sin(angle), 1 - Math.cos(angle)];
    points.push({
      x: corner.x + radius * (back.x * near + out.x * far),
      z: corner.z + radius * (back.z * near + out.z * far),
    });
  }
  points.push(to);
  return { path: new Path(points), radius };
};

const turnBetween = (a: Spot, b: Spot): Turn | undefined => {
  if (a.x * b.x + a.z * b.z > 0.5) return Turn.Ahead;
  // Left of the heading is (z, -x)
  const left = a.z * b.x - a.x * b.z;
  if (Math.abs(left) < 0.5) return undefined;
  return left > 0 ? Turn.Left : Turn.Right;
};

type Shared = { share: number };

const inner = (lane: Shared) => lane.share < 0.5;
const outer = (lane: Shared) => lane.share > 0.5;

/** The left lane of an avenue never turns right, nor the right one left */
const mayTurn = (turn: Turn, from: Shared, to: Shared): boolean => {
  if (turn === Turn.Left) return !outer(from) && !outer(to);
  if (turn === Turn.Right) return !inner(from) && !inner(to);
  return from.share === to.share;
};

const rankOf = ({ control }: Approach, turn: Turn): number =>
  (control === Control.Stop ? 2 : 0) + (turn === Turn.Left ? 1 : 0);

const touch = (one: Path, other: Path): boolean =>
  one.samples.some((a) =>
    other.samples.some((b) => Math.hypot(a.x - b.x, a.z - b.z) < TOO_CLOSE),
  );

/** Takes out the lanes that only lead to a dead end, and the ways to them */
const withoutTraps = (all: readonly Lane[]): Lane[] => {
  let lanes = [...all];
  for (;;) {
    const traps = new Set<Road>(lanes.filter(({ ways }) => ways.length === 0));
    if (traps.size === 0) return lanes;
    const isOpen = ({ from, to }: Way) => !traps.has(from) && !traps.has(to);
    lanes = lanes.filter((lane) => !traps.has(lane));
    for (const lane of lanes) {
      lane.ways = lane.ways.filter(isOpen);
      const { junction } = lane;
      junction.ways = junction.ways.filter(isOpen);
      junction.lanes = junction.lanes.filter((other) => !traps.has(other));
    }
  }
};

/**
 * Turns the ways into every junction into a network to drive on
 * @param approaches - from the city layout
 * @param crossings - pedestrian crossing of each approach
 * @param waysOut - lanes that leave the city
 * @param waysIn - lanes that come into it
 * @returns every lane, joined through the junctions
 */
export const createRoads = (
  approaches: readonly Approach[],
  crossings: ReadonlyMap<Approach, Crossing>,
  waysOut: readonly WayOut[] = [],
  waysIn: readonly WayIn[] = [],
): Lane[] => {
  const junctions = new Map<string, Junction>();
  const lanes = approaches.flatMap((approach): Draft[] => {
    const { junction, heading, street } = approach;
    const key = keyOf(junction);
    const node = junctions.get(key) ?? { lanes: [], ways: [] };
    junctions.set(key, node);
    // It starts where cars of the other direction stop, one junction before
    const before = approaches.find(
      (other) =>
        other.junction.column === approach.before?.column &&
        other.junction.row === approach.before.row &&
        other.heading.x === -heading.x &&
        other.heading.z === -heading.z,
    );
    // Nobody comes from a dead end
    if (!before && !approach.fromHighway) return [];
    const end = crossings.get(approach);
    if (!end) throw new Error("A street has no crossing");
    return sharesOf(approach).map((share) => {
      const wayIn = waysIn.find(
        (other) => other.approach === approach && other.share === share,
      );
      const points = before
        ? [
            offset(before, -share * street.half),
            offset(approach, share * street.half),
          ]
        : wayIn?.points;
      if (!points) throw new Error("Nobody can get into a street");
      const lane: Draft = {
        kind: "lane",
        share,
        approach,
        limitKmh: street.limitKmh,
        junction: node,
        crossings: { start: before && crossings.get(before), end },
        path: new Path(points),
        ways: [],
      };
      wayIn?.join(lane);
      node.lanes.push(lane);
      return lane;
    });
  });

  const exits: Exit[] = [
    ...lanes.map((lane): Exit => {
      const { heading, before } = lane.approach;
      return { road: lane, share: lane.share, heading, from: before };
    }),
    ...waysOut.map(({ strip, approach, share }): Exit => {
      const { heading, junction } = approach;
      return {
        road: strip,
        share,
        heading: { x: -heading.x, z: -heading.z },
        from: junction,
      };
    }),
  ];

  for (const from of lanes) {
    const { column, row } = from.approach.junction;
    for (const exit of exits) {
      if (exit.from?.column !== column || exit.from.row !== row) continue;
      const { road: to } = exit;
      const turn = turnBetween(from.approach.heading, exit.heading);
      if (!turn || !mayTurn(turn, from, exit)) continue;
      const start = from.path.at(from.path.length);
      const end = to.path.at(0);
      const corner =
        from.approach.axis === "z"
          ? { x: start.x, z: end.z }
          : { x: end.x, z: start.z };
      const { path, radius } =
        turn === Turn.Ahead
          ? { path: new Path([start, end]), radius: Infinity }
          : turnPath(start, corner, end, TURN_RADIUS[turn]);
      const way: Way = {
        kind: "way",
        path,
        turn,
        from,
        to,
        radius,
        rank: rankOf(from.approach, turn),
        conflicts: new Set(),
      };
      from.ways.push(way);
      from.junction.ways.push(way);
    }
  }
  for (const { ways } of junctions.values())
    for (const way of ways)
      for (const other of ways)
        if (other.from !== way.from && touch(way.path, other.path))
          way.conflicts.add(other);
  return withoutTraps(lanes);
};
