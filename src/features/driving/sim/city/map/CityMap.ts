import { CORNER_RADIUS, SIDEWALK_WIDTH } from "../constants";
import { lotOf, roadOf, type BlockKind, type CityPlan } from "../plan";
import type { Area, Axis, Crossroads, Street } from "../types";
import { placeBands, type PlacedBand } from "./bands";

/** Unit vector along X or along Z */
export type Direction = Readonly<{ x: -1 | 0 | 1; z: -1 | 0 | 1 }>;

export const DIRECTIONS: readonly Direction[] = [
  { x: 0, z: 1 },
  { x: 0, z: -1 },
  { x: 1, z: 0 },
  { x: -1, z: 0 },
];

/** Column and row of a block in the map, from 0 */
export type Place = readonly [i: number, j: number];

/** What a street leads to: the next junction, the highway or nothing */
export type RoadEnd =
  | { kind: "junction"; junction: Junction }
  /** `at` is the last point of the street, on its own axis (m) */
  | { kind: "highway" | "end"; at: number };

/** Where drivers can choose, or where a street bends */
export type Junction = Crossroads & {
  place: Place;
  area: Area;
  columnStreet: Street;
  rowStreet: Street;
  /** Directions that a street leaves in */
  arms: readonly Direction[];
};

/** Piece of street between two places where something happens */
export type Stretch = {
  street: Street;
  axis: Axis;
  from: RoadEnd;
  to: RoadEnd;
};

/** Street without a gap, as long as it is */
type Run = {
  street: Street;
  axis: Axis;
  from: number;
  to: number;
  junctions: Junction[];
  leaves: { start: boolean; end: boolean };
};

const areSame = (a: Direction, b: Direction) => a.x === b.x && a.z === b.z;

const within = ({ min, max }: PlacedBand, at: number) => at >= min && at <= max;

/**
 * Streets and lots of a plan, in their places. What a piece of street looks
 * like is never written down: it follows from the blocks around it.
 */
export class CityMap {
  readonly columns: readonly PlacedBand[];
  readonly rows: readonly PlacedBand[];
  /** From edge to edge */
  readonly area: Area;
  /** By column, and then by row */
  readonly junctions: readonly Junction[];
  readonly stretches: readonly Stretch[];
  private readonly kinds: ReadonlyArray<readonly BlockKind[]>;
  private readonly runs: readonly Run[];
  private readonly byPlace = new Map<string, Junction>();

  /** @param plan - correct as far as its bands and its map go */
  constructor({
    columns,
    rows,
    map,
    legend,
  }: Pick<CityPlan, "columns" | "rows" | "map" | "legend">) {
    const placed = placeBands({ columns, rows });
    this.columns = placed.columns;
    this.rows = placed.rows;
    this.kinds = map.map((line) =>
      Array.from(line, (symbol) => legend[symbol]),
    );
    this.area = {
      minX: this.columns[0].min,
      maxX: this.columns[columns.length - 1].max,
      minZ: this.rows[0].min,
      maxZ: this.rows[rows.length - 1].max,
    };
    this.junctions = this.findJunctions();
    for (const junction of this.junctions)
      this.byPlace.set(junction.place.join(), junction);
    this.runs = [...this.findRuns("z"), ...this.findRuns("x")];
    this.stretches = this.runs.flatMap((run) => this.cut(run));
  }

  /** @returns kind of a block, or undefined outside the city */
  kindAt([i, j]: Place): BlockKind | undefined {
    return (this.kinds[j] as readonly BlockKind[] | undefined)?.[i];
  }

  isRoad(place: Place): boolean {
    const kind = this.kindAt(place);
    return kind !== undefined && roadOf(kind) !== undefined;
  }

  isLot(place: Place): boolean {
    const kind = this.kindAt(place);
    return kind !== undefined && lotOf(kind) !== undefined;
  }

  areaOf([i, j]: Place): Area {
    const [column, row] = [this.columns[i], this.rows[j]];
    return { minX: column.min, maxX: column.max, minZ: row.min, maxZ: row.max };
  }

  /** @returns directions in which a street leaves a block of road */
  armsOf([i, j]: Place): Direction[] {
    return DIRECTIONS.filter(({ x, z }) => {
      const band = z === 0 ? this.rows[j] : this.columns[i];
      if (!band.street) return false;
      const next: Place = [i + x, j + z];
      if (this.kindAt(next) === undefined) return band.leaves;
      return this.isRoad(next);
    });
  }

  /** @returns what is at the end of a street that leaves a junction */
  follow({ place }: Junction, { x, z }: Direction): RoadEnd {
    let [i, j] = place;
    for (;;) {
      const next: Place = [i + x, j + z];
      const isOut = this.kindAt(next) === undefined;
      if (isOut || !this.isRoad(next)) {
        const { minX, maxX, minZ, maxZ } = this.areaOf([i, j]);
        const at = x === 0 ? (z > 0 ? maxZ : minZ) : x > 0 ? maxX : minX;
        const band = z === 0 ? this.rows[j] : this.columns[i];
        return { kind: isOut && band.leaves ? "highway" : "end", at };
      }
      [i, j] = next;
      const junction = this.byPlace.get(next.join());
      if (junction) return { kind: "junction", junction };
    }
  }

  /** @returns block at a point. On an edge, the one that is not a street */
  placeAt(x: number, z: number): Place | undefined {
    const find = (bands: readonly PlacedBand[], at: number) => {
      const index = bands.findIndex((band) => !band.street && within(band, at));
      return index < 0 ? bands.findIndex((band) => within(band, at)) : index;
    };
    const [i, j] = [find(this.columns, x), find(this.rows, z)];
    return i < 0 || j < 0 ? undefined : [i, j];
  }

