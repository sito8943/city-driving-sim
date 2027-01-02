import {
  BoxGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  RingGeometry,
  Shape,
  Vector3,
  type BufferGeometry,
  type Material,
} from "three";

import {
  BARRIER_SIZE,
  CONE,
  KERB_WIDTH,
  PAD,
  PAD_LANE,
  RAMPS,
  rampProfile,
  ROAD_WIDTH,
  seededRandom,
  SKID_CIRCLE,
  type Rect,
  type Track,
  type TrackSample,
} from "@/features/driving/sim";

import { StaticInstances } from "../visibility";
import { ribbon } from "./geometry";
import { createSigns } from "./signs";
import { kerbTexture, speckledTexture } from "./textures";

const UP = new Vector3(0, 1, 0);
const TREES = 420;

const receive = (geometry: BufferGeometry, material: Material): Mesh => {
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
};

const slab = ({ minX, maxX, minZ, maxZ }: Rect, y: number): BufferGeometry => {
  const geometry = new PlaneGeometry(maxX - minX, maxZ - minZ);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate((minX + maxX) / 2, y, (minZ + maxZ) / 2);
  const { position, uv } = geometry.attributes;
  for (let index = 0; index < position.count; index += 1)
    uv.setXY(index, position.getX(index) / 6, position.getZ(index) / 6);
  return geometry;
};

const createRoads = (track: Track): Group => {
  const group = new Group();
  const asphalt = new MeshStandardMaterial({
    map: speckledTexture([74, 76, 80], 12),
    roughness: 0.93,
  });
  const paint = new MeshStandardMaterial({
    color: 0xe4e4de,
    roughness: 0.7,
    side: DoubleSide,
  });
  const kerb = new MeshStandardMaterial({
    map: kerbTexture(),
    roughness: 0.8,
  });
  const lap: TrackSample[] = [...track.samples, track.samples[0]];
  const half = ROAD_WIDTH / 2;

  group.add(
    receive(slab(PAD, 0.012), asphalt),
    receive(slab(PAD_LANE, 0.016), asphalt),
    receive(ribbon(lap, half, -half, 0.022, 6), asphalt),
  );
  for (const side of [1, -1]) {
    const edge = side * half;
    group.add(
      receive(
        ribbon(
          lap,
          Math.max(edge, edge + side * KERB_WIDTH),
          Math.min(edge, edge + side * KERB_WIDTH),
          0.02,
          2,
        ),
        kerb,
      ),
      receive(
        ribbon(
          lap,
          edge - side * 0.2 + 0.07,
          edge - side * 0.2 - 0.07,
          0.034,
          1,
        ),
        paint,
      ),
    );
  }
  for (let start = 0; start + 3 < lap.length; start += 9)
    group.add(
      receive(
        ribbon(lap.slice(start, start + 4), 0.07, -0.07, 0.034, 1),
        paint,
      ),
    );

  const circle = new RingGeometry(
    SKID_CIRCLE.radius - 0.08,
    SKID_CIRCLE.radius + 0.08,
    96,
  );
  circle.rotateX(-Math.PI / 2);
  circle.translate(SKID_CIRCLE.x, 0.026, SKID_CIRCLE.z);
  group.add(receive(circle, paint));

  for (const ramp of RAMPS) {
    const outline = new Shape();
    rampProfile(ramp).forEach(([z, y], index) =>
      index === 0 ? outline.moveTo(z, y) : outline.lineTo(z, y),
    );
    const geometry = new ExtrudeGeometry(outline, {
      depth: ramp.width,
      bevelEnabled: false,
    });
    geometry.rotateY(-Math.PI / 2);
    geometry.translate(ramp.x + ramp.width / 2, 0.012, ramp.z);
    const isBump = ramp.height < 0.5;
    const mesh = receive(
      geometry,
      new MeshStandardMaterial({
        color: isBump ? 0xd8a21c : 0x6d7076,
        roughness: 0.9,
      }),
    );
    mesh.castShadow = !isBump;
    group.add(mesh);
  }
  return group;
};

