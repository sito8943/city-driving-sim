import type { Vector3 } from "three";

export const SurfaceKind = {
  Asphalt: "asphalt",
  Kerb: "kerb",
  Grass: "grass",
} as const;

export type SurfaceKind = (typeof SurfaceKind)[keyof typeof SurfaceKind];

export type Surface = {
  kind: SurfaceKind;
  /** Friction multiplier, 1 = dry asphalt */
  grip: number;
  /** Rolling resistance coefficient */
  rollingDrag: number;
};

export type SurfaceLookup = (x: number, z: number) => Surface;

/** One point of the center line, with the unit vector to its left */
export type TrackSample = { point: Vector3; left: Vector3 };

export type Rect = { minX: number; maxX: number; minZ: number; maxZ: number };

export type Barrier = { x: number; z: number; yaw: number };

/** Solid with a trapezoid side view, driven over along Z */
export type Ramp = {
  x: number;
  z: number;
  width: number;
  /** Length of each slope and of the flat top (m) */
  slope: number;
  top: number;
  height: number;
};

/** A bend of the lap. `start` and `end` are center line sample indexes */
export type Corner = {
  start: number;
  end: number;
  toLeft: boolean;
  /** Tightest radius (m) */
  radius: number;
  /** Speed to take it calmly, as shown on its sign (km/h) */
  advisedKmh: number;
};

/** Advised speed sign. `yaw` turns its face (+Z) towards the coming car */
export type CornerSign = {
  x: number;
  z: number;
  yaw: number;
  toLeft: boolean;
  advisedKmh: number;
  /** Center line samples between which the driver must mind it */
  from: number;
  to: number;
};
