import {
  EAST,
  EDGE,
  GATE,
  LANES,
  LIMITS,
  RING_RADIUS,
  SLIPS,
} from "./constants";
import { arc, bridgeHeight, curve, mirror, rotate, straight } from "./geometry";
import type { Gate, Section, Span, Station } from "./types";

type Plan = {
  id: string;
  stations: readonly Station[];
  lanes: readonly Span[];
  kmh: number;
  left?: Span;
  right?: Span;
  ramp?: boolean;
  median?: boolean;
};

/** From a lane of a section to a lane of another */
type Link = readonly [from: string, lane: number, to: string, lane: number];

/** Roads and how they are joined, before they become sections */
type Draft = { plans: Plan[]; links: Link[] };

const still = (offset: number): Span => [offset, offset];
const MAIN = [still(LANES.left), still(LANES.right)];
const WITH_SLIP = [...MAIN, still(LANES.slip)];

/** Edges of a stretch where only the right lane goes on, in a ramp */
const TO_ONE_LANE: { left: Span; right: Span } = {
  left: [EDGE.left, LANES.right + EDGE.ramp[0]],
  right: [EDGE.right, LANES.right + EDGE.ramp[1]],
};

/** East, south, west and north, as the quarter of a turn from +X */
const SIDES = [0, 1, 2, 3];

/** Both lanes of a road go on in the next stretch */
const chain = (ids: readonly string[]): Link[] =>
  ids
    .slice(1)
    .flatMap((id, index): Link[] =>
      [0, 1].map((lane) => [ids[index], lane, id, lane] as const),
    );

const ringPoint = (radius: number, degrees: number) => {
  const angle = (degrees * Math.PI) / 180;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius] as const;
};

/**
 * Road from a gate of the city to the ring, towards +X
 * @param edge - where the city ends (m)
 * @param share - middle of both lanes of the avenue (m)
 */
const createWayOut = (edge: number, [inner, outer]: Span): Draft => {
  const widen = edge + GATE.start;
  const slip = widen + GATE.widen;
  const gore = slip + GATE.slip;
  const half = inner + outer;
  const entry = ringPoint(RING_RADIUS - LANES.slip, SLIPS.near);
  return {
    plans: [
      {
        id: "gate",
        stations: straight(edge, widen),
        lanes: [still(inner), still(outer)],
        left: still(0),
        right: still(half),
        kmh: LIMITS.avenue,
      },
      {
        id: "widen",
        stations: straight(widen, slip),
        lanes: [
          [inner, LANES.left],
          [outer, LANES.right],
        ],
        left: [0, EDGE.left],
        right: [half, EDGE.right],
        kmh: LIMITS.approach,
      },
      {
        id: "slip",
        stations: straight(slip, gore),
        // Only the east goes on. Elsewhere the right lane is the ramp
        lanes: MAIN,
        ...TO_ONE_LANE,
        kmh: LIMITS.approach,
        median: true,
      },
      {
        id: "ramp",
        stations: curve([gore, LANES.right, 0], [...entry, 90 + SLIPS.near]),
        lanes: [still(0)],
        kmh: LIMITS.ramp,
        ramp: true,
      },
    ],
    links: [
      ...chain(["gate", "widen", "slip"]),
      ["slip", 1, "ramp", 0],
      ["ramp", 0, "inner-entry", 2],
    ],
  };
};

