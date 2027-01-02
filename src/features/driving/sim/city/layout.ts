import { GATE } from "@/features/driving/sim/highway";
import { seededRandom } from "@/features/driving/sim/random";

import {
  BUILDING_STYLES,
  COLUMNS,
  CORNER_RADIUS,
  CROSSING,
  FLOOR,
  GROUND_FLOOR,
  LAMP_SPACING,
  PARKS,
  ROWS,
  SIDEWALK_WIDTH,
} from "./constants";
import {
  Control,
  type Approach,
  type Area,
  type Axis,
  type Block,
  type Building,
  type LimitSign,
  type NamePlate,
  type Outline,
  type Post,
  type Street,
} from "./types";

/** Posts stand this far behind the kerb (m) */
const POST_INSET = 0.6;

/** Asphalt area, from the outer kerbs */
export const CITY: Area = {
  minX: COLUMNS[0].at - COLUMNS[0].half,
  maxX: COLUMNS[COLUMNS.length - 1].at + COLUMNS[COLUMNS.length - 1].half,
  minZ: ROWS[0].at - ROWS[0].half,
  maxZ: ROWS[ROWS.length - 1].at + ROWS[ROWS.length - 1].half,
};

export const shrink = (area: Area, by: number): Area => ({
  minX: area.minX + by,
  maxX: area.maxX - by,
  minZ: area.minZ + by,
  maxZ: area.maxZ - by,
});

/**
 * Outline of an area with round corners
 * @param area - rectangle
 * @param radius - corner radius (m)
 * @param steps - segments per corner
 * @returns [x, z] points in order
 */
export const roundedOutline = (
  { minX, maxX, minZ, maxZ }: Area,
  radius: number,
  steps = 6,
): Array<[number, number]> =>
  (
    [
      [maxX - radius, maxZ - radius],
      [minX + radius, maxZ - radius],
      [minX + radius, minZ + radius],
      [maxX - radius, minZ + radius],
    ] as const
  ).flatMap(([x, z], corner) =>
    Array.from({ length: steps + 1 }, (_, step): [number, number] => {
      const angle = ((corner + step / steps) * Math.PI) / 2;
      return [x + Math.cos(angle) * radius, z + Math.sin(angle) * radius];
    }),
  );

export const createBlocks = (): Block[] =>
  COLUMNS.slice(0, -1).flatMap((column, i) =>
    ROWS.slice(0, -1).map((row, j) => ({
      minX: column.at + column.half,
      maxX: COLUMNS[i + 1].at - COLUMNS[i + 1].half,
      minZ: row.at + row.half,
      maxZ: ROWS[j + 1].at - ROWS[j + 1].half,
      park: PARKS.some(([x, z]) => x === i && z === j),
    })),
  );

/** Fills every block that is not a park with two rows of houses */
export const createBuildings = (blocks: readonly Block[]): Building[] => {
  const random = seededRandom(2027);
  return blocks
    .filter(({ park }) => !park)
    .flatMap((block) => {
      const area = shrink(block, SIDEWALK_WIDTH);
      const width = area.maxX - area.minX;
      const count = Math.round(width / 21);
      const middle = (area.minZ + area.maxZ) / 2;
      return [
        [area.minZ, middle],
        [middle, area.maxZ],
      ].flatMap(([minZ, maxZ]) =>
        Array.from({ length: count }, (_, index) => ({
          minX: area.minX + (width * index) / count,
          maxX: area.minX + (width * (index + 1)) / count,
          minZ,
          maxZ,
          height: GROUND_FLOOR + FLOOR * (2 + Math.floor(random() * 6)),
          style: Math.floor(random() * BUILDING_STYLES),
        })),
      );
    });
};

const controlOf = (
  column: number,
  row: number,
  axis: Axis,
  goesOn: boolean,
): Control | undefined => {
  if (COLUMNS[column].lanes > 1 || ROWS[row].lanes > 1) return Control.Signal;
  const edgeX = column === 0 || column === COLUMNS.length - 1;
  const edgeZ = row === 0 || row === ROWS.length - 1;
  // The corner of the city is one bending street
  if (edgeX && edgeZ) return undefined;
  // A street that ends here gives way; inside the city the ones along Z do
  if (edgeX || edgeZ) return goesOn ? undefined : Control.Stop;
  return axis === "z" ? Control.Stop : undefined;
};

