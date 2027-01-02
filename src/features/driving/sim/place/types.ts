import type { Quaternion, Vector3 } from "three";

import type { SurfaceKind } from "@/features/driving/sim/surface";

export const PlaceId = { City: "city", Track: "track" } as const;

export type PlaceId = (typeof PlaceId)[keyof typeof PlaceId];

/** Box that never moves. `x`, `y`, `z` is its center */
export type Solid = {
  x: number;
  y: number;
  z: number;
  /** Full size (m) */
  size: readonly [x: number, y: number, z: number];
  yaw: number;
  friction: number;
  restitution: number;
};

export const SignKind = {
  /** Speed to take a bend calmly */
  Advised: "advised",
  /** Legal limit */
  Limit: "limit",
} as const;

export type SignKind = (typeof SignKind)[keyof typeof SignKind];

/** Speed the driver has to mind, as repeated on the dashboard */
export type SpeedNotice = { kind: SignKind; kmh: number };

/** What the simulation needs from any place the car can drive in */
export interface DrivingPlace {
  readonly id: PlaceId;
  readonly spawn: { position: Vector3; rotation: Quaternion };
  /** What the ground is made of */
  readonly surfaceAt: (x: number, z: number) => SurfaceKind;
  /** Half the side of the square of ground (m) */
  readonly groundReach: number;
  readonly solids: readonly Solid[];
  /** Corners [x, y, z, ...] of solids with flat sides and no dents */
  readonly hulls: readonly Float32Array[];
  /** Traffic cones, at rest */
  readonly cones: readonly Vector3[];
  /** Distance to the middle of the closest road (m) */
  distanceToCenter(x: number, z: number): number;
  /** Speed that applies where the car is, if any */
  noticeAt(position: Vector3, heading: Vector3): SpeedNotice | undefined;
  /** Moves what changes with time, such as traffic lights */
  advance(seconds: number): void;
}
