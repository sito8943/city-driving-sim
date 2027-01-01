import {
  BoxGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Path,
  Shape,
  TorusGeometry,
  Vector3,
  type Material,
} from "three";

import {
  beam,
  bonnetGeometry,
  CABIN,
  cabinGeometry,
  createPaint,
  lowerBodyGeometry,
  quads,
} from "../car";
import { CLUSTER, DRIVER_X, STEERING_WHEEL } from "./constants";

const HALF_WIDTH = 0.79;

const dashGeometry = (): ExtrudeGeometry => {
  // Side view as [-z, y]: the extrusion is turned to run across the car
  const side = new Shape();
  side.moveTo(-1.03, 0.45);
  side.lineTo(-1.03, 0.925);
  side.quadraticCurveTo(-0.82, 0.965, -0.68, 0.955);
  side.quadraticCurveTo(-0.6, 0.945, -0.59, 0.9);
  side.lineTo(-0.62, 0.79);
  side.lineTo(-0.6, 0.77);
  side.lineTo(-0.66, 0.45);
  const geometry = new ExtrudeGeometry(side, {
    depth: HALF_WIDTH * 2,
    bevelEnabled: false,
    curveSegments: 10,
  });
  geometry.rotateY(Math.PI / 2);
  geometry.translate(-HALF_WIDTH, 0, 0);
  return geometry;
};

const arch = (half: number, base: number, top: number, path: Path) => {
  path.moveTo(-half, base);
  path.lineTo(half, base);
  path.lineTo(half, top - 0.05);
  path.quadraticCurveTo(half, top, half - 0.07, top);
  path.lineTo(-half + 0.07, top);
  path.quadraticCurveTo(-half, top, -half, top - 0.05);
  return path;
};

/** Arched shade around the instruments, open towards the driver */
const shadeGeometry = (): ExtrudeGeometry => {
  const outline = new Shape();
  arch(CLUSTER.width / 2 + 0.022, -0.08, 0.08, outline);
  outline.holes.push(
    arch(CLUSTER.width / 2 + 0.008, -0.068, 0.068, new Path()),
  );
  return new ExtrudeGeometry(outline, {
    depth: 0.1,
    bevelSize: 0.004,
    bevelThickness: 0.004,
    bevelSegments: 2,
  });
};

/** Steering wheel facing +Z. Turn it around its own Z */
export const createSteeringWheel = (): Group => {
  const { radius, tube } = STEERING_WHEEL;
  const leather = new MeshStandardMaterial({ color: 0x24272b, roughness: 0.6 });
  const plastic = new MeshStandardMaterial({
    color: 0x2e3237,
    roughness: 0.75,
  });
  const silver = new MeshStandardMaterial({
    color: 0xa9afb6,
    metalness: 0.7,
    roughness: 0.35,
  });
  const group = new Group();
  const hub = new Mesh(new CylinderGeometry(0.062, 0.068, 0.04, 36), plastic);
  hub.geometry.rotateX(Math.PI / 2);
  const badge = new Mesh(new CylinderGeometry(0.017, 0.017, 0.006, 24), silver);
  badge.geometry.rotateX(Math.PI / 2);
  badge.position.z = 0.022;
  group.add(new Mesh(new TorusGeometry(radius, tube, 18, 72), leather));
  group.add(hub, badge);
  for (const angle of [0, Math.PI, -Math.PI / 2]) {
    const spoke = new Mesh(new BoxGeometry(radius, 0.036, 0.016), plastic);
    spoke.geometry.translate(radius / 2, 0, -0.004);
    const trim = new Mesh(new BoxGeometry(radius * 0.5, 0.008, 0.004), silver);
    trim.geometry.translate(radius * 0.68, 0, 0.007);
    spoke.add(trim);
    spoke.rotation.z = angle;
    group.add(spoke);
  }
  // Shows straight ahead at a glance
  const mark = new Mesh(
    new TorusGeometry(radius, tube + 0.001, 18, 8, 0.12),
    silver,
  );
  mark.rotation.z = Math.PI / 2 - 0.06;
  group.add(mark);
  return group;
};

const middle = ({ y, z }: Vector3) => new Vector3(0, y, z);

/** Everything inside that never moves, plus the bonnet */
export const createInterior = (): Group => {
  const dark = new MeshStandardMaterial({ color: 0x3b4047, roughness: 0.9 });
  const darker = new MeshStandardMaterial({ color: 0x1d2024, roughness: 0.85 });
  const cloth = new MeshStandardMaterial({
    color: 0xc4b8a8,
    roughness: 1,
    side: 2,
  });
  const interior = new Group();
  const box = (
    size: [number, number, number],
    at: [number, number, number],
    material: Material,
  ): Mesh => {
    const mesh = new Mesh(new BoxGeometry(...size), material);
    mesh.position.set(...at);
    interior.add(mesh);
    return mesh;
  };

  interior.add(new Mesh(dashGeometry(), dark));
  const shade = new Mesh(shadeGeometry(), darker);
  shade.position.set(DRIVER_X, CLUSTER.y, CLUSTER.z + 0.03);
  shade.rotation.set(0, Math.PI, 0);
  shade.rotation.x = CLUSTER.tilt * 0.4;
  interior.add(shade);

  // Air vents: two in the middle, one at each end
  for (const x of [0.085, -0.085, -0.66, 0.69]) {
    box([0.13, 0.062, 0.02], [x, 0.865, 0.6], darker);
    for (const row of [-1, 0, 1])
      box([0.118, 0.005, 0.012], [x, 0.865 + row * 0.016, 0.588], dark);
  }

  const { beltFront, beltRear, roofFront, roofRear } = CABIN;
  for (const side of [1, -1]) {
    const at = ({ x, y, z }: Vector3, inwards = 0.02) =>
      new Vector3((x - inwards) * side, y, z);
    interior.add(
      beam(at(beltFront), at(roofFront), 0.075, 0.045, cloth),
      beam(at(roofFront), at(roofRear), 0.06, 0.05, cloth),
      beam(at(beltFront, 0.03), at(beltRear, 0.03), 0.09, 0.05, dark),
      beam(at(roofFront), middle(roofFront), 0.05, 0.05, cloth),
    );
    const top = [at(beltFront, 0.05), at(beltRear, 0.05)];
    const bottom = top.map((point) => point.clone().setY(0.3));
    const door = new Mesh(
      quads([[top[0], top[1], bottom[1], bottom[0]]]),
      dark.clone(),
    );
    door.material.side = 2;
    interior.add(door);
  }
  const lining = new Mesh(
    quads([
      [
        new Vector3(-roofFront.x, 1.4, roofFront.z),
        new Vector3(roofFront.x, 1.4, roofFront.z),
        new Vector3(roofRear.x, 1.385, roofRear.z),
        new Vector3(-roofRear.x, 1.385, roofRear.z),
      ],
    ]),
    cloth,
  );
  interior.add(lining);
  for (const part of interior.children) part.receiveShadow = true;

  // Real car shape for the shadows only: it also keeps the sun off the dash
  const unseen = new MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
  });
  for (const geometry of [lowerBodyGeometry(), cabinGeometry()]) {
    const caster = new Mesh(geometry, unseen);
    caster.castShadow = true;
    interior.add(caster);
  }
  interior.add(new Mesh(bonnetGeometry(), createPaint()));
  return interior;
};
