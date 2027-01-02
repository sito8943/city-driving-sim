import { Beam } from "./types";

/**
 * Lamps of the player's car. They follow the light outside until the driver
 * uses the switch, and again after the next change of that light
 */
export class Headlights {
  /** Off: only the switch turns them on */
  automatic = true;
  private needed = false;
  private on = false;
  private high = false;

  get beam(): Beam {
    if (!this.on) return Beam.Off;
    return this.high ? Beam.High : Beam.Low;
  }

  toggle(): void {
    this.on = !this.on;
    this.high = false;
  }

  /** High beam also turns the lamps on */
  toggleHigh(): void {
    this.high = !(this.on && this.high);
    this.on = true;
  }

  /** @param needed - a careful driver has them on now */
  follow(needed: boolean): void {
    if (needed === this.needed) return;
    this.needed = needed;
    if (!this.automatic) return;
    this.on = needed;
    this.high = false;
  }
}
