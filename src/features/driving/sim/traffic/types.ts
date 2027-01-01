import type { Approach } from "@/features/driving/sim/city";

import type { Crossing } from "./footpaths";
import type { Path } from "./Path";

export const Turn = { Left: "left", Ahead: "ahead", Right: "right" } as const;

export type Turn = (typeof Turn)[keyof typeof Turn];

/** From one junction to the stop line of the next, in one direction */
export type Lane = {
  kind: "lane";
  path: Path;
  /** Junction at its end */
  approach: Approach;
  junction: Junction;
  /** Pedestrian crossings at both ends */
  crossings: { start: Crossing; end: Crossing };
  ways: Way[];
};

/** Through a junction, from the stop line of a lane to the start of another */
export type Way = {
  kind: "way";
  path: Path;
  turn: Turn;
  from: Lane;
  to: Lane;
  /** Of the turn, or infinite when it goes straight (m) */
  radius: number;
  /** Who lets others pass: lower goes first */
  rank: number;
  /** Ways that cannot be driven at the same time */
  conflicts: Set<Way>;
};

export type Junction = { lanes: Lane[]; ways: Way[] };

/** What drivers need to know about somebody else's car */
export type RoadUser = {
  x: number;
  z: number;
  /** Direction of the nose, unit vector */
  heading: { x: number; z: number };
  velocity: { x: number; z: number };
};
