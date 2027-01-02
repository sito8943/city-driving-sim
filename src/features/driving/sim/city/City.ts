import { Quaternion, Vector3 } from "three";

import { EAST, EDGE, Highway, spanAt } from "@/features/driving/sim/highway";
import {
  PlaceId,
  SignKind,
  type DrivingPlace,
  type Solid,
  type SpeedNotice,
} from "@/features/driving/sim/place";
import { SurfaceKind } from "@/features/driving/sim/surface";

import { CORNER_RADIUS, KERB_HEIGHT, LAMP_HEIGHT } from "./constants";
import { createGateAreas, createOuterSidewalks } from "./edges";
import { inside, insideOutline } from "./geometry";
import {
  createBuildings,
  createIslands,
  createLots,
  createNamePlates,
  createParkTrees,
  createSlabs,
} from "./lots";
import { CityMap } from "./map";
import { STOCK_LIGHTS, type LightOptions } from "./options";
import {
  BLOCK_KINDS,
  CityPlanError,
  HEADINGS,
  lotOf,
  STOCK_CITY,
  type CityPlan,
} from "./plan";
import { cycleOf, lightAt, redTimeLeft } from "./signals";
import {
  createApproaches,
  createCrossingSigns,
  createLamps,
  createLimitSigns,
} from "./streets";
import {
  Control,
  type Approach,
  type Area,
  type Building,
  type Island,
  type LightColor,
  type LimitSign,
  type Lot,
  type NamePlate,
  type Outline,
  type Post,
  type StreetSpot,
} from "./types";
import { findProblems } from "./validate";

const post = (x: number, z: number, width: number, height: number): Solid => ({
  x,
  y: height / 2,
  z,
  size: [width, height, width],
  yaw: 0,
  friction: 0.4,
  restitution: 0.05,
});

/** Something flat to stand on, sunk a little so it has no gap below */
const slab = (outline: Outline): Float32Array =>
  new Float32Array(
    outline.flatMap(([x, z]) => [x, -0.2, z, x, KERB_HEIGHT, z]),
  );

/** Where the drive begins: in the right lane of a street */
const spawnOf = (map: CityMap, { spawn }: CityPlan) => {
  const { line, character, meters } = spawn;
  const heading = HEADINGS[spawn.heading];
  const [column, row] = [map.columns[character - 1], map.rows[line - 1]];
  const { street } = heading.x === 0 ? column : row;
  if (!street) throw new Error("The drive does not begin in a street");
  const right = street.half * (1 - 1 / (street.lanes * 2));
  const along = (min: number, max: number, way: number) =>
    way > 0 ? min + meters : max - meters;
  // Right of the heading is (-z, x)
  return {
    position:
      heading.x === 0
        ? new Vector3(
            street.at - heading.z * right,
            0.02,
            along(row.min, row.max, heading.z),
          )
        : new Vector3(
            along(column.min, column.max, heading.x),
            0.02,
            street.at + heading.x * right,
          ),
    rotation: new Quaternion().setFromAxisAngle(
      new Vector3(0, 1, 0),
      Math.atan2(heading.x, heading.z),
    ),
  };
};

/** City built from the blocks of a plan, with a highway around it */
export class City implements DrivingPlace {
  readonly id = PlaceId.City;
  readonly cones: readonly Vector3[] = [];
  readonly spawn: DrivingPlace["spawn"];
  /** Streets and lots, where each of them is */
  readonly map: CityMap;
  /** Around the city, and away from it */
  readonly highway: Highway;
  readonly groundReach = EAST.end + 700;
  /** Solid ground of the blocks, in pieces without dents */
  readonly slabs: readonly Outline[];
  /** The same ground as it looks: one shape for every block */
  readonly islands: readonly Island[];
  /** What is behind the sidewalks */
  readonly lots: readonly Lot[];
  readonly outerSidewalks: readonly Outline[];
  readonly gateAreas: readonly Area[];
  readonly buildings: readonly Building[];
  readonly approaches: readonly Approach[];
  readonly limitSigns: readonly LimitSign[];
  readonly crossingSigns: readonly Post[];
  readonly namePlates: readonly NamePlate[];
  readonly lamps: readonly Post[];
  readonly trees: ReadonlyArray<[number, number, number]>;
  readonly solids: readonly Solid[];
  readonly hulls: readonly Float32Array[];
  /** City clock (s), which drives the traffic lights */
  seconds = 0;
  /** How long each color of the traffic lights lasts */
  lights: Readonly<LightOptions> = STOCK_LIGHTS;

