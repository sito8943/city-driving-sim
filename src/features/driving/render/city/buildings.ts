import { Group, Mesh, MeshStandardMaterial } from "three";

import { FLOOR, GROUND_FLOOR, type Building } from "@/features/driving/sim";

import { FaceBuilder } from "./FaceBuilder";
import {
  FACADE_TILE,
  facadeTexture,
  SHOP_TILE,
  shopTexture,
  STYLES,
} from "./textures";

const CORNICE = { out: 0.35, height: 0.5 };

/** The four walls of a box between two heights */
const walls = (
  faces: FaceBuilder,
  { minX, maxX, minZ, maxZ }: Building,
  bottom: number,
  top: number,
  tile: { width: number; height: number },
): void => {
  const sides = [
    [minX, maxZ, maxX, maxZ],
    [maxX, maxZ, maxX, minZ],
    [maxX, minZ, minX, minZ],
    [minX, minZ, minX, maxZ],
  ] as const;
  for (const [fromX, fromZ, toX, toZ] of sides) {
    const length = Math.hypot(toX - fromX, toZ - fromZ);
    faces.add(
      [
        [fromX, bottom, fromZ],
        [toX, bottom, toZ],
        [toX, top, toZ],
        [fromX, top, fromZ],
      ],
      // Whole windows only
      Math.max(1, Math.round((length / tile.width) * 2) / 2),
      (top - bottom) / tile.height,
    );
  }
};

/** @param buildings - houses from the city layout */
export const createBuildings = (buildings: readonly Building[]): Group => {
  const facades = STYLES.map(() => new FaceBuilder());
  const shops = new FaceBuilder();
  const roofs = new FaceBuilder();
  for (const building of buildings) {
    const { minX, maxX, minZ, maxZ, height, style } = building;
    walls(shops, building, 0, GROUND_FLOOR, {
      width: SHOP_TILE,
      height: GROUND_FLOOR,
    });
    walls(facades[style], building, GROUND_FLOOR, height, {
      width: FACADE_TILE.width,
      height: FLOOR * 2,
    });
    const { out } = CORNICE;
    const top = height + CORNICE.height;
    const eaves = {
      ...building,
      minX: minX - out,
      maxX: maxX + out,
      minZ: minZ - out,
      maxZ: maxZ + out,
    };
    walls(roofs, eaves, height, top, { width: 4, height: 4 });
    const [x, z] = [(minX + maxX) / 2, (minZ + maxZ) / 2];
    const [sizeX, sizeZ] = [maxX - minX + out * 2, maxZ - minZ + out * 2];
    roofs.floor(x, z, sizeX, sizeZ, top, 4);
    // Underside of the eaves, seen from the street
    roofs.add([
      [eaves.minX, height, eaves.minZ],
      [eaves.maxX, height, eaves.minZ],
      [eaves.maxX, height, eaves.maxZ],
      [eaves.minX, height, eaves.maxZ],
    ]);
  }
  const group = new Group();
  facades.forEach((faces, style) =>
    group.add(
      new Mesh(
        faces.build(),
        new MeshStandardMaterial({
          map: facadeTexture(STYLES[style]),
          roughness: 0.85,
        }),
      ),
    ),
  );
  group.add(
    new Mesh(
      shops.build(),
      new MeshStandardMaterial({ map: shopTexture(), roughness: 0.7 }),
    ),
    new Mesh(
      roofs.build(),
      new MeshStandardMaterial({ color: 0xa39a8c, roughness: 0.95 }),
    ),
  );
  for (const part of group.children) {
    part.castShadow = true;
    part.receiveShadow = true;
  }
  return group;
};
