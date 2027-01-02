import { roadOf, type Band, type CityPlan } from "../plan";
import type { Street } from "../types";

/** Column or row of the map, in its place */
export type PlacedBand = {
  min: number;
  max: number;
  /** Street of this band, unless it is for lots */
  street: Street | undefined;
  /** Number of the street, among those of its axis */
  order: number;
  /** The street goes on outside the city */
  leaves: boolean;
};

const roadOfBand = (band: Band) =>
  "size" in band ? undefined : roadOf(band.kind);

/** @returns width of a column, or depth of a row (m) */
export const sizeOf = (band: Band): number => {
  if ("size" in band) return band.size;
  const road = roadOf(band.kind);
  if (!road) throw new Error(`"${band.kind}" is not a kind of street`);
  return road.half * 2;
};

/** @returns columns or rows, from the avenue that leaves the city */
const place = (bands: readonly Band[]): PlacedBand[] => {
  const middle = bands.findIndex((band) => roadOfBand(band)?.leaves);
  if (middle < 0) throw new Error("No avenue leaves the city");
  const placed: PlacedBand[] = [];
  let order = 0;
  const sizes = bands.map(sizeOf);
  const start = -sizes[middle] / 2;
  // Out from the middle, so its place is exact
  const edges = [start];
  for (const size of sizes.slice(0, middle).toReversed())
    edges.unshift(edges[0] - size);
  for (const size of sizes.slice(middle))
    edges.push(edges[edges.length - 1] + size);
  bands.forEach((band, index) => {
    const [min, max] = [edges[index], edges[index + 1]];
    const road = roadOfBand(band);
    placed.push({
      min,
      max,
      order: road ? order : -1,
      leaves: road?.leaves ?? false,
      street:
        road && !("size" in band)
          ? {
              name: band.name,
              at: (min + max) / 2,
              half: road.half,
              lanes: road.lanes,
              limitKmh: band.limitKmh ?? road.limitKmh,
            }
          : undefined,
    });
    if (road) order += 1;
  });
  return placed;
};

/**
 * Puts every column and row in its place. The avenues cross at 0, 0
 * @param plan - with one avenue on each axis
 */
export const placeBands = ({
  columns,
  rows,
}: Pick<CityPlan, "columns" | "rows">) => ({
  columns: place(columns),
  rows: place(rows),
});
