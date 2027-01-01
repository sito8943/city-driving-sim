import { WHEEL_RADIUS } from "@/features/driving/sim/vehicle/constants";
import type { CarOptions } from "@/features/driving/sim/vehicle/options";

import {
  CLUTCH_CAPACITY,
  DRIVELINE_EFFICIENCY,
  ENGAGE_SPEED,
  FIRST,
  NEUTRAL,
  REVERSE,
  STALL_RPM,
} from "./constants";
import { GearboxMode, type DrivelineLoad } from "./types";

const RPM = 30 / Math.PI;

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const lerp = (from: number, to: number, share: number) =>
  from + (to - from) * share;

/**
 * Full-throttle engine torque
 * @param car - its torque curve
 * @param rpm - engine speed
 * @returns torque at the crankshaft (Nm)
 */
export const engineTorque = (
  { torqueRpm, torque }: Pick<CarOptions, "torqueRpm" | "torque">,
  rpm: number,
): number => {
  const next = torqueRpm.findIndex((point) => point > rpm);
  if (next < 0) return torque[torque.length - 1];
  const from = Math.max(0, next - 1);
  const span = torqueRpm[next] - torqueRpm[from];
  const share = span === 0 ? 0 : (rpm - torqueRpm[from]) / span;
  return lerp(torque[from], torque[next], share);
};

/** Friction and pumping losses, felt as engine braking (Nm) */
const engineDrag = (rpm: number) => 10 + 0.0042 * rpm;

/** Engine, automatic clutch and gearbox */
export class Powertrain {
  private readonly car: Readonly<CarOptions>;
  /** Engine speed (rad/s) */
  private engineSpeed: number;
  private gearIndex = NEUTRAL;
  private shiftLeft = 0;
  private cooldown = 0;
  private cut = false;

  /** @param car - engine and gears. Later changes to this object count */
  constructor(car: Readonly<CarOptions>) {
    this.car = car;
    this.engineSpeed = car.idleRpm / RPM;
  }

  get rpm(): number {
    return this.engineSpeed * RPM;
  }

  /** -1 = reverse, 0 = neutral, 1 and up = forward gears */
  get gear(): number {
    return this.gearIndex - NEUTRAL;
  }

  get isShifting(): boolean {
    return this.shiftLeft > 0;
  }

  private get ratio(): number {
    return this.ratioOf(this.gearIndex) * this.car.finalDrive;
  }

  reset(): void {
    this.engineSpeed = this.car.idleRpm / RPM;
    this.gearIndex = FIRST;
    this.shiftLeft = 0;
    this.cooldown = 0;
  }

  /**
   * Moves the lever. In automatic it walks R, N, D; in manual, every gear.
   * @param direction - 1 = up, -1 = down
   * @param mode - gearbox mode
   * @param speed - forward speed (m/s)
   * @returns false when the gearbox refuses the shift
   */
  shift(direction: 1 | -1, mode: GearboxMode, speed: number): boolean {
    let target = this.gearIndex + direction;
    if (mode === GearboxMode.Automatic) {
      if (direction === 1 && this.gearIndex >= FIRST) return false;
      if (direction === -1 && this.gearIndex > FIRST) target = NEUTRAL;
    }
    if (target < REVERSE || target > this.topGear) return false;
    const grinds =
      (target === REVERSE && speed > ENGAGE_SPEED) ||
      (target === FIRST && this.gearIndex === NEUTRAL && speed < -ENGAGE_SPEED);
    const overRevs =
      direction === -1 && this.rpmIn(target, speed) > this.car.limiterRpm;
    if (grinds || (target > NEUTRAL && overRevs)) return false;
    this.engage(target);
    return true;
  }

