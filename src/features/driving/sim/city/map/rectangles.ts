type Cell = readonly [i: number, j: number];

/** Cells from `from` to `to`, both inside */
export type Rectangle = { from: Cell; to: Cell };

/**
 * Covers cells with a few rectangles, each of a single kind
 * @param width - cells along X
 * @param depth - cells along Z
 * @param kindOf - what a cell is, or undefined to leave it out
 * @returns rectangles that do not overlap, by X and then by Z
 */
export const coverWithRectangles = <K>(
  width: number,
  depth: number,
  kindOf: (cell: Cell) => K | undefined,
): Array<Rectangle & { kind: K }> => {
  const used = new Set<string>();
  const found: Array<Rectangle & { kind: K }> = [];
  for (let i = 0; i < width; i += 1)
    for (let j = 0; j < depth; j += 1) {
      const kind = kindOf([i, j]);
      if (kind === undefined || used.has([i, j].join())) continue;
      const fits = (x: number, z: number) =>
        x < width &&
        z < depth &&
        !used.has([x, z].join()) &&
        kindOf([x, z]) === kind;
      const grow = (xFirst: boolean): Cell => {
        let [x, z] = [i, j];
        const longer = () => {
          while (span(i, x).every((at) => fits(at, z + 1))) z += 1;
        };
        const wider = () => {
          while (span(j, z).every((at) => fits(x + 1, at))) x += 1;
        };
        if (xFirst) wider();
        longer();
        wider();
        return [x, z];
      };
      const sizeOf = ([x, z]: Cell) => (x - i + 1) * (z - j + 1);
      const [one, other] = [grow(false), grow(true)];
      const to = sizeOf(other) > sizeOf(one) ? other : one;
      for (const x of span(i, to[0]))
        for (const z of span(j, to[1])) used.add([x, z].join());
      found.push({ from: [i, j], to, kind });
    }
  return found;
};

const span = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index);
