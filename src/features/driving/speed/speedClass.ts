/** Names for speeds, up to each one (km/h). The car decides how far it gets */
const CLASSES = [
  { upTo: 20, name: "verySlow" },
  { upTo: 50, name: "slow" },
  { upTo: 90, name: "moderate" },
  { upTo: 120, name: "high" },
  { upTo: 160, name: "veryHigh" },
  { upTo: 200, name: "sporty" },
  { upTo: 300, name: "extreme" },
  { upTo: 400, name: "supercar" },
  { upTo: Infinity, name: "hypercar" },
] as const;

export type SpeedClass = (typeof CLASSES)[number]["name"];

/** @returns class of a speed, as the dashboard shows it (km/h) */
export const speedClassOf = (kmh: number): SpeedClass => {
  const shown = Math.round(Math.abs(kmh));
  return (CLASSES.find(({ upTo }) => shown <= upTo) ?? CLASSES[8]).name;
};
