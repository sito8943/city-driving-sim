import {
  BoxGeometry,
  ClampToEdgeWrapping,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  type Texture,
} from "three";

import type { CornerSign } from "@/features/driving/sim";

import { advisedSpeedTexture, bendTexture } from "./textures";

/** Sizes of Spanish main road signs (m) */
const TRIANGLE = { width: 1.75, height: 1.52, y: 3.1 };
const SQUARE = { size: 1.2, y: 1.65 };
const PLATE = 0.03;
const POLE = { radius: 0.045, height: 3.7 };

const metal = new MeshStandardMaterial({
  color: 0x8d9196,
  roughness: 0.55,
  metalness: 0.5,
});

const face = (
  texture: Texture,
  width: number,
  height: number,
  y: number,
): Mesh => {
  // Repeating would bleed the bottom edge over the top one
  texture.wrapS = ClampToEdgeWrapping;
  texture.wrapT = ClampToEdgeWrapping;
  const mesh = new Mesh(
    new PlaneGeometry(width, height),
    new MeshStandardMaterial({ map: texture, alphaTest: 0.5, roughness: 0.5 }),
  );
  mesh.position.set(0, y, PLATE + 0.005);
  return mesh;
};

const triangleBack = (): ExtrudeGeometry => {
  const { width, height, y } = TRIANGLE;
  const outline = new Shape();
  outline.moveTo(-width / 2, y - height / 2);
  outline.lineTo(width / 2, y - height / 2);
  outline.lineTo(0, y + height / 2);
  return new ExtrudeGeometry(outline, { depth: PLATE, bevelEnabled: false });
};

const createSign = ({ x, z, yaw, toLeft, advisedKmh }: CornerSign): Group => {
  const { radius, height } = POLE;
  const { size, y } = SQUARE;
  const pole = new Mesh(
    new CylinderGeometry(radius, radius, height, 10).translate(
      0,
      height / 2,
      -radius,
    ),
    metal,
  );
  const plate = new Mesh(
    new BoxGeometry(size, size, PLATE).translate(0, y, PLATE / 2),
    metal,
  );
  const triangle = new Mesh(triangleBack(), metal);
  for (const mesh of [pole, plate, triangle]) mesh.castShadow = true;

  const sign = new Group();
  sign.add(
    pole,
    plate,
    triangle,
    face(bendTexture(toLeft), TRIANGLE.width, TRIANGLE.height, TRIANGLE.y),
    face(advisedSpeedTexture(advisedKmh), size, size, y),
  );
  sign.position.set(x, 0, z);
  sign.rotation.y = yaw;
  return sign;
};

/**
 * Bend warning and advised speed before each corner
 * @param signs - places and speeds from the track
 */
export const createSigns = (signs: readonly CornerSign[]): Group => {
  const group = new Group();
  group.add(...signs.map(createSign));
  return group;
};
