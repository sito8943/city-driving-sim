import { HORN } from "./constants";

/** What a driver may honk at now */
type Annoyance = {
  /** Somebody stands in the way for no reason */
  blocked: boolean;
  /** Somebody made it brake hard */
  scared: boolean;
};

/** Horn of another car, and the patience of who drives it */
export class Horn {
  /** Time it still sounds (s) */
  private left = 0;
  /** Time behind somebody who does not go (s) */
  private waited = 0;
  /** Time until it may sound again (s) */
  private rest = 0;

  get on(): boolean {
    return this.left > 0;
  }

  /**
   * @param annoyance - what happens around the car
   * @param patience - of this driver (s)
   * @param seconds - since the last time
   */
  step(
    { blocked, scared }: Annoyance,
    patience: number,
    seconds: number,
  ): void {
    this.left = Math.max(0, this.left - seconds);
    this.rest = Math.max(0, this.rest - seconds);
    this.waited = blocked ? this.waited + seconds : 0;
    if (this.rest > 0) return;
    if (scared) this.sound(HORN.long);
    else if (this.waited > patience) {
      this.sound(HORN.short);
      // Whoever has honked once waits as long again
      this.waited = 0;
    }
  }

  /** Something else happened: nothing of before counts */
  forget(): void {
    this.left = 0;
    this.waited = 0;
    this.rest = 0;
  }

  private sound(seconds: number): void {
    this.left = seconds;
    this.rest = HORN.rest;
  }
}
