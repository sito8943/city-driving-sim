import {
  COLUMNS,
  CORNER_RADIUS,
  CROSSING,
  ROWS,
  type Approach,
} from "@/features/driving/sim/city";

import { WALKER } from "./constants";
import { Path, type Spot } from "./Path";
import type { Walker } from "./Walker";

/** Place where people can choose where to go */
export type FootNode = Spot & { ways: Footway[] };

/** Piece of sidewalk, or a crossing */
export type Footway = {
  path: Path;
  ends: readonly [FootNode, FootNode];
  crossing: Crossing | undefined;
};

/** Zebra crossing in front of a junction */
export type Crossing = {
  approach: Approach;
  /** On it, or waiting at the kerb to step on it */
  walkers: Set<Walker>;
};

type Sign = 1 | -1;
type Axis = "x" | "z";

const SIGNS: readonly Sign[] = [1, -1];

/** From the middle of a junction to the crossing, past the round corner */
const TO_CROSSING = CORNER_RADIUS + CROSSING.length / 2;

/** Keeps the round kerb on one side and the house on the other */
const CORNER_INSET = 2.3;

/**
 * Joins sidewalks and crossings into a network to walk on
 * @param approaches - from the city layout
 */
export const createFootpaths = (
  approaches: readonly Approach[],
): { ways: Footway[]; crossings: Map<Approach, Crossing> } => {
  const nodes = new Map<string, FootNode>();
  const ways: Footway[] = [];
  const crossings = new Map<Approach, Crossing>();

  const join = (
    from: FootNode | undefined,
    to: FootNode | undefined,
    via: readonly Spot[] = [],
    crossing?: Crossing,
  ) => {
    if (!from || !to) return;
    const way: Footway = {
      path: new Path([from, ...via, to]),
      ends: [from, to],
      crossing,
    };
    from.ways.push(way);
    to.ways.push(way);
    ways.push(way);
  };
  /** Kerb at one side of the street that leaves a junction along an axis */
  const nodeAt = (i: number, j: number, axis: Axis, to: Sign, side: Sign) =>
    nodes.get([i, j, axis, to, side].join());

  for (const approach of approaches) {
    const { axis, heading, junction } = approach;
    const { column: i, row: j } = junction;
    const [column, row] = [COLUMNS[i], ROWS[j]];
    // The street leaves the junction towards where the cars come from
    const to: Sign = heading.x + heading.z > 0 ? -1 : 1;
    for (const side of SIGNS)
      nodes.set([i, j, axis, to, side].join(), {
        x:
          column.at +
          (axis === "z"
            ? side * (column.half + WALKER.inset)
            : to * (column.half + TO_CROSSING)),
        z:
          row.at +
          (axis === "z"
            ? to * (row.half + TO_CROSSING)
            : side * (row.half + WALKER.inset)),
        ways: [],
      });
    const crossing: Crossing = { approach, walkers: new Set() };
    crossings.set(approach, crossing);
    join(nodeAt(i, j, axis, to, 1), nodeAt(i, j, axis, to, -1), [], crossing);
  }

  COLUMNS.forEach((column, i) =>
    ROWS.forEach((row, j) => {
      for (const side of SIGNS) {
        // Along the street, to the next junction
        join(nodeAt(i, j, "z", 1, side), nodeAt(i, j + 1, "z", -1, side));
        join(nodeAt(i, j, "x", 1, side), nodeAt(i + 1, j, "x", -1, side));
        // Edge of the city: straight past the junction
        if (!nodeAt(i, j, "x", side, 1))
          join(nodeAt(i, j, "z", 1, side), nodeAt(i, j, "z", -1, side));
        if (!nodeAt(i, j, "z", side, 1))
          join(nodeAt(i, j, "x", 1, side), nodeAt(i, j, "x", -1, side));
      }
      for (const x of SIGNS)
        for (const z of SIGNS) {
          const [alongZ, alongX] = [
            nodeAt(i, j, "z", z, x),
            nodeAt(i, j, "x", x, z),
          ];
          const around = (out: number) => ({
            x: column.at + x * (column.half + out),
            z: row.at + z * (row.half + out),
          });
          if (alongZ && alongX) join(alongZ, alongX, [around(CORNER_INSET)]);
          // Outer corner of the whole city
          else if (!alongZ && !alongX)
            join(
              nodeAt(i, j, "z", z > 0 ? -1 : 1, x),
              nodeAt(i, j, "x", x > 0 ? -1 : 1, z),
              [around(WALKER.inset)],
            );
        }
    }),
  );
  return { ways, crossings };
};
