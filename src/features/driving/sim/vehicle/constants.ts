import { GearboxMode } from "@/features/driving/sim/powertrain/types";

import { DriveLayout, type CarSetup } from "./types";

export const GRAVITY = 9.81;

/** Compact hatchback, driver included (kg) */
export const MASS = 1300;
/** Share of the weight on the front axle at rest */
export const FRONT_WEIGHT = 0.6;
export const WHEELBASE = 2.6;
export const TRACK_WIDTH = 1.52;
/** Center of mass above the ground (m) */
export const MASS_HEIGHT = 0.52;
/** Resistance to pitch, yaw and roll (kg m2) */
export const INERTIA = { x: 1750, y: 1950, z: 480 };

export const WHEEL_RADIUS = 0.316;
export const WHEEL_WIDTH = 0.205;
export const WHEEL_INERTIA = 1.1;

/** Collision box half sizes and its center above the ground (m) */
export const BODY_HALF = { x: 0.86, y: 0.5, z: 2.02 };
export const BODY_CENTER_HEIGHT = 0.78;

/** Mount to wheel center with the spring unloaded (m) */
export const SUSPENSION_LENGTH = 0.42;
/** Compression where the bump stop starts (m) */
export const BUMP_STOP = 0.2;
export const BUMP_STOP_RATE = 180_000;
export const SPRING_RATE = { front: 31_000, rear: 24_000 };
export const DAMPER_RATE = { front: 2700, rear: 2100 };
export const ANTI_ROLL_RATE = { front: 14_000, rear: 11_000 };

/** Friction coefficient of the stock tires on dry asphalt */
export const TIRE_FRICTION = 1.02;

/** Brake torque of all four wheels together at full pedal (Nm) */
export const BRAKE_TORQUE = 6400;
export const HANDBRAKE_TORQUE = 1700;

/** Drag area times half the air density */
export const AIR_DRAG = 0.5 * 1.2 * 0.64;

export const MAX_STEER = (36 * Math.PI) / 180;

/** Slip ratio where ABS and traction control step in */
export const ABS_SLIP = 0.1;
export const TRACTION_SLIP = 0.12;
/** How fast they change brake pressure and throttle (1/s) */
export const ABS_RATE = 16;
export const TRACTION_RATE = 5;

/** Tire and gearbox updates per physics step: wheel spin is a stiff problem */
export const WHEEL_SUBSTEPS = 8;

export const STOCK_SETUP: CarSetup = {
  grip: 1,
  springs: 1,
  dampers: 1,
  antiRoll: 1,
  power: 1,
  brakes: 1,
  brakeBias: 0.66,
  steeringSpeed: 1,
  layout: DriveLayout.Front,
  gearbox: GearboxMode.Automatic,
  abs: true,
  tractionControl: true,
};
