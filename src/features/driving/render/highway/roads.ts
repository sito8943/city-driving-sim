import {
  BoxGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  type Material,
} from "three";

import {
  BRIDGE,
  EAST,
  EDGE,
  LANE_WIDTH,
  shiftSpan,
  sideLine,
  type Highway,
  type Section,
  type Span,
} from "@/features/driving/sim";

import { speckledTexture } from "../scene/textures";
import { Regions } from "./Regions";

/** Meters covered by one repeat of the asphalt */
const TILE = 6;
const LINE = 0.15;
/** Between slip lanes and the road (m) */
const WIDE_LINE = 0.3;
const PAINT_HEIGHT = 0.014;

type Point = { x: number; y: number; z: number };

/** Drawn on top of what lies at the same height, from any distance */
const above = <M extends Material>(material: M, layer: number): M => {
  material.polygonOffset = true;
  material.polygonOffsetFactor = -layer;
  material.polygonOffsetUnits = -layer * 2;
  return material;
};

const raise = ({ x, y, z }: Point, by: number) => [x, y + by, z] as const;

/** Flat band between two lines with the same number of points */
const band = (
  regions: Regions,
  left: readonly Point[],
  right: readonly Point[],
  height: number,
): void => {
  let along = 0;
  for (let index = 0; index + 1 < left.length; index += 1) {
    const [a, b] = [left[index], right[index]];
    const [c, d] = [right[index + 1], left[index + 1]];
    const length = Math.hypot(d.x - a.x, d.z - a.z) / TILE;
    regions
      .at(a.x, a.z)
      .add(
        [
          raise(a, height),
          raise(b, height),
          raise(c, height),
          raise(d, height),
        ],
        Math.hypot(b.x - a.x, b.z - a.z) / TILE,
        length,
        along % 1,
      );
    along += length;
  }
};

const middle = (a: Span, b: Span): Span => [
  (a[0] + b[0]) / 2,
  (a[1] + b[1]) / 2,
];

const solidLine = (paint: Regions, { stations }: Section, offset: Span): void =>
  band(
    paint,
    sideLine(stations, shiftSpan(offset, -LINE / 2)),
    sideLine(stations, shiftSpan(offset, LINE / 2)),
    PAINT_HEIGHT,
  );

const brokenLine = (
  paint: Regions,
  { stations }: Section,
  offset: Span,
  width: number,
  { on, off }: { on: number; off: number },
): void => {
  const lines = [-width / 2, width / 2].map((by) =>
    sideLine(stations, shiftSpan(offset, by)),
  );
  const [first] = lines;
  const length = first
    .slice(1)
    .reduce(
      (total, { x, z }, index) =>
        total + Math.hypot(x - first[index].x, z - first[index].z),
      0,
    );
  const pointAt = (line: readonly Point[], distance: number): Point => {
    const place = (distance / length) * (line.length - 1);
    const index = Math.min(line.length - 2, Math.floor(place));
    const [from, to] = [line[index], line[index + 1]];
    const mix = (a: number, b: number) => a + (b - a) * (place - index);
    return {
      x: mix(from.x, to.x),
      y: mix(from.y, to.y),
      z: mix(from.z, to.z),
    };
  };
  // Whole repeats, so lines go on evenly in the next stretch
  const repeats = Math.max(1, Math.round(length / (on + off)));
  const step = length / repeats;
  for (let repeat = 0; repeat < repeats; repeat += 1) {
    const start = repeat * step + off / 2;
    const ends = [start, Math.min(length, start + on)];
    band(
      paint,
      ends.map((distance) => pointAt(lines[0], distance)),
      ends.map((distance) => pointAt(lines[1], distance)),
      PAINT_HEIGHT,
    );
  }
};

