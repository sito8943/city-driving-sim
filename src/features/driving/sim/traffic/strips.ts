import type { Approach } from "@/features/driving/sim/city";
import {
  sideLine,
  spanAt,
  type Gate,
  type Highway,
  type Section,
  type SectionLane,
} from "@/features/driving/sim/highway";

import { CAR } from "./constants";
import type { Crossing } from "./footpaths";
import { Path, type Spot } from "./Path";
import type { Lane, Road, Strip } from "./types";

/** Lane through which an avenue leaves the city */
export type WayOut = {
  strip: Strip;
  /** Way out of the junction there, seen by cars that arrive */
  approach: Approach;
  /** Across its half of the avenue, 0 to 1 */
  share: number;
};

/** Lane through which an avenue comes from the highway */
export type WayIn = {
  approach: Approach;
  share: number;
  /** From the highway to the city */
  points: ReadonlyArray<Spot & { y: number }>;
  /** Called with the lane of the city, to join it */
  join: (lane: Lane) => void;
};

const SHARES = [0.25, 0.75];

/** Tightest bend of a line, over some meters (m) */
const tightest = (path: Path): number => {
  const reach = 6;
  let sharpest = 0;
  for (let at = reach; at + reach < path.length; at += 3) {
    const [a, b] = [path.headingAt(at - reach), path.headingAt(at + reach)];
    const turn = Math.abs(a.x * b.z - a.z * b.x);
    sharpest = Math.max(sharpest, turn / (reach * 2));
  }
  return sharpest > 1e-5 ? 1 / sharpest : Infinity;
};

/** @returns road after this one, when there is no choice */
export const roadAfter = (road: Road): Road | undefined => {
  if (road.kind === "way") return road.to;
  return road.kind === "strip" ? road.onward : undefined;
};

/** @returns from where to where a car fits in a lane, as shares of it */
const usable = (
  { left, right, stations }: Section,
  { offset }: SectionLane,
): { from: number; to: number } => {
  const half = CAR.halfWidth + 0.25;
  const wide = stations
    .map((_, index) => index / (stations.length - 1))
    .filter(
      (share) =>
        spanAt(offset, share) - half >= spanAt(left, share) &&
        spanAt(offset, share) + half <= spanAt(right, share),
    );
  return { from: wide[0] ?? 1, to: wide.at(-1) ?? 0 };
};

/** Approach of the junction where an avenue meets the edge of the city */
const approachAt = (gate: Gate, approaches: readonly Approach[]): Approach => {
  const { x, z } = gate.in.stations[0];
  const found = approaches
    .filter(
      ({ heading }) =>
        heading.x === -gate.heading.x && heading.z === -gate.heading.z,
    )
    .toSorted(
      (a, b) =>
        Math.hypot(a.stop.x - x, a.stop.z - z) -
        Math.hypot(b.stop.x - x, b.stop.z - z),
    );
  if (found.length === 0) throw new Error("No street leads to the highway");
  return found[0];
};

/**
 * Turns the highway into lanes to drive on
 * @param highway - its stretches
 * @param approaches - from the city layout
 * @param crossings - pedestrian crossing of each approach
 */
