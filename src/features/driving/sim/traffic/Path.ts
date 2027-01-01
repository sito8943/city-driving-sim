export type Spot = { x: number; z: number };

/** Place on a road, which may be on a bridge */
export type RoadPoint = Spot & { y: number };

/** Line on the ground, measured in meters from its start */
export class Path {
  readonly length: number;
  /** One point per meter, to compare with other paths */
  readonly samples: readonly RoadPoint[];
  private readonly points: ReadonlyArray<Spot & { y?: number }>;
  private readonly distances: readonly number[];

  constructor(points: ReadonlyArray<Spot & { y?: number }>) {
    this.points = points;
    let length = 0;
    this.distances = points.map((point, index) => {
      if (index > 0) {
        const last = points[index - 1];
        length += Math.hypot(point.x - last.x, point.z - last.z);
      }
      return length;
    });
    this.length = length;
    this.samples = Array.from({ length: Math.ceil(length) + 1 }, (_, meter) =>
      this.at(Math.min(meter, length)),
    );
  }

  /** @param distance - from the start. Beyond the ends it goes on straight */
  at(distance: number): RoadPoint {
    const { points, distances } = this;
    // First point that is not before the distance, but never the very first
    let [low, high] = [1, points.length - 1];
    while (low < high) {
      const middle = (low + high) >> 1;
      if (distances[middle] < distance) low = middle + 1;
      else high = middle;
    }
    const [from, to] = [points[low - 1], points[low]];
    const share =
      (distance - distances[low - 1]) / (distances[low] - distances[low - 1]);
    const { y: fromY = 0 } = from;
    const { y: toY = 0 } = to;
    return {
      x: from.x + (to.x - from.x) * share,
      y: fromY + (toY - fromY) * share,
      z: from.z + (to.z - from.z) * share,
    };
  }

  /** @returns direction of travel, smooth also where the line bends */
  headingAt(distance: number): Spot {
    const [from, to] = [this.at(distance - 1), this.at(distance + 1)];
    const [x, z] = [to.x - from.x, to.z - from.z];
    const length = Math.hypot(x, z);
    return { x: x / length, z: z / length };
  }
}
