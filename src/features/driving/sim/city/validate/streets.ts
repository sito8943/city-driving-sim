import { CityMap, type Place } from "../map";
import { HEADINGS, type CityPlan } from "../plan";
import { LARGEST_REACH, SPAWN_MARGIN } from "./constants";

const nameOf = ([i, j]: Place) => `Line ${j + 1}, character ${i + 1}`;

const placesOf = ({ columns, rows }: CityMap): Place[] =>
  rows.flatMap((_, j) => columns.map((__, i): Place => [i, j]));

/** Streets that no car can get to from the avenues */
const findLoose = (map: CityMap): string[] => {
  const seen = new Set<string>();
  const visit = (start: Place): void => {
    const open = [start];
    seen.add(start.join());
    for (const [i, j] of open)
      for (const { x, z } of map.armsOf([i, j])) {
        const next: Place = [i + x, j + z];
        if (!map.isRoad(next) || seen.has(next.join())) continue;
        seen.add(next.join());
        open.push(next);
      }
  };
  const roads = placesOf(map).filter((place) => map.isRoad(place));
  const middle = roads.find(
    ([i, j]) => map.columns[i].leaves && map.rows[j].leaves,
  );
  if (middle) visit(middle);
  return roads.flatMap((place) => {
    if (seen.has(place.join())) return [];
    visit(place);
    return [
      `${nameOf(place)}: this street is not joined to the rest. Join it with more street, or put a block there.`,
    ];
  });
};

/** A block in a corner that only touches the others with its tips */
const findTips = (map: CityMap): string[] =>
  placesOf(map).flatMap((place) => {
    const [i, j] = place;
    if (!map.columns[i].street || !map.rows[j].street || map.isRoad(place))
      return [];
    const isCut = (x: number, z: number) =>
      map.isRoad([i + x, j]) && map.isRoad([i, j + z]);
    return isCut(1, 1) || isCut(1, -1) || isCut(-1, 1) || isCut(-1, -1)
      ? [
          `${nameOf(place)}: two streets end at the same corner here. Put a street here to join them, or a block in place of one of them.`,
        ]
      : [];
  });

const findReach = ({ area }: CityMap): string[] => {
  const sides = [
    ["left", -area.minX],
    ["right", area.maxX],
    ["top", -area.minZ],
    ["bottom", area.maxZ],
  ] as const;
  return sides.flatMap(([side, reach]) =>
    reach > LARGEST_REACH
      ? [
          `The city reaches ${Math.round(reach)} m from its avenue to the ${side}, and the highway leaves room for ${LARGEST_REACH}. Use smaller sizes or fewer streets on that side.`,
        ]
      : [],
  );
};

const findSpawn = (map: CityMap, { spawn }: CityPlan): string[] => {
  const place: Place = [spawn.character - 1, spawn.line - 1];
  const where = `"spawn" (line ${spawn.line}, character ${spawn.character})`;
  if (!map.isRoad(place)) return [`${where} is not on a street.`];
  const { x, z } = HEADINGS[spawn.heading];
  const isAlong = map
    .armsOf(place)
    .some((arm) => (x === 0 ? arm.x === 0 : arm.z === 0));
  if (!isAlong)
    return [
      `${where} looks ${spawn.heading}, and the street there does not go that way.`,
    ];
  const { minX, maxX, minZ, maxZ } = map.areaOf(place);
  const most = (z === 0 ? maxX - minX : maxZ - minZ) - SPAWN_MARGIN;
  return spawn.meters >= SPAWN_MARGIN && spawn.meters <= most
    ? []
    : [`${where} needs "meters" from ${SPAWN_MARGIN} to ${most}.`];
};

/** @returns what is wrong in the streets once they are in their places */
export const findStreetProblems = (plan: CityPlan): string[] => {
  const map = new CityMap(plan);
  return [
    ...findReach(map),
    ...findLoose(map),
    ...findTips(map),
    ...findSpawn(map, plan),
  ];
};