/** Every way into every junction */
export const createApproaches = (): Approach[] =>
  COLUMNS.flatMap((column, i) =>
    ROWS.flatMap((row, j) => {
      const ways = [
        { axis: "z", sign: 1, from: ROWS[j - 1], to: ROWS[j + 1] },
        { axis: "z", sign: -1, from: ROWS[j + 1], to: ROWS[j - 1] },
        { axis: "x", sign: 1, from: COLUMNS[i - 1], to: COLUMNS[i + 1] },
        { axis: "x", sign: -1, from: COLUMNS[i + 1], to: COLUMNS[i - 1] },
      ] as const;
      return ways.flatMap(({ axis, sign, from, to }): Approach[] => {
        const heading = axis === "z" ? { x: 0, z: sign } : { x: sign, z: 0 };
        const street = axis === "z" ? column : row;
        const across = axis === "z" ? row : column;
        const [crossing, index] = axis === "z" ? [COLUMNS, i] : [ROWS, j];
        // Left of the heading is (z, -x): towards +X going +Z, -Z going +X
        const toLeft = axis === "z" ? sign : -sign;
        // Avenues go on outside the city, to the highway
        const leaves = street.lanes > 1;
        // No street on that side: nobody comes from there
        if (!(from as Street | undefined) && !leaves) return [];
        const goesOn = (to as Street | undefined) !== undefined || leaves;
        const corner = across.half + CORNER_RADIUS;
        const back = corner + CROSSING.length + CROSSING.gap;
        const side = street.half + POST_INSET;
        return [
          {
            axis,
            junction: { column: i, row: j },
            heading,
            street,
            control: controlOf(i, j, axis, goesOn),
            exits: {
              left: index + toLeft in crossing || across.lanes > 1,
              ahead: goesOn,
              right: index - toLeft in crossing || across.lanes > 1,
            },
            stop: {
              x: column.at - heading.x * back,
              z: row.at - heading.z * back,
            },
            // Right of the heading is (-z, x)
            post: {
              x: column.at - heading.x * corner - heading.z * side,
              z: row.at - heading.z * corner + heading.x * side,
            },
            offset: ((i * 3 + j * 5) % 7) / 7,
          },
        ];
      });
    }),
  );

/**
 * Sidewalks around the city, open where the avenues leave
 * @returns outlines without dents, [x, z] points in order
 */
export const createOuterSidewalks = (): Outline[] => {
  const { minX, maxX, minZ, maxZ } = CITY;
  const width = SIDEWALK_WIDTH;
  const sides = [
    { x: 1, z: 0, edge: maxX, from: minZ, to: maxZ },
    { x: -1, z: 0, edge: -minX, from: minZ, to: maxZ },
    { x: 0, z: 1, edge: maxZ, from: minX - width, to: maxX + width },
    { x: 0, z: -1, edge: -minZ, from: minX - width, to: maxX + width },
  ];
  return sides.flatMap(({ x, z, edge, from, to }) => {
    const streets = x === 0 ? COLUMNS : ROWS;
    const gate = streets.find(({ lanes }) => lanes > 1);
    if (!gate) throw new Error("No avenue leaves the city");
    // `out` is measured from the edge of the city, `along` is a coordinate
    const place = (out: number, along: number): [number, number] =>
      x === 0 ? [along, z * (edge + out)] : [x * (edge + out), along];
    const box = (out: readonly [number, number], a: number, b: number) => [
      place(out[0], a),
      place(out[1], a),
      place(out[1], b),
      place(out[0], b),
    ];
    return ([1, -1] as const).flatMap((side): Outline[] => {
      const kerb = gate.at + side * gate.half;
      const corner = kerb + side * CORNER_RADIUS;
      const round = Array.from({ length: 7 }, (_, step) => {
        const angle = ((step / 6) * Math.PI) / 2;
        return place(
          CORNER_RADIUS * (1 - Math.cos(angle)),
          corner - side * CORNER_RADIUS * Math.sin(angle),
        );
      });
      return [
        box([0, width], corner, side > 0 ? to : from),
        [...round, place(CORNER_RADIUS, corner)],
        box([CORNER_RADIUS, GATE.start], kerb, kerb + side * width),
      ];
    });
  });
};

/** From one corner of a street to the other (m) */
const cornersOf = ({ at, half }: Street) =>
  [at - half - CORNER_RADIUS, at + half + CORNER_RADIUS] as const;

/** Asphalt between the round corners where the avenues leave the city */
export const createGateAreas = (): Area[] => {
  const column = COLUMNS.find(({ lanes }) => lanes > 1);
  const row = ROWS.find(({ lanes }) => lanes > 1);
  if (!column || !row) throw new Error("No avenue leaves the city");
  const [minX, maxX] = cornersOf(column);
  const [minZ, maxZ] = cornersOf(row);
  return [
    { minX: CITY.maxX, maxX: CITY.maxX + CORNER_RADIUS, minZ, maxZ },
    { minX: CITY.minX - CORNER_RADIUS, maxX: CITY.minX, minZ, maxZ },
    { minX, maxX, minZ: CITY.maxZ, maxZ: CITY.maxZ + CORNER_RADIUS },
    { minX, maxX, minZ: CITY.minZ - CORNER_RADIUS, maxZ: CITY.minZ },
  ];
};

