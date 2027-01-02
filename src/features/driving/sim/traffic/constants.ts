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

/** Of the cars of the police */
export const POLICE_COLOR = 0xf2f4f5;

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

/** Who turns left when the light changes: has waited (s), and is quick (s) */
export const LAST_CHANCE = { waited: 2, slowest: 1 } as const;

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

/** Roads farther apart in height than this are on top of each other (m) */
export const LEVEL = 2.5;

export const HIGHWAY_LANES = {
  /** Cars closer than this count when somebody changes lane (m) */
  range: 220,
  /** Time left to the car in front or behind (s) */
  cutIn: 0.45,
  /** Braking that can be asked of whoever is behind (m/s2) */
  brake: 2.2,
  /** The same, after standing for this long at the end of a lane (s) */
  firmBrake: 3.5,
  patience: 25,
  /** Leaves a lane that ends from this far (m) */
  leaveEarly: 260,
  /** Waits for room this far from the end of a lane: enough to change (m) */
  lastPlace: 31,
  /** Share of calm braking at which a driver starts to brake for the end */
  late: 0.8,
  /** Minds a slower car from this time away (s) */
  seesSlow: 4,
  /** Stays in the left lane at least this long (s) */
  stay: 4,
} as const;

/** Where cars appear on the highway, and room between them (m) */
export const PLACES = { every: 25, apart: 45 } as const;

/** Cars that come back to the city appear this far from the player (m) */
export const CITY_RETURN = 130;

/** The city can have this many cars less or more than it should */
export const CITY_SPARE = 2;

/** How the police look for a way to somebody (m) */
export const PURSUIT = {
  /** Farther than this from every lane, no street leads there */
  reach: 14,
  /** Lanes that go elsewhere count as this much farther, at a right angle */
  against: 3,
  /** Beside the car, or just behind it */
  beside: 4,
  /** Streets are longer than a straight line */
  guess: 1.4,
  /** How far they follow the highway with their eyes */
  ahead: 900,
  /** A turn in the middle of the street has to save this much */
  worthTurning: 60,
  /** Close enough to stop next to somebody who stands */
  arrived: 11,
  /** They stay behind somebody ahead, on the highway and in town */
  follow: 160,
  followInTown: 45,
  behind: 3,
  /** Roads bend this much at most, for each meter ahead */
  bend: 0.18,
  /** They slow down to this before a red light (m/s) */
  careful: 6,
  /** Braking they count on to change their mind (m/s2) */
  brake: 3,
  /** And look this far ahead at the cars that come (s) */
  looks: 2.2,
} as const;

/** To turn around in the middle of a street (m) */
export const U_TURN = {
  /** Between both lanes */
  least: 3.3,
  most: 11.5,
  /** Kept to both ends of the street */
  room: 16,
  /** Wanted, and how much it may swing out first to get it */
  diameter: 7,
  swing: 0.8,
  /** Road to swing out, and to the place where it starts */
  run: 5,
  lead: 4,
} as const;

/** Somebody stopped by the police */
export const PULL_OVER = {
  /** To the hard shoulder, and to the kerb (m) */
  shoulder: 3,
  kerb: 0.9,
  /** Sideways for each meter driven */
  slant: 0.1,
  /** Calm braking (m/s2) */
  brake: 2,
} as const;

/** How drivers stray from their line, along the road (m) */
export const WOBBLE = {
  /** From one swing to the next, slow and quick */
  long: 140,
  short: 53,
  /** Errors in a turn start this far ahead, and end after it */
  ahead: 2.5,
  recover: 12,
  /** Share of the error in right turns, where the kerb is close */
  nearKerb: 0.6,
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

/** How drivers use the horn */
export const HORN = {
  /** At who does not go, and in a scare (s) */
  short: 0.35,
  long: 0.9,
  /** Silence after it (s) */
  rest: 2,
  /** Only at who is this close in front (m), and both almost stopped (m/s) */
  reach: 7,
  still: 0.5,
  /** Nobody is scared at walking speed (m/s) */
  scareSpeed: 5,
  /** Somebody else stands right in front of who blocks the road (m) */
  queue: 11,
  /** Drivers in front hear the player this far away (m) */
  heard: 20,
} as const;
