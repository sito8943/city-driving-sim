/** Places of the lever: reverse, neutral, then every gear */
export const REVERSE = 0;
export const NEUTRAL = 1;
export const FIRST = 2;

export const DRIVELINE_EFFICIENCY = 0.92;
/** The engine never turns slower: an automatic clutch does not let it stall */
export const STALL_RPM = 500;

/** Largest torque the closed clutch can hold (Nm) */
export const CLUTCH_CAPACITY = 420;

/** Fastest roll that still lets R or D engage (m/s), just above idle creep */
export const ENGAGE_SPEED = 2.5;
