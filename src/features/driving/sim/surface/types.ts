export const SurfaceKind = {
  Asphalt: "asphalt",
  Kerb: "kerb",
  Sidewalk: "sidewalk",
  Grass: "grass",
} as const;

export type SurfaceKind = (typeof SurfaceKind)[keyof typeof SurfaceKind];

export type Surface = {
  /** Friction multiplier, 1 = dry asphalt */
  readonly grip: number;
  /** Rolling resistance coefficient */
  readonly rollingDrag: number;
  /** Share of its dry grip that is left: less when it is wet */
  readonly share: number;
};

export type SurfaceLookup = (x: number, z: number) => Surface;