const createBarriers = ({ barriers }: Track): StaticInstances => {
  const { length, height, width } = BARRIER_SIZE;
  const [white, red] = [new Color(0xd6d6d2), new Color(0xb3262b)];
  return new StaticInstances(
    new BoxGeometry(width, height, length + 0.15),
    new MeshStandardMaterial({ roughness: 0.75 }),
    barriers.map(({ x, z, yaw }) =>
      new Matrix4().makeRotationY(yaw).setPosition(x, height / 2, z),
    ),
    { colors: barriers.map((_, index) => (index % 4 === 0 ? red : white)) },
  );
};

const nearPad = (x: number, z: number) =>
  x > PAD.minX - 40 &&
  x < PAD.maxX + 12 &&
  z > PAD.minZ - 12 &&
  z < PAD.maxZ + 12;

const createTrees = (track: Track): Group => {
  const random = seededRandom(8943);
  const places: Array<{ matrix: Matrix4; tint: Color }> = [];
  while (places.length < TREES) {
    const x = -190 + random() * 590;
    const z = -360 + random() * 720;
    if (track.distanceToCenter(x, z) < 20 || nearPad(x, z)) continue;
    const size = 0.75 + random() * 0.9;
    places.push({
      matrix: new Matrix4().compose(
        new Vector3(x, 0, z),
        new Quaternion().setFromAxisAngle(UP, random() * Math.PI * 2),
        new Vector3(size, size * (0.85 + random() * 0.4), size),
      ),
      tint: new Color().setHSL(
        0.27 + random() * 0.07,
        0.32 + random() * 0.14,
        0.2 + random() * 0.1,
      ),
    });
  }
  const matrices = places.map(({ matrix }) => matrix);
  const tints = places.map(({ tint }) => tint);
  const part = (geometry: BufferGeometry, color: number, tinted: boolean) =>
    new StaticInstances(
      geometry,
      new MeshStandardMaterial({ color, roughness: 1, flatShading: true }),
      matrices,
      { receiveShadow: false, colors: tinted ? tints : undefined },
    );
  const group = new Group();
  group.add(
    part(
      new CylinderGeometry(0.16, 0.26, 2, 6).translate(0, 1, 0),
      0x5a4332,
      false,
    ),
    part(new ConeGeometry(2, 3.6, 8).translate(0, 3.3, 0), 0xffffff, true),
    part(new ConeGeometry(1.45, 3, 8).translate(0, 5.3, 0), 0xffffff, true),
  );
  return group;
};

/**
 * Everything that never moves: ground, roads, barriers and trees
 * @param track - track layout
 * @returns group to add to the scene
 */
export const createEnvironment = (track: Track): Group => {
  const group = new Group();
  const grass = speckledTexture([84, 112, 58], 20);
  grass.repeat.set(260, 260);
  const ground = receive(
    new PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2),
    new MeshStandardMaterial({ map: grass, roughness: 1 }),
  );
  group.add(
    ground,
    createRoads(track),
    createBarriers(track),
    createSigns(track.signs),
    createTrees(track),
  );
  return group;
};

/** Traffic cone with its origin at mid height, like its collider */
export const createCone = (): Group => {
  const group = new Group();
  const orange = new MeshStandardMaterial({ color: 0xe8541c, roughness: 0.6 });
  const white = new MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.5 });
  const { height, radius } = CONE;
  const body = new Mesh(new CylinderGeometry(0.03, 0.13, height, 16), orange);
  const band = new Mesh(new CylinderGeometry(0.073, 0.099, 0.12, 16), white);
  band.position.y = 0.03;
  const base = new Mesh(new BoxGeometry(radius * 2, 0.04, radius * 2), orange);
  base.position.y = -height / 2 + 0.02;
  for (const mesh of [body, band, base]) mesh.castShadow = true;
  group.add(body, band, base);
  return group;
};
