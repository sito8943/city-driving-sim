/** Middle of the ring road around the city (m) */
export const RING_RADIUS = 460;

/** Middle of each lane, from the wall between both directions (m) */
export const LANES = { left: 4.25, right: 7.75, slip: 11.25 } as const;
export const LANE_WIDTH = 3.5;

/** Edges of the asphalt (m) */
export const EDGE = {
  left: 0.3,
  /** With a hard shoulder */
  right: 12,
  /** Beside a slip lane */
  slip: 14,
  bridge: 10.4,
  ramp: [-2.4, 3] as const,
};

/** Speed limits (km/h) */
export const LIMITS = {
  avenue: 50,
  approach: 80,
  ring: 100,
  highway: 120,
  ramp: 60,
  loop: 40,
} as const;

/** Places on the way out of the city, from its middle (m) */
export const EAST = {
  rise: 326,
  top: 438,
  descent: 482,
  ground: 594,
  loop: { from: 620, to: 685 },
  merge: { from: 900, to: 1100 },
  slower: 3700,
  narrow: 3800,
  end: 3900,
} as const;

/** Length of each stretch after leaving the city (m) */
export const GATE = { start: 26, widen: 20, slip: 96 } as const;

/** Angles of the slip lanes of the ring, from the avenue (degrees) */
export const SLIPS = {
  near: 20,
  far: 41,
  loop: 9,
  outer: { near: 36, far: 57 },
} as const;

/** Road surface of the bridge, and thickness of what carries it (m) */
export const BRIDGE = { height: 5.6, thickness: 0.8 } as const;

export const RAIL = { height: 0.78, width: 0.3, wall: 0.95 } as const;

/** Stations on curves are this far apart (m) */
export const STEP = 4;

/** Along the highway: how many, and how far from it (m) */
export const TREES = { count: 1100, near: 20, far: 110, clear: 5 } as const;