export const createStrips = (
  highway: Highway,
  approaches: readonly Approach[],
  crossings: ReadonlyMap<Approach, Crossing>,
): { strips: Strip[]; waysOut: WayOut[]; waysIn: WayIn[] } => {
  const waysOut: WayOut[] = [];
  const waysIn: WayIn[] = [];
  const made = new Map<Section, Strip[]>();
  const outGates = new Map(
    highway.gates.map((gate) => [gate.out, approachAt(gate, approaches)]),
  );
  // These stretches are lanes of the city, which end at a stop line
  const lastSections = new Map(
    highway.gates.map((gate) => {
      const widen = highway.sections.find(({ lanes }) =>
        lanes.some(({ onward }) => onward?.section === gate.in),
      );
      if (!widen) throw new Error("Nobody can get back to the city");
      return [widen, { gate, approach: approachAt(gate, approaches) }] as const;
    }),
  );
  const inGates = new Set(highway.gates.map((gate) => gate.in));

  for (const section of highway.sections) {
    if (inGates.has(section) || lastSections.has(section)) continue;
    const approach = outGates.get(section);
    const strips = section.lanes.map((lane, index): Strip => {
      const { offset, slip, onward } = lane;
      const { from, to } = usable(section, lane);
      let points = sideLine(section.stations, offset);
      if (approach) {
        // The junction reaches as far as the line of those who arrive
        const { stop, heading } = approach;
        const beyond = ({ x, z }: Spot) =>
          (stop.x - x) * heading.x + (stop.z - z) * heading.z;
        const [first, second] = points;
        const share = beyond(first) / (beyond(first) - beyond(second));
        const start = {
          x: first.x + (second.x - first.x) * share,
          y: 0,
          z: first.z + (second.z - first.z) * share,
        };
        points = [start, ...points.filter((point) => beyond(point) > 0.5)];
      }
      const path = new Path(points);
      const strip: Strip = {
        kind: "strip",
        path,
        limitKmh: section.kmh,
        radius: tightest(path),
        crossings: { start: approach && crossings.get(approach) },
        onward: undefined,
        before: undefined,
        left: undefined,
        right: undefined,
        slip,
        ramp: section.ramp,
        opens: from * path.length,
        rest: onward ? 0 : (to - 1) * path.length,
        toCity: false,
      };
      if (approach) waysOut.push({ strip, approach, share: SHARES[index] });
      return strip;
    });
    strips.forEach((strip, index) => {
      strip.left = strips[index - 1];
      strip.right = strips[index + 1];
    });
    made.set(section, strips);
  }

  const joinLast = (from: Strip, section: Section, lane: number) => {
    const last = lastSections.get(section);
    if (!last) throw new Error("A road leads nowhere");
    const { approach, gate } = last;
    const share = SHARES[lane];
    const right = share * approach.street.half;
    const { stop, heading } = approach;
    const before = ({ x, z }: Spot) =>
      (stop.x - x) * heading.x + (stop.z - z) * heading.z;
    waysIn.push({
      approach,
      share,
      points: [
        ...sideLine(section.stations, section.lanes[lane].offset),
        ...sideLine(gate.in.stations, gate.in.lanes[lane].offset).slice(1),
      ]
        .filter((point) => before(point) > 0.5)
        .concat({
          x: stop.x - heading.z * right,
          y: 0,
          z: stop.z + heading.x * right,
        }),
      join: (city) => {
        from.onward = city;
      },
    });
  };
  for (const [section, strips] of made)
    section.lanes.forEach(({ onward }, index) => {
      if (!onward) return;
      const from = strips[index];
      const to = made.get(onward.section)?.[onward.lane];
      if (!to) {
        joinLast(from, onward.section, onward.lane);
        return;
      }
      from.onward = to;
      // The main road, rather than the ramp that joins it
      if (!to.before || to.before.ramp) to.before = from;
    });
  return { strips: [...made.values()].flat(), waysOut, waysIn };
};

/** @returns whether everybody here arrives in the city, unless they exit */
const leadsToCity = (strip: Strip): boolean => {
  const seen = new Set<Road>();
  let road: Road | undefined = strip;
  while (road?.kind === "strip" && !seen.has(road)) {
    seen.add(road);
    // Where a lane ends, drivers go to the one beside
    road = road.onward ?? road.left ?? road.right;
  }
  return road?.kind === "lane";
};

/** Call once every strip is joined: how far each lane goes, and where */
export const measureStrips = (strips: readonly Strip[]): void => {
  const narrow = new Map<Road, number>(
    strips.map((strip) => [strip, strip.rest]),
  );
  for (const strip of strips) {
    if (strip.before) strip.opens = 0;
    const seen = new Set<Road>([strip]);
    let { rest } = strip;
    let road = strip.onward;
    while (road?.kind === "strip" && !seen.has(road)) {
      seen.add(road);
      rest += road.path.length;
      if (!road.onward) rest += narrow.get(road) ?? 0;
      road = road.onward;
    }
    strip.rest = road ? Infinity : rest;
    strip.toCity = leadsToCity(strip);
  }
};
