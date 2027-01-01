/** Box of every car in traffic, the same hatchback as the player's (m) */
export const CAR = {
  halfWidth: 0.87,
  halfLength: 2.05,
  halfHeight: 0.62,
  axle: 1.28,
  mass: 1250,
};

/** Paint of the cars, picked per car */
export const CAR_COLORS = [
  0xe8e8e6, 0xbfc4c8, 0x2a2d31, 0x5c6268, 0x1f3f6e, 0x8c1d22, 0x35573f,
  0xc9b48a,
] as const;

/** Each driver thinks again after this many physics steps */
export const THINK_STEPS = 6;

/** Distances between cars that appear, and to the player (m) */
export const ROOM = {
  /** Between two cars */
  apart: 11,
  /** To the player when the city fills up */
  start: 30,
  /** Cars closer than this leave when the player appears, this far away */
  clear: 16,
  away: 40,
};

/** Places tried before giving up: the city is full */
export const ATTEMPTS = 400;

/** Drivers wait for the player in a junction closer than this (m) */
export const PLAYER_RANGE = 90;

/** Drivers look for people on crossings closer than this (m) */
export const CROSSING_RANGE = 45;

/** Distance kept to a stop line or a crossing (m) */
export const LINE_SPACE = 0.8;

/** From deciding to brake until the car slows down (s) */
export const FOOT_TIME = 0.15;

/** Speed of those who do not really stop at a stop sign (m/s) */
export const ROLLING_STOP = 3.5;

export const LANE_CHANGE = {
  /** Time it takes (s), and road it needs at least (m) */
  time: 3.2,
  shortest: 22,
  /** Road left before the stop line (m) */
  rest: 5,
  /** Slower than this nobody changes lane (m/s) */
  slowest: 3,
  /** Time with the signal on before moving (s) */
  signal: 1,
  /** Cars this far from the middle of a lane are in it (m) */
  width: 2.3,
  /** Air left to other cars (m) */
  space: 1.5,
  /** More free road than now, or it is not worth it (m) */
  better: 12,
} as const;

/** Distance kept to people who walk on the road (m) */
export const PERSON_SPACE = 1.3;

/** Share of those distances that is given up in a surprise */
export const SPARE_ROOM = 0.3;

/** Nobody brakes hard at walking pace: braking at a standstill (m/s2), and more per m/s */
export const SLOW_BRAKE = { still: 0.4, perSpeed: 2 } as const;

/** Braking that turns the brake lights on, and off again (m/s2) */
export const BRAKE_LIGHT = {
  on: 0.7,
  off: 0.2,
  /** Slower than this they stay on until the car stops (m/s) */
  rolling: 1,
} as const;

/** Drivers measure the gap to others this exactly (m) */
export const GAP_DETAIL = 0.02;

/** Distance cars keep to people on a crossing (m) */
export const CROSSING_SPACE = 1;

export const WALKER = {
  /** From the kerb to the middle of the walking line (m) */
  inset: 1.7,
  /** Body, seen from above (m) */
  radius: 0.25,
  /** Slower cars are about to stop, or parked (m/s) */
  crawling: 1.5,
  /** Braking that people expect from a driver (m/s2) */
  trust: 2.5,
} as const;