/** @returns whether a point is inside an outline without dents */
export const insideOutline = (
  outline: Outline,
  x: number,
  z: number,
): boolean => {
  let sign = 0;
  return outline.every(([ax, az], index) => {
    const [bx, bz] = outline[(index + 1) % outline.length];
    const side = Math.sign((bx - ax) * (z - az) - (bz - az) * (x - ax));
    if (side === 0) return true;
    if (sign === 0) sign = side;
    return side === sign;
  });
};

/** The limit is repeated after every junction with traffic lights */
export const createLimitSigns = (
  approaches: readonly Approach[],
): LimitSign[] =>
  approaches
    .filter(({ control }) => control === Control.Signal)
    .map(({ heading, street, stop }) => {
      // Cars coming out drive the other way, on the other side of this street
      const out = { x: -heading.x, z: -heading.z };
      const side = street.half + POST_INSET;
      return {
        x: stop.x + out.x * 9 - out.z * side,
        z: stop.z + out.z * 9 + out.x * side,
        yaw: Math.atan2(-out.x, -out.z),
        kmh: street.limitKmh,
      };
    });

/**
 * Crossings without traffic lights have their own sign. It stands on the left
 * where a stop sign already takes the right
 */
export const createCrossingSigns = (approaches: readonly Approach[]): Post[] =>
  approaches
    .filter(({ control }) => control !== Control.Signal)
    .map(({ heading, street, stop, control }) => {
      const side =
        (control === Control.Stop ? -1 : 1) * (street.half + POST_INSET);
      const ahead = CROSSING.gap - 0.3;
      return {
        x: stop.x + heading.x * ahead - heading.z * side,
        z: stop.z + heading.z * ahead + heading.x * side,
        yaw: Math.atan2(-heading.x, -heading.z),
      };
    });

/** Names at both ends of every row of houses */
export const createNamePlates = (blocks: readonly Block[]): NamePlate[] =>
  COLUMNS.slice(0, -1).flatMap((column, i) =>
    ROWS.slice(0, -1).flatMap((row, j): NamePlate[] => {
      const block = blocks[i * (ROWS.length - 1) + j];
      if (block.park) return [];
      const { minX, maxX, minZ, maxZ } = shrink(block, SIDEWALK_WIDTH);
      const [nextColumn, nextRow] = [COLUMNS[i + 1], ROWS[j + 1]];
      const inset = 1.3;
      return [
        ...[minZ + inset, maxZ - inset].flatMap((z) => [
          { x: minX, z, yaw: -Math.PI / 2, name: column.name },
          { x: maxX, z, yaw: Math.PI / 2, name: nextColumn.name },
        ]),
        ...[minX + inset, maxX - inset].flatMap((x) => [
          { x, z: minZ, yaw: Math.PI, name: row.name },
          { x, z: maxZ, yaw: 0, name: nextRow.name },
        ]),
      ];
    }),
  );

/** Street lamps on alternate sides, clear of the junctions */
export const createLamps = (): Post[] => {
  const lamps: Post[] = [];
  const line = (street: Street, crossing: readonly Street[], axis: Axis) => {
    for (let index = 0; index + 1 < crossing.length; index += 1) {
      const from = crossing[index].at + crossing[index].half + 15;
      const to = crossing[index + 1].at - crossing[index + 1].half - 15;
      const count = Math.max(1, Math.floor((to - from) / (LAMP_SPACING / 2)));
      for (let step = 0; step <= count; step += 1) {
        const along = from + ((to - from) * step) / count;
        const side = step % 2 === 0 ? 1 : -1;
        const across = street.at + side * (street.half + POST_INSET);
        lamps.push(
          axis === "z"
            ? { x: across, z: along, yaw: (-side * Math.PI) / 2 }
            : { x: along, z: across, yaw: side > 0 ? Math.PI : 0 },
        );
      }
    }
  };
  for (const column of COLUMNS) line(column, ROWS, "z");
  for (const row of ROWS) line(row, COLUMNS, "x");
  return lamps;
};

/** Trees in the parks: [x, z, size] */
export const createParkTrees = (
  blocks: readonly Block[],
): Array<[number, number, number]> => {
  const random = seededRandom(31);
  return blocks
    .filter(({ park }) => park)
    .flatMap((block) => {
      const area = shrink(block, SIDEWALK_WIDTH + 3);
      return Array.from({ length: 34 }, (): [number, number, number] => [
        area.minX + random() * (area.maxX - area.minX),
        area.minZ + random() * (area.maxZ - area.minZ),
        0.8 + random() * 0.6,
      ]);
    });
};