  /**
   * Shift timers and automatic gear choice, once per physics step
   * @param dt - time step (s)
   * @param mode - gearbox mode
   * @param pedals - throttle and brake, 0 to 1
   * @param speed - forward speed (m/s)
   * @param spinning - true while the driven wheels lose traction
   */
  update(
    dt: number,
    mode: GearboxMode,
    { throttle, brake }: { throttle: number; brake: number },
    speed: number,
    spinning: boolean,
  ): void {
    this.shiftLeft = Math.max(0, this.shiftLeft - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    const canShift =
      mode === GearboxMode.Automatic &&
      this.gearIndex >= FIRST &&
      this.cooldown === 0 &&
      !this.isShifting;
    if (!canShift) return;

    const { car } = this;
    const rpm = this.rpmIn(this.gearIndex, speed);
    const up = lerp(car.shiftUpCalm, car.shiftUpFast, throttle);
    const down = lerp(
      car.shiftDownCalm,
      car.shiftDownFast,
      throttle * throttle,
    );
    if (
      rpm > up &&
      !spinning &&
      brake === 0 &&
      this.gearIndex < this.topGear &&
      this.rpmIn(this.gearIndex + 1, speed) > 1100
    ) {
      this.engage(this.gearIndex + 1);
    } else if (
      rpm < down &&
      this.gearIndex > FIRST &&
      this.rpmIn(this.gearIndex - 1, speed) < up * 0.9
    ) {
      this.engage(this.gearIndex - 1);
    }
  }

  /**
   * Advances the engine and solves the clutch exactly: it finds the torque
   * that locks both sides together, then limits it to what the clutch holds.
   * @param dt - time step (s)
   * @param throttle - 0 to 1, after driver aids
   * @param power - engine torque scale
   * @param load - driven wheels seen from the gearbox
   * @param creep - true when an automatic should crawl at idle
   * @returns torque delivered to the driven axles (Nm)
   */
  step(
    dt: number,
    throttle: number,
    power: number,
    load: DrivelineLoad,
    creep: boolean,
  ): number {
    const { rpm, ratio, car } = this;
    if (rpm > car.limiterRpm) this.cut = true;
    else if (rpm < car.limiterRpm - 150) this.cut = false;

    const idle = Math.min(0.5, Math.max(0, (car.idleRpm - rpm) / 250));
    const open = this.cut ? 0 : Math.max(clamp01(throttle), idle);
    const drag = engineDrag(rpm);
    const torque = open * (engineTorque(car, rpm) * power + drag) - drag;

    const inputSpeed = load.wheelSpeed * ratio;
    const capacity = this.clutchCapacity(inputSpeed * RPM, throttle, creep);
    let clutch = 0;
    if (capacity > 0) {
      const inverseInput = ratio * ratio * load.inverseInertia;
      const engineAcceleration = torque / car.engineInertia;
      const inputAcceleration = ratio * load.wheelTorque * load.inverseInertia;
      const lock =
        ((this.engineSpeed - inputSpeed) / dt +
          engineAcceleration -
          inputAcceleration) /
        (1 / car.engineInertia + inverseInput);
      clutch = Math.max(-capacity, Math.min(capacity, lock));
    }
    this.engineSpeed = Math.max(
      STALL_RPM / RPM,
      this.engineSpeed + ((torque - clutch) / car.engineInertia) * dt,
    );
    return clutch * ratio * DRIVELINE_EFFICIENCY;
  }

  private rpmIn(gearIndex: number, speed: number): number {
    const { finalDrive } = this.car;
    return (speed / WHEEL_RADIUS) * this.ratioOf(gearIndex) * finalDrive * RPM;
  }

  private get topGear(): number {
    return FIRST + this.car.gears.length - 1;
  }

  /** Engine turns per turn of the gearbox. Reverse goes the other way */
  private ratioOf(gearIndex: number): number {
    if (gearIndex === REVERSE) return -this.car.reverseGear;
    return gearIndex === NEUTRAL ? 0 : this.car.gears[gearIndex - FIRST];
  }

  private engage(gearIndex: number): void {
    this.gearIndex = gearIndex;
    this.shiftLeft = this.car.shiftTime;
    this.cooldown = this.car.shiftCooldown;
  }

  /** Automatic clutch: opens to shift and near idle, bites as revs rise */
  private clutchCapacity(
    inputRpm: number,
    throttle: number,
    creep: boolean,
  ): number {
    if (this.gearIndex === NEUTRAL || this.isShifting) return 0;
    const rolling = clamp01((inputRpm - 950) / 350);
    const launching = throttle > 0.02 ? clamp01((this.rpm - 1000) / 1400) : 0;
    const bite = Math.max(rolling, launching);
    return Math.max(CLUTCH_CAPACITY * bite, creep ? this.car.creepTorque : 0);
  }
}
