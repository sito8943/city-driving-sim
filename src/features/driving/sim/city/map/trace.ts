import type { Outline } from "../types";

type Cell = readonly [i: number, j: number];

/** Outline of cells that touch each other, and of the gaps inside */
export type Shape = {
  outline: Outline;
  holes: readonly Outline[];
  cells: readonly Cell[];
};

/** Lines between the cells (m). There is one more than cells on each axis */
type Lines = { x: readonly number[]; z: readonly number[] };

/** Out of each side of a cell: +X, +Z, -X and -Z */
const SIDES = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1],
] as const;

/** Segments of a round corner */
const STEPS = 6;

/** More than 0 when the points go around from +X to +Z */
const signedArea = (outline: Outline): number =>
  outline.reduce((sum, [ax, az], index) => {
    const [bx, bz] = outline[(index + 1) % outline.length];
    return sum + (ax * bz - bx * az) / 2;
  }, 0);

/**
 * Draws a line around groups of cells
 * @param lines - where the cells begin and end
 * @param isFilled - whether a cell is part of a shape
 * @param radiusOf - radius of a corner that sticks out: of a cell, and +X +Z,
 *   -X +Z, -X -Z or +X -Z as 0 to 3 (m)
 * @returns one shape for every group of cells that share a side
 */
export const traceAreas = (
  lines: Lines,
  isFilled: (cell: Cell) => boolean,
  radiusOf: (cell: Cell, corner: number) => number,
): Shape[] => {
  const [width, depth] = [lines.x.length - 1, lines.z.length - 1];
  const has = ([i, j]: Cell) =>
    i >= 0 && j >= 0 && i < width && j < depth && isFilled([i, j]);
  const beside = ([i, j]: Cell, side: number): Cell => {
    const [x, z] = SIDES[(side + 4) % 4];
    return [i + x, j + z];
  };
  const seen = new Set<string>();

  const groupOf = (start: Cell): Cell[] => {
    const group = [start];
    seen.add(start.join());
    for (const cell of group)
      for (const side of SIDES.keys()) {
        const next = beside(cell, side);
        if (!has(next) || seen.has(next.join())) continue;
        seen.add(next.join());
        group.push(next);
      }
    return group;
  };

  /** Points at the corner after a side */
  const pointsAt = ([i, j]: Cell, corner: number, radius: number) => {
    const [right, far] = [corner === 0 || corner === 3, corner < 2];
    const x = lines.x[right ? i + 1 : i];
    const z = lines.z[far ? j + 1 : j];
    if (radius === 0) return [[x, z] as const];
    const middle = {
      x: x + (right ? -radius : radius),
      z: z + (far ? -radius : radius),
    };
    return Array.from({ length: STEPS + 1 }, (_, step) => {
      const angle = ((corner + step / STEPS) * Math.PI) / 2;
      return [
        middle.x + Math.cos(angle) * radius,
        middle.z + Math.sin(angle) * radius,
      ] as const;
    });
  };

  const shapeOf = (cells: readonly Cell[]): Shape => {
    const done = new Set<string>();
    const loops: Outline[] = [];
    for (const start of cells)
      for (const first of SIDES.keys()) {
        let [cell, side] = [start, first];
        if (has(beside(cell, side)) || done.has([...cell, side].join()))
          continue;
        const points: Array<readonly [number, number]> = [];
        while (!done.has([...cell, side].join())) {
          done.add([...cell, side].join());
          const next = beside(cell, side + 1);
          if (!has(next)) {
            // It sticks out: go on around the same cell
            points.push(...pointsAt(cell, side, radiusOf(cell, side)));
            side = (side + 1) % 4;
            continue;
          }
          const across = beside(next, side);
          if (has(across)) {
            points.push(...pointsAt(cell, side, 0));
            side = (side + 3) % 4;
            cell = across;
          } else cell = next;
        }
        loops.push(points);
      }
    const outline = loops.find((loop) => signedArea(loop) > 0);
    if (!outline) throw new Error("A shape has no outline");
    return { outline, holes: loops.filter((loop) => loop !== outline), cells };
  };

  const shapes: Shape[] = [];
  for (let i = 0; i < width; i += 1)
    for (let j = 0; j < depth; j += 1)
      if (has([i, j]) && !seen.has([i, j].join()))
        shapes.push(shapeOf(groupOf([i, j])));
  return shapes;
};
