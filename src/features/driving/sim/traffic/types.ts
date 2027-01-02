import type { Approach } from "@/features/driving/sim/city";

import type { Crossing } from "./footpaths";
import type { Path } from "./Path";

export const Turn = { Left: "left", Ahead: "ahead", Right: "right" } as const;

export type Turn = (typeof Turn)[keyof typeof Turn];

/** From one junction to the stop line of the next, in one direction */
export type Lane = {
  kind: "lane";
  path: Path;
  limitKmh: number;
  /** Junction at its end */
  approach: Approach;
  junction: Junction;
  /** Only for a piece of a lane: the one it belongs to */
  whole?: Lane;
  /** Pedestrian crossings at both ends. None where the highway comes in */
  crossings: { start: Crossing | undefined; end: Crossing };
  ways: Way[];
};

/** Through a junction, from the stop line of a lane to the start of another */
export type Way = {
  kind: "way";
  path: Path;
  turn: Turn;
  from: Lane;
  to: Lane | Strip;
  /** Of the turn, or infinite when it goes straight (m) */
  radius: number;
  /** Who lets others pass: lower goes first */
  rank: number;
  /** Ways that cannot be driven at the same time */
  conflicts: Set<Way>;
};

/** Lane of a stretch of highway. No junctions, but lanes begin and end */
export type Strip = {
  kind: "strip";
  path: Path;
  limitKmh: number;
  /** Tightest bend (m) */
  radius: number;
  /** Only where it leaves the city */
  crossings: { start: Crossing | undefined };
  /** Where it goes on. Without it the lane ends, and drivers must leave it */
  onward: Strip | Lane | undefined;
  /** Where most cars come from */
  before: Strip | undefined;
  /** Lanes beside, in the same direction */
  left: Strip | undefined;
  right: Strip | undefined;
  /** To get in or out */
  slip: boolean;
  ramp: boolean;
  /** From its start to where the lane is wide enough for a car (m) */
  opens: number;
  /**
   * Road from its end to where the lane ends, or Infinity. Negative when it
   * gets too narrow before its end (m)
   */
  rest: number;
  /** It ends up in the city, without any choice */
  toCity: boolean;
};

export type Road = Lane | Way | Strip;

export type Junction = { lanes: Lane[]; ways: Way[] };

/** What drivers need to know about somebody else's car */
export type RoadUser = {
  x: number;
  y: number;
  z: number;
  /** Direction of the nose, unit vector */
  heading: { x: number; z: number };
  velocity: { x: number; z: number };
};
