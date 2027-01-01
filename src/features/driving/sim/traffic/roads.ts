import { Control, type Approach } from "@/features/driving/sim/city";

import { DRIVER } from "./constants";
import type { Crossing } from "./footpaths";
import { Path, type Spot } from "./Path";
import { Turn, type Junction, type Lane, type Way } from "./types";

/** Paths closer than this touch: two cars and some air (m) */
const TOO_CLOSE = 2.3;

/** Widest turn that keeps clear of the kerb (m) */
const TURN_RADIUS = { left: 12, right: 7.5 };

type Draft = Lane & { share: number };

const keyOf = (column: number, row: number) => `${column},${row}`;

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

const turnBetween = (from: Approach, to: Approach): Turn | undefined => {
  const { heading: a } = from;
  const { heading: b } = to;
  if (a.x * b.x + a.z * b.z > 0.5) return Turn.Ahead;
  // Left of the heading is (z, -x)
  const left = a.z * b.x - a.x * b.z;
  if (Math.abs(left) < 0.5) return undefined;
  return left > 0 ? Turn.Left : Turn.Right;
};

const inner = (lane: Draft) => lane.share < 0.5;
const outer = (lane: Draft) => lane.share > 0.5;

/** The left lane of an avenue never turns right, nor the right one left */
const mayTurn = (turn: Turn, from: Draft, to: Draft): boolean => {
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

/**
 * Turns the ways into every junction into a network to drive on
 * @param approaches - from the city layout
 * @param crossings - pedestrian crossing of each approach
 * @returns every lane, joined through the junctions
 */
export const createRoads = (
  approaches: readonly Approach[],
  crossings: ReadonlyMap<Approach, Crossing>,
): Lane[] => {
  const junctions = new Map<string, Junction>();
  const lanes = approaches.flatMap((approach): Draft[] => {
    const { junction, heading, street } = approach;
    const key = keyOf(junction.column, junction.row);
    const node = junctions.get(key) ?? { lanes: [], ways: [] };
    junctions.set(key, node);
    // It starts where cars of the other direction stop, one junction before
    const before = approaches.find(
      (other) =>
        other.junction.column === junction.column - heading.x &&
        other.junction.row === junction.row - heading.z &&
        other.heading.x === -heading.x &&
        other.heading.z === -heading.z,
    );
    if (!before) throw new Error("A street has only one direction");
    const [start, end] = [crossings.get(before), crossings.get(approach)];
    if (!start || !end) throw new Error("A street has no crossing");
    return sharesOf(approach).map((share) => {
      const lane: Draft = {
        kind: "lane",
        share,
        approach,
        junction: node,
        crossings: { start, end },
        path: new Path([
          offset(before, -share * street.half),
          offset(approach, share * street.half),
        ]),
        ways: [],
      };
      node.lanes.push(lane);
      return lane;
    });
  });

  for (const from of lanes) {
    const { column, row } = from.approach.junction;
    for (const to of lanes) {
      const { heading, junction } = to.approach;
      if (junction.column !== column + heading.x) continue;
      if (junction.row !== row + heading.z) continue;
      const turn = turnBetween(from.approach, to.approach);
      if (!turn || !mayTurn(turn, from, to)) continue;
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
        speed: Math.sqrt(DRIVER.cornering * radius),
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
  return lanes;
};
