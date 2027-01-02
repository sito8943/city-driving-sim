import { seededRandom } from "@/features/driving/sim/random";

import {
  BUILDING_STYLES,
  FLOOR,
  GROUND_FLOOR,
  LAWN_RADIUS,
  SIDEWALK_WIDTH,
} from "./constants";
import { roundedOutline, shrink } from "./geometry";
import {
  coverWithRectangles,
  traceAreas,
  type CityMap,
  type Place,
} from "./map";
import { lotOf } from "./plan";
import type { Building, Island, Lot, NamePlate, Outline } from "./types";

/** Houses are about this wide, and lots this deep for two rows of them (m) */
const HOUSE_WIDTH = 21;
const TWO_ROWS = 90;

/** No room for a house in less (m) */
const THIN = 10;

/** Only one row of houses in less (m) */
const SHALLOW = 24;

/** Name plates are this far from the corner of the house (m) */
const PLATE_INSET = 1.3;

const TREES_PER_LOT = 34;
/** From the edge of the grass to the first tree (m) */
const TREE_INSET = 3;

/**
 * Sidewalks of every block as solid pieces without dents
 * @returns outlines: a lot of any shape is made of a few rectangles
 */
export const createSlabs = (map: CityMap): Outline[] =>
  coverWithRectangles(map.columns.length, map.rows.length, (place) =>
    map.isLot(place) ? true : undefined,
  ).map(({ from: [i, j], to: [right, far] }) =>
    roundedOutline(
      {
        minX: map.columns[i].min,
        maxX: map.columns[right].max,
        minZ: map.rows[j].min,
        maxZ: map.rows[far].max,
      },
      [
        map.cornersOf([right, far])[0],
        map.cornersOf([i, far])[1],
        map.cornersOf([i, j])[2],
        map.cornersOf([right, j])[3],
      ],
    ),
  );

/** Lines between blocks */
const edgesOf = (bands: CityMap["columns"]): number[] => [
  bands[0].min,
  ...bands.map(({ max }) => max),
];

/** Lines that cut every block in its sidewalk and what is behind */
const cutLines = (bands: CityMap["columns"]): number[] => [
  bands[0].min,
  ...bands.flatMap(({ min, max }) => [
    min + SIDEWALK_WIDTH,
    max - SIDEWALK_WIDTH,
    max,
  ]),
];

const middle = (lines: readonly number[], index: number) =>
  (lines[index] + lines[index + 1]) / 2;

/** Pieces between those lines, and what is on each of them */
const pieces = (map: CityMap) => {
  const lines = { x: cutLines(map.columns), z: cutLines(map.rows) };
  const kindOf = ([i, j]: Place) => {
    const place: Place = [Math.floor(i / 3), Math.floor(j / 3)];
    const isFree =
      map.isLot(place) &&
      map.isBehindSidewalk(place, middle(lines.x, i), middle(lines.z, j));
    return isFree ? map.kindAt(place) : undefined;
  };
  return { lines, kindOf };
};

/** What is behind the sidewalks, as rectangles of a single kind */
export const createLots = (map: CityMap): Lot[] => {
  const { lines, kindOf } = pieces(map);
  return coverWithRectangles(
    lines.x.length - 1,
    lines.z.length - 1,
    kindOf,
  ).map(({ from, to, kind }) => ({
    minX: lines.x[from[0]],
    maxX: lines.x[to[0] + 1],
    minZ: lines.z[from[1]],
    maxZ: lines.z[to[1] + 1],
    kind,
  }));
};

/** Blocks as they are drawn, whatever their shape */
export const createIslands = (map: CityMap): Island[] => {
  const { lines, kindOf } = pieces(map);
  const lawns = traceAreas(
    lines,
    (piece) => {
      const kind = kindOf(piece);
      return kind !== undefined && (lotOf(kind)?.grass ?? false);
    },
    () => LAWN_RADIUS,
  );
  return traceAreas(
    { x: edgesOf(map.columns), z: edgesOf(map.rows) },
    (place) => map.isLot(place),
    (place, corner) => map.cornersOf(place)[corner],
  ).map(({ outline, cells }) => {
    const own = new Set(cells.map((cell) => cell.join()));
    return {
      outline,
      lawns: lawns.filter(({ cells: [[i, j]] }) =>
        own.has([Math.floor(i / 3), Math.floor(j / 3)].join()),
      ),
    };
  });
};

