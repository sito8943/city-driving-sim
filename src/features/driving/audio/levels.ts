import { clamp, SurfaceKind, WHEEL_RADIUS } from "@/features/driving/sim";
import type { WheelState } from "@/features/driving/sim";

import { IMPACT, SOUND_SPEED, TRAFFIC_GEARS, TRAFFIC_RPM } from "./constants";
import type { SoundOptions } from "./options";

const rise = (value: number, from: number, to: number) => {
  const share = clamp((value - from) / Math.max(1e-6, to - from), 0, 1);
  return share * share * (3 - 2 * share);
};

/**
 * Volume of each recording of the engine. Two are heard at most, with the same
 * strength together at any speed
 * @param rpm - engine speed
 * @param speeds - engine speeds of the recordings, going up
 */
export const mixSpeeds = (rpm: number, speeds: readonly number[]): number[] => {
  const above = speeds.findIndex((speed) => speed >= rpm);
  if (above === 0) return speeds.map((_, index) => (index === 0 ? 1 : 0));
  if (above < 0)
    return speeds.map((_, index) => (index === speeds.length - 1 ? 1 : 0));
  const low = speeds[above - 1];
  const share = Math.log(rpm / low) / Math.log(speeds[above] / low);
  return speeds.map((_, index) => {
    if (index === above) return Math.sin((share * Math.PI) / 2);
    return index === above - 1 ? Math.cos((share * Math.PI) / 2) : 0;
  });
};

/**
 * @param rpm - engine speed
 * @param throttle - 0 to 1
 * @returns volume of the engine, 0 to 1
 */
export const engineVolume = (rpm: number, throttle: number): number =>
  (0.2 + 0.35 * clamp(rpm / 6500, 0, 1)) * (0.55 + 0.75 * throttle);

/**
 * @param wheels - of the player's car
 * @param speed - of the car (m/s)
 * @param surface - what is under it
 * @returns how much the tires squeal, 0 to 1
 */
export const squeal = (
  wheels: readonly Pick<
    WheelState,
    "grounded" | "slide" | "load" | "angularSpeed"
  >[],
  speed: number,
  surface: SurfaceKind,
  { squealStart, squealFull }: Readonly<SoundOptions>,
): number => {
  if (surface === SurfaceKind.Grass) return 0;
  const total = wheels.reduce((sum, { load }) => sum + load, 0);
  if (total <= 0) return 0;
  return wheels.reduce((sum, { grounded, slide, load, angularSpeed }) => {
    const moving = Math.max(
      Math.abs(speed),
      Math.abs(angularSpeed * WHEEL_RADIUS),
    );
    const share = grounded ? rise(slide, squealStart, squealFull) : 0;
    // One tire alone is already loud
    return sum + Math.sqrt(load / total) * share * rise(moving, 1, 6) * 0.5;
  }, 0);
};

/**
 * It grows little at high speed: noise must not cover the engine on a highway
 * @returns volume of the tires that roll, 0 to 1 on asphalt
 */
export const roadVolume = (speed: number, surface: SurfaceKind): number =>
  clamp(Math.abs(speed) / 35, 0, 1) ** 0.6 *
  (surface === SurfaceKind.Grass ? 2.4 : 1);

/**
 * Water that the tires throw: nothing when walking, loud on a wet highway
 * @param speed - of the car (m/s)
 * @param water - on the road, 0 to 1
 * @returns volume, 0 to 1
 */
export const sprayVolume = (speed: number, water: number): number =>
  water * clamp(Math.abs(speed) / 30, 0, 1) ** 1.2;

/** @returns volume of the wind, 0 to 1 */
export const windVolume = (speed: number): number =>
  clamp(Math.abs(speed) / 45, 0, 1.3) ** 2;

/**
 * @param change - change of speed since the last frame (m/s)
 * @param elapsed - frame time (s)
 * @returns volume of a hit, or 0 when it was only driving
 */
export const impactVolume = (change: number, elapsed: number): number => {
  const sudden = change - IMPACT.normal * elapsed;
  if (sudden < IMPACT.quiet) return 0;
  return clamp(sudden / IMPACT.loud, 0.06, 1);
};

/** @returns engine speed of another car, with its gear changes */
export const trafficRpm = (speed: number): number => {
  const gear =
    TRAFFIC_GEARS.find((perSpeed) => speed * perSpeed < TRAFFIC_RPM.shift) ??
    TRAFFIC_GEARS[TRAFFIC_GEARS.length - 1];
  return Math.max(TRAFFIC_RPM.idle, speed * gear);
};

/**
 * @param distance - to the listener (m)
 * @param farthest - where it goes silent (m)
 */
export const distanceVolume = (distance: number, farthest: number): number =>
  (4 / Math.max(4, distance)) * (1 - rise(distance, farthest * 0.5, farthest));

/** Made to be heard from far away, but not to hurt from close */
export const sirenVolume = (distance: number, farthest: number): number =>
  (0.55 / (1 + distance / 35)) * (1 - rise(distance, farthest * 0.6, farthest));

/** @returns volume of the horn of another car */
export const hornVolume = (distance: number, farthest: number): number =>
  (0.5 / (1 + distance / 18)) * (1 - rise(distance, farthest * 0.5, farthest));

/**
 * @param index - of the car: each one always sounds the same
 * @returns pitch of its horn, compared with the recording
 */
export const hornPitch = (index: number): number =>
  0.84 + 0.38 * ((index * 0.618034) % 1);

/**
 * Pitch of something that moves, as in a siren that passes by
 * @param closing - speed it comes closer at (m/s)
 */
export const doppler = (closing: number): number =>
  SOUND_SPEED / (SOUND_SPEED - clamp(closing, -100, 100));
