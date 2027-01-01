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

/** How people drive (IDM model), in SI units */
export const DRIVER = {
  accelerate: 1.7,
  brake: 2.4,
  /** Hardest braking, in an emergency */
  panic: 8,
  /** Seconds kept to the car in front */
  headway: 1.3,
  /** Distance kept when stopped */
  space: 1.8,
  /** Sideways acceleration in turns */
  cornering: 2,
};

/** Each driver thinks again after this many physics steps */
export const THINK_STEPS = 6;

/** Gap left to cars with priority: seconds before they arrive */
export const YIELD_TIME = 4.5;

/** Stop signs: time standing still (s) */
export const STOP_TIME = 0.8;

export const WALKER = {
  /** Range of walking speeds (m/s) */
  speed: [1.1, 1.6],
  run: 3.6,
  /** From the kerb to the middle of the walking line (m) */
  inset: 1.7,
  /** Body, seen from above (m) */
  radius: 0.25,
  /** Seconds on the ground after a hit */
  down: 5,
  /** Turns around after waiting this long behind a car (s) */
  patience: 3,
} as const;

/** Distance cars keep to people on a crossing (m) */
export const CROSSING_SPACE = 1;

/** Turn signals start this far before the junction (m) */
export const SIGNAL_DISTANCE = 35;

/** A car that was hit goes back to traffic, or away when nobody is near */
export const CRASH = { calm: 3, leave: 15, distance: 60 };