/** To the east the avenue goes over the ring, and becomes a long highway */
const createEast = (edge: number, share: Span): Draft => {
  const { plans, links } = createWayOut(edge, share);
  const gore = edge + GATE.start + GATE.widen + GATE.slip;
  const entry = ringPoint(RING_RADIUS - LANES.slip, SLIPS.near);
  const weave = ringPoint(RING_RADIUS + LANES.slip, SLIPS.loop);
  const free = ringPoint(RING_RADIUS + LANES.slip, SLIPS.outer.near);
  const road = (
    id: string,
    from: number,
    to: number,
    kmh: number,
    change: Partial<Plan> = {},
  ): Plan => ({
    id,
    stations: straight(from, to, bridgeHeight),
    lanes: MAIN,
    kmh,
    median: true,
    ...change,
  });
  const { loop, merge } = EAST;
  const long = 4;
  const piece = (EAST.slower - merge.to) / long;
  return {
    plans: [
      ...plans.map((plan): Plan => {
        if (plan.id === "slip")
          return {
            ...plan,
            lanes: WITH_SLIP,
            left: undefined,
            right: still(EDGE.slip),
          };
        if (plan.id === "ramp")
          return {
            ...plan,
            stations: curve([gore, LANES.slip, 0], [...entry, 90 + SLIPS.near]),
          };
        return plan;
      }),
      road("narrow", gore, EAST.rise, LIMITS.approach, {
        right: [EDGE.right, EDGE.bridge],
      }),
      road("bridge", EAST.rise, EAST.ground, LIMITS.approach, {
        right: still(EDGE.bridge),
      }),
      road("after", EAST.ground, loop.from, LIMITS.approach, {
        right: [EDGE.bridge, EDGE.right],
      }),
      road("leave", loop.from, loop.to, LIMITS.approach, {
        lanes: WITH_SLIP,
        right: still(EDGE.slip),
      }),
      road("between", loop.to, merge.from, LIMITS.ring),
      road("merge", merge.from, merge.to, LIMITS.highway, {
        lanes: WITH_SLIP,
        right: still(EDGE.slip),
      }),
      ...Array.from({ length: long }, (_, index) =>
        road(
          `long${index}`,
          merge.to + piece * index,
          merge.to + piece * (index + 1),
          LIMITS.highway,
        ),
      ),
      road("slower", EAST.slower, EAST.narrow, LIMITS.approach),
      road("single", EAST.narrow, EAST.end, LIMITS.ramp, TO_ONE_LANE),
      {
        id: "loop",
        stations: curve(
          [loop.to, LANES.slip, 0],
          [loop.to + 42, 53, 90],
          [loop.to, 96, 180],
          [loop.to - 165, 114, 180],
          [...weave, 270 + SLIPS.loop],
        ),
        lanes: [still(0)],
        kmh: LIMITS.loop,
        ramp: true,
      },
      {
        id: "free",
        stations: curve(
          [...free, SLIPS.outer.near - 90],
          [645, 160, 0],
          [merge.from, LANES.slip, 0],
        ),
        lanes: [still(0)],
        kmh: LIMITS.ramp,
        ramp: true,
      },
    ],
    links: [
      ...links.filter(([from]) => from !== "slip"),
      ["slip", 2, "ramp", 0],
      ...chain([
        "slip",
        "narrow",
        "bridge",
        "after",
        "leave",
        "between",
        "merge",
        ...Array.from({ length: long }, (_, index) => `long${index}`),
        "slower",
        "single",
      ]),
      ["leave", 2, "loop", 0],
      ["loop", 0, "outer-weave", 2],
      ["outer-exit", 2, "free", 0],
      ["free", 0, "merge", 2],
      ["single", 1, "turn", 0],
    ],
  };
};

/** Parts of the ring as they are seen from the road that comes back */
const MIRRORED: Record<string, string> = {
  "inner-entry": "inner-exit",
  "outer-exit": "outer-entry",
  "outer-weave": "outer-weave",
  turn: "turn",
};

/** As seen from the other direction */
const turned = ([start, end]: Span): Span => [end, start];

/** The way out of a gate and the way back, turned to its side of the city */
const createSide = (side: number, edge: number, share: Span): Draft => {
  const { plans, links } =
    side === 0 ? createEast(edge, share) : createWayOut(edge, share);
  const isOwn = new Set(plans.map(({ id }) => id));
  const name = (id: string) => {
    if (isOwn.has(id)) return `out${side}-${id}`;
    return id.startsWith("inner") ? `${id}${side}` : id;
  };
  const back = (id: string) => {
    if (isOwn.has(id)) return `in${side}-${id}`;
    const other = MIRRORED[id];
    return other.startsWith("inner") ? `${other}${side}` : other;
  };
  return {
    plans: [
      ...plans.map((plan) => ({
        ...plan,
        id: name(plan.id),
        stations: rotate(plan.stations, side),
      })),
      ...plans.map((plan) => ({
        ...plan,
        id: back(plan.id),
        stations: rotate(mirror(plan.stations), side),
        lanes: plan.lanes.map(turned),
        left: plan.left && turned(plan.left),
        right: plan.right && turned(plan.right),
        // Drivers slow down before the first houses
        kmh: plan.id === "widen" ? LIMITS.avenue : plan.kmh,
        // One wall is enough for both directions
        median: false,
      })),
    ],
    links: [
      ...links.map(([from, a, to, b]): Link => [name(from), a, name(to), b]),
      ...links.map(([from, a, to, b]): Link => [back(to), b, back(from), a]),
    ],
  };
};

