export type Spot = { x: number; z: number };

/** Line on the ground, measured in meters from its start */
export class Path {
  readonly length: number;
  /** One point per meter, to compare with other paths */
  readonly samples: readonly Spot[];
  private readonly points: readonly Spot[];
  private readonly distances: readonly number[];

  constructor(points: readonly Spot[]) {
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
  at(distance: number): Spot {
    const { points, distances } = this;
    let index = 1;
    while (index < points.length - 1 && distances[index] < distance) index += 1;
    const [from, to] = [points[index - 1], points[index]];
    const share =
      (distance - distances[index - 1]) /
      (distances[index] - distances[index - 1]);
    return {
      x: from.x + (to.x - from.x) * share,
      z: from.z + (to.z - from.z) * share,
    };
  }
}
