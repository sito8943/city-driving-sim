/** Engine speeds with a recording. Between two of them, both are heard */
export const ENGINE_SPEEDS = [850, 1450, 2400, 3800, 5800] as const;

/** Time that volume and pitch take to follow the car (s) */
export const FOLLOW = { engine: 0.025, noise: 0.06, cabin: 0.12 } as const;

/** Other cars take longer, so a gear change is heard (s) */
export const TRAFFIC_FOLLOW = 0.14;

/** Time to go silent in a pause, and to come back (s) */
export const FADE = 0.04;

/** Sound in air (m/s) */
export const SOUND_SPEED = 343;

/** Hits: changes of speed in one frame, smallest heard and loudest (m/s) */
export const IMPACT = {
  quiet: 0.45,
  loud: 7,
  /** Acceleration that is normal driving (m/s2) */
  normal: 14,
  /** Time between two (s) */
  wait: 0.1,
} as const;

/** Turn signals, heard from outside the car */
export const CLICK_OUTSIDE = 0.25;

/** Notes of the two clicks of the relay (Hz) */
export const CLICKS = { on: 2900, off: 2250 } as const;

/** Outside there is no cabin that keeps high notes out (Hz) */
export const OPEN_AIR = 18000;

/** Engine speed of other cars: turns per minute for each m/s, per gear */
export const TRAFFIC_GEARS = [360, 220, 150, 110] as const;
export const TRAFFIC_RPM = { idle: 850, shift: 2400 } as const;

/** Horns: others heard at once, volume of the own one, and how it starts (s) */
export const HORNS = { voices: 3, own: 0.42, follow: 0.012 } as const;
