import type { Quaternion, Vector3 } from "three";

import type { GearboxMode } from "@/features/driving/sim/powertrain";
import type { TireSlip } from "@/features/driving/sim/tire";

export const DriveLayout = {
  Front: "front",
  Rear: "rear",
  All: "all",
} as const;

export type DriveLayout = (typeof DriveLayout)[keyof typeof DriveLayout];

/** Values the player can change while driving. Scales use 1 = stock car. */
export type CarSetup = {
  grip: number;
  springs: number;
  dampers: number;
  antiRoll: number;
  power: number;
  brakes: number;
  /** Share of the brake force on the front axle */
  brakeBias: number;
  /** Steering wheel speed for keyboard driving */
  steeringSpeed: number;
  layout: DriveLayout;
  gearbox: GearboxMode;
  abs: boolean;
  tractionControl: boolean;
};

export type DriverInput = {
  throttle: number;
  brake: number;
  handbrake: number;
  /** -1 = full right, 1 = full left */
  steer: number;
};

export type WheelState = {
  /** Suspension mount, relative to the center of mass */
  readonly mount: Vector3;
  readonly front: boolean;
  readonly left: boolean;
  slip: TireSlip;
  angularSpeed: number;
  /** Rolling angle, for drawing (rad) */
  rotation: number;
  steerAngle: number;
  /** Mount to wheel center (m) */
  suspensionLength: number;
  compression: number;
  load: number;
  grounded: boolean;
  /** Brake pressure allowed by the ABS, 0 to 1 */
  absRelease: number;
  /** How far past peak grip the tire is: 1 = at the limit */
  slide: number;
  contact: Vector3;
};

export type VehiclePose = {
  position: Vector3;
  rotation: Quaternion;
};
