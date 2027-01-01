import { Quaternion, Vector3 } from "three";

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
  createLimitSigns,
  createNamePlates,
  createParkTrees,
  roundedOutline,
  shrink,
} from "./layout";
import { STOCK_LIGHTS, type LightOptions } from "./options";
import { cycleOf, lightAt, redTimeLeft } from "./signals";
import { Control, type Approach, type Area, type LightColor } from "./types";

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

/** Straight piece of sidewalk, sunk a little so it has no gap below */
const strip = (x: number, z: number, sizeX: number, sizeZ: number): Solid => ({
  x,
  y: KERB_HEIGHT / 2 - 0.1,
  z,
  size: [sizeX, KERB_HEIGHT + 0.2, sizeZ],
  yaw: 0,
  friction: 0.7,
  restitution: 0,
});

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
      ...this.outerSidewalks(),
      ...this.lamps.map(({ x, z }) => post(x, z, 0.16, LAMP_HEIGHT)),
      ...this.approaches
        .filter(({ control }) => control)
        .map((approach) => post(approach.post.x, approach.post.z, 0.16, 3)),
      ...[...this.limitSigns, ...this.crossingSigns].map(({ x, z }) =>
        post(x, z, 0.1, 2.8),
      ),
      ...this.trees.map(([x, z, size]) => post(x, z, 0.35 * size, 3)),
    ];
    this.hulls = this.blocks.map(
      (block) =>
        new Float32Array(
          roundedOutline(block, CORNER_RADIUS).flatMap(([x, z]) => [
            x,
            -0.2,
            z,
            x,
            KERB_HEIGHT,
            z,
          ]),
        ),
    );
  }

  readonly surfaceAt = (x: number, z: number): SurfaceKind => {
    if (!inside(CITY, x, z))
      return inside(shrink(CITY, -SIDEWALK_WIDTH), x, z)
        ? SurfaceKind.Sidewalk
        : SurfaceKind.Grass;
    const block = this.blocks.find((area) => insideRounded(area, x, z));
    if (!block) return SurfaceKind.Asphalt;
    const onGrass = block.park && inside(shrink(block, SIDEWALK_WIDTH), x, z);
    return onGrass ? SurfaceKind.Grass : SurfaceKind.Sidewalk;
  };

  distanceToCenter(x: number, z: number): number {
    return Math.min(
      ...COLUMNS.map(({ at }) => Math.abs(x - at)),
      ...ROWS.map(({ at }) => Math.abs(z - at)),
    );
  }

  /** The limit of the street the car drives along */
  noticeAt({ x, z }: Vector3, heading: Vector3): SpeedNotice | undefined {
    if (!inside(CITY, x, z)) return undefined;
    const alongZ = Math.abs(heading.z) > Math.abs(heading.x);
    const [streets, place] = alongZ ? [COLUMNS, x] : [ROWS, z];
    const street = streets.find(({ at, half }) => Math.abs(place - at) <= half);
    return street && { kind: SignKind.Limit, kmh: street.limitKmh };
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

  private outerSidewalks(): Solid[] {
    const { minX, maxX, minZ, maxZ } = CITY;
    const width = SIDEWALK_WIDTH;
    const long = maxX - minX + width * 2;
    return [
      strip((minX + maxX) / 2, minZ - width / 2, long, width),
      strip((minX + maxX) / 2, maxZ + width / 2, long, width),
      strip(minX - width / 2, (minZ + maxZ) / 2, width, maxZ - minZ),
      strip(maxX + width / 2, (minZ + maxZ) / 2, width, maxZ - minZ),
    ];
  }
}
