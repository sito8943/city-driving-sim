import type { Solid } from "@/features/driving/sim/place";
import { seededRandom } from "@/features/driving/sim/random";

import { BRIDGE, EAST, EDGE, RAIL, TREES } from "./constants";
import { beside, shiftSpan, sideLine, spanAt } from "./geometry";
import { createSections } from "./layout";
import type {
  DeckCut,
  Gate,
  HighwaySign,
  Rail,
  Section,
  SignFace,
  Span,
  Station,
} from "./types";

/** Side of the squares that the roads are sorted in (m) */
const CELL = 24;

/** Roads closer than this in height are the same level (m) */
const LEVEL = 2.5;

/** From the asphalt to the signs (m) */
const SIGN_GAP = { limit: 1.3, panel: 2.8 } as const;

/** Signs for the same drivers are this far apart, or one hides the other (m) */
const SIGN_ROOM = 14;

/** Places tried along the road, after the one where a sign should stand */
const SIGN_SEARCH = 40;

/** Of a sign that faces the cars that come */
const yawOf = ({ heading }: Station) => Math.atan2(-heading.x, -heading.z);

/** Stretches next to the houses */
const CITY_SIDE = /gate|widen|slip/;

type Piece = { section: Section; index: number };

/** Place on a road */
export type RoadSpot = {
  section: Section;
  /** To the right of its line (m) */
  offset: number;
  /** From the start of the section, 0 to 1 */
  share: number;
  height: number;
};

/** Squares per row: enough for every road, also at negative places */
const ROW = 4096;

const keyOf = (i: number, j: number) => i * ROW + j;

/** Box that stops cars at a rail or a wall */
const railBox = (rail: Rail): Solid => {
  const { from, to, kind } = rail;
  const height = kind === "wall" ? RAIL.wall : RAIL.height;
  const [dx, dz] = [to.x - from.x, to.z - from.z];
  return {
    x: (from.x + to.x) / 2,
    // Deeper than the road, so a slope leaves no gap below
    y: (from.y + to.y) / 2 + height / 2 - 0.15,
    z: (from.z + to.z) / 2,
    size: [RAIL.width, height + 0.3, Math.hypot(dx, dz) + 0.1],
    yaw: Math.atan2(dx, dz),
    friction: 0.25,
    restitution: 0.1,
  };
};

/** Right of a road, and a gap more (m) */
const outOf = ({ stations, right }: Section, at: number, gap: number) =>
  spanAt(right, at / (stations.length - 1)) + gap;

/** Ring road, its ramps and the long highway to the east */
export class Highway {
  readonly sections: readonly Section[];
  readonly gates: readonly Gate[];
  readonly rails: readonly Rail[];
  readonly signs: readonly HighwaySign[];
  /** [x, z, size] */
  readonly trees: ReadonlyArray<readonly [number, number, number]>;
  /** The bridge from end to end, symmetric on both sides of z = 0 */
  readonly deck: readonly DeckCut[];
  readonly hulls: readonly Float32Array[];
  readonly solids: readonly Solid[];
  private readonly pieces = new Map<number, Piece[]>();

  /**
   * @param edges - where the city ends to the east, south, west and north (m)
   * @param share - middle of both lanes of an avenue (m)
   */
  constructor(edges: readonly number[], share: Span) {
    const { sections, gates } = createSections(edges, share);
    this.sections = sections;
    this.gates = gates;
    this.sortPieces();
    this.rails = joinStraight(this.createRails());
    this.signs = this.createSigns();
    this.deck = this.createDeck();
    this.hulls = this.createHulls();
    this.trees = this.createTrees();
    this.solids = this.createSolids();
  }

  /**
   * @param margin - also this far from the asphalt (m)
   * @returns roads at a point, at any height
   */
  roadsAt(x: number, z: number, margin = 0): RoadSpot[] {
    const spots = new Map<Section, RoadSpot>();
    for (const { section, index } of this.pieces.get(
      keyOf(Math.floor(x / CELL), Math.floor(z / CELL)),
    ) ?? []) {
      if (spots.has(section)) continue;
      const { stations, left, right } = section;
      const [from, to] = [stations[index], stations[index + 1]];
      const [dx, dz] = [to.x - from.x, to.z - from.z];
      const square = dx * dx + dz * dz;
      const along = ((x - from.x) * dx + (z - from.z) * dz) / square;
      // A little more, or curves would have gaps on their outside
      if (along < -0.02 || along > 1.02) continue;
      const offset =
        ((z - from.z) * dx - (x - from.x) * dz) / Math.sqrt(square);
      const share = (index + along) / (stations.length - 1);
      if (offset < spanAt(left, share) - margin) continue;
      if (offset > spanAt(right, share) + margin) continue;
      const height = from.y + (to.y - from.y) * along;
      spots.set(section, { section, offset, share, height });
    }
    return [...spots.values()];
  }

