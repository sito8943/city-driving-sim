import { BLOCK_KINDS, type BlockKind } from "./kinds";
import type { Cell, CityPlan } from "./types";

/** Symbol of a kind in the map. New ones get the usual one, or a free one */
const symbolFor = ({ legend }: CityPlan, kind: BlockKind): string => {
  const known = Object.keys(legend).find((symbol) => legend[symbol] === kind);
  if (known) return known;
  const { symbol } = BLOCK_KINDS[kind];
  if (!Object.hasOwn(legend, symbol)) return symbol;
  const free = Array.from("ABCDEFGIJKLMNOQRSTUVWXYZ").find(
    (letter) => !Object.hasOwn(legend, letter),
  );
  if (!free) throw new Error("The legend has no free letters");
  return free;
};

/** @returns kind of block at a place of the map, or undefined outside it */
export const blockAt = (
  { map, legend }: CityPlan,
  { line, character }: Cell,
): BlockKind | undefined => {
  const symbol = map.at(line - 1)?.[character - 1];
  return line > 0 && symbol !== undefined ? legend[symbol] : undefined;
};

/**
 * Puts a block in the city. Ask `findProblems` whether the result can be built
 * @param plan - stays as it is
 * @param cell - place on the map, counted from 1
 * @param kind - what to put there
 * @returns a new plan
 */
export const withBlock = (
  plan: CityPlan,
  cell: Cell,
  kind: BlockKind,
): CityPlan => {
  if (blockAt(plan, cell) === undefined)
    throw new Error(
      `There is no line ${cell.line}, character ${cell.character}`,
    );
  const symbol = symbolFor(plan, kind);
  return {
    ...plan,
    legend: { ...plan.legend, [symbol]: kind },
    map: plan.map.map((text, index) => {
      if (index !== cell.line - 1) return text;
      const at = cell.character - 1;
      return text.slice(0, at) + symbol + text.slice(at + 1);
    }),
  };
};
