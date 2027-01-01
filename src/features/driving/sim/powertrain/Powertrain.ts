import {
  CLUTCH_CAPACITY,
  CREEP_TORQUE,
  DRIVELINE_EFFICIENCY,
  ENGAGE_SPEED,
  ENGINE_INERTIA,
  FINAL_DRIVE,
  FIRST,
  GEAR_RATIOS,
  IDLE_RPM,
  LIMITER_RPM,
  NEUTRAL,
  REVERSE,
  SHIFT_COOLDOWN,
  SHIFT_TIME,
  STALL_RPM,
  TORQUE_CURVE,
} from "./constants";
import { GearboxMode, type DrivelineLoad } from "./types";
import { WHEEL_RADIUS } from "@/features/driving/sim/vehicle/constants";

const RPM = 30 / Math.PI;

const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const lerp = (from: number, to: number, share: number) =>
  from + (to - from) * share;

/**
 * Full-throttle engine torque
 * @param rpm - engine speed
 * @returns torque at the crankshaft (Nm)
 */
export const engineTorque = (rpm: number): number => {
  const last = TORQUE_CURVE[TORQUE_CURVE.length - 1];
  if (rpm >= last[0]) return last[1];
  const next = TORQUE_CURVE.findIndex(([point]) => point > rpm);
  const [fromRpm, fromTorque] = TORQUE_CURVE[Math.max(0, next - 1)];
  const [toRpm, toTorque] = TORQUE_CURVE[next];
  const share = toRpm === fromRpm ? 0 : (rpm - fromRpm) / (toRpm - fromRpm);
  return lerp(fromTorque, toTorque, share);
};

/** Friction and pumping losses, felt as engine braking (Nm) */
const engineDrag = (rpm: number) => 10 + 0.0042 * rpm;

/** Engine, automatic clutch and gearbox */
export class Powertrain {
  /** Engine speed (rad/s) */
  private engineSpeed = IDLE_RPM / RPM;
  private gearIndex = NEUTRAL;
  private shiftLeft = 0;
  private cooldown = 0;
  private cut = false;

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
    return GEAR_RATIOS[this.gearIndex] * FINAL_DRIVE;
  }

  reset(): void {
    this.engineSpeed = IDLE_RPM / RPM;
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
    if (target < REVERSE || target >= GEAR_RATIOS.length) return false;
    const grinds =
      (target === REVERSE && speed > ENGAGE_SPEED) ||
      (target === FIRST && this.gearIndex === NEUTRAL && speed < -ENGAGE_SPEED);
    const overRevs =
      direction === -1 && this.rpmIn(target, speed) > LIMITER_RPM;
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

    const rpm = this.rpmIn(this.gearIndex, speed);
    const up = lerp(2300, 6250, throttle);
    const down = lerp(1250, 3700, throttle * throttle);
    if (
      rpm > up &&
      !spinning &&
      brake === 0 &&
      this.gearIndex < GEAR_RATIOS.length - 1 &&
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
    const { rpm, ratio } = this;
    if (rpm > LIMITER_RPM) this.cut = true;
    else if (rpm < LIMITER_RPM - 150) this.cut = false;

    const idle = Math.min(0.5, Math.max(0, (IDLE_RPM - rpm) / 250));
    const open = this.cut ? 0 : Math.max(clamp01(throttle), idle);
    const drag = engineDrag(rpm);
    const torque = open * (engineTorque(rpm) * power + drag) - drag;

    const inputSpeed = load.wheelSpeed * ratio;
    const capacity = this.clutchCapacity(inputSpeed * RPM, throttle, creep);
    let clutch = 0;
    if (capacity > 0) {
      const inverseInput = ratio * ratio * load.inverseInertia;
      const engineAcceleration = torque / ENGINE_INERTIA;
      const inputAcceleration = ratio * load.wheelTorque * load.inverseInertia;
      const lock =
        ((this.engineSpeed - inputSpeed) / dt +
          engineAcceleration -
          inputAcceleration) /
        (1 / ENGINE_INERTIA + inverseInput);
      clutch = Math.max(-capacity, Math.min(capacity, lock));
    }
    this.engineSpeed = Math.max(
      STALL_RPM / RPM,
      this.engineSpeed + ((torque - clutch) / ENGINE_INERTIA) * dt,
    );
    return clutch * ratio * DRIVELINE_EFFICIENCY;
  }

  private rpmIn(gearIndex: number, speed: number): number {
    return (speed / WHEEL_RADIUS) * GEAR_RATIOS[gearIndex] * FINAL_DRIVE * RPM;
  }

  private engage(gearIndex: number): void {
    this.gearIndex = gearIndex;
    this.shiftLeft = SHIFT_TIME;
    this.cooldown = SHIFT_COOLDOWN;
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
    return Math.max(CLUTCH_CAPACITY * bite, creep ? CREEP_TORQUE : 0);
  }
}
