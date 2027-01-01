import { BRIDGE, EAST, STEP } from "./constants";
import type { Span, Station } from "./types";

const RADIANS = Math.PI / 180;

const smooth = (share: number) => {
  const inside = Math.min(1, Math.max(0, share));
  return inside * inside * (3 - 2 * inside);
};

/** @returns value of a span at a share of its section */
export const spanAt = ([start, end]: Span, share: number): number =>
  start + (end - start) * smooth(share);

/** The same line, more to the right (m) */
export const shiftSpan = ([start, end]: Span, by: number): Span => [
  start + by,
  end + by,
];

/** Height of the road to the east, which crosses over the ring */
export const bridgeHeight = (x: number): number =>
  BRIDGE.height *
  (smooth((x - EAST.rise) / (EAST.top - EAST.rise)) -
    smooth((x - EAST.descent) / (EAST.ground - EAST.descent)));

/** Away from the city, along +X */
export const straight = (
  from: number,
  to: number,
  height: (x: number) => number = () => 0,
): Station[] => {
  const steps = Math.max(1, Math.round((to - from) / STEP));
  return Array.from({ length: steps + 1 }, (_, step) => {
    const x = from + ((to - from) * step) / steps;
    return { x, y: height(x), z: 0, heading: { x: 1, z: 0 } };
  });
};

/**
 * Part of a circle around the city
 * @param radius - of the circle (m)
 * @param from - angle from +X towards +Z (degrees)
 * @param to - where it ends. Lower than `from` to go the other way
 */
export const arc = (radius: number, from: number, to: number): Station[] => {
  const way = Math.sign(to - from);
  const length = Math.abs(to - from) * RADIANS * radius;
  const steps = Math.ceil(length / STEP);
  return Array.from({ length: steps + 1 }, (_, step) => {
    const angle = (from + ((to - from) * step) / steps) * RADIANS;
    const [x, z] = [Math.cos(angle), Math.sin(angle)];
    return {
      x: x * radius,
      y: 0,
      z: z * radius,
      heading: { x: -z * way, z: x * way },
    };
  });
};

/** Point to pass through: `angle` is the heading, from +X towards +Z (degrees) */
type Knot = readonly [x: number, z: number, angle: number];

/** Smooth road through some points */
export const curve = (...knots: readonly Knot[]): Station[] => {
  const stations: Station[] = [];
  knots.slice(1).forEach(([x1, z1, a1], index) => {
    const [x0, z0, a0] = knots[index];
    const [from, to] = [a0 * RADIANS, a1 * RADIANS];
    // A quarter of a circle comes out round with this
    const reach = Math.hypot(x1 - x0, z1 - z0) * 0.39;
    const [bx, bz] = [x0 + Math.cos(from) * reach, z0 + Math.sin(from) * reach];
    const [cx, cz] = [x1 - Math.cos(to) * reach, z1 - Math.sin(to) * reach];
    const steps = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / STEP);
    for (let step = index === 0 ? 0 : 1; step <= steps; step += 1) {
      const t = step / steps;
      const s = 1 - t;
      const mix = (a: number, b: number, c: number, d: number) =>
        s ** 3 * a + 3 * s * s * t * b + 3 * s * t * t * c + t ** 3 * d;
      const slope = (a: number, b: number, c: number, d: number) =>
        s * s * (b - a) + 2 * s * t * (c - b) + t * t * (d - c);
      const [dx, dz] = [slope(x0, bx, cx, x1), slope(z0, bz, cz, z1)];
      const length = Math.hypot(dx, dz);
      stations.push({
        x: mix(x0, bx, cx, x1),
        y: 0,
        z: mix(z0, bz, cz, z1),
        heading: { x: dx / length, z: dz / length },
      });
    }
  });
  return stations;
};

/** The same road on the other side and the other way: in instead of out */
export const mirror = (stations: readonly Station[]): Station[] =>
  stations
    .map(({ x, y, z, heading }) => ({
      x,
      y,
      z: -z,
      heading: { x: -heading.x, z: heading.z },
    }))
    .toReversed();

/** @param quarter - quarters of a turn, from +X towards +Z */
export const rotate = (
  stations: readonly Station[],
  quarter: number,
): Station[] => {
  const [cos, sin] = [
    [1, 0],
    [0, 1],
    [-1, 0],
    [0, -1],
  ][quarter];
  const turn = (x: number, z: number) => ({
    x: x * cos - z * sin,
    z: x * sin + z * cos,
  });
  return stations.map(({ x, y, z, heading }) => ({
    ...turn(x, z),
    y,
    heading: turn(heading.x, heading.z),
  }));
};

/** @returns point to the right of a station */
export const beside = (
  { x, y, z, heading }: Station,
  right: number,
): { x: number; y: number; z: number } => ({
  x: x - heading.z * right,
  y,
  z: z + heading.x * right,
});

/** A line of a section: its lanes, its edges or its paint */
export const sideLine = (
  stations: readonly Station[],
  offset: Span,
): Array<{ x: number; y: number; z: number }> =>
  stations.map((station, index) =>
    beside(station, spanAt(offset, index / (stations.length - 1))),
  );
