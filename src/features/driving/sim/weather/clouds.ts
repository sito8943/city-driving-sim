import { MathUtils } from "three";

import { seededRandom } from "@/features/driving/sim/random";

import type { WeatherOptions } from "./options";

/** Where the clouds are. The same seed and time always give the same sky */
export type Clouds = {
  /** How far the wind has carried them, from a place the seed picks (m) */
  x: number;
  z: number;
  /** How much their shape has changed since they were made */
  shape: number;
};

type CloudOptions = Pick<
  WeatherOptions,
  "cloudSeed" | "cloudWind" | "cloudDirection" | "cloudChange"
>;

/** Seeds pick a piece of sky in a square of this size (m) */
const SKY_SIZE = 2_000_000;

/**
 * @param seconds - age of the clouds
 * @param options - which clouds, and the wind that carries them
 * @param target - gets the result
 */
export const cloudsAt = (
  seconds: number,
  { cloudSeed, cloudWind, cloudDirection, cloudChange }: Readonly<CloudOptions>,
  target: Clouds,
): Clouds => {
  const random = seededRandom(cloudSeed);
  const direction = MathUtils.degToRad(cloudDirection);
  const carried = cloudWind * seconds;
  target.x = random() * SKY_SIZE + Math.sin(direction) * carried;
  target.z = random() * SKY_SIZE + Math.cos(direction) * carried;
  target.shape = (cloudChange * seconds) / 60;
  return target;
};
