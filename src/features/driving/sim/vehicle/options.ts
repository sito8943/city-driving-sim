import { list, number, stockOf, type OptionValues } from "@/shared/lib/options";

/**
 * The car itself: a 150 hp compact hatchback. Its measures are not here, they
 * belong to the 3D model (`constants.ts`)
 */
export const CAR_OPTIONS = {
  /** Driver included (kg) */
  mass: number(1300, 600, 4000),
  /** Spring stiffness per wheel (N/m) */
  springFront: number(31_000, 15_000, 90_000),
  springRear: number(24_000, 12_000, 90_000),
  /** Damper strength per wheel (N s/m) */
  damperFront: number(2700, 800, 8000),
  damperRear: number(2100, 800, 8000),
  /** Anti-roll bar stiffness (N/m) */
  antiRollFront: number(14_000, 0, 60_000),
  antiRollRear: number(11_000, 0, 60_000),
  /** Friction coefficient of the tires on dry asphalt */
  tireFriction: number(1.02, 0.2, 2),
  /** Brake torque of all four wheels together at full pedal (Nm) */
  brakeTorque: number(6400, 1000, 20_000),
  handbrakeTorque: number(1700, 0, 6000),
  /** Drag coefficient times frontal area (m2) */
  dragArea: number(0.64, 0, 3),
  /** Most the front wheels turn (degrees) */
  steeringLock: number(36, 15, 55),
  /** How fast ABS and traction control react (1/s) */
  absRate: number(16, 2, 40),
  tractionRate: number(5, 1, 20),
  /** Stability control is off below this speed, full from twice as much (m/s) */
  stabilityMinSpeed: number(6, 1, 30),

  /** Full-throttle torque (Nm) at each engine speed of the other list (rpm) */
  torqueRpm: list(
    [0, 1000, 1500, 2200, 3500, 4800, 5800, 6500, 7200],
    0,
    12_000,
  ),
  torque: list([90, 140, 172, 200, 208, 204, 184, 156, 110], 0, 1200),
  /** Resistance of the engine and the flywheel to spin up (kg m2) */
  engineInertia: number(0.16, 0.05, 1),
  idleRpm: number(850, 500, 1500),
  limiterRpm: number(6700, 3000, 11_000),
  /** Ratios of first gear to last */
  gears: list([3.6, 2.12, 1.43, 1.03, 0.84, 0.69], 0.3, 6),
  reverseGear: number(3.4, 0.5, 6),
  finalDrive: number(3.9, 1, 8),
  /** Time without drive while it shifts (s) */
  shiftTime: number(0.22, 0.02, 2),
  /** Pause between automatic shifts, so it does not hunt (s) */
  shiftCooldown: number(0.9, 0, 5),
  /** Automatic: engine speed to shift up, with the pedal up and down (rpm) */
  shiftUpCalm: number(2300, 1300, 9000),
  shiftUpFast: number(6250, 2000, 10_000),
  /** Automatic: engine speed to shift down, with the pedal up and down (rpm) */
  shiftDownCalm: number(1250, 900, 5000),
  shiftDownFast: number(3700, 1000, 8000),
  /** Torque that lets an automatic creep forward at idle (Nm) */
  creepTorque: number(16, 0, 60),
} as const;

export type CarOptions = OptionValues<typeof CAR_OPTIONS>;

export const STOCK_CAR: CarOptions = stockOf(CAR_OPTIONS);
