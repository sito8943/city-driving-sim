import type { TurnSignal } from "@/features/driving/sim/turnSignals";

/** Smooth way from a lane to the one beside, also along a bend */
export class LaneChange {
  readonly side: TurnSignal;
  private start: number;
  private readonly length: number;
  /** From the new lane back to the old one, to the right (m) */
  private readonly back: number;

  /**
   * @param side - of the new lane
   * @param back - from the new lane to the old one, to the right (m)
   * @param start - where it begins, from the start of the new lane (m)
   * @param length - road it takes (m)
   */
  constructor(side: TurnSignal, back: number, start: number, length: number) {
    this.side = side;
    this.back = back;
    this.start = start;
    this.length = length;
  }

  get end(): number {
    return this.start + this.length;
  }

  /** The lane goes on in another one, measured from its own start */
  carryOver(length: number): void {
    this.start -= length;
  }

  /**
   * @param distance - from the start of the new lane (m)
   * @returns how far to the right of it the car still is (m)
   */
  right(distance: number): number {
    const share = (distance - this.start) / this.length;
    const done = Math.min(1, Math.max(0, share));
    // Starts and ends without turning the wheel at once
    return this.back * (1 - done ** 3 * (done * (done * 6 - 15) + 10));
  }
}
