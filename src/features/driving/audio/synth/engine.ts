import { seededRandom } from "@/features/driving/sim";

import { LOOP_LEVEL } from "./constants";
import { level } from "./shape";

const CYLINDERS = 4;

/** No two cylinders are the same: that is what makes an engine growl */
const CYLINDER_STRENGTH = [1, 0.86, 1.1, 0.93];

/** Notes of the exhaust and the block: [Hz, strength, strength at full load, fading (s)] */
const NOTES = [
  [62, 0.9, 1, 0.03],
  [118, 1, 1.1, 0.026],
  [205, 0.6, 0.9, 0.02],
  [390, 0.28, 0.62, 0.013],
  [640, 0.12, 0.4, 0.009],
  [1150, 0.05, 0.24, 0.006],
  [2100, 0.02, 0.13, 0.004],
  [3600, 0.008, 0.06, 0.0025],
] as const;

/** Length of the echo of one firing (s) */
const ECHO = 0.13;

/** Gas that rushes out after each firing (s) */
const RUSH = 0.008;

type EngineSound = {
  rpm: number;
  /** 0 = coasting, 1 = full throttle */
  load: number;
  sampleRate: number;
};

/**
 * Engine running at a fixed speed, one firing after another
 * @param sound - engine speed and throttle
 * @returns about a second that repeats without a seam
 */
export const engineLoop = ({
  rpm,
  load,
  sampleRate,
}: EngineSound): Float32Array<ArrayBuffer> => {
  const random = seededRandom(Math.round(rpm + load * 7));
  // Every cylinder fires once in two turns
  const cycle = 120 / rpm;
  const cycles = Math.max(4, Math.round(1.2 / cycle));
  const samples = new Float32Array(Math.round(cycles * cycle * sampleRate));
  const echo = Float32Array.from(
    { length: Math.round(ECHO * sampleRate) },
    (_, index) => {
      const time = index / sampleRate;
      return NOTES.reduce(
        (total, [hertz, calm, loaded, fading]) =>
          total +
          (calm + (loaded - calm) * load) *
            Math.exp(-time / fading) *
            Math.sin(hertz * time * Math.PI * 2),
        0,
      );
    },
  );
  const rush = Math.round(RUSH * 5 * sampleRate);
  const firings = cycles * CYLINDERS;
  for (let firing = 0; firing < firings; firing += 1) {
    const late = (random() - 0.5) * 0.02;
    const start = Math.round(((firing + late + 1) / firings) * samples.length);
    const strength =
      CYLINDER_STRENGTH[firing % CYLINDERS] *
      (1 + (random() - 0.5) * (load > 0 ? 0.12 : 0.22));
    // The echo of the last firings sounds over the first ones
    for (let index = 0; index < echo.length; index += 1)
      samples[(start + index) % samples.length] += echo[index] * strength;
    for (let index = 0; index < rush; index += 1)
      samples[(start + index) % samples.length] +=
        (random() - 0.5) *
        strength *
        (0.1 + load * 0.4) *
        Math.exp(-index / sampleRate / RUSH);
  }
  return level(samples, LOOP_LEVEL);
};
