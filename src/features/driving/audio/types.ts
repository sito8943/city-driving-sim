import type { Vector3 } from "three";

import type { DrivingSim } from "@/features/driving/sim";

import type { SoundOptions } from "./options";

/** Who listens, and from where */
export type Listener = {
  position: Readonly<Vector3>;
  /** Direction of the right ear, unit vector */
  right: Readonly<Vector3>;
  /** In the driver's seat */
  inside: boolean;
};

/** What one frame sounds like */
export type SoundFrame = {
  sim: DrivingSim;
  /** Pedal, 0 to 1 */
  throttle: number;
  /** Engine speed where the fuel is cut */
  limiterRpm: number;
  listener: Listener;
  options: Readonly<SoundOptions>;
  /** Frame time (s) */
  elapsed: number;
};
