export const GearboxMode = {
  Automatic: "automatic",
  Manual: "manual",
} as const;

export type GearboxMode = (typeof GearboxMode)[keyof typeof GearboxMode];

/** What the driven wheels look like from the gearbox */
export type DrivelineLoad = {
  /** Weighted mean angular speed of the driven wheels (rad/s) */
  wheelSpeed: number;
  /** Weighted mean torque the road and brakes put on them (Nm) */
  wheelTorque: number;
  /** Weighted inverse inertia of the driven wheels (1 / kg m2) */
  inverseInertia: number;
};
