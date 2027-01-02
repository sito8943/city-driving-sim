import { number, stockOf, type OptionValues } from "@/shared/lib/options";

import { SurfaceKind, type SurfaceLookup } from "./types";

/** Grip: 1 = dry asphalt. Drag: rolling resistance coefficient */
export const SURFACE_OPTIONS = {
  asphaltGrip: number(1, 0.05, 1.5),
  asphaltDrag: number(0.012, 0, 0.5),
  kerbGrip: number(0.9, 0.05, 1.5),
  kerbDrag: number(0.02, 0, 0.5),
  sidewalkGrip: number(0.9, 0.05, 1.5),
  sidewalkDrag: number(0.016, 0, 0.5),
  grassGrip: number(0.5, 0.05, 1.5),
  grassDrag: number(0.07, 0, 0.5),
} as const;

export type SurfaceOptions = OptionValues<typeof SURFACE_OPTIONS>;

export const STOCK_SURFACES: SurfaceOptions = stockOf(SURFACE_OPTIONS);

/**
 * @param kindAt - what the ground is made of
 * @param options - how it behaves. Later changes to this object count
 * @param shareOf - share of the dry grip that is left now
 * @returns how the ground behaves in every place
 */
export const createSurfaceLookup = (
  kindAt: (x: number, z: number) => SurfaceKind,
  options: Readonly<SurfaceOptions>,
  shareOf: (kind: SurfaceKind) => number = () => 1,
): SurfaceLookup => {
  const names = Object.values(SurfaceKind);
  const surfaces = Object.fromEntries(
    names.map((kind) => [
      kind,
      {
        get grip() {
          return options[`${kind}Grip`] * shareOf(kind);
        },
        get rollingDrag() {
          return options[`${kind}Drag`];
        },
        get share() {
          return shareOf(kind);
        },
      },
    ]),
  ) as Record<SurfaceKind, ReturnType<SurfaceLookup>>;
  return (x, z) => surfaces[kindAt(x, z)];
};
