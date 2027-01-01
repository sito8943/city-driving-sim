import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  TorusGeometry,
  Vector3,
  type Material,
} from "three";

import { WHEEL_RADIUS, WHEEL_WIDTH, WHEELBASE } from "@/features/driving/sim";

/** Wheelbase center behind the center of mass (m) */
export const BODY_SHIFT = -0.26;

export const createPaint = (): MeshPhysicalMaterial =>
  new MeshPhysicalMaterial({
    color: 0x9c1c24,
    metalness: 0.35,
    roughness: 0.38,
    clearcoat: 0.8,
    clearcoatRoughness: 0.12,
  });

/** Body width (m). Side views below are [z, y] with z = 0 between the axles */
const WIDTH = 1.74;
const BEVEL = 0.06;
const ARCH_RADIUS = 0.385;
const AXLE = WHEELBASE / 2;

/** Cabin corners on the left side: belt line first, then roof */
export const CABIN = {
  beltFront: new Vector3(0.79, 0.93, 1.02),
  beltRear: new Vector3(0.77, 0.97, -1.86),
  roofFront: new Vector3(0.58, 1.42, 0.22),
  roofRear: new Vector3(0.56, 1.4, -1.42),
};

const mirrored = ({ x, y, z }: Vector3) => new Vector3(-x, y, z);

/**
 * Flat panels
 * @param faces - four corners per panel, counterclockwise from outside
 * @returns one geometry with every panel
 */
export const quads = (faces: readonly Vector3[][]): BufferGeometry => {
  const positions = faces.flatMap(([a, b, c, d]) =>
    [a, b, c, a, c, d].flatMap((corner) => corner.toArray()),
  );
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
};

/**
 * Painted shell up to the belt line, with open wheel arches
 * @param smooth - fine curves, for the car seen up close
 */
export const lowerBodyGeometry = (smooth = true): BufferGeometry => {
  const side = new Shape();
  side.moveTo(-1.98, 0.3);
  side.lineTo(-AXLE - ARCH_RADIUS, 0.24);
  side.absarc(-AXLE, WHEEL_RADIUS, ARCH_RADIUS, Math.PI, 0, true);
  side.lineTo(AXLE - ARCH_RADIUS, 0.2);
  side.absarc(AXLE, WHEEL_RADIUS, ARCH_RADIUS, Math.PI, 0, true);
  side.lineTo(1.93, 0.24);
  side.quadraticCurveTo(2.02, 0.4, 1.99, 0.58);
  side.quadraticCurveTo(1.95, 0.74, 1.72, 0.79);
  side.quadraticCurveTo(1.35, 0.87, 0.98, 0.91);
  side.lineTo(-1.86, 0.95);
  side.quadraticCurveTo(-2, 0.92, -2.01, 0.7);
  side.closePath();
  const geometry = new ExtrudeGeometry(side, {
    depth: WIDTH - BEVEL * 2,
    bevelSize: BEVEL * 0.6,
    bevelThickness: BEVEL,
    bevelSegments: smooth ? 4 : 2,
    curveSegments: smooth ? 20 : 5,
  });
  geometry.rotateY(-Math.PI / 2);
  geometry.translate(WIDTH / 2 - BEVEL, 0, 0);
  return geometry;
};

/** The part of the body a driver sees through the windscreen */
export const bonnetGeometry = (): BufferGeometry => {
  const body = lowerBodyGeometry();
  const { position } = body.attributes;
  const kept: number[] = [];
  for (let index = 0; index < position.count; index += 3) {
    const corners = [index, index + 1, index + 2];
    if (corners.some((corner) => position.getZ(corner) < 0.95)) continue;
    for (const corner of corners)
      kept.push(
        position.getX(corner),
        position.getY(corner),
        position.getZ(corner),
      );
  }
  body.dispose();
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(kept, 3));
  geometry.computeVertexNormals();
  return geometry;
};

