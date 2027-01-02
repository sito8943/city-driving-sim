import { describe, expect, it } from "vitest";

import { LOOP_LEVEL } from "./constants";
import {
  engineLoop,
  HORN_NOTES,
  hornLoop,
  noiseLoop,
  rainLoop,
  relayClick,
  SIREN_NOTES,
  sirenLoop,
  squealLoop,
  thud,
} from ".";
import { loudness } from "./shape";

const sampleRate = 44100;

/** Strength of one note inside a sound */
const noteIn = (samples: Float32Array, hertz: number) => {
  let [real, imaginary] = [0, 0];
  samples.forEach((sample, index) => {
    const angle = (2 * Math.PI * hertz * index) / sampleRate;
    real += sample * Math.cos(angle);
    imaginary += sample * Math.sin(angle);
  });
  return (2 * Math.hypot(real, imaginary)) / samples.length;
};

const jump = (samples: Float32Array, index: number) =>
  Math.abs(samples[index % samples.length] - samples[index - 1]);

describe("engine", () => {
  it("fires twice per turn, like four cylinders do", () => {
    for (const rpm of [850, 2400, 5800]) {
      const samples = engineLoop({ rpm, load: 1, sampleRate });
      const firing = (rpm / 60) * 2;
      const between = noteIn(samples, firing * 1.37);
      expect(noteIn(samples, firing)).toBeGreaterThan(between * 8);
    }
  });

  it("is sharper under load", () => {
    const high = (load: number) => {
      const samples = engineLoop({ rpm: 3000, load, sampleRate });
      return [20, 24, 30].reduce(
        (total, order) => total + noteIn(samples, order * 100),
        0,
      );
    };
    expect(high(1)).toBeGreaterThan(high(0) * 1.5);
  });
});

it("repeats without a click, always with the same strength", () => {
  for (const samples of [
    engineLoop({ rpm: 850, load: 0, sampleRate }),
    engineLoop({ rpm: 5800, load: 1, sampleRate }),
    noiseLoop(sampleRate),
    rainLoop(sampleRate),
    squealLoop(sampleRate),
    hornLoop(sampleRate),
  ]) {
    let largest = 0;
    for (let index = 1; index < samples.length; index += 1)
      largest = Math.max(largest, jump(samples, index));
    expect(jump(samples, samples.length)).toBeLessThanOrEqual(largest);
    expect(loudness(samples)).toBeCloseTo(LOOP_LEVEL, 3);
  }
});

it("starts and ends hits in silence", () => {
  for (const samples of [relayClick(sampleRate, 2900), thud(sampleRate)]) {
    expect(Math.abs(samples[0])).toBeLessThan(0.02);
    expect(Math.abs(samples[samples.length - 1])).toBeLessThan(0.02);
    expect(samples.every((sample) => Math.abs(sample) < 2)).toBe(true);
  }
});

describe("siren", () => {
  it("changes between two notes, and repeats without a click", () => {
    const samples = sirenLoop(sampleRate);
    const half = samples.length / 2;
    const [high, low] = [samples.slice(0, half), samples.slice(half)];
    const [first, second] = SIREN_NOTES;
    expect(noteIn(high, first)).toBeGreaterThan(noteIn(high, second) * 10);
    expect(noteIn(low, second)).toBeGreaterThan(noteIn(low, first) * 10);
    expect(loudness(samples)).toBeCloseTo(LOOP_LEVEL, 3);
    expect(jump(samples, samples.length)).toBeLessThan(0.02);
  });
});

it("sounds both notes of a horn at once", () => {
  const samples = hornLoop(sampleRate);
  const between = noteIn(samples, 460);
  for (const hertz of HORN_NOTES)
    expect(noteIn(samples, hertz)).toBeGreaterThan(between * 10);
});
