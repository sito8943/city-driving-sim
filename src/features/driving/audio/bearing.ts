import type { RoadUser } from "@/features/driving/sim";

import { doppler } from "./levels";
import type { SoundFrame } from "./types";

/** How something on the road reaches the ears */
export type Bearing = {
  /** To the listener (m) */
  distance: number;
  /** From the left ear, -1, to the right one, 1 */
  side: number;
  /** 1 = as recorded. Higher while it comes closer */
  pitch: number;
};

/**
 * @param user - what makes the sound
 * @param frame - who listens, and how fast it moves
 */
export const bearingOf = (
  { x, z, velocity }: Pick<RoadUser, "x" | "z" | "velocity">,
  { sim, listener: { position, right } }: SoundFrame,
): Bearing => {
  const distance = Math.max(
    0.1,
    Math.hypot(x - position.x, position.y, z - position.z),
  );
  const [toX, toZ] = [(x - position.x) / distance, (z - position.z) / distance];
  const own = sim.vehicle.body.linvel();
  return {
    distance,
    side: toX * right.x + toZ * right.z,
    pitch: doppler((own.x - velocity.x) * toX + (own.z - velocity.z) * toZ),
  };
};