/** Windows: a closed box tapered towards the roof */
export const cabinGeometry = (): BufferGeometry => {
  const { beltFront, beltRear, roofFront, roofRear } = CABIN;
  const faces = [
    // windscreen, rear window, left side, right side, roof
    [mirrored(beltFront), beltFront, roofFront, mirrored(roofFront)],
    [beltRear, mirrored(beltRear), mirrored(roofRear), roofRear],
    [beltFront, beltRear, roofRear, roofFront],
    [
      mirrored(beltRear),
      mirrored(beltFront),
      mirrored(roofFront),
      mirrored(roofRear),
    ],
    [mirrored(roofFront), roofFront, roofRear, mirrored(roofRear)],
  ];
  return quads(faces);
};

/**
 * Straight bar between two points
 * @param from - start
 * @param to - end
 * @param width - size across (m)
 * @param depth - thickness (m)
 * @param material - bar material
 * @returns mesh in place
 */
export const beam = (
  from: Vector3,
  to: Vector3,
  width: number,
  depth: number,
  material: Material,
): Mesh => {
  const mesh = new Mesh(
    new BoxGeometry(width, depth, from.distanceTo(to) + depth),
    material,
  );
  mesh.position.copy(from).add(to).multiplyScalar(0.5);
  mesh.lookAt(to);
  return mesh;
};

/** Tire, rim, spokes and brake disc, rolling around X */
export const createWheel = (left: boolean): Group => {
  const rubber = new MeshStandardMaterial({ color: 0x17181a, roughness: 0.92 });
  const alloy = new MeshStandardMaterial({
    color: 0xb9bdc4,
    metalness: 0.85,
    roughness: 0.32,
  });
  const dark = new MeshStandardMaterial({
    color: 0x34363a,
    metalness: 0.5,
    roughness: 0.6,
  });
  const group = new Group();
  const shoulder = 0.045;
  const rim = WHEEL_RADIUS * 0.68;

  const profile = new Shape();
  profile.absarc(0, 0, WHEEL_RADIUS - shoulder, 0, Math.PI * 2, false);
  const hole = new Path();
  hole.absarc(0, 0, rim + shoulder * 0.5, 0, Math.PI * 2, true);
  profile.holes.push(hole);
  const tire = new ExtrudeGeometry(profile, {
    depth: WHEEL_WIDTH - shoulder * 2,
    bevelSize: shoulder,
    bevelThickness: shoulder,
    bevelSegments: 5,
    curveSegments: 40,
  });
  tire.rotateY(Math.PI / 2);
  tire.translate(-(WHEEL_WIDTH - shoulder * 2) / 2, 0, 0);

  const outside = left ? 1 : -1;
  const barrel = new CylinderGeometry(rim, rim, WHEEL_WIDTH * 0.8, 40, 1, true);
  barrel.rotateZ(Math.PI / 2);
  const inside = dark.clone();
  inside.side = 2;
  const lip = new TorusGeometry(rim, 0.012, 8, 48).rotateY(Math.PI / 2);
  lip.translate(outside * WHEEL_WIDTH * 0.42, 0, 0);
  const disc = new CylinderGeometry(0.14, 0.14, 0.02, 32).rotateZ(Math.PI / 2);
  const hub = new CylinderGeometry(0.045, 0.055, 0.05, 20).rotateZ(Math.PI / 2);
  hub.translate(outside * 0.075, 0, 0);

  group.add(
    new Mesh(tire, rubber),
    new Mesh(barrel, inside),
    new Mesh(lip, alloy),
    new Mesh(disc, alloy),
    new Mesh(hub, alloy),
  );
  for (let index = 0; index < 5; index += 1) {
    const spoke = new Mesh(new BoxGeometry(0.028, rim - 0.02, 0.05), alloy);
    spoke.geometry.translate(outside * 0.078, rim / 2, 0);
    spoke.rotation.x = (index / 5) * Math.PI * 2;
    group.add(spoke);
  }
  for (const part of group.children) part.castShadow = true;
  return group;
};