const paintSection = (paint: Regions, section: Section): void => {
  const { lanes, left } = section;
  const edge = LANE_WIDTH / 2 + LINE / 2;
  const first = lanes[0].offset;
  // Where a lane ends, the line follows the edge of the road
  solidLine(paint, section, [
    Math.max(first[0] - edge, left[0] + 0.2),
    Math.max(first[1] - edge, left[1] + 0.2),
  ]);
  lanes.slice(1).forEach(({ offset, slip }, index) => {
    const between = middle(lanes[index].offset, offset);
    if (slip) brokenLine(paint, section, between, WIDE_LINE, { on: 1, off: 1 });
    else brokenLine(paint, section, between, LINE, { on: 5, off: 7 });
  });
  const last = lanes[lanes.length - 1].offset;
  if (!section.id.endsWith("gate"))
    solidLine(paint, section, shiftSpan(last, edge));
};

/** What carries the road over the ring */
const createBridge = ({ deck }: Highway): Mesh[] => {
  const concrete = new Regions();
  const half = EDGE.bridge + 0.6;
  deck.slice(1).forEach((to, index) => {
    const from = deck[index];
    const faces = concrete.at(from.x, 0);
    const open = from.x >= EAST.top && to.x <= EAST.descent;
    const [below, next] = open ? [from.bottom, to.bottom] : [0, 0];
    const length = (to.x - from.x) / 3;
    faces.add(
      [
        [from.x, below - 0.1, half],
        [to.x, next - 0.1, half],
        [to.x, to.top, half],
        [from.x, from.top, half],
      ],
      length,
      from.top / 3,
    );
    faces.add(
      [
        [to.x, next - 0.1, -half],
        [from.x, below - 0.1, -half],
        [from.x, from.top, -half],
        [to.x, to.top, -half],
      ],
      length,
      from.top / 3,
    );
    faces.add(
      [
        [from.x, from.top, half],
        [to.x, to.top, half],
        [to.x, to.top, -half],
        [from.x, from.top, -half],
      ],
      length,
      half,
    );
    if (open)
      faces.add(
        [
          [from.x, below, -half],
          [to.x, next, -half],
          [to.x, next, half],
          [from.x, below, half],
        ],
        length,
        half,
      );
  });
  const end = BRIDGE.height;
  const wall = concrete.at(EAST.top, 0);
  wall.add(
    [
      [EAST.top, 0, half],
      [EAST.top, 0, -half],
      [EAST.top, end, -half],
      [EAST.top, end, half],
    ],
    half,
    2,
  );
  wall.add(
    [
      [EAST.descent, 0, -half],
      [EAST.descent, 0, half],
      [EAST.descent, end, half],
      [EAST.descent, end, -half],
    ],
    half,
    2,
  );
  const material = new MeshStandardMaterial({
    map: speckledTexture([158, 156, 150], 12),
    roughness: 0.95,
  });
  // They stand in the wall between both directions of the ring
  const pillars = [-7, 0, 7].map((z) => {
    const height = end - BRIDGE.thickness;
    const pillar = new Mesh(new BoxGeometry(0.6, height, 1.6), material);
    const x = (EAST.top + EAST.descent) / 2;
    pillar.position.set(Math.sqrt(x * x - z * z), height / 2, z);
    pillar.castShadow = true;
    return pillar;
  });
  return [...concrete.build(material, true), ...pillars];
};

/** Asphalt and markings of every stretch, and the bridge */
export const createRoads = (highway: Highway): Group => {
  const [main, ramps, paint] = [new Regions(), new Regions(), new Regions()];
  for (const section of highway.sections) {
    const { stations, left, right, ramp } = section;
    band(
      ramp ? ramps : main,
      sideLine(stations, left),
      sideLine(stations, right),
      0,
    );
    paintSection(paint, section);
  }
  const map = speckledTexture([66, 68, 72], 10);
  const asphalt = (layer: number) =>
    above(new MeshStandardMaterial({ map, roughness: 0.93 }), layer);
  const white = new MeshStandardMaterial({ color: 0xe6e6e2, roughness: 0.7 });
  const group = new Group();
  group.add(
    ...createBridge(highway),
    ...main.build(asphalt(1)),
    ...ramps.build(asphalt(2)),
    ...paint.build(above(white, 4)),
  );
  return group;
};
