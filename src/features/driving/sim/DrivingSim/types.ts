import type { Quaternion, Vector3 } from "three";

/** Pose of a moving body at the last two physics steps */
export type TrackedPose = {
  position: Vector3;
  rotation: Quaternion;
  lastPosition: Vector3;
  lastRotation: Quaternion;
};
