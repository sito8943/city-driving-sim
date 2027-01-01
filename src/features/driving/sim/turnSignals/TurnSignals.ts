import { STRAIGHT } from "./constants";
import { STOCK_SIGNALS, type SignalOptions } from "./options";
import { TurnSignal, type LitSides, type TurnMotion } from "./types";

/**
 * @param seconds - any clock
 * @param blinkTime - seconds on, and the same off
 * @returns whether blinking lamps are bright at that moment
 */
export const isBright = (seconds: number, blinkTime: number): boolean =>
  Math.floor(seconds / blinkTime) % 2 === 0;

type Lever = Exclude<TurnSignal, "hazard">;

/**
 * Turn signals and hazard lights. They cancel after a turn by how far the car
 * turned: on a keyboard the wheels go straight many times in the same corner.
 */
export class TurnSignals {
  private lever: Lever = TurnSignal.Off;
  private hazard = false;
  private clock = 0;
  /** Turned towards the signal so far (rad) */
  private turned = 0;
  private straight = 0;
  private readonly options: Readonly<SignalOptions>;

  /** @param options - how they blink. Later changes to this object count */
  constructor(options: Readonly<SignalOptions> = STOCK_SIGNALS) {
    this.options = options;
  }

  get active(): TurnSignal {
    return this.hazard ? TurnSignal.Hazard : this.lever;
  }

  get lit(): LitSides {
    const { active } = this;
    const bright = isBright(this.clock, this.options.blinkTime);
    const both = active === TurnSignal.Hazard;
    return {
      left: bright && (both || active === TurnSignal.Left),
      right: bright && (both || active === TurnSignal.Right),
    };
  }

  /**
   * Same side again turns it off
   * @param side - signal to switch. Hazard leaves the lever where it is
   */
  toggle(side: Exclude<TurnSignal, "off">): void {
    const before = this.active;
    if (side === TurnSignal.Hazard) this.hazard = !this.hazard;
    else this.moveLever(this.lever === side ? TurnSignal.Off : side);
    // A lamp answers the switch at once, whatever the blink was doing
    if (this.active !== before) this.clock = 0;
  }

  off(): void {
    this.hazard = false;
    this.moveLever(TurnSignal.Off);
  }

  /**
   * @param seconds - time since the last call
   * @param motion - what the car is doing
   */
  advance(seconds: number, motion: TurnMotion): void {
    if (this.active === TurnSignal.Off) return;
    this.clock += seconds;
    if (this.lever === TurnSignal.Off) return;

    const { yawRate, forwardSpeed, steerAngle } = motion;
    const { turnAngle, straightDistance } = this.options;
    // In reverse the nose goes the other way than the steering wheel
    const towards =
      (this.lever === TurnSignal.Left ? 1 : -1) * Math.sign(forwardSpeed);
    this.turned = Math.max(0, this.turned + yawRate * towards * seconds);
    const isStraight =
      Math.abs(steerAngle) < STRAIGHT.steerAngle &&
      Math.abs(yawRate) < STRAIGHT.yawRate;
    // Distance, not time: waiting half way through a turn is not the end of it
    this.straight = isStraight
      ? this.straight + Math.abs(forwardSpeed) * seconds
      : 0;
    if (this.turned > turnAngle && this.straight > straightDistance)
      this.moveLever(TurnSignal.Off);
  }

  private moveLever(lever: Lever): void {
    this.lever = lever;
    this.turned = 0;
    this.straight = 0;
  }
}
