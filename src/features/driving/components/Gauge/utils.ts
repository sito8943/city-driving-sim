import { RADIUS, SWEEP } from "./constants";

/**
 * Point on the dial
 * @param angle - degrees from the start of the dial
 * @param radius - distance from the center
 * @returns [x, y] in the 200 x 200 view box
 */
export const polar = (angle: number, radius: number): [number, number] => {
  const radians = ((angle - 90 - SWEEP / 2) * Math.PI) / 180;
  return [100 + radius * Math.cos(radians), 100 + radius * Math.sin(radians)];
};

/**
 * Arc between two shares of the dial
 * @param from - start, 0 to 1
 * @param to - end, 0 to 1
 * @returns SVG path
 */
export const arcPath = (from: number, to: number): string => {
  const [x1, y1] = polar(from * SWEEP, RADIUS);
  const [x2, y2] = polar(to * SWEEP, RADIUS);
  const large = (to - from) * SWEEP > 180 ? 1 : 0;
  return `M ${x1} ${y1} A ${RADIUS} ${RADIUS} 0 ${large} 1 ${x2} ${y2}`;
};

/**
 * @param gear - -1 = reverse, 0 = neutral
 * @returns what the dashboard shows
 */
export const gearLabel = (gear: number): string => {
  if (gear < 0) return "R";
  return gear === 0 ? "N" : String(gear);
};
