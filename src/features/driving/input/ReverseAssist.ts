import {
  GearboxMode,
  type DriverInput,
  type Vehicle,
} from "@/features/driving/sim";

import { STOCK_CONTROLS, type ControlOptions } from "./options";

/**
 * Lets the brake pedal drive backwards in automatic. It takes a new press once
 * stopped, so holding the brake at a light never selects reverse. With R
 * picked on the lever, the pedals keep their real meaning.
 */
export class ReverseAssist {
  options: Readonly<ControlOptions> = STOCK_CONTROLS;
  private swapped = false;
  private lastThrottle = 0;
  private lastBrake = 0;

  /**
   * Call once per frame
   * @param input - pedals as pressed
   * @param vehicle - car, whose lever may be moved
   * @returns pedals as the car should feel them
   */
  apply(input: DriverInput, vehicle: Vehicle): DriverInput {
    const { powertrain, setup, forwardSpeed } = vehicle;
    const { throttle, brake } = input;
    const newThrottle = throttle > 0 && this.lastThrottle === 0;
    const newBrake = brake > 0 && this.lastBrake === 0;
    this.lastThrottle = throttle;
    this.lastBrake = brake;

    const shiftTwice = (direction: 1 | -1) => {
      powertrain.shift(direction, setup.gearbox, forwardSpeed);
      powertrain.shift(direction, setup.gearbox, forwardSpeed);
    };
    const stopped = Math.abs(forwardSpeed) < this.options.reverseBelow;
    const automatic = setup.gearbox === GearboxMode.Automatic;
    if (!automatic || powertrain.gear >= 0) this.swapped = false;

    if (automatic && stopped && powertrain.gear > 0 && newBrake && !throttle) {
      shiftTwice(-1);
      this.swapped = powertrain.gear < 0;
    } else if (this.swapped && stopped && newThrottle && !brake) {
      shiftTwice(1);
      this.swapped = powertrain.gear < 0;
    }
    return this.swapped
      ? { ...input, throttle: brake, brake: throttle }
      : input;
  }
}
