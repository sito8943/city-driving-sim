import type { BlockKind } from "./kinds";

/** Column or row of the map for a street. Its kind says how wide it is */
export type StreetBand = {
  kind: BlockKind;
  name: string;
  /** Instead of the usual limit of its kind (km/h) */
  limitKmh?: number;
};

/** Column or row of the map between two streets */
export type LotBand = {
  /** From street to street (m) */
  size: number;
};

export type Band = StreetBand | LotBand;

/** Ways to look at the map: right is +X, and down is +Z */
export const HEADINGS = {
  right: { x: 1, z: 0 },
  left: { x: -1, z: 0 },
  down: { x: 0, z: 1 },
  up: { x: 0, z: -1 },
} as const;

/** Place on the map, counted from 1 like in a text editor */
export type Cell = { line: number; character: number };

/** A whole city as plain data. The guide is in `public/cities/README.md` */
export type CityPlan = {
  name: string;
  /** Change them for other houses and trees in the same places */
  seeds: { houses: number; trees: number };
  /** Street where the drive begins, in the right lane */
  spawn: Cell & {
    heading: keyof typeof HEADINGS;
    /** From the beginning of the block (m) */
    meters: number;
  };
  /** Kind of block behind every symbol of the map */
  legend: Readonly<Record<string, BlockKind>>;
  /** From left to right: one for every character of a line */
  columns: readonly Band[];
  /** From top to bottom: one for every line */
  rows: readonly Band[];
  /** The city from above. Roads are blocks like the rest */
  map: readonly string[];
};
