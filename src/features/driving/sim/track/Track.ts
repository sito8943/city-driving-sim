import { CatmullRomCurve3, Quaternion, Vector3 } from "three";

import {
  BARRIER_OFFSET,
  BARRIER_SIZE,
  CONE,
  CONTROL_POINTS,
  KERB_WIDTH,
  PAD,
  PAD_LANE,
  ROAD_WIDTH,
  SAMPLE_STEP,
  SKID_CIRCLE,
  SLALOM,
  SURFACES,
} from "./constants";
import { findCorners, placeSigns } from "./corners";
import {
  SurfaceKind,
  type Barrier,
  type Corner,
  type CornerSign,
  type Rect,
  type Surface,
  type TrackSample,
} from "./types";

const CELL = 10;

const inside = ({ minX, maxX, minZ, maxZ }: Rect, x: number, z: number) =>
  x >= minX && x <= maxX && z >= minZ && z <= maxZ;

const cellKey = (x: number, z: number) =>
  `${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`;

/** Test track layout: shared by physics, drawing and the minimap */
export class Track {
  readonly samples: TrackSample[];
  readonly length: number;
  readonly barriers: Barrier[];
  readonly cones: Vector3[];
  readonly corners: Corner[];
  readonly signs: CornerSign[];
  readonly spawn = {
    position: new Vector3(0, 0.02, -60),
    rotation: new Quaternion(),
  };

  private readonly cells = new Map<string, number[]>();

  constructor() {
    const curve = new CatmullRomCurve3(
      CONTROL_POINTS.map(([x, z]) => new Vector3(x, 0, z)),
      true,
      "centripetal",
    );
    curve.arcLengthDivisions = 2000;
    this.length = curve.getLength();
    const count = Math.round(this.length / SAMPLE_STEP);
    this.samples = Array.from({ length: count }, (_, index) => {
      const tangent = curve.getTangentAt(index / count);
      return {
        point: curve.getPointAt(index / count),
        left: new Vector3(tangent.z, 0, -tangent.x),
      };
    });
    this.samples.forEach(({ point }, index) => {
      const key = cellKey(point.x, point.z);
      const cell = this.cells.get(key);
      if (cell) cell.push(index);
      else this.cells.set(key, [index]);
    });
    this.barriers = this.createBarriers();
    this.cones = this.createCones();
    this.corners = findCorners(this.samples);
    this.signs = placeSigns(this.samples, this.corners);
  }

  /**
   * Distance to the center line
   * @param x - world position
   * @param z - world position
   * @returns meters, or Infinity when the lap is over 10 m away
   */
  distanceToCenter(x: number, z: number): number {
    return this.nearest(x, z).distance;
  }

  /**
   * The sign a driver has to mind: from where it can be read until its corner
   * ends. Of two at once, the slower one.
   * @param position - car position
   * @param heading - where the car points
   * @returns the sign, or undefined off the lap or driving the wrong way
   */
  signAt(position: Vector3, heading: Vector3): CornerSign | undefined {
    const { index, distance } = this.nearest(position.x, position.z);
    if (distance > ROAD_WIDTH) return undefined;
    const { left } = this.samples[index];
    if (heading.z * left.x - heading.x * left.z <= 0) return undefined;
    return this.signs
      .filter(({ from, to }) => index >= from && index <= to)
      .sort((one, other) => one.advisedKmh - other.advisedKmh)[0];
  }

  private nearest(x: number, z: number): { index: number; distance: number } {
    let index = -1;
    let distance = Infinity;
    for (let dx = -CELL; dx <= CELL; dx += CELL)
      for (let dz = -CELL; dz <= CELL; dz += CELL)
        for (const candidate of this.cells.get(cellKey(x + dx, z + dz)) ?? []) {
          const { point } = this.samples[candidate];
          const away = Math.hypot(point.x - x, point.z - z);
          if (away >= distance) continue;
          index = candidate;
          distance = away;
        }
    return { index, distance };
  }

  readonly surfaceAt = (x: number, z: number): Surface => {
    if (inside(PAD, x, z) || inside(PAD_LANE, x, z))
      return SURFACES[SurfaceKind.Asphalt];
    const distance = this.distanceToCenter(x, z);
    if (distance <= ROAD_WIDTH / 2) return SURFACES[SurfaceKind.Asphalt];
    return distance <= ROAD_WIDTH / 2 + KERB_WIDTH
      ? SURFACES[SurfaceKind.Kerb]
      : SURFACES[SurfaceKind.Grass];
  };

  private createBarriers(): Barrier[] {
    const barriers: Barrier[] = [];
    let last: Vector3 | undefined;
    for (const { point, left } of this.samples) {
      // The lap turns left overall, so the outside is on the right
      const place = point.clone().addScaledVector(left, -BARRIER_OFFSET);
      const tooClose = last && last.distanceTo(place) < BARRIER_SIZE.length;
      if (
        tooClose ||
        this.distanceToCenter(place.x, place.z) < BARRIER_OFFSET - 2.5
      )
        continue;
      barriers.push({
        x: place.x,
        z: place.z,
        yaw: Math.atan2(-left.z, left.x),
      });
      last = place;
    }
    return barriers;
  }

  private createCones(): Vector3[] {
    const y = CONE.height / 2;
    const slalom = Array.from(
      { length: SLALOM.count },
      (_, index) =>
        new Vector3(SLALOM.x, y, SLALOM.fromZ + index * SLALOM.step),
    );
    const circle = Array.from({ length: SKID_CIRCLE.cones }, (_, index) => {
      const angle = (index / SKID_CIRCLE.cones) * Math.PI * 2;
      return new Vector3(
        SKID_CIRCLE.x + Math.cos(angle) * SKID_CIRCLE.radius,
        y,
        SKID_CIRCLE.z + Math.sin(angle) * SKID_CIRCLE.radius,
      );
    });
    return [...slalom, ...circle];
  }
}
