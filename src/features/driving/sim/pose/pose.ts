import type RAPIER from "@dimforge/rapier3d-compat";
import { Quaternion, Vector3 } from "three";

import type { TrackedPose } from "./types";

export const createPose = (): TrackedPose => ({
  position: new Vector3(),
  rotation: new Quaternion(),
  lastPosition: new Vector3(),
  lastRotation: new Quaternion(),
  settled: false,
});

/** Remembers the last pose and reads the new one */
export const follow = (pose: TrackedPose, body: RAPIER.RigidBody) => {
  const asleep = body.isSleeping();
  if (asleep && pose.settled) return;
  pose.lastPosition.copy(pose.position);
  pose.lastRotation.copy(pose.rotation);
  pose.position.copy(body.translation());
  pose.rotation.copy(body.rotation());
  if (asleep) {
    pose.lastPosition.copy(pose.position);
    pose.lastRotation.copy(pose.rotation);
  }
  pose.settled = asleep;
};
