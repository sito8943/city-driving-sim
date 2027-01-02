import {
  BLOCK_KINDS,
  HEADINGS,
  KIND_NAMES,
  roadOf,
  type BlockKind,
} from "../plan";
import { LIMIT_KMH, LOT_SIZE } from "./constants";

type Entries = Record<string, unknown>;

const isEntries = (value: unknown): value is Entries =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isNumber = (value: unknown, min: number, max: number): boolean =>
  typeof value === "number" && value >= min && value <= max;

const isText = (value: unknown): boolean =>
  typeof value === "string" && value.trim() !== "";

const isKind = (value: unknown): value is BlockKind =>
  typeof value === "string" && Object.hasOwn(BLOCK_KINDS, value);

const list = (words: readonly string[]) =>
  words.map((word) => `"${word}"`).join(", ");

const ROADS = KIND_NAMES.filter((kind) => roadOf(kind) !== undefined);

/** Names that nobody reads: a typo, most of the time */
const unknownIn = (
  value: Entries,
  known: readonly string[],
  where: string,
): string[] =>
  Object.keys(value)
    .filter((key) => !known.includes(key))
    .map((key) => `${where} has an unknown entry "${key}".`);

const inBand = (band: unknown, where: string): string[] => {
  if (!isEntries(band))
    return [`${where} must be { "size" } or { "kind", "name" }.`];
  if ("size" in band)
    return [
      ...unknownIn(band, ["size"], where),
      ...(isNumber(band.size, LOT_SIZE.min, LOT_SIZE.max)
        ? []
        : [
            `${where} needs a "size" from ${LOT_SIZE.min} to ${LOT_SIZE.max} meters.`,
          ]),
    ];
  const { kind, name, limitKmh } = band;
  const problems = unknownIn(band, ["kind", "name", "limitKmh"], where);
  if (!isKind(kind) || !roadOf(kind))
    problems.push(
      `${where} needs a "size", or a "kind" of street: ${list(ROADS)}.`,
    );
  if (!isText(name)) problems.push(`${where} needs the "name" of its street.`);
  const { min, max } = LIMIT_KMH;
  if (limitKmh !== undefined && !isNumber(limitKmh, min, max))
    problems.push(`${where} needs a "limitKmh" from ${min} to ${max}.`);
  return problems;
};

const inBands = (bands: unknown, name: "column" | "row"): string[] =>
  Array.isArray(bands) && bands.length > 0
    ? bands.flatMap((band: unknown, index) =>
        inBand(band, `"${name}s", ${name} ${index + 1}`),
      )
    : [`"${name}s" must be a list with every ${name} of the map.`];

const inLegend = (legend: unknown): string[] => {
  if (!isEntries(legend))
    return ['"legend" must say what every symbol of the map is.'];
  return Object.entries(legend).flatMap(([symbol, kind]) => [
    ...(symbol.length === 1
      ? []
      : [`"legend": "${symbol}" must be a single character.`]),
    ...(isKind(kind)
      ? []
      : [
          `"legend": ${JSON.stringify(kind)} is not a kind of block. There are ${list(KIND_NAMES)}.`,
        ]),
  ]);
};

const inSpawn = (spawn: unknown): string[] => {
  const headings = Object.keys(HEADINGS);
  if (!isEntries(spawn))
    return ['"spawn" must have "line", "character", "heading" and "meters".'];
  const { line, character, heading, meters } = spawn;
  return [
    ...unknownIn(spawn, ["line", "character", "heading", "meters"], '"spawn"'),
    ...(Number.isInteger(line) && Number.isInteger(character)
      ? []
      : ['"spawn" needs the "line" and the "character" of a street.']),
    ...(typeof heading === "string" && headings.includes(heading)
      ? []
      : [`"spawn" needs a "heading": ${list(headings)}.`]),
    ...(typeof meters === "number" ? [] : ['"spawn" needs its "meters".']),
  ];
};

/**
 * Checks that the data has the form of a plan
 * @param raw - anything, such as the content of a file
 * @returns what is wrong, one sentence each
 */
export const findShapeProblems = (raw: unknown): string[] => {
  if (!isEntries(raw)) return ["A city must be an object { … }."];
  const { name, seeds, spawn, legend, columns, rows, map } = raw;
  const problems = unknownIn(
    raw,
    ["$schema", "name", "seeds", "spawn", "legend", "columns", "rows", "map"],
    "The city",
  );
  if (!isText(name)) problems.push('The city needs a "name".');
  if (
    !isEntries(seeds) ||
    !Number.isInteger(seeds.houses) ||
    !Number.isInteger(seeds.trees)
  )
    problems.push('"seeds" needs whole numbers for "houses" and "trees".');
  problems.push(
    ...inSpawn(spawn),
    ...inLegend(legend),
    ...inBands(columns, "column"),
    ...inBands(rows, "row"),
  );
  if (!Array.isArray(map) || !map.every((line) => typeof line === "string"))
    problems.push('"map" must be a list of lines of text.');
  return problems;
};
