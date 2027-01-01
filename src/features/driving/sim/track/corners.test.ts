// @vitest-environment node
import { Quaternion, Vector3 } from "three";
import { beforeAll, describe, expect, it } from "vitest";

import { DriveLayout } from "@/features/driving/sim";
import { followPath } from "@/test/keyboardDriver";
import { createSim, initPhysics } from "@/test/simHarness";

import { BARRIER_OFFSET, KERB_WIDTH, ROAD_WIDTH } from "./constants";
import { Track } from "./Track";

describe("corner signs", () => {
  beforeAll(initPhysics);
  const track = new Track();

  it("announces every bend with its side and a calm speed", () => {
    expect(
      track.signs.map(({ toLeft, advisedKmh }) => [
        toLeft ? "left" : "right",
        advisedKmh,
      ]),
    ).toEqual([
      ["left", 50],
      ["right", 50],
      ["left", 50],
      ["right", 40],
      ["left", 40],
      ["left", 60],
    ]);
  });

  it("stands off the road, before the barriers, facing the coming car", () => {
    for (const { x, z, yaw } of track.signs) {
      const distance = track.distanceToCenter(x, z);
      expect(distance).toBeGreaterThan(ROAD_WIDTH / 2 + KERB_WIDTH + 1);
      expect(distance).toBeLessThan(BARRIER_OFFSET - 2);
      const nearest = track.samples.reduce((best, sample) =>
        Math.hypot(sample.point.x - x, sample.point.z - z) <
        Math.hypot(best.point.x - x, best.point.z - z)
          ? sample
          : best,
      );
      // The road runs along (-left.z, left.x), so the face looks the other way
      const against =
        Math.sin(yaw) * nearest.left.z - Math.cos(yaw) * nearest.left.x;
      expect(against).toBeGreaterThan(0.95);
    }
  });

  it("is in force from where it can be read until its corner ends", () => {
    const at = (index: number, direction = 1) => {
      const { point, left } = track.samples[index];
      const heading = new Vector3(-left.z, 0, left.x);
      return track.signAt(point, heading.multiplyScalar(direction));
    };
    const [first] = track.corners;
    expect(at(first.start - 150)).toBeUndefined();
    expect(at(first.start - 100)?.advisedKmh).toBe(50);
    expect(at(first.end - 30)?.advisedKmh).toBe(50);
    expect(at(first.start, -1)).toBeUndefined();
    // Between a 40 corner and the 60 sign that follows, 40 still counts
    expect(at(track.corners[4].end - 5)?.advisedKmh).toBe(40);
    expect(track.signAt(new Vector3(60, 0, -60), new Vector3(0, 0, 1))).toBe(
      undefined,
    );
  });

  it.each(Object.values(DriveLayout))(
    "advises speeds that keep the car on the road (%s)",
    (layout) => {
      for (const { start, end, advisedKmh } of track.corners) {
        const sim = createSim({ layout });
        const from = track.samples[start - 50];
        sim.vehicle.reset({
          position: from.point,
          rotation: new Quaternion().setFromAxisAngle(
            new Vector3(0, 1, 0),
            Math.atan2(-from.left.z, from.left.x),
          ),
        });
        const path = track.samples.slice(start - 50, end).map((s) => s.point);
        const { worstError } = followPath(sim, path, 100, advisedKmh / 3.6);
        expect(worstError).toBeLessThan(2);
      }
    },
  );
});
