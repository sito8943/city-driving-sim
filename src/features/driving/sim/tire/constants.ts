/** Shape factor: sets how much grip is left once the tire slides */
export const SHAPE = 1.4;

/** Stiffness factor chosen so the curve peaks exactly at a slip of 1 */
export const STIFFNESS = Math.tan(Math.PI / (2 * SHAPE));

/** Longitudinal slip ratio at peak grip */
export const PEAK_SLIP_RATIO = 0.1;

/** Lateral slip (tangent of the slip angle) at peak grip, about 7.4 degrees */
export const PEAK_SLIP_TANGENT = 0.13;

/** Load at which the nominal friction coefficient applies (N) */
export const NOMINAL_LOAD = 3300;

/** Share of grip lost when the load doubles */
export const LOAD_SENSITIVITY = 0.1;

/** Distance the tire rolls before its force builds up (m) */
export const RELAXATION_LONG = 0.25;
export const RELAXATION_LAT = 0.45;

/** Below this speed (m/s) stored slip is capped at the peak */
export const LOW_SPEED = 3;

/**
 * Seconds of sliding speed turned into extra slip at standstill. It damps the
 * tread spring, and fades out at the given speed (m/s). Rolling damps the tire
 * by itself only when fast: without this, wheel spin oscillates below 10 m/s.
 */
export const TREAD_DAMPING = 0.02;
export const LONG_DAMPING_FADE = 15;
export const LAT_DAMPING_FADE = 3;

/** Largest slip kept in the tire state */
export const MAX_SLIP = 1.5;
