import { WOBBLE } from "./constants";
import type { LevelOptions } from "./levels";
import { Turn, type Way } from "./types";

/** Goes out and back without a corner, 0 to 1 and 0 again */
const bump = (share: number): number =>
  share <= 0 || share >= 1 ? 0 : Math.sin(Math.PI * share) ** 2;

/**
 * Nobody drives exactly on a line: the car wanders in its lane, and turns too
 * wide or cuts the corner. It depends on the road driven, never on the time, so
 * a car that stands still does not move sideways
 */
export class HumanError {
  private readonly habits: () => Readonly<LevelOptions>;
  /** Different for each driver */
  private readonly seed: number;
  private turns = 0;
  private bend = { start: 0, length: 0, right: 0 };

  /**
   * @param habits - of its level, read all the time
   * @param seed - 0 to 1
   */
  constructor(habits: () => Readonly<LevelOptions>, seed: number) {
    this.habits = habits;
    this.seed = seed;
  }

  /**
   * Call when the car enters a junction
   * @param way - what it drives there
   * @param driven - road since the car started (m)
   */
  startTurn(way: Way, driven: number): void {
    if (way.turn === Turn.Ahead) return;
    this.turns += 1;
    const luck = (this.seed + this.turns * 0.618034) % 1;
    const isRight = way.turn === Turn.Right;
    // The outside of a right turn is on the left. Kerbs are close to the right
    const side = isRight ? -WOBBLE.nearKerb : 1;
    const wide = this.habits().turnWide * (0.4 + 0.6 * luck);
    this.bend = {
      // Ahead of the front wheels, or the car would jump
      start: driven + WOBBLE.ahead,
      length: way.path.length + WOBBLE.recover,
      right: side * wide,
    };
  }

  /** In another place, on a straight road */
  forget(): void {
    this.bend = { start: 0, length: 0, right: 0 };
  }

  /**
   * @param driven - road since the car started (m)
   * @returns how far to the right of its line the car is there (m)
   */
  right(driven: number): number {
    const { wander } = this.habits();
    const { long, short } = WOBBLE;
    const phase = this.seed * 500;
    const swing =
      0.75 * Math.sin((driven + phase) * ((2 * Math.PI) / long)) +
      0.25 * Math.sin((driven + phase * 3) * ((2 * Math.PI) / short));
    const { start, length, right } = this.bend;
    const turn = length > 0 ? right * bump((driven - start) / length) : 0;
    return wander * swing + turn;
  }
}
