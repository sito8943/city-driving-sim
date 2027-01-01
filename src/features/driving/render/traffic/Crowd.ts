import {
  CapsuleGeometry,
  Color,
  Group,
  Matrix4,
  MeshStandardMaterial,
  SphereGeometry,
  Vector3,
  type BufferGeometry,
  type InstancedMesh,
} from "three";

import {
  KERB_HEIGHT,
  SurfaceKind,
  type DrivingPlace,
  type Walker,
} from "@/features/driving/sim";

import { createInstances, merge } from "./instances";

const SKIN = [0xf0c8a4, 0xd9a47a, 0xa86f48, 0x6e452c] as const;
const HAIR = [0x1c1613, 0x3d2a1d, 0x7a5533, 0xb89362, 0x8f8f8f] as const;
const TOPS = [
  0xb8433a, 0x2f5d8a, 0xe3ddd0, 0x3c4a3e, 0xd69b3a, 0x59407a, 0x22262b,
  0x6fa08b,
] as const;
const LEGS = [0x22304a, 0x1d1e21, 0x6a5b48, 0x4a4f57] as const;

const HIP = 0.88;
const SHOULDER = 1.38;
/** Length of one step cycle (m) */
const STRIDE = 1.45;

/** Different part of the same number for each choice */
const pick = (colors: readonly number[], style: number, digit: number) =>
  colors[Math.floor(style / digit) % colors.length];

const createPart = (geometry: BufferGeometry, count: number) =>
  createInstances(
    geometry,
    new MeshStandardMaterial({ roughness: 0.9 }),
    count,
  );

/** Everybody on the sidewalks. Arms and legs swing with the distance walked */
export class Crowd {
  readonly root = new Group();
  private readonly torsos: InstancedMesh;
  private readonly heads: InstancedMesh;
  private readonly hair: InstancedMesh;
  private readonly legs: InstancedMesh;
  private readonly arms: InstancedMesh;
  private readonly heights: number[];
  /** How far each one has fallen, 0 to 1 */
  private readonly fallen: number[];

  private readonly body = new Matrix4();
  private readonly limb = new Matrix4();
  private readonly lie = new Matrix4();
  private readonly size = new Vector3();

  constructor(walkers: readonly Walker[]) {
    const { length } = walkers;
    this.torsos = createPart(
      merge([
        new CapsuleGeometry(0.17, 0.3, 2, 7)
          .scale(1.15, 1, 0.75)
          .translate(0, 1.18, 0),
        new CapsuleGeometry(0.15, 0.06, 1, 7)
          .scale(1.1, 1, 0.8)
          .translate(0, 0.93, 0),
      ]),
      length,
    );
    this.heads = createPart(
      merge([
        new SphereGeometry(0.11, 8, 6)
          .scale(0.9, 1.15, 1)
          .translate(0, 1.64, 0.01),
        new CapsuleGeometry(0.05, 0.06, 1, 5).translate(0, 1.49, 0),
      ]),
      length,
    );
    this.hair = createPart(
      new SphereGeometry(0.118, 8, 4, 0, Math.PI * 2, 0, Math.PI * 0.55)
        .scale(0.95, 1.15, 1.05)
        .rotateX(-0.35)
        .translate(0, 1.66, -0.005),
      length,
    );
    this.legs = createPart(
      merge([
        new CapsuleGeometry(0.075, 0.68, 1, 6).translate(0, -0.42, 0),
        new CapsuleGeometry(0.05, 0.12, 1, 5)
          .rotateX(Math.PI / 2)
          .translate(0, -0.83, 0.05),
      ]),
      length * 2,
    );
    this.arms = createPart(
      new CapsuleGeometry(0.048, 0.48, 1, 5).translate(0, -0.26, 0),
      length * 2,
    );
    this.root.add(this.torsos, this.heads, this.hair, this.legs, this.arms);
    this.heights = walkers.map(() => KERB_HEIGHT);
    this.fallen = walkers.map(() => 0);

    const color = new Color();
    walkers.forEach(({ style }, index) => {
      const top = pick(TOPS, style, 1);
      const legs = pick(LEGS, style, 10);
      this.torsos.setColorAt(index, color.set(top));
      this.heads.setColorAt(index, color.set(pick(SKIN, style, 100)));
      this.hair.setColorAt(index, color.set(pick(HAIR, style, 1000)));
      for (const side of [0, 1]) {
        this.legs.setColorAt(index * 2 + side, color.set(legs));
        this.arms.setColorAt(index * 2 + side, color.set(top));
      }
    });
  }

  /**
   * @param walkers - same people as in the constructor
   * @param place - to know who is on the kerb
   * @param elapsed - frame time (s)
   */
  update(
    walkers: readonly Walker[],
    place: DrivingPlace,
    elapsed: number,
  ): void {
    walkers.forEach((walker, index) => {
      const { x, z, yaw, style, walked, speed, down } = walker;
      const onRoad = place.surfaceAt(x, z).kind === SurfaceKind.Asphalt;
      const ease = Math.min(1, elapsed * 9);
      this.heights[index] +=
        ((onRoad ? 0 : KERB_HEIGHT) - this.heights[index]) * ease;
      this.fallen[index] += ((down > 0.6 ? 1 : 0) - this.fallen[index]) * ease;

      const size = 0.93 + ((style >> 4) % 15) / 100;
      const fall = this.fallen[index];
      this.lie.makeRotationX((-fall * Math.PI) / 2);
      this.body
        .makeRotationY(yaw)
        .multiply(this.lie)
        .scale(this.size.setScalar(size))
        .setPosition(x, this.heights[index] + fall * 0.14, z);
      for (const mesh of [this.torsos, this.heads, this.hair])
        mesh.setMatrixAt(index, this.body);

      const swing =
        Math.sin((walked / STRIDE) * Math.PI * 2) * Math.min(1, speed) * 0.5;
      for (const side of [0, 1]) {
        const out = side === 0 ? 1 : -1;
        this.attach(this.legs, index * 2 + side, out * 0.09, HIP, swing * out);
        this.attach(
          this.arms,
          index * 2 + side,
          out * 0.235,
          SHOULDER,
          -swing * out * 0.8,
        );
      }
    });
    for (const mesh of [
      this.torsos,
      this.heads,
      this.hair,
      this.legs,
      this.arms,
    ])
      mesh.instanceMatrix.needsUpdate = true;
  }

  private attach(
    mesh: InstancedMesh,
    index: number,
    x: number,
    y: number,
    swing: number,
  ): void {
    this.limb.makeRotationX(swing).setPosition(x, y, 0).premultiply(this.body);
    mesh.setMatrixAt(index, this.limb);
  }
}
