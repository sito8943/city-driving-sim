import { number, stockOf, type OptionValues } from "@/shared/lib/options";

/** Other cars. People drive after the IDM model */
export const TRAFFIC_OPTIONS = {
  cars: number(40, 0, 120),
  /** Calm acceleration and braking (m/s2) */
  accelerate: number(1.7, 0.3, 6),
  brake: number(2.4, 0.5, 8),
  /** Hardest braking, in an emergency (m/s2) */
  panic: number(8, 3, 12),
  /** How fast the foot moves, calm and in an emergency (m/s3) */
  pedal: number(6, 0.5, 100),
  slam: number(40, 1, 400),
  /** Braking before a turn (m/s2) */
  turnBrake: number(1.4, 0.3, 6),
  /** They honk when somebody makes them brake harder than this (m/s2) */
  scare: number(5, 1, 20),
  /** Sideways acceleration in turns (m/s2) */
  cornering: number(2, 0.5, 8),
  /** Time kept to the car in front (s) */
  headway: number(1.3, 0.3, 5),
  /** The same, to stop lines and to people (s) */
  lineHeadway: number(0.8, 0, 5),
  /** Braking in a surprise, compared with the least that avoids a hit */
  firmness: number(1.2, 1, 5),
  /** Distance kept to it when stopped (m) */
  space: number(1.8, 0.5, 8),
  /** Share of the speed limit of the slowest and the fastest driver */
  slowestDriver: number(0.86, 0.3, 2),
  fastestDriver: number(1.02, 0.3, 2),
  /** Gap left to cars with priority: seconds before they arrive */
  yieldTime: number(4.5, 1, 15),
  /** Time standing still at a stop sign (s) */
  stopTime: number(0.8, 0, 10),
  /** Turn signals start this far before the junction (m) */
  signalDistance: number(35, 5, 150),
  /** After a hit: seconds to go on, or to leave when nobody is near */
  crashCalm: number(3, 0, 60),
  crashLeave: number(15, 1, 600),
  /** Nobody is near when the player is this far away (m) */
  crashDistance: number(60, 20, 120),
  /** Nose dip and lean in turns, per g of acceleration (degrees) */
  dive: number(4, 0, 15),
  lean: number(7, 0, 20),
  /** Body on its suspension: swings per second, and how soon they end */
  bounce: number(1.4, 0.3, 5),
  bounceDamping: number(0.35, 0.05, 2),
} as const;

/** Cars on the highway, besides those of the city. They obey `traffic` too */
export const HIGHWAY_OPTIONS = {
  cars: number(28, 0, 80),
  /** They appear this far from the player, out of sight (m) */
  near: number(450, 100, 1000),
  /** Farther than this they are moved to where the player is (m) */
  far: number(750, 300, 3000),
  /** Share of drivers who take each exit */
  exits: number(0.25, 0, 1),
  /** Back to the right lane when it is free for this long (s) */
  keepRight: number(5, 1, 30),
} as const;

/** People on the sidewalks */
export const PEOPLE_OPTIONS = {
  people: number(80, 0, 400),
  /** Walking speed of the slowest and the fastest (m/s) */
  slowestWalk: number(1.1, 0.3, 3),
  fastestWalk: number(1.6, 0.3, 4),
  /** Speed to jump out of the way (m/s) */
  run: number(3.6, 1, 10),
  /** Seconds on the ground after a hit */
  downTime: number(5, 1, 60),
  /** Turns around after waiting this long behind a car (s) */
  patience: number(3, 0.5, 60),
  /** Seconds a person looks ahead at a car that comes */
  lookAhead: number(1.3, 0, 5),
  /** Share of people who cross when they reach a crossing */
  crossChance: number(0.45, 0, 1),
} as const;

export type TrafficOptions = OptionValues<typeof TRAFFIC_OPTIONS>;
export type HighwayOptions = OptionValues<typeof HIGHWAY_OPTIONS>;
export type PeopleOptions = OptionValues<typeof PEOPLE_OPTIONS>;

export const STOCK_TRAFFIC: TrafficOptions = stockOf(TRAFFIC_OPTIONS);
export const STOCK_HIGHWAY: HighwayOptions = stockOf(HIGHWAY_OPTIONS);
export const STOCK_PEOPLE: PeopleOptions = stockOf(PEOPLE_OPTIONS);
