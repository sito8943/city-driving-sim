import { PURSUIT, U_TURN } from "./constants";
import { Path, type Spot } from "./Path";
import { roadAfter } from "./strips";
import {
  Turn,
  type Lane,
  type Road,
  type RoadUser,
  type Strip,
  type Way,
} from "./types";

/** Closest place of a road to something */
const closest = (path: Path, spot: Spot): { at: number; aside: number } => {
  let best = { at: 0, aside: Infinity };
  path.samples.forEach(({ x, z }, meter) => {
    const aside = Math.hypot(x - spot.x, z - spot.z);
    if (aside < best.aside) best = { at: Math.min(meter, path.length), aside };
  });
  // Between two samples
  const { x, z } = path.at(best.at);
  const heading = path.headingAt(best.at);
  const more = (spot.x - x) * heading.x + (spot.z - z) * heading.z;
  const at = Math.min(path.length, Math.max(0, best.at + more));
  const exact = path.at(at);
  return { at, aside: Math.hypot(exact.x - spot.x, exact.z - spot.z) };
};

const apart = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

export type Route = {
  /** First junction. Undefined when the target is ahead in the same lane */
  way: Way | undefined;
  /** Road to the target, or a guess when no street leads to it (m) */
  distance: number;
};

/**
 * Shortest way to somebody through the streets
 * @param lanes - of the whole city
 * @param from - lane to start in
 * @param at - place in it (m)
 * @param target - who to go to
 */
export const routeTo = (
  lanes: readonly Lane[],
  from: Lane,
  at: number,
  target: RoadUser,
): Route => {
  let goal: { lane: Lane; at: number; aside: number } | undefined;
  for (const lane of lanes) {
    const near = closest(lane.path, target);
    if (near.aside > PURSUIT.reach) continue;
    // Between two lanes, the one that goes where the target goes
    const heading = lane.path.headingAt(near.at);
    const along = heading.x * target.heading.x + heading.z * target.heading.z;
    const aside = near.aside + (1 - along) * PURSUIT.against;
    if (aside < (goal?.aside ?? Infinity)) goal = { lane, at: near.at, aside };
  }
  const start = from.whole ?? from;
  const done = from.path.length - at;
  const here = start.path.length - done;
  if (goal?.lane === start && goal.at > here - PURSUIT.beside)
    return { way: undefined, distance: Math.max(0, goal.at - here) };

  let best: Route = { way: undefined, distance: Infinity };
  const offer = (way: Way, distance: number) => {
    if (distance < best.distance) best = { way, distance };
  };
  type Step = { lane: Lane; first: Way; distance: number };
  const open: Step[] = [];
  const known = new Map<Lane, number>();
  const follow = (way: Way, first: Way, distance: number) => {
    const { to, path } = way;
    const driven = distance + path.length;
    if (to.kind === "strip") {
      if (!goal) offer(first, driven + apart(to.path.at(0), target));
      return;
    }
    if (to === goal?.lane) offer(first, driven + goal.at);
    const end = driven + to.path.length;
    if (!goal)
      offer(
        first,
        end + PURSUIT.guess * apart(to.path.at(to.path.length), target),
      );
    if (end >= (known.get(to) ?? Infinity)) return;
    known.set(to, end);
    open.push({ lane: to, first, distance: end });
  };
  for (const way of start.ways) follow(way, way, done);
  while (open.length > 0) {
    const index = open.reduce(
      (least, step, place) =>
        step.distance < open[least].distance ? place : least,
      0,
    );
    const [{ lane, first, distance }] = open.splice(index, 1);
    if (distance > best.distance) break;
    for (const way of lane.ways) follow(way, first, distance);
  }
  return best;
};

/** How close a road on the highway gets to somebody, as far as it goes (m) */
export const passesAt = (strip: Strip, target: Spot): number => {
  let road: Road | undefined = strip;
  let left: number = PURSUIT.ahead;
  let least = Infinity;
  while (road && left > 0) {
    least = Math.min(least, closest(road.path, target).aside);
    left -= road.path.length;
    road = roadAfter(road);
  }
  return least;
};

const part = (lane: Lane, from: number, to: number): Lane => ({
  ...lane,
  whole: lane.whole ?? lane,
  path: new Path([
    lane.path.at(from),
    ...lane.path.samples.filter((_, meter) => meter > from && meter < to),
    lane.path.at(to),
  ]),
});

/** @returns lanes of the other direction beside a place, and where */
export const lanesBack = (
  lanes: readonly Lane[],
  lane: Lane,
  at: number,
): Array<{ lane: Lane; at: number }> => {
  const spot = lane.path.at(at);
  const { heading } = lane.approach;
  return lanes.flatMap((other) => {
    const { x, z } = other.approach.heading;
    if (x !== -heading.x || z !== -heading.z) return [];
    const near = closest(other.path, spot);
    const fits =
      near.aside > U_TURN.least &&
      near.aside < U_TURN.most &&
      near.at > U_TURN.room &&
      near.at < other.path.length - U_TURN.room;
    return fits ? [{ lane: other, at: near.at }] : [];
  });
};

const ease = (share: number) => (1 - Math.cos(Math.PI * share)) / 2;

/**
 * Turns around in the middle of a street
 * @param lane - where the car drives, from its start to where it turns
 * @param at - where it begins to turn (m)
 * @param back - lane to go to
 * @param join - place in it beside the start of the turn (m)
 * @returns what is left of its lane, and the turn
 */
export const turnAround = (
  lane: Lane,
  at: number,
  back: Lane,
  join: number,
): { lane: Lane; way: Way } => {
  const start = lane.path.at(at);
  const end = back.path.at(join);
  const { heading } = lane.approach;
  const width = apart(start, end);
  const swing = Math.min(
    U_TURN.swing,
    Math.max(0, (U_TURN.diameter - width) / 2),
  );
  const radius = width / 2 + swing;
  // Left of the heading is (z, -x)
  const point = (ahead: number, left: number): Spot => ({
    x: start.x + heading.x * ahead + heading.z * left,
    z: start.z + heading.z * ahead - heading.x * left,
  });
  const { run } = U_TURN;
  const shares = Array.from({ length: 11 }, (_, index) => index / 10);
  const path = new Path([
    ...shares.map((share) => point(run * share, -swing * ease(share))),
    ...Array.from({ length: 23 }, (_, index) => {
      const angle = ((index + 1) / 24) * Math.PI;
      return point(
        run + Math.sin(angle) * radius,
        width / 2 - Math.cos(angle) * radius,
      );
    }),
    ...shares.map((share) =>
      point(run * (1 - share), width + swing * (1 - ease(share))),
    ),
  ]);
  const clipped = part(lane, 0, at);
  return {
    lane: clipped,
    way: {
      kind: "way",
      path,
      turn: Turn.Left,
      from: clipped,
      to: part(back, join, back.path.length),
      radius,
      rank: 3,
      conflicts: new Set(),
    },
  };
};
