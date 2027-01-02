import { roadOf, type Band, type CityPlan } from "../plan";

const isStreet = (band: Band) => !("size" in band);

const leaves = (band: Band) =>
  !("size" in band) && roadOf(band.kind)?.leaves === true;

const inBands = (bands: readonly Band[], name: "column" | "row"): string[] => {
  const problems = bands.flatMap((band, index) => {
    const next = bands.at(index + 1);
    if (!next || isStreet(band) !== isStreet(next)) return [];
    const numbers = `${name}s ${index + 1} and ${index + 2}`;
    return [
      isStreet(band)
        ? `The ${numbers} are both streets. Put a ${name} with a "size" between them.`
        : `The ${numbers} are both for blocks. Put a street between them, or make one of both.`,
    ];
  });
  const avenues = bands.flatMap((band, index) => (leaves(band) ? [index] : []));
  if (avenues.length !== 1)
    problems.push(
      `There are ${avenues.length} ${name}s with an avenue, and there must be exactly 1: the highway around the city begins there.`,
    );
  else if (avenues[0] === 0 || avenues[0] === bands.length - 1)
    problems.push(
      `The avenue in ${name} ${avenues[0] + 1} is at the edge of the city. It needs blocks on both sides.`,
    );
  return problems;
};

/** @returns what is wrong in the order of columns and rows */
export const findBandProblems = ({ columns, rows }: CityPlan): string[] => [
  ...inBands(columns, "column"),
  ...inBands(rows, "row"),
];
