/** Slip stored in the contact patch, lagging behind the wheel motion */
export type TireSlip = {
  /** Longitudinal slip ratio, positive when driving */
  long: number;
  /** Tangent of the slip angle, positive when the force points left */
  lat: number;
};

/** Motion of the contact patch over the ground */
export type TireMotion = {
  /** Ground speed along the wheel heading (m/s) */
  forwardSpeed: number;
  /** Ground speed towards the left of the wheel (m/s) */
  leftSpeed: number;
  /** Tread speed: angular speed times radius (m/s) */
  treadSpeed: number;
};

export type TireForce = { long: number; lat: number };
