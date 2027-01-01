import { SurfaceKind, type Surface } from "./types";

export const SURFACES: Record<SurfaceKind, Surface> = {
  [SurfaceKind.Asphalt]: {
    kind: SurfaceKind.Asphalt,
    grip: 1,
    rollingDrag: 0.012,
  },
  [SurfaceKind.Kerb]: { kind: SurfaceKind.Kerb, grip: 0.9, rollingDrag: 0.02 },
  [SurfaceKind.Sidewalk]: {
    kind: SurfaceKind.Sidewalk,
    grip: 0.9,
    rollingDrag: 0.016,
  },
  [SurfaceKind.Grass]: {
    kind: SurfaceKind.Grass,
    grip: 0.5,
    rollingDrag: 0.07,
  },
};
