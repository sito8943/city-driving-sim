import {
  BoxGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Quaternion,
  Vector3,
  type BufferGeometry,
  type Material,
  type Texture,
} from "three";

import {
  Control,
  KERB_HEIGHT,
  LAMP_HEIGHT,
  LightColor,
  type City,
  type Post,
} from "@/features/driving/sim";

import {
  arrowTexture,
  crossingTexture,
  limitTexture,
  PLATE_SHAPE,
  plateTexture,
  stopPaintTexture,
  stopTexture,
  type LaneArrow,
} from "./textures";

const UP = new Vector3(0, 1, 0);

/** Same thing in many places, in one draw. `yaw` turns its +Z */
const repeat = (
  geometry: BufferGeometry,
  material: Material,
  places: readonly Post[],
  shadow = true,
): InstancedMesh => {
  const mesh = new InstancedMesh(geometry, material, places.length);
  const matrix = new Matrix4();
  places.forEach(({ x, z, yaw }, index) =>
    mesh.setMatrixAt(index, matrix.makeRotationY(yaw).setPosition(x, 0, z)),
  );
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  return mesh;
};

const steel = () =>
  new MeshStandardMaterial({
    color: 0x5b6167,
    roughness: 0.5,
    metalness: 0.6,
  });

/** Round post, standing on the sidewalk */
const pole = (radius: number, height: number): BufferGeometry =>
  new CylinderGeometry(radius * 0.8, radius, height, 10).translate(
    0,
    height / 2 + KERB_HEIGHT - 0.05,
    0,
  );

export const createLamps = (lamps: readonly Post[]): Group => {
  const group = new Group();
  const metal = steel();
  const arm = new BoxGeometry(0.07, 0.07, 1.7).translate(0, LAMP_HEIGHT, 0.8);
  const head = new BoxGeometry(0.24, 0.1, 0.6).translate(0, LAMP_HEIGHT, 1.7);
  group.add(
    repeat(pole(0.08, LAMP_HEIGHT), metal, lamps),
    repeat(arm, metal, lamps),
    repeat(
      head,
      new MeshStandardMaterial({ color: 0xd9dcdd, roughness: 0.4 }),
      lamps,
    ),
  );
  return group;
};

/** Signs seen by cars that drive against +Z */
const createPlates = (
  places: readonly Post[],
  texture: Texture,
  size: number,
  height: number,
  square = false,
): Group => {
  const group = new Group();
  // A cylinder of four sides, turned, is a square
  const radius = (size / 2 - 0.01) * (square ? Math.SQRT2 : 1);
  const back = new CylinderGeometry(
    radius,
    radius,
    0.02,
    square ? 4 : 24,
    1,
    false,
    square ? Math.PI / 4 : 0,
  )
    .rotateX(Math.PI / 2)
    .translate(0, height, 0.06);
  group.add(
    repeat(pole(0.04, height + size / 2), steel(), places),
    repeat(back, steel(), places),
    repeat(
      new PlaneGeometry(size, size).translate(0, height, 0.075),
      new MeshStandardMaterial({
        map: texture,
        alphaTest: 0.5,
        roughness: 0.5,
      }),
      places,
      false,
    ),
  );
  return group;
};

export const createSigns = ({
  approaches,
  limitSigns,
  crossingSigns,
}: City): Group => {
  const group = new Group();
  const stops = approaches
    .filter(({ control }) => control === Control.Stop)
    .map(({ post, heading }) => ({
      ...post,
      yaw: Math.atan2(-heading.x, -heading.z),
    }));
  group.add(createPlates(stops, stopTexture(), 0.95, 2.35));
  group.add(createPlates(crossingSigns, crossingTexture(), 0.7, 2.3, true));
  for (const kmh of new Set(limitSigns.map((sign) => sign.kmh)))
    group.add(
      createPlates(
        limitSigns.filter((sign) => sign.kmh === kmh),
        limitTexture(kmh),
        0.9,
        2.4,
      ),
    );
  return group;
};

/** Street names on the corners of the houses */
export const createNamePlates = ({ namePlates }: City): Group => {
  const group = new Group();
  const width = 1.5;
  const geometry = new PlaneGeometry(width, width / PLATE_SHAPE).translate(
    0,
    3.45,
    0.03,
  );
  for (const name of new Set(namePlates.map((plate) => plate.name)))
    group.add(
      repeat(
        geometry,
        new MeshStandardMaterial({ map: plateTexture(name), roughness: 0.4 }),
        namePlates.filter((plate) => plate.name === name),
        false,
      ),
    );
  return group;
};

/**
 * Place in a lane before a junction
 * @param approach - way into the junction
 * @param right - from the middle of the street (m)
 * @param back - from the stop line (m)
 */
const inLane = (
  { stop, heading }: City["approaches"][number],
  right: number,
  back: number,
): Post => ({
  x: stop.x - heading.x * back - heading.z * right,
  z: stop.z - heading.z * back + heading.x * right,
  yaw: Math.atan2(-heading.x, -heading.z),
});

