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
  /** ESC: cuts the throttle when the car turns as tight as it can */
  stability: boolean;
};

/** Parts of the car that are not a player choice, switchable while driving */
export type VehicleFeatures = {
  /** In a slide the front wheels line up with the road by themselves */
  selfSteer: boolean;
  /** Full key asks for less steering angle the faster the car goes */
  steeringLimit: boolean;
  /** An automatic rolls slowly when no pedal is pressed */
  creep: boolean;
};

/** Numbers behind the steering and the driver aids, changeable while driving */
export type VehicleTuning = {
  /** Road wheel speed for a held key when parked (rad/s) */
  steerRate: number;
  /** Front slip a held key asks for on top of the turn, 1 = peak grip */
  steerSlip: number;
  /** Share of a slide the front wheels follow by themselves */
  selfSteer: number;
  /** Rear slip angle where that starts (rad) */
  selfSteerFree: number;
  /** Slip ratio where ABS steps in */
  absSlip: number;
  /** Slip ratio where traction control steps in */
  tractionSlip: number;
  /** Front grip in use where ESC starts cutting the throttle, 1 = all */
  stabilityStart: number;
  /** Front grip in use where ESC cuts it fully */
  stabilityFull: number;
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
