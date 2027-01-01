import { Vector3 } from "three";

import { MASS_HEIGHT } from "@/features/driving/sim";

import { BODY_SHIFT } from "../car";

/**
 * Places are measured like the body parts: meters from the ground, between the
 * axles. Left-hand drive, so the driver sits at positive x.
 */
export const DRIVER_X = 0.36;
const EYE = { y: 1.2, z: -0.25 };

/** Driver's eyes, relative to the center of mass */
export const DRIVER_EYE = new Vector3(
  DRIVER_X,
  EYE.y - MASS_HEIGHT,
  EYE.z + BODY_SHIFT,
);

export const STEERING_WHEEL = {
  y: 0.875,
  z: 0.37,
  radius: 0.182,
  tube: 0.0155,
  /** Lean towards the driver's chest (rad) */
  tilt: 0.42,
  /** Turns of the steering wheel per turn of the road wheels */
  ratio: 14.5,
};

export const CLUSTER = { y: 0.925, z: 0.57, tilt: 0.3, width: 0.32 };

export const ROOM_MIRROR = {
  position: new Vector3(0.02, 1.325, 0.3),
  width: 0.23,
  height: 0.062,
};
export const DOOR_MIRROR = {
  position: new Vector3(0.975, 1.0, 0.66),
  width: 0.19,
  height: 0.125,
};
