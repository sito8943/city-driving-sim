import { roadOf, type Band, type CityPlan } from "../plan";

const streetOf = (band: Band) =>
  "size" in band ? undefined : { ...band, road: roadOf(band.kind) };

type StreetHere = ReturnType<typeof streetOf>;

/** @returns what is wrong with a block, or undefined */
const problemOf = (
  kind: CityPlan["legend"][string],
  column: StreetHere,
  row: StreetHere,
): string | undefined => {
  const road = roadOf(kind);
  const streets = [column, row].filter((street) => street !== undefined);
  if (!road) {
    const broken = streets.find((street) => street.road?.leaves);
    return broken
      ? `is "${kind}", but "${broken.name}" has to go from edge to edge, because the highway begins at both of its ends`
      : undefined;
  }
  if (streets.length === 0)
    return `is "${kind}", but no street goes through this column or this line. Only blocks such as houses fit here`;
  const widest = Math.max(...streets.map((street) => street.road?.half ?? 0));
  if (road.half === widest) return undefined;
  const fitting = streets.find((street) => street.road?.half === widest);
  return `is "${kind}", but the street here is "${fitting?.name}", of kind "${fitting?.kind}"`;
};

/** @returns what is wrong in the map, looking at every block alone */
export const findBlockProblems = (plan: CityPlan): string[] => {
  const { columns, rows, map, legend } = plan;
  if (map.length !== rows.length)
    return [
      `The map has ${map.length} lines, and there are ${rows.length} rows.`,
    ];
  return map.flatMap((text, j) => {
    if (text.length !== columns.length)
      return [
        `Line ${j + 1} of the map has ${text.length} characters, and there are ${columns.length} columns.`,
      ];
    return Array.from(text).flatMap((symbol, i) => {
      const where = `Line ${j + 1}, character ${i + 1}: "${symbol}"`;
      if (!Object.hasOwn(legend, symbol))
        return [`${where} is not in the legend.`];
      const problem = problemOf(
        legend[symbol],
        streetOf(columns[i]),
        streetOf(rows[j]),
      );
      return problem ? [`${where} ${problem}.`] : [];
    });
  });
};