  /** @param plan - what to build. Throws `CityPlanError` if it cannot be */
  constructor(plan: CityPlan = STOCK_CITY) {
    const problems = findProblems(plan);
    if (problems.length > 0) throw new CityPlanError(problems);
    const map = new CityMap(plan);
    this.map = map;
    const { area } = map;
    const { half } = BLOCK_KINDS.avenue.road;
    this.highway = new Highway(
      [area.maxX, area.maxZ, -area.minX, -area.minZ],
      [half / 4, (half * 3) / 4],
    );
    this.spawn = spawnOf(map, plan);
    this.slabs = createSlabs(map);
    this.islands = createIslands(map);
    this.lots = createLots(map);
    this.outerSidewalks = createOuterSidewalks(map);
    this.gateAreas = createGateAreas(map);
    this.buildings = createBuildings(this.lots, plan.seeds.houses);
    this.trees = createParkTrees(map, this.lots, plan.seeds.trees);
    this.namePlates = createNamePlates(map, this.lots);
    this.approaches = createApproaches(map);
    this.limitSigns = createLimitSigns(this.approaches);
    this.crossingSigns = createCrossingSigns(this.approaches);
    this.lamps = createLamps(map);
    this.solids = [
      ...this.buildings.map(({ minX, maxX, minZ, maxZ, height }): Solid => ({
        x: (minX + maxX) / 2,
        y: height / 2,
        z: (minZ + maxZ) / 2,
        size: [maxX - minX, height, maxZ - minZ],
        yaw: 0,
        friction: 0.4,
        restitution: 0.1,
      })),
      ...this.lamps.map(({ x, z }) => post(x, z, 0.16, LAMP_HEIGHT)),
      ...this.approaches
        .filter(({ control }) => control)
        .map((approach) => post(approach.post.x, approach.post.z, 0.16, 3)),
      ...[...this.limitSigns, ...this.crossingSigns].map(({ x, z }) =>
        post(x, z, 0.1, 2.8),
      ),
      ...this.trees.map(([x, z, size]) => post(x, z, 0.35 * size, 3)),
      ...this.highway.solids,
    ];
    this.hulls = [
      ...this.slabs.map(slab),
      ...this.outerSidewalks.map(slab),
      ...this.highway.hulls,
    ];
  }

  readonly surfaceAt = (x: number, z: number): SurfaceKind => {
    const { map } = this;
    const place = map.placeAt(x, z);
    if (!place) {
      if (this.outerSidewalks.some((outline) => insideOutline(outline, x, z)))
        return SurfaceKind.Sidewalk;
      return this.gateAreas.some((area) => inside(area, x, z)) ||
        this.highway.roadsAt(x, z).length > 0
        ? SurfaceKind.Asphalt
        : SurfaceKind.Grass;
    }
    const kind = map.kindAt(place);
    const lot = kind && lotOf(kind);
    if (!lot || map.isCutCorner(place, x, z)) return SurfaceKind.Asphalt;
    return lot.grass && map.isBehindSidewalk(place, x, z)
      ? SurfaceKind.Grass
      : SurfaceKind.Sidewalk;
  };

  distanceToCenter(x: number, z: number): number {
    if (!inside(this.map.area, x, z)) {
      const lanes = this.highway
        .roadsAt(x, z, EDGE.slip)
        .flatMap((road) =>
          road.section.lanes.map(({ offset }) =>
            Math.abs(road.offset - spanAt(offset, road.share)),
          ),
        );
      return Math.min(...lanes);
    }
    return this.map.distanceTo(x, z);
  }

  /** The limit of the street the car drives along */
  noticeAt(position: Vector3, heading: Vector3): SpeedNotice | undefined {
    const { x, z } = position;
    if (!inside(this.map.area, x, z)) {
      const road = this.highway.roadFor(position, heading);
      return road && { kind: SignKind.Limit, kmh: road.section.kmh };
    }
    const spot = this.streetAt(position, heading);
    return spot && { kind: SignKind.Limit, kmh: spot.street.limitKmh };
  }

  /** @returns street the car drives along, or undefined out of the city */
  streetAt(
    { x, z }: { x: number; z: number },
    heading: { x: number; z: number },
  ): StreetSpot | undefined {
    const alongZ = Math.abs(heading.z) > Math.abs(heading.x);
    const run = this.map.runAt(alongZ ? "z" : "x", x, z);
    if (!run) return undefined;
    const { street, junctions } = run;
    // Right of the heading is (-z, x)
    const right = alongZ
      ? (street.at - x) * Math.sign(heading.z)
      : (z - street.at) * Math.sign(heading.x);
    const junction = junctions.some(({ rowStreet, columnStreet }) => {
      const across = alongZ ? rowStreet : columnStreet;
      const distance = Math.abs((alongZ ? z : x) - across.at);
      return distance <= across.half + CORNER_RADIUS;
    });
    return { street, right, junction };
  }

  advance(seconds: number): void {
    this.seconds += seconds;
  }

  /**
   * @param approach - way into a junction
   * @returns color its drivers see now, or undefined without a traffic light
   */
  lightFor({ control, axis, offset }: Approach): LightColor | undefined {
    return control === Control.Signal
      ? lightAt(axis, this.clockAt(offset), this.lights)
      : undefined;
  }

  /**
   * @param approach - way into a junction with traffic lights
   * @returns seconds its drivers still have to wait, or 0 unless it is red
   */
  redTimeFor({ axis, offset }: Approach): number {
    return redTimeLeft(axis, this.clockAt(offset), this.lights);
  }

  private clockAt(offset: number): number {
    return this.seconds + offset * cycleOf(this.lights);
  }
}
