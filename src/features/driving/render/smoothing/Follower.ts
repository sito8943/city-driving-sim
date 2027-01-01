/** Goes after a value without starting or stopping at once, like a hand does */
export class Follower {
  value = 0;
  private speed = 0;
  private readonly quickness: number;

  /** @param quickness - how tightly it follows (1/s) */
  constructor(quickness: number) {
    this.quickness = quickness;
  }

  /**
   * @param target - value to go to
   * @param elapsed - time since the last frame (s)
   * @returns value for this frame. It never goes past a target that stays
   */
  follow(target: number, elapsed: number): number {
    // A spring that does not swing, solved exactly: any frame rate is fine
    const { quickness } = this;
    const fade = Math.exp(-quickness * elapsed);
    const gap = this.value - target;
    const push = (this.speed + quickness * gap) * elapsed;
    this.value = target + (gap + push) * fade;
    this.speed = (this.speed - quickness * push) * fade;
    return this.value;
  }
}
