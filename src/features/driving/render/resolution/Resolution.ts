import type { ResolutionLimits } from "./types";

/** Change of the pixel ratio in one go */
const STEP = 0.25;

/** Time that one measurement takes (s) */
const WINDOW = 1;

/** Slower than this share of the target is too slow */
const SLOW = 0.9;

/** At this share of the target there may be speed to spare */
const FAST = 0.97;

/** Fewer pixels must help at least this much, or they are not the problem */
const WORTH_IT = 1.04;

/** The first seconds are slow for everybody: shaders are still compiling */
const WARM_UP = 3;

/** Wait before trying a sharper picture again, doubled when it fails (s) */
const PATIENCE = { first: 5, last: 80 };

/** Wait after fewer pixels did not help: something else is slow (s) */
const HOLD = 30;

/** Longer frames are a hidden page or a hiccup, not a slow device (s) */
const HICCUP = 0.25;

/**
 * Chooses how many pixels to draw. It gives up sharpness to keep the picture
 * smooth, and takes it back when there is speed to spare.
 */
export class Resolution {
  /** Device pixels per CSS pixel to draw with */
  ratio: number;
  private readonly density: number;
  private limits: ResolutionLimits;
  private clock = 0;
  private window = { time: 0, frames: 0 };
  /** No fewer pixels before this time, and no more before the other (s) */
  private lowerAfter = WARM_UP;
  private raiseAfter = WARM_UP;
  private patience = PATIENCE.first;
  /** Last change, until a measurement tells whether it was a good idea */
  private trial: { from: number; fps: number } | undefined;

  /**
   * @param limits - speed and sharpness wanted
   * @param density - device pixels per CSS pixel of the screen
   */
  constructor(limits: ResolutionLimits, density: number) {
    this.limits = limits;
    this.density = density;
    this.ratio = this.sharpest;
  }

  /** New limits: starts again from the sharpest picture they allow */
  configure(limits: ResolutionLimits): void {
    this.limits = limits;
    this.ratio = this.sharpest;
    this.patience = PATIENCE.first;
    this.lowerAfter = this.clock;
    this.raiseAfter = this.clock;
    this.trial = undefined;
    this.window = { time: 0, frames: 0 };
  }

  /**
   * Call once per frame
   * @param elapsed - time since the last frame (s)
   * @returns whether the ratio has changed
   */
  measure(elapsed: number): boolean {
    if (elapsed <= 0 || elapsed > HICCUP) return false;
    const { window, ratio } = this;
    this.clock += elapsed;
    window.time += elapsed;
    window.frames += 1;
    if (window.time < WINDOW) return false;
    this.window = { time: 0, frames: 0 };
    this.decide(window.frames / window.time);
    return this.ratio !== ratio;
  }

  private get sharpest(): number {
    const { minPixelRatio, maxPixelRatio } = this.limits;
    return Math.max(minPixelRatio, Math.min(maxPixelRatio, this.density));
  }

  private decide(fps: number): void {
    const { targetFps } = this.limits;
    const { trial, clock } = this;
    this.trial = undefined;
    if (fps >= targetFps * SLOW) {
      const canRaise = fps >= targetFps * FAST && clock >= this.raiseAfter;
      if (canRaise) this.change(STEP, fps);
      return;
    }
    this.raiseAfter = clock + this.patience;
    if (trial && this.ratio > trial.from) {
      // Too sharp for this device: back, and a longer wait next time
      this.ratio = trial.from;
      this.patience = Math.min(PATIENCE.last, this.patience * 2);
      this.raiseAfter = clock + this.patience;
    } else if (trial && fps < trial.fps * WORTH_IT) {
      // The pixels are not what is slow: no reason for a worse picture
      this.ratio = trial.from;
      this.lowerAfter = clock + HOLD;
    } else if (clock >= this.lowerAfter) this.change(-STEP, fps);
  }

  private change(step: number, fps: number): void {
    const from = this.ratio;
    const { minPixelRatio } = this.limits;
    this.ratio = Math.min(this.sharpest, Math.max(minPixelRatio, from + step));
    if (this.ratio !== from) this.trial = { from, fps };
  }
}
