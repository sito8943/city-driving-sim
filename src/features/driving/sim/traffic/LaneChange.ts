import type { TurnSignal } from "@/features/driving/sim/turnSignals";

import type { Path, Spot } from "./Path";

/** Smooth line from a lane to the one beside */
export class LaneChange {
  readonly side: TurnSignal;
  private readonly start: number;
  private readonly length: number;
  /** From the new lane back to the old one (m) */
  private readonly back: Spot;

  /**
   * @param from - lane it leaves
   * @param to - lane beside, measured from the same place
   * @param side - of the new lane
   * @param start - where it begins, from the start of the lane (m)
   * @param length - road it takes (m)
   */
  constructor(
    from: Path,
    to: Path,
    side: TurnSignal,
    start: number,
    length: number,
  ) {
    this.side = side;
    this.start = start;
    this.length = length;
    const [old, other] = [from.at(start), to.at(start)];
    this.back = { x: old.x - other.x, z: old.z - other.z };
  }

  get end(): number {
    return this.start + this.length;
  }

  /** @param distance - from the start of the new lane (m) */
  spot(path: Path, distance: number): Spot {
    const share = (distance - this.start) / this.length;
    const done = Math.min(1, Math.max(0, share));
    // Starts and ends without turning the wheel at once
    const left = 1 - done ** 3 * (done * (done * 6 - 15) + 10);
    const { x, z } = path.at(distance);
    return { x: x + this.back.x * left, z: z + this.back.z * left };
  }
}