  /** @returns road a car drives along, or undefined beside it */
  roadFor(
    { x, y, z }: { x: number; y: number; z: number },
    heading: { x: number; z: number },
  ): RoadSpot | undefined {
    return this.roadsAt(x, z).find(({ section, share, height }) => {
      const { stations } = section;
      const station = stations[Math.round(share * (stations.length - 1))];
      return (
        station !== undefined &&
        Math.abs(y - height) < LEVEL &&
        station.heading.x * heading.x + station.heading.z * heading.z > 0.5
      );
    });
  }

  /** @returns whether a car goes the wrong way: there is a road, but against it */
  isAgainst(
    position: { x: number; y: number; z: number },
    heading: { x: number; z: number },
  ): boolean {
    const back = { x: -heading.x, z: -heading.z };
    return (
      this.roadFor(position, back) !== undefined &&
      this.roadFor(position, heading) === undefined
    );
  }

  /** @param id - name of a section */
  find(id: string): Section {
    const section = this.sections.find((other) => other.id === id);
    if (!section) throw new Error(`No road is called "${id}"`);
    return section;
  }

  private sortPieces(): void {
    for (const section of this.sections) {
      const { stations, left, right } = section;
      const reach = Math.max(...left.map(Math.abs), ...right.map(Math.abs)) + 4;
      for (let index = 0; index + 1 < stations.length; index += 1) {
        const [from, to] = [stations[index], stations[index + 1]];
        const low = (a: number, b: number) =>
          Math.floor((Math.min(a, b) - reach) / CELL);
        const high = (a: number, b: number) =>
          Math.floor((Math.max(a, b) + reach) / CELL);
        for (let i = low(from.x, to.x); i <= high(from.x, to.x); i += 1)
          for (let j = low(from.z, to.z); j <= high(from.z, to.z); j += 1) {
            const key = keyOf(i, j);
            const list = this.pieces.get(key) ?? [];
            list.push({ section, index });
            this.pieces.set(key, list);
          }
      }
    }
  }

  /** Walls in the middle, and rails where a car could leave the road */
  private createRails(): Rail[] {
    const rails: Rail[] = [];
    const add = (section: Section, offset: Span, kind: Rail["kind"]) => {
      const line = sideLine(section.stations, offset);
      const isFree = line.map(
        ({ x, y, z }) =>
          kind === "wall" ||
          !this.roadsAt(x, z, RAIL.width).some(
            ({ section: other, height }) =>
              other !== section && Math.abs(height - y) < LEVEL,
          ),
      );
      line.slice(1).forEach((to, index) => {
        if (isFree[index] && isFree[index + 1])
          rails.push({ from: line[index], to, kind });
      });
    };
    for (const section of this.sections) {
      if (section.id.endsWith("gate")) continue;
      const { left, right, ramp, median } = section;
      add(section, shiftSpan(right, 0.4), "rail");
      if (ramp) add(section, shiftSpan(left, -0.4), "rail");
      if (median) add(section, [0, 0], "wall");
    }
    return rails;
  }

  private createSigns(): HighwaySign[] {
    const signs: HighwaySign[] = [];
    const isOnRoad = (station: Station, out: number, gap: number) => {
      const { x, z } = beside(station, out);
      return this.roadsAt(x, z, gap / 2).some(
        ({ height }) => Math.abs(height - station.y) < LEVEL,
      );
    };
    /** Next to its own road, and not behind another sign */
    const isClear = (section: Section, at: number, gap: number) => {
      const station = section.stations[at];
      const out = outOf(section, at, gap);
      const { x, z } = beside(station, out);
      return (
        !isOnRoad(station, out, gap) &&
        signs.every(
          (other) =>
            Math.hypot(other.x - x, other.z - z) > SIGN_ROOM ||
            // For those who come from the other side
            Math.cos(other.yaw - yawOf(station)) < 0.5,
        )
      );
    };
    const place = (section: Section, index: number, sign: SignFace) => {
      const { stations } = section;
      const gap = SIGN_GAP[sign.kind];
      const first = Math.min(stations.length - 1, index);
      const later = stations.findIndex(
        (_, at) =>
          at >= first && at < first + SIGN_SEARCH && isClear(section, at, gap),
      );
      const at = later < 0 || sign.kind === "panel" ? first : later;
      const station = stations[at];
      let out = outOf(section, at, gap);
      // The next stretch, or a ramp beside this one, can be wider
      while (isOnRoad(station, out, gap)) out += 0.5;
      signs.push({
        ...beside(station, out),
        yaw: yawOf(station),
        ...sign,
      });
    };
    for (const { id, ...panel } of PANELS)
      place(this.find(id), 0, { kind: "panel", ...panel });
    const arrivals = new Map<Section, Section[]>();
    for (const from of this.sections)
      for (const { onward } of from.lanes)
        if (onward)
          arrivals.set(onward.section, [
            ...(arrivals.get(onward.section) ?? []),
            from,
          ]);
    for (const section of this.sections) {
      const before = arrivals.get(section) ?? [];
      if (before.some(({ kmh }) => kmh !== section.kmh))
        place(section, 1, { kind: "limit", kmh: section.kmh });
    }
    return signs;
  }

