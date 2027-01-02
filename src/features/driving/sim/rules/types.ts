/** What a driver can be fined for */
export const Offense = {
  Speeding: "speeding",
  RedLight: "redLight",
  StopSign: "stopSign",
  WrongWay: "wrongWay",
  Sidewalk: "sidewalk",
  Crash: "crash",
  Person: "person",
  /** Without lights at night, in the rain or in fog */
  NoLights: "noLights",
  /** Did not stop for the police */
  Flight: "flight",
} as const;

export type Offense = (typeof Offense)[keyof typeof Offense];

/** One broken rule, from when it starts until it ends */
export type Deed = {
  kind: Offense;
  /** Only when speeding: the limit, and the fastest the car went (km/h) */
  limitKmh?: number;
  topKmh?: number;
};

/** Something the player's car has run into */
export type Hit = {
  kind: "car" | "person";
  /** The player drove into it, and not the other way around */
  fault: boolean;
};

export type Fine = { euros: number; points: number };
