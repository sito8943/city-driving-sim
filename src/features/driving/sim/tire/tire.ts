import {
  LOAD_SENSITIVITY,
  LAT_DAMPING_FADE,
  LONG_DAMPING_FADE,
  LOW_SPEED,
  MAX_SLIP,
  NOMINAL_LOAD,
  PEAK_SLIP_RATIO,
  PEAK_SLIP_TANGENT,
  RELAXATION_LAT,
  RELAXATION_LONG,
  SHAPE,
  STIFFNESS,
  TREAD_DAMPING,
} from "./constants";
import type { TireForce, TireMotion, TireSlip } from "./types";

const clamp = (value: number, limit: number) =>
  Math.max(-limit, Math.min(limit, value));

/**
 * Normalized tire curve (simplified Pacejka)
 * @param slip - combined slip, 1 = peak
 * @returns share of the available grip, 0 to 1
 */
export const gripCurve = (slip: number): number =>
  Math.sin(SHAPE * Math.atan(STIFFNESS * slip));

/**
 * Friction left at a given load: loaded tires grip proportionally less
 * @param friction - friction coefficient at nominal load
 * @param load - vertical load (N)
 * @returns friction coefficient at that load
 */
export const frictionAtLoad = (friction: number, load: number): number =>
  friction *
  Math.max(0.5, 1 - (LOAD_SENSITIVITY * (load - NOMINAL_LOAD)) / NOMINAL_LOAD);

/** 1 at standstill, 0 from `fade` (m/s) upwards */
const standstill = (
  { forwardSpeed, leftSpeed, treadSpeed }: TireMotion,
  fade: number,
) =>
  Math.max(
    0,
    1 -
      Math.max(Math.hypot(forwardSpeed, leftSpeed), Math.abs(treadSpeed)) /
        fade,
  );

/**
 * Force the road puts on the tire. Both directions share one friction circle:
 * braking hard leaves less grip to turn.
 * @param slip - current tire slip
 * @param motion - contact patch motion
 * @param load - vertical load (N)
 * @param friction - friction coefficient of the surface
 * @returns force along the wheel heading and to its left (N)
 */
export const tireForce = (
  slip: TireSlip,
  motion: TireMotion,
  load: number,
  friction: number,
): TireForce => {
  if (load <= 0) return { long: 0, lat: 0 };
  const longDamping = TREAD_DAMPING * standstill(motion, LONG_DAMPING_FADE);
  const latDamping = TREAD_DAMPING * standstill(motion, LAT_DAMPING_FADE);
  const long =
    (slip.long + longDamping * (motion.treadSpeed - motion.forwardSpeed)) /
    PEAK_SLIP_RATIO;
  const lat = (slip.lat - latDamping * motion.leftSpeed) / PEAK_SLIP_TANGENT;
  const combined = Math.hypot(long, lat);
  if (combined < 1e-9) return { long: 0, lat: 0 };
  const force =
    (frictionAtLoad(friction, load) * load * gripCurve(combined)) / combined;
  return { long: force * long, lat: force * lat };
};

/**
 * Moves the stored slip towards the wheel motion. Implicit, so it is stable at
 * any speed, and it acts as a spring at standstill, which holds the car on a
 * slope.
 * @param slip - tire slip, updated in place
 * @param motion - contact patch motion
 * @param dt - time step (s)
 */
export const relaxSlip = (
  slip: TireSlip,
  motion: TireMotion,
  dt: number,
): void => {
  const { forwardSpeed, leftSpeed, treadSpeed } = motion;
  const speed = Math.abs(forwardSpeed);
  const blend = standstill(motion, LOW_SPEED);
  const limit = (peak: number) => MAX_SLIP + (peak - MAX_SLIP) * blend;
  slip.long = clamp(
    (slip.long + (dt * (treadSpeed - forwardSpeed)) / RELAXATION_LONG) /
      (1 + (dt * speed) / RELAXATION_LONG),
    limit(PEAK_SLIP_RATIO),
  );
  slip.lat = clamp(
    (slip.lat - (dt * leftSpeed) / RELAXATION_LAT) /
      (1 + (dt * speed) / RELAXATION_LAT),
    limit(PEAK_SLIP_TANGENT),
  );
};