const has =
  (kind: "houses" | "grass"): ((lot: Lot) => boolean) =>
  (lot) =>
    lotOf(lot.kind)?.[kind] ?? false;

const hasRoom = ({ minX, maxX, minZ, maxZ }: Lot) =>
  maxX - minX >= THIN && maxZ - minZ >= THIN;

const withHouses = (lots: readonly Lot[]) =>
  lots.filter((lot) => has("houses")(lot) && hasRoom(lot));

/** Fills the lots for houses with rows of them */
export const createBuildings = (
  lots: readonly Lot[],
  seed: number,
): Building[] => {
  const random = seededRandom(seed);
  return withHouses(lots).flatMap(({ minX, maxX, minZ, maxZ }) => {
    const [width, depth] = [maxX - minX, maxZ - minZ];
    const count = Math.max(1, Math.round(width / HOUSE_WIDTH));
    const rows =
      depth < SHALLOW ? 1 : Math.max(1, Math.round(depth / TWO_ROWS)) * 2;
    return Array.from({ length: rows }, (_, row) => [
      minZ + (depth * row) / rows,
      minZ + (depth * (row + 1)) / rows,
    ]).flatMap(([from, to]) =>
      Array.from({ length: count }, (_, index) => ({
        minX: minX + (width * index) / count,
        maxX: minX + (width * (index + 1)) / count,
        minZ: from,
        maxZ: to,
        height: GROUND_FLOOR + FLOOR * (2 + Math.floor(random() * 6)),
        style: Math.floor(random() * BUILDING_STYLES),
      })),
    );
  });
};

/** Names at both ends of every row of houses, where there is a street */
export const createNamePlates = (
  map: CityMap,
  lots: readonly Lot[],
): NamePlate[] => {
  /** Across the sidewalk: a wall can also be in the middle of a block */
  const over = SIDEWALK_WIDTH + 0.5;
  const plate = (x: number, z: number, outX: number, outZ: number) => {
    const place = map.placeAt(x + outX * over, z + outZ * over);
    if (!place || !map.isRoad(place)) return [];
    const { street } = outX === 0 ? map.rows[place[1]] : map.columns[place[0]];
    const yaw = outX === 0 ? (outZ > 0 ? 0 : Math.PI) : (outX * Math.PI) / 2;
    return street ? [{ x, z, yaw, name: street.name }] : [];
  };
  return withHouses(lots).flatMap(({ minX, maxX, minZ, maxZ }) => [
    ...[minZ + PLATE_INSET, maxZ - PLATE_INSET].flatMap((z) => [
      ...plate(minX, z, -1, 0),
      ...plate(maxX, z, 1, 0),
    ]),
    ...[minX + PLATE_INSET, maxX - PLATE_INSET].flatMap((x) => [
      ...plate(x, minZ, 0, -1),
      ...plate(x, maxZ, 0, 1),
    ]),
  ]);
};

/** How many bands for blocks there are between two places */
const countBlocks = (
  bands: CityMap["columns"],
  from: number,
  to: number,
): number =>
  bands.filter(({ street, min, max }) => {
    const at = (min + max) / 2;
    return !street && at > from && at < to;
  }).length;

/** Trees in the parks: [x, z, size] */
export const createParkTrees = (
  map: CityMap,
  lots: readonly Lot[],
  seed: number,
): Array<[number, number, number]> => {
  const random = seededRandom(seed);
  return lots
    .filter((lot) => has("grass")(lot) && hasRoom(lot))
    .flatMap((lot) => {
      // A street that became part of the park brings no more trees
      const blocks =
        countBlocks(map.columns, lot.minX, lot.maxX) *
        countBlocks(map.rows, lot.minZ, lot.maxZ);
      const area = shrink(lot, TREE_INSET);
      return Array.from(
        { length: TREES_PER_LOT * blocks },
        (): [number, number, number] => [
          area.minX + random() * (area.maxX - area.minX),
          area.minZ + random() * (area.maxZ - area.minZ),
          0.8 + random() * 0.6,
        ],
      );
    });
};
