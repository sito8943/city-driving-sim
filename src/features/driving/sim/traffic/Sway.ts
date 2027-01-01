import type { TrafficOptions } from "./options";

const GRAVITY = 9.81;
const RADIANS = Math.PI / 180;

/** Spring that moves toward a target and swings a little around it */
class Spring {
  value = 0;
  private speed = 0;

  step(target: number, hertz: number, damping: number, seconds: number): void {
    const rate = hertz * Math.PI * 2;
    this.speed +=
      (rate ** 2 * (target - this.value) - 2 * damping * rate * this.speed) *
      seconds;
    this.value += this.speed * seconds;
  }

  rest(): void {
    this.value = 0;
    this.speed = 0;
  }
}

/** How the body of a car moves on its suspension. Its wheels stay on the road */
export class Sway {
  private readonly nose = new Spring();
  private readonly side = new Spring();

  /** Positive = nose down (rad) */
  get pitch(): number {
    return this.nose.value;
  }

  /** Positive = leans to the right, as in a turn to the left (rad) */
  get roll(): number {
    return this.side.value;
  }

  /**
   * @param options - how soft the suspension is
   * @param forward - acceleration of the car (m/s2)
   * @param left - acceleration to the left, in turns (m/s2)
   * @param seconds - step length
   */
  step(
    { dive, lean, bounce, bounceDamping }: Readonly<TrafficOptions>,
    forward: number,
    left: number,
    seconds: number,
  ): void {
    const pitch = ((-forward * dive) / GRAVITY) * RADIANS;
    const roll = ((left * lean) / GRAVITY) * RADIANS;
    this.nose.step(pitch, bounce, bounceDamping, seconds);
    this.side.step(roll, bounce, bounceDamping, seconds);
  }

  rest(): void {
    this.nose.rest();
    this.side.rest();
  }
}