/** Words and arrows painted on the lanes before a junction */
export const createRoadMarks = ({ approaches }: City): Group => {
  const group = new Group();
  const add = (
    texture: Texture,
    width: number,
    length: number,
    places: readonly Post[],
  ) =>
    group.add(
      repeat(
        new PlaneGeometry(width, length)
          .rotateX(-Math.PI / 2)
          .translate(0, 0.014, 0),
        new MeshStandardMaterial({
          map: texture,
          alphaTest: 0.5,
          roughness: 0.75,
        }),
        places,
        false,
      ),
    );
  add(
    stopPaintTexture(),
    2.2,
    2.6,
    approaches
      .filter(({ control }) => control === Control.Stop)
      .map((approach) => inLane(approach, approach.street.half / 2, 2.6)),
  );

  const arrows = new Map<string, { arrow: LaneArrow; places: Post[] }>();
  for (const approach of approaches) {
    const { exits, street } = approach;
    if (street.lanes < 2) continue;
    // The left lane turns left, the right one turns right
    for (const [share, arrow] of [
      [0.25, { ...exits, right: false }],
      [0.75, { ...exits, left: false }],
    ] as const) {
      const key = JSON.stringify(arrow);
      const lane = arrows.get(key) ?? { arrow, places: [] as Post[] };
      lane.places.push(
        inLane(approach, street.half * share, 7),
        inLane(approach, street.half * share, 25),
      );
      arrows.set(key, lane);
    }
  }
  for (const { arrow, places } of arrows.values())
    add(arrowTexture(arrow), 1.5, 4, places);
  return group;
};

export const createTrees = (
  trees: ReadonlyArray<readonly [number, number, number]>,
): Group => {
  const group = new Group();
  const bark = new MeshStandardMaterial({ color: 0x5a4332, roughness: 1 });
  const leaves = new MeshStandardMaterial({ roughness: 1, flatShading: true });
  const trunk = new CylinderGeometry(0.13, 0.2, 2.6, 7).translate(0, 1.3, 0);
  const crown = new IcosahedronGeometry(1.75, 1)
    .scale(1, 0.9, 1)
    .translate(0, 3.7, 0);
  const parts = [
    new InstancedMesh(trunk, bark, trees.length),
    new InstancedMesh(crown, leaves, trees.length),
  ];
  const matrix = new Matrix4();
  trees.forEach(([x, z, size], index) => {
    matrix.compose(
      new Vector3(x, KERB_HEIGHT, z),
      new Quaternion().setFromAxisAngle(UP, x * 7 + z),
      new Vector3(size, size, size),
    );
    for (const part of parts) part.setMatrixAt(index, matrix);
    const shade = ((index * 7) % 10) / 10;
    parts[1].setColorAt(
      index,
      new Color().setHSL(0.25 + shade * 0.05, 0.36, 0.2 + shade * 0.07),
    );
  });
  for (const part of parts) part.castShadow = true;
  group.add(...parts);
  return group;
};

/** Height of each lamp from the middle of its box (m) */
const LAMPS = [
  { color: LightColor.Red, y: 0.29, on: 0xff2a1c, off: 0x2c0807 },
  { color: LightColor.Amber, y: 0, on: 0xffa51e, off: 0x2d1d05 },
  { color: LightColor.Green, y: -0.29, on: 0x24f08a, off: 0x06281a },
];

/** Traffic lights. Call `update` every frame to show the right color */
export class TrafficLights {
  readonly root = new Group();
  private readonly city: City;
  private readonly lamps: InstancedMesh;
  private readonly lights: City["approaches"];
  /** Boxes per traffic light: on the post, and over the lane on avenues */
  private readonly heads: Array<{ light: number; matrix: Matrix4 }> = [];
  private shown = "";

  constructor(city: City) {
    this.city = city;
    this.lights = city.approaches.filter(
      ({ control }) => control === Control.Signal,
    );
    const metal = steel();
    const places = this.lights.map(({ post, heading }) => ({
      ...post,
      yaw: Math.atan2(-heading.x, -heading.z),
    }));
    const wide = places.filter(
      (_, index) => this.lights[index].street.lanes > 1,
    );
    // Facing the cars, the street is on the left: -X
    const reach = 4.4;
    this.root.add(
      repeat(pole(0.07, 3.3), metal, places),
      repeat(pole(0.09, 5.6), metal, wide),
      repeat(
        new BoxGeometry(reach, 0.1, 0.1).translate(-reach / 2, 5.6, 0),
        metal,
        wide,
      ),
    );

    places.forEach(({ x, z, yaw }, light) => {
      const turn = new Matrix4().makeRotationY(yaw).setPosition(x, 0, z);
      const head = (across: number, y: number) =>
        this.heads.push({
          light,
          matrix: turn
            .clone()
            .multiply(new Matrix4().makeTranslation(across, y, 0.16)),
        });
      head(0, 2.75);
      if (this.lights[light].street.lanes > 1) head(-reach + 0.3, 5.45);
    });
    const boxes = new InstancedMesh(
      new BoxGeometry(0.34, 0.96, 0.22),
      new MeshStandardMaterial({ color: 0x15181a, roughness: 0.6 }),
      this.heads.length,
    );
    this.lamps = new InstancedMesh(
      new CircleGeometry(0.115, 20),
      new MeshBasicMaterial({ toneMapped: false, fog: false }),
      this.heads.length * LAMPS.length,
    );
    const place = new Matrix4();
    this.heads.forEach(({ matrix }, index) => {
      boxes.setMatrixAt(index, matrix);
      LAMPS.forEach(({ y }, lamp) => {
        place.makeTranslation(0, y, 0.115).premultiply(matrix);
        this.lamps.setMatrixAt(index * LAMPS.length + lamp, place);
      });
    });
    boxes.castShadow = true;
    this.root.add(boxes, this.lamps);
    this.update();
  }

  update(): void {
    const colors = this.lights.map((light) => this.city.lightFor(light));
    const shown = colors.join();
    if (shown === this.shown) return;
    this.shown = shown;
    const paint = new Color();
    this.heads.forEach(({ light }, index) =>
      LAMPS.forEach(({ color, on, off }, lamp) =>
        this.lamps.setColorAt(
          index * LAMPS.length + lamp,
          paint.set(colors[light] === color ? on : off),
        ),
      ),
    );
    if (this.lamps.instanceColor) this.lamps.instanceColor.needsUpdate = true;
  }
}