/** The ring: clockwise next to the city, the other way outside */
const createRing = (): Draft => {
  const plans: Plan[] = [];
  const order = { inner: [] as string[], outer: [] as string[] };
  const add = (
    ring: keyof typeof order,
    id: string,
    from: number,
    to: number,
    slip = false,
  ) => {
    order[ring].push(id);
    plans.push({
      id,
      stations: arc(RING_RADIUS, from, to),
      lanes: slip ? WITH_SLIP : MAIN,
      right: slip ? still(EDGE.slip) : undefined,
      kmh: LIMITS.ring,
      median: ring === "inner",
    });
  };
  const { near, far, loop, outer } = SLIPS;
  for (const side of SIDES) {
    const at = side * 90;
    add("inner", `inner-exit${side}`, at - far, at - near, true);
    add("inner", `inner-middle${side}`, at - near, at + near);
    add("inner", `inner-entry${side}`, at + near, at + far, true);
    add("inner", `inner-plain${side}`, at + far, at + 90 - far);
  }
  add("outer", "outer-exit", outer.far, outer.near, true);
  add("outer", "outer-before", outer.near, loop);
  add("outer", "outer-weave", loop, -loop, true);
  add("outer", "outer-after", -loop, -outer.near);
  add("outer", "outer-entry", -outer.near, -outer.far, true);
  const rest = (360 - outer.far * 2) / 4;
  for (let part = 0; part < 4; part += 1)
    add(
      "outer",
      `outer-far${part}`,
      -outer.far - rest * part,
      -outer.far - rest * (part + 1),
    );
  return {
    plans,
    links: [
      ...chain([...order.inner, order.inner[0]]),
      ...chain([...order.outer, order.outer[0]]),
    ],
  };
};

/** Far end of the long highway: a bulb to go back */
const createTurn = (): Plan => ({
  id: "turn",
  stations: curve(
    [EAST.end, LANES.right, 0],
    [EAST.end + 100, 38, 0],
    [EAST.end + 138, 0, -90],
    [EAST.end + 100, -38, -180],
    [EAST.end, -LANES.right, -180],
  ),
  lanes: [still(0)],
  kmh: LIMITS.loop,
  ramp: true,
});

/**
 * Every stretch of highway, joined to each other
 * @param edges - distance from the middle of the city to its end, on each side
 * @param share - middle of both lanes of an avenue (m)
 */
export const createSections = (
  edges: readonly number[],
  share: Span,
): { sections: Section[]; gates: Gate[] } => {
  const drafts = [
    createRing(),
    ...SIDES.map((side) => createSide(side, edges[side], share)),
    { plans: [createTurn()], links: [] },
  ];
  const sections = drafts
    .flatMap(({ plans }) => plans)
    .map(
      ({ id, stations, lanes, kmh, left, right, ramp, median }): Section => ({
        id,
        stations,
        lanes: lanes.map((offset, index) => ({
          offset,
          onward: undefined,
          slip: index === 2,
        })),
        left: left ?? still(ramp ? EDGE.ramp[0] : EDGE.left),
        right: right ?? still(ramp ? EDGE.ramp[1] : EDGE.right),
        kmh,
        ramp: ramp ?? false,
        median: median ?? false,
      }),
    );
  const byId = new Map(sections.map((section) => [section.id, section]));
  const find = (id: string): Section => {
    const section = byId.get(id);
    if (!section) throw new Error(`No road is called "${id}"`);
    return section;
  };
  for (const [from, lane, to, next] of drafts.flatMap(({ links }) => links))
    find(from).lanes[lane].onward = { section: find(to), lane: next };
  return {
    sections,
    gates: SIDES.map((side) => {
      const out = find(`out${side}-gate`);
      return {
        heading: out.stations[0].heading,
        out,
        in: find(`in${side}-gate`),
      };
    }),
  };
};
