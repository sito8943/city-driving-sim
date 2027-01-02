import {
  BoxGeometry,
  DoubleSide,
  Group,
  Matrix4,
  MeshStandardMaterial,
} from "three";

import { RAIL, type Highway, type Rail } from "@/features/driving/sim";

import { StaticInstances } from "../visibility";
import { Regions } from "./Regions";

/** Cut through the wall and through the rail: [aside, height] (m) */
const PROFILES: Record<
  Rail["kind"],
  ReadonlyArray<readonly [number, number]>
> = {
  wall: [
    [0.3, -0.05],
    [0.3, 0.08],
    [0.13, 0.36],
    [0.09, RAIL.wall],
    [-0.09, RAIL.wall],
    [-0.13, 0.36],
    [-0.3, 0.08],
    [-0.3, -0.05],
  ],
  rail: [
    [0.04, RAIL.height - 0.32],
    [0.1, RAIL.height - 0.25],
    [0.02, RAIL.height - 0.16],
    [0.1, RAIL.height - 0.07],
    [0.04, RAIL.height],
  ],
};

/** Between posts of a rail (m) */
const POSTS = 4;

/** Walls between both directions, and guard rails at the edges */
export const createRails = ({ rails }: Highway): Group => {
  const regions = { wall: new Regions(), rail: new Regions() };
  const posts: Matrix4[] = [];
  for (const { from, to, kind } of rails) {
    const [dx, dz] = [to.x - from.x, to.z - from.z];
    const length = Math.hypot(dx, dz);
    const [alongX, alongZ] = [dx / length, dz / length];
    // The wavy side of a rail looks at the road, which is on its left
    const sign = kind === "rail" ? -1 : 1;
    const corner = (
      end: Rail["from"],
      [aside, height]: readonly [number, number],
    ) =>
      [
        end.x - alongZ * aside * sign,
        end.y + height,
        end.z + alongX * aside * sign,
      ] as const;
    const profile = PROFILES[kind];
    const faces = regions[kind].at(from.x, from.z);
    profile.slice(1).forEach((top, index) => {
      const bottom = profile[index];
      faces.add([
        corner(to, bottom),
        corner(from, bottom),
        corner(from, top),
        corner(to, top),
      ]);
    });
    if (kind === "rail")
      for (let at = 0; at < length - 0.1; at += POSTS) {
        const share = at / length;
        posts.push(
          new Matrix4()
            .makeRotationY(Math.atan2(dx, dz))
            .setPosition(
              from.x + dx * share,
              from.y + (to.y - from.y) * share,
              from.z + dz * share,
            ),
        );
      }
  }
  const steel = new MeshStandardMaterial({
    color: 0xa7adb2,
    roughness: 0.45,
    metalness: 0.55,
    side: DoubleSide,
  });
  const group = new Group();
  group.add(
    ...regions.wall.build(
      new MeshStandardMaterial({
        color: 0xb4b1a9,
        roughness: 0.95,
        side: DoubleSide,
      }),
      true,
    ),
    ...regions.rail.build(steel, true),
    new StaticInstances(
      new BoxGeometry(0.06, RAIL.height, 0.12).translate(
        0,
        RAIL.height / 2 - 0.06,
        0,
      ),
      steel,
      posts,
      { small: true, castShadow: false },
    ),
  );
  return group;
};
