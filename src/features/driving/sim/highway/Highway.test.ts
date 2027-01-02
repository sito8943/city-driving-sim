// @vitest-environment node
import { describe, expect, it } from "vitest";

import { BRIDGE, EAST } from "./constants";
import { beside, sideLine } from "./geometry";
import { Highway } from "./Highway";
import type { Section } from "./types";

const highway = new Highway([168, 174, 176, 169], [1.8125, 5.4375]);
const { sections } = highway;

const lengthOf = ({ stations }: Section) =>
  stations
    .slice(1)
    .reduce(
      (total, { x, z }, index) =>
        total + Math.hypot(x - stations[index].x, z - stations[index].z),
      0,
    );

describe("highway", () => {
  it("joins every lane without a jump or a corner", () => {
    for (const from of sections)
      from.lanes.forEach(({ offset, onward }) => {
        if (!onward) return;
        const { section: to, lane } = onward;
        const end = sideLine(from.stations, offset).at(-1);
        const [start] = sideLine(to.stations, to.lanes[lane].offset);
        const gap = Math.hypot(
          (end?.x ?? 0) - start.x,
          (end?.y ?? 0) - start.y,
          (end?.z ?? 0) - start.z,
        );
        expect(gap, `${from.id} to ${to.id}`).toBeLessThan(0.05);
        const [a, b] = [from.stations.at(-1), to.stations[0]];
        const along =
          (a?.heading.x ?? 0) * b.heading.x + (a?.heading.z ?? 0) * b.heading.z;
        expect(along, `${from.id} to ${to.id}`).toBeGreaterThan(0.999);
      });
  });

  it("lets a driver reach every road, and always come back to the city", () => {
    const reach = (start: Section) => {
      const seen = new Set([start]);
      for (const { lanes } of seen)
        for (const { onward } of lanes) if (onward) seen.add(onward.section);
      return seen;
    };
    const arrivals = highway.gates.map((gate) => gate.in);
    const fromAnywhere = new Set<Section>();
    for (const { out } of highway.gates)
      for (const section of reach(out)) fromAnywhere.add(section);
    expect(fromAnywhere.size).toBe(sections.length);
    for (const section of sections) {
      const roads = reach(section);
      const back = arrivals.some((arrival) => roads.has(arrival));
      expect(back, section.id).toBe(true);
    }
  });

  it("has a ring of almost three kilometers and a long straight", () => {
    const total = (name: string) =>
      sections
        .filter(({ id }) => id.startsWith(name))
        .reduce((sum, section) => sum + lengthOf(section), 0);
    expect(total("inner")).toBeCloseTo(2890, -1);
    expect(total("outer")).toBeCloseTo(2890, -1);
    const parts = ["after", "leave", "between", "merge", "long", "slower"];
    const straight = parts.reduce((sum, id) => sum + total(`out0-${id}`), 0);
    expect(straight).toBeGreaterThan(3000);
  });

  it("only crosses itself on the bridge, with room for a truck", () => {
    for (const section of sections) {
      if (section.ramp) continue;
      for (const station of section.stations) {
        const { x, z } = beside(station, 6);
        for (const road of highway.roadsAt(x, z)) {
          const { section: other, height, share } = road;
          const apart = Math.abs(height - station.y);
          const { heading } =
            other.stations[Math.round(share * (other.stations.length - 1))];
          const along =
            heading.x * station.heading.x + heading.z * station.heading.z;
          if (other.ramp || other === section || Math.abs(along) > 0.9)
            continue;
          expect(apart, `${section.id} and ${other.id}`).toBeGreaterThan(4.5);
        }
      }
    }
    expect(BRIDGE.height - BRIDGE.thickness).toBeGreaterThan(4.5);
    expect(EAST.top).toBeLessThan(EAST.descent);
  });

  it("keeps rails and signs off the asphalt", () => {
    const { rails, signs } = highway;
    expect(rails.length).toBeGreaterThan(500);
    const points = [
      ...rails.filter(({ kind }) => kind === "rail").map(({ from }) => from),
      ...signs,
    ];
    for (const { x, y, z } of points)
      expect(
        highway
          .roadsAt(x, z)
          .filter(({ height }) => Math.abs(height - y) < 2)
          .map(({ section }) => section.id),
        `${x.toFixed(0)}, ${z.toFixed(0)}`,
      ).toEqual([]);
  });

  it("hides no sign behind another one for the same drivers", () => {
    const { signs } = highway;
    signs.forEach((sign, index) => {
      for (const other of signs.slice(index + 1)) {
        if (Math.cos(sign.yaw - other.yaw) < 0.5) continue;
        const apart = Math.hypot(sign.x - other.x, sign.z - other.z);
        expect(apart, JSON.stringify([sign, other])).toBeGreaterThan(12);
      }
    });
  });

  it("has no bend that throws a car off at its limit", () => {
    for (const { id, stations, kmh } of sections)
      stations.slice(1).forEach(({ x, z, heading }, index) => {
        const before = stations[index];
        const turn = Math.abs(
          before.heading.x * heading.z - before.heading.z * heading.x,
        );
        const length = Math.hypot(x - before.x, z - before.z);
        const g = ((kmh / 3.6) ** 2 * (turn / length)) / 9.81;
        expect(g, `${id} at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBeLessThan(
          0.5,
        );
      });
  });
});
