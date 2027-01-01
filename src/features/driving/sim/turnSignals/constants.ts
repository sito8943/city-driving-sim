/** Seconds on, and the same off: 90 blinks per minute, as the law asks */
export const BLINK_TIME = 1 / 3;

/** Less turning than this is a lane change, and the signal stays (rad) */
export const TURN_MIN = 0.6;

/** The turn is over after this much straight road */
export const STRAIGHT = { distance: 2, steerAngle: 0.06, yawRate: 0.1 };
