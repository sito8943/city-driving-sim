import {
  CORNER_RADIUS,
  CROSSING,
  type Approach,
  type City,
  type Crossroads,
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

/** Kerb at one side of the street that leaves a junction along an axis */
const keyOf = (at: Crossroads, axis: Axis, to: Sign, side: Sign) =>
  [at.column, at.row, axis, to, side].join();

/**
 * Joins sidewalks and crossings into a network to walk on
 * @param city - its streets and its crossings
 */
export const createFootpaths = ({
  approaches,
  map,
}: City): { ways: Footway[]; crossings: Map<Approach, Crossing> } => {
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
  for (const { approach, junction } of approaches.map((one) => ({
    approach: one,
    junction: map.junctions.find(
      ({ column, row }) =>
        column === one.junction.column && row === one.junction.row,
    ),
  }))) {
    if (!junction) throw new Error("A street leads to no junction");
    const { axis, heading } = approach;
    const { columnStreet: column, rowStreet: row } = junction;
    // The street leaves the junction towards where the cars come from
    const to: Sign = heading.x + heading.z > 0 ? -1 : 1;
    const [one, other] = SIGNS.map((side): FootNode => ({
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
    }));
    nodes.set(keyOf(junction, axis, to, 1), one);
    nodes.set(keyOf(junction, axis, to, -1), other);
    const crossing: Crossing = { approach, walkers: new Set() };
    crossings.set(approach, crossing);
    join(one, other, [], crossing);
  }

  for (const junction of map.junctions) {
    const { columnStreet: column, rowStreet: row } = junction;
    const nodeAt = (
      axis: Axis,
      to: Sign,
      side: Sign,
      at: Crossroads = junction,
    ) => nodes.get(keyOf(at, axis, to, side));
    const onwards = {
      z: map.follow(junction, { x: 0, z: 1 }),
      x: map.follow(junction, { x: 1, z: 0 }),
    };
    for (const side of SIGNS) {
      // Along the street, to the next junction
      for (const axis of ["z", "x"] as const) {
        const next = onwards[axis];
        if (next.kind === "junction")
          join(nodeAt(axis, 1, side), nodeAt(axis, -1, side, next.junction));
      }
      // No street on that side: straight past the junction
      if (!nodeAt("x", side, 1))
        join(nodeAt("z", 1, side), nodeAt("z", -1, side));
      if (!nodeAt("z", side, 1))
        join(nodeAt("x", 1, side), nodeAt("x", -1, side));
    }
    for (const x of SIGNS)
      for (const z of SIGNS) {
        const [alongZ, alongX] = [nodeAt("z", z, x), nodeAt("x", x, z)];
        const around = (out: number) => ({
          x: column.at + x * (column.half + out),
          z: row.at + z * (row.half + out),
        });
        if (alongZ && alongX) join(alongZ, alongX, [around(CORNER_INSET)]);
        // Outside of a bend
        else if (!alongZ && !alongX)
          join(nodeAt("z", z > 0 ? -1 : 1, x), nodeAt("x", x > 0 ? -1 : 1, z), [
            around(WALKER.inset),
          ]);
      }
    // Around the end of a street that leads nowhere
    for (const to of SIGNS)
      for (const axis of ["z", "x"] as const) {
        const end = map.follow(
          junction,
          axis === "z" ? { x: 0, z: to } : { x: to, z: 0 },
        );
        if (end.kind !== "end") continue;
        const street = axis === "z" ? column : row;
        const along = end.at + to * WALKER.inset;
        join(
          nodeAt(axis, to, 1),
          nodeAt(axis, to, -1),
          SIGNS.map((side) => {
            const across = street.at + side * (street.half + WALKER.inset);
            return axis === "z"
              ? { x: across, z: along }
              : { x: along, z: across };
          }),
        );
      }
  }
  return { ways, crossings };
};
