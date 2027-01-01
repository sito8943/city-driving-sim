import RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";

import {
  DrivingSim,
  STOCK_SETUP,
  Track,
  type CarSetup,
  type DriverInput,
} from "@/features/driving/sim";

const STEPS_PER_SECOND = 120;

/** Loads the physics engine, once per test file */
export const initPhysics = () => RAPIER.init();

export const pedals = (input: Partial<DriverInput> = {}): DriverInput => ({
  throttle: 0,
  brake: 0,
  handbrake: 0,
  steer: 0,
  ...input,
});

/** Stock car at the start of the 290 m straight */
export const createSim = (setup: Partial<CarSetup> = {}): DrivingSim<Track> => {
  const sim = new DrivingSim(RAPIER, { ...STOCK_SETUP, ...setup }, new Track());
  sim.vehicle.reset({
    position: new Vector3(0, 0, -148),
    rotation: new Quaternion(),
  });
  return sim;
};

/**
 * Drives until a condition is met
 * @returns seconds driven, or Infinity when time ran out
 */
export const driveUntil = (
  sim: DrivingSim,
  input: DriverInput,
  done: () => boolean,
  limit = 20,
): number => {
  for (let step = 1; step <= limit * STEPS_PER_SECOND; step += 1) {
    sim.step(input);
    if (done()) return step / STEPS_PER_SECOND;
  }
  return Infinity;
};

export const drive = (
  sim: DrivingSim,
  input: DriverInput,
  seconds: number,
): void => {
  driveUntil(sim, input, () => false, seconds);
};

export const speedKmh = (sim: DrivingSim): number =>
  sim.vehicle.forwardSpeed * 3.6;
