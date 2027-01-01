export const SurfaceKind = {
  Asphalt: "asphalt",
  Kerb: "kerb",
  Sidewalk: "sidewalk",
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