  /**
   * Round corners of a lot: those with streets on both sides and across
   * @returns radius of each one: +X +Z, -X +Z, -X -Z and +X -Z (m)
   */
  cornersOf([i, j]: Place): number[] {
    return (
      [
        [1, 1],
        [-1, 1],
        [-1, -1],
        [1, -1],
      ] as const
    ).map(([x, z]) =>
      this.isRoad([i + x, j]) &&
      this.isRoad([i, j + z]) &&
      this.isRoad([i + x, j + z])
        ? CORNER_RADIUS
        : 0,
    );
  }

  /** @returns whether a point of a lot is asphalt, outside a round corner */
  isCutCorner(place: Place, x: number, z: number): boolean {
    const { minX, maxX, minZ, maxZ } = this.areaOf(place);
    const far = z > (minZ + maxZ) / 2;
    const right = x > (minX + maxX) / 2;
    const corner = far ? (right ? 0 : 1) : right ? 3 : 2;
    const radius = this.cornersOf(place)[corner];
    const beyondX = radius - (right ? maxX - x : x - minX);
    const beyondZ = radius - (far ? maxZ - z : z - minZ);
    return beyondX > 0 && beyondZ > 0 && Math.hypot(beyondX, beyondZ) > radius;
  }

  /** @returns whether a point of a lot is behind its sidewalk */
  isBehindSidewalk([i, j]: Place, x: number, z: number): boolean {
    const { minX, maxX, minZ, maxZ } = this.areaOf([i, j]);
    const besideX =
      x < minX + SIDEWALK_WIDTH ? -1 : x > maxX - SIDEWALK_WIDTH ? 1 : 0;
    const besideZ =
      z < minZ + SIDEWALK_WIDTH ? -1 : z > maxZ - SIDEWALK_WIDTH ? 1 : 0;
    return (
      this.isLot([i + besideX, j]) &&
      this.isLot([i, j + besideZ]) &&
      this.isLot([i + besideX, j + besideZ])
    );
  }

  /** @returns street that goes along an axis at a point, if there is one */
  runAt(axis: Axis, x: number, z: number): Run | undefined {
    const [across, along] = axis === "z" ? [x, z] : [z, x];
    return this.runs.find(
      (run) =>
        run.axis === axis &&
        Math.abs(across - run.street.at) <= run.street.half &&
        along >= run.from &&
        along <= run.to,
    );
  }

  /** @returns distance to the middle of the closest street (m) */
  distanceTo(x: number, z: number): number {
    return Math.min(
      ...this.runs.map(({ axis, street, from, to }) => {
        const [across, along] = axis === "z" ? [x, z] : [z, x];
        const aside = Math.abs(across - street.at);
        const beyond = Math.max(from - along, 0, along - to);
        return beyond > 0 ? Math.hypot(aside, beyond) : aside;
      }),
    );
  }

  private findJunctions(): Junction[] {
    return this.columns.flatMap((column, i) =>
      this.rows.flatMap((row, j): Junction[] => {
        if (!column.street || !row.street || !this.isRoad([i, j])) return [];
        const arms = this.armsOf([i, j]);
        const isStraight =
          arms.length === 2 &&
          arms[0].x === -arms[1].x &&
          arms[0].z === -arms[1].z;
        if (arms.length < 2 || isStraight) return [];
        return [
          {
            column: column.order,
            row: row.order,
            place: [i, j],
            area: this.areaOf([i, j]),
            columnStreet: column.street,
            rowStreet: row.street,
            arms,
          },
        ];
      }),
    );
  }

  /** Every street along an axis, in as many pieces as the lots leave */
  private findRuns(axis: Axis): Run[] {
    const [bands, others] =
      axis === "z" ? [this.columns, this.rows] : [this.rows, this.columns];
    const [back, ahead]: Direction[] =
      axis === "z"
        ? [
            { x: 0, z: -1 },
            { x: 0, z: 1 },
          ]
        : [
            { x: -1, z: 0 },
            { x: 1, z: 0 },
          ];
    return bands.flatMap(({ street }, index) => {
      if (!street) return [];
      const runs: Run[] = [];
      others.forEach((other, step) => {
        const place: Place = axis === "z" ? [index, step] : [step, index];
        if (!this.isRoad(place)) return;
        const arms = this.armsOf(place);
        const goesBack = arms.some((arm) => areSame(arm, back));
        const goesOn = arms.some((arm) => areSame(arm, ahead));
        // Another street passes here, or the rest of this one is gone
        if (!goesBack && !goesOn && other.street) return;
        if (!goesBack || step === 0)
          runs.push({
            street,
            axis,
            from: other.min,
            to: other.max,
            junctions: [],
            leaves: { start: goesBack, end: false },
          });
        const run = runs[runs.length - 1];
        run.to = other.max;
        run.leaves.end = goesOn && step === others.length - 1;
        const junction = this.byPlace.get(place.join());
        if (junction) run.junctions.push(junction);
      });
      return runs;
    });
  }

  private cut({ street, axis, from, to, junctions, leaves }: Run): Stretch[] {
    const edges = junctions.map(({ area }) =>
      axis === "z" ? [area.minZ, area.maxZ] : [area.minX, area.maxX],
    );
    const ends: RoadEnd[] = junctions.map((junction) => ({
      kind: "junction",
      junction,
    }));
    if (edges.length === 0 || edges[0][0] > from)
      ends.unshift({ kind: leaves.start ? "highway" : "end", at: from });
    if (edges.length === 0 || edges[edges.length - 1][1] < to)
      ends.push({ kind: leaves.end ? "highway" : "end", at: to });
    return ends
      .slice(1)
      .map((end, index) => ({ street, axis, from: ends[index], to: end }));
  }
}
