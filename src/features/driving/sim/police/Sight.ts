import type { Area } from "@/features/driving/sim/city";
import type { RoadUser, Spot } from "@/features/driving/sim/traffic";

/** Side windows: what is more to the side than this is behind (cosine) */
const AHEAD = 0.2;

/** Roads farther apart in height than this hide each other (m) */
const LEVEL = 4;

/** @returns whether a straight line goes through an area */
const isCut = (a: Spot, b: Spot, { minX, maxX, minZ, maxZ }: Area): boolean => {
  let [from, to] = [0, 1];
  for (const [start, end, min, max] of [
    [a.x, b.x, minX, maxX],
    [a.z, b.z, minZ, maxZ],
  ]) {
    const way = end - start;
    if (Math.abs(way) < 1e-9) {
      if (start < min || start > max) return false;
      continue;
    }
    const [one, other] = [(min - start) / way, (max - start) / way];
    from = Math.max(from, Math.min(one, other));
    to = Math.min(to, Math.max(one, other));
  }
  return from < to;
};

/** What somebody in a car can see. Houses are in the way */
export class Sight {
  private readonly walls: readonly Area[];

  constructor(walls: readonly Area[]) {
    this.walls = walls;
  }

  /**
   * @param from - car of who looks
   * @param to - who may be seen
   * @param ahead - how far they see in front (m)
   * @param behind - and in the mirrors (m)
   */
  sees(from: RoadUser, to: RoadUser, ahead: number, behind = ahead): boolean {
    const [x, z] = [to.x - from.x, to.z - from.z];
    const distance = Math.hypot(x, z);
    if (distance > Math.max(ahead, behind)) return false;
    if (Math.abs(to.y - from.y) > LEVEL) return false;
    const front = x * from.heading.x + z * from.heading.z > distance * AHEAD;
    if (distance > (front ? ahead : behind)) return false;
    return !this.walls.some((wall) => isCut(from, to, wall));
  }
}
