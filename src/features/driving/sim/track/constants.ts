import { SurfaceKind, type Ramp, type Rect, type Surface } from "./types";

export const ROAD_WIDTH = 10;
export const KERB_WIDTH = 0.7;
/** Distance between center line samples (m) */
export const SAMPLE_STEP = 1;

/** Barrier blocks along the outside of the lap */
export const BARRIER_OFFSET = 12;
export const BARRIER_SIZE = { length: 4, height: 0.9, width: 0.4 };

export const CONE = { radius: 0.17, height: 0.5, mass: 1.5 };

/** Center line of the lap, closed: [x, z] */
export const CONTROL_POINTS: ReadonlyArray<readonly [number, number]> = [
  [0, -150],
  [0, -50],
  [0, 50],
  [0, 140],
  [25, 195],
  [75, 205],
  [110, 170],
  [115, 120],
  [140, 80],
  [185, 65],
  [215, 30],
  [205, -30],
  [165, -60],
  [155, -100],
  [170, -150],
  [140, -200],
  [80, -210],
  [25, -195],
];

/** Training pad inside the lap, and the lane that joins it to the straight */
export const PAD: Rect = { minX: 25, maxX: 95, minZ: -140, maxZ: 75 };
export const PAD_LANE: Rect = { minX: 0, maxX: 30, minZ: -24, maxZ: -8 };

export const HILL: Ramp = {
  x: 80,
  z: 30,
  width: 9,
  slope: 20,
  top: 10,
  height: 3,
};

export const SPEED_BUMPS: readonly Ramp[] = [0, 12, 24].map((offset) => ({
  x: 55,
  z: 12 + offset,
  width: 9,
  slope: 0.6,
  top: 0.5,
  height: 0.09,
}));

export const SLALOM = { x: 38, fromZ: -128, step: 18, count: 6 };
export const SKID_CIRCLE = { x: 70, z: -95, radius: 20, cones: 16 };

export const SURFACES: Record<SurfaceKind, Surface> = {
  [SurfaceKind.Asphalt]: {
    kind: SurfaceKind.Asphalt,
    grip: 1,
    rollingDrag: 0.012,
  },
  [SurfaceKind.Kerb]: { kind: SurfaceKind.Kerb, grip: 0.9, rollingDrag: 0.02 },
  [SurfaceKind.Grass]: {
    kind: SurfaceKind.Grass,
    grip: 0.5,
    rollingDrag: 0.07,
  },
};
