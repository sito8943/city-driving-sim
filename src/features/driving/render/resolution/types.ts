/** Pictures per second wanted, and how sharp they may be */
export type ResolutionLimits = {
  targetFps: number;
  minPixelRatio: number;
  maxPixelRatio: number;
};
