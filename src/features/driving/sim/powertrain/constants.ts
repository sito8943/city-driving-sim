/** Full-throttle torque by engine speed: [rpm, Nm]. About 150 hp at 5800 rpm */
export const TORQUE_CURVE: ReadonlyArray<readonly [number, number]> = [
  [0, 90],
  [1000, 140],
  [1500, 172],
  [2200, 200],
  [3500, 208],
  [4800, 204],
  [5800, 184],
  [6500, 156],
  [7200, 110],
];

/** Index 0 is reverse, 1 is neutral, 2 is first gear */
export const GEAR_RATIOS = [-3.4, 0, 3.6, 2.12, 1.43, 1.03, 0.84, 0.69];
export const REVERSE = 0;
export const NEUTRAL = 1;
export const FIRST = 2;
export const FINAL_DRIVE = 3.9;
export const DRIVELINE_EFFICIENCY = 0.92;

export const ENGINE_INERTIA = 0.16;
export const IDLE_RPM = 850;
export const LIMITER_RPM = 6700;
export const STALL_RPM = 500;

/** Largest torque the closed clutch can hold (Nm) */
export const CLUTCH_CAPACITY = 420;
/** Torque that lets an automatic creep forward at idle (Nm) */
export const CREEP_TORQUE = 16;

/** Fastest roll that still lets R or D engage (m/s), just above idle creep */
export const ENGAGE_SPEED = 2.5;

export const SHIFT_TIME = 0.22;
/** Pause between automatic shifts, so it does not hunt (s) */
export const SHIFT_COOLDOWN = 0.9;