  /** Groups of trees along the way, or nobody would feel the speed */
  private createTrees(): Array<[number, number, number]> {
    const random = seededRandom(120);
    const trees: Array<[number, number, number]> = [];
    const mains = this.sections.filter(
      ({ ramp, id }) => !ramp && !CITY_SIDE.test(id),
    );
    while (trees.length < TREES.count) {
      const { stations } = mains[Math.floor(random() * mains.length)];
      const station = stations[Math.floor(random() * stations.length)];
      const away = TREES.near + random() ** 2 * (TREES.far - TREES.near);
      const middle = beside(station, away);
      for (let tree = 0; tree < 1 + random() * 4; tree += 1) {
        const x = middle.x + (random() - 0.5) * 16;
        const z = middle.z + (random() - 0.5) * 16;
        if (this.roadsAt(x, z, TREES.clear).length > 0) continue;
        trees.push([x, z, 0.9 + random() * 0.9]);
      }
    }
    return trees;
  }

  private createDeck(): DeckCut[] {
    const { top, descent } = EAST;
    // The same points as the road on it, or wheels would sink into one
    return this.find("out0-bridge").stations.map(({ x, y }) => {
      const open = x >= top && x <= descent;
      return { x, top: y, bottom: open ? y - BRIDGE.thickness : 0 };
    });
  }

  private createHulls(): Float32Array[] {
    const half = EDGE.bridge + 0.6;
    return this.deck.slice(1).map((to, index) => {
      const from = this.deck[index];
      // The earth under both ends reaches the ring without closing it
      const open = from.x >= EAST.top && to.x <= EAST.descent;
      const below = (top: number) => (open ? top - BRIDGE.thickness : -0.3);
      return new Float32Array(
        [-half, half]
          .flatMap((z) => [
            [from.x, from.top, z, to.x, to.top, z],
            [from.x, below(from.top), z, to.x, below(to.top), z],
          ])
          .flat(),
      );
    });
  }

  private createSolids(): Solid[] {
    return [
      ...this.rails.map(railBox),
      ...this.signs.map(({ x, y, z }): Solid => ({
        x,
        y: y + 1.5,
        z,
        size: [0.14, 3, 0.14],
        yaw: 0,
        friction: 0.4,
        restitution: 0.05,
      })),
      ...this.trees.map(([x, z, size]): Solid => ({
        x,
        y: 1.5,
        z,
        size: [0.35 * size, 3, 0.35 * size],
        yaw: 0,
        friction: 0.4,
        restitution: 0.05,
      })),
    ];
  }
}

/** Rails in a row on a flat straight are one box: there are kilometers */
const joinStraight = (rails: readonly Rail[]): Rail[] => {
  const joined: Rail[] = [];
  for (const rail of rails) {
    const last = joined.at(-1);
    const follows =
      last !== undefined &&
      last.kind === rail.kind &&
      last.to === rail.from &&
      last.from.y === 0 &&
      rail.to.y === 0;
    if (follows) {
      const [ax, az] = [last.to.x - last.from.x, last.to.z - last.from.z];
      const [bx, bz] = [rail.to.x - rail.from.x, rail.to.z - rail.from.z];
      const bend = Math.abs(ax * bz - az * bx);
      if (bend < 1e-4 * Math.hypot(ax, az) * Math.hypot(bx, bz)) {
        joined[joined.length - 1] = { ...last, to: rail.to };
        continue;
      }
    }
    joined.push(rail);
  }
  return joined;
};

/** Blue signs, at the start of a stretch */
const PANELS: ReadonlyArray<{
  id: string;
  text: readonly string[];
  arrow?: "ahead" | "right";
}> = [
  { id: "out0-slip", text: ["Ronda Sur"], arrow: "right" },
  { id: "out0-narrow", text: ["Autopista A-8"], arrow: "ahead" },
  { id: "out0-leave", text: ["Ronda Norte"], arrow: "right" },
  { id: "out0-merge", text: ["A-8", "Costa 3 km"], arrow: "ahead" },
  { id: "out0-slower", text: ["Fin de autopista", "Cambio de sentido"] },
  { id: "in0-merge", text: ["Ronda Norte"], arrow: "right" },
  { id: "in0-between", text: ["Centro ciudad"], arrow: "ahead" },
  { id: "outer-exit", text: ["Autopista A-8"], arrow: "right" },
  { id: "outer-weave", text: ["Centro ciudad"], arrow: "right" },
  ...[1, 2, 3].map((side) => ({
    id: `out${side}-slip`,
    text: ["Ronda", "A-8"],
  })),
  ...[0, 1, 2, 3].map((side) => ({
    id: `inner-exit${side}`,
    text: ["Centro ciudad"],
    arrow: "right" as const,
  })),
];
