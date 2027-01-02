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

import {
  COLUMNS,
  CORNER_RADIUS,
  AVENUE_HALF,
  KERB_HEIGHT,
  LAMP_HEIGHT,
  ROWS,
  SIDEWALK_WIDTH,
} from "./constants";
import {
  CITY,
  createApproaches,
  createBlocks,
  createBuildings,
  createLamps,
  createCrossingSigns,
  createGateAreas,
  createLimitSigns,
  createNamePlates,
  createOuterSidewalks,
  createParkTrees,
  insideOutline,
  roundedOutline,
  shrink,
} from "./layout";
import { STOCK_LIGHTS, type LightOptions } from "./options";
import { cycleOf, lightAt, redTimeLeft } from "./signals";
import {
  Control,
  type Approach,
  type Area,
  type LightColor,
  type Outline,
  type Street,
  type StreetSpot,
} from "./types";

const inside = ({ minX, maxX, minZ, maxZ }: Area, x: number, z: number) =>
  x >= minX && x <= maxX && z >= minZ && z <= maxZ;

/** Inside an area whose corners are round */
const insideRounded = (area: Area, x: number, z: number): boolean => {
  if (!inside(area, x, z)) return false;
  const core = shrink(area, CORNER_RADIUS);
  const beyondX = Math.max(core.minX - x, 0, x - core.maxX);
  const beyondZ = Math.max(core.minZ - z, 0, z - core.maxZ);
  return Math.hypot(beyondX, beyondZ) <= CORNER_RADIUS;
};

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

const near = (streets: readonly Street[], place: number, more = 0) =>
  streets.find(({ at, half }) => Math.abs(place - at) <= half + more);

/** Small city: two avenues with traffic lights and a grid of streets */
export class City implements DrivingPlace {
  readonly id = PlaceId.City;
  readonly cones: readonly Vector3[] = [];
  readonly spawn = {
    // Right lane of the avenue, heading for the main junction
    position: new Vector3(
      COLUMNS[2].at - COLUMNS[2].half * 0.75,
      0.02,
      ROWS[1].at + 30,
    ),
    rotation: new Quaternion(),
  };
  /** Around the city, and away from it */
  readonly highway = new Highway(
    [CITY.maxX, CITY.maxZ, -CITY.minX, -CITY.minZ],
    [AVENUE_HALF / 4, (AVENUE_HALF * 3) / 4],
  );
  readonly groundReach = EAST.end + 700;
  readonly outerSidewalks = createOuterSidewalks();
  readonly gateAreas = createGateAreas();
  readonly blocks = createBlocks();
  readonly buildings = createBuildings(this.blocks);
  readonly approaches = createApproaches();
  readonly limitSigns = createLimitSigns(this.approaches);
  readonly crossingSigns = createCrossingSigns(this.approaches);
  readonly namePlates = createNamePlates(this.blocks);
  readonly lamps = createLamps();
  readonly trees = createParkTrees(this.blocks);
  readonly solids: readonly Solid[];
  readonly hulls: readonly Float32Array[];
  /** City clock (s), which drives the traffic lights */
  seconds = 0;
  /** How long each color of the traffic lights lasts */
  lights: Readonly<LightOptions> = STOCK_LIGHTS;

  constructor() {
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
      ...this.blocks.map((block) => slab(roundedOutline(block, CORNER_RADIUS))),
      ...this.outerSidewalks.map(slab),
      ...this.highway.hulls,
    ];
  }

  readonly surfaceAt = (x: number, z: number): SurfaceKind => {
    if (!inside(CITY, x, z)) {
      if (this.outerSidewalks.some((outline) => insideOutline(outline, x, z)))
        return SurfaceKind.Sidewalk;
      return this.gateAreas.some((area) => inside(area, x, z)) ||
        this.highway.roadsAt(x, z).length > 0
        ? SurfaceKind.Asphalt
        : SurfaceKind.Grass;
    }
    const block = this.blocks.find((area) => insideRounded(area, x, z));
    if (!block) return SurfaceKind.Asphalt;
    const onGrass = block.park && inside(shrink(block, SIDEWALK_WIDTH), x, z);
    return onGrass ? SurfaceKind.Grass : SurfaceKind.Sidewalk;
  };

  distanceToCenter(x: number, z: number): number {
    if (!inside(CITY, x, z)) {
      const lanes = this.highway
        .roadsAt(x, z, EDGE.slip)
        .flatMap((road) =>
          road.section.lanes.map(({ offset }) =>
            Math.abs(road.offset - spanAt(offset, road.share)),
          ),
        );
      return Math.min(...lanes);
    }
    return Math.min(
      ...COLUMNS.map(({ at }) => Math.abs(x - at)),
      ...ROWS.map(({ at }) => Math.abs(z - at)),
    );
  }

  /** The limit of the street the car drives along */
  noticeAt(position: Vector3, heading: Vector3): SpeedNotice | undefined {
    const { x, z } = position;
    if (!inside(CITY, x, z)) {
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
    if (!inside(CITY, x, z)) return undefined;
    const alongZ = Math.abs(heading.z) > Math.abs(heading.x);
    const street = alongZ ? near(COLUMNS, x) : near(ROWS, z);
    if (!street) return undefined;
    const across = alongZ
      ? near(ROWS, z, CORNER_RADIUS)
      : near(COLUMNS, x, CORNER_RADIUS);
    // Right of the heading is (-z, x)
    const right = alongZ
      ? (street.at - x) * Math.sign(heading.z)
      : (z - street.at) * Math.sign(heading.x);
    return { street, right, junction: across !== undefined };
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
