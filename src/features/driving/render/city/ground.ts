import {
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  Path,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Vector2,
  type BufferGeometry,
  type Material,
} from "three";

import {
  clearOf,
  CORNER_RADIUS,
  CROSSING,
  KERB_HEIGHT,
  type City,
  type Outline,
  type Stretch,
} from "@/features/driving/sim";

import { speckledTexture } from "../scene/textures";
import { FaceBuilder } from "./FaceBuilder";
import { pavingTexture } from "./textures";

const PAINT_HEIGHT = 0.014;
const LINE = 0.12;

const receive = (geometry: BufferGeometry, material: Material): Mesh => {
  const mesh = new Mesh(geometry, material);
  mesh.receiveShadow = true;
  return mesh;
};

const flat = (points: Outline): Vector2[] =>
  points.toReversed().map(([x, z]) => new Vector2(x, -z));

/** Flat shape of an outline. Lies on XY with y = -z until it is turned */
const shapeOf = (outline: Outline, holes: readonly Outline[] = []): Shape => {
  const shape = new Shape(flat(outline));
  shape.holes.push(...holes.map((hole) => new Path(flat(hole))));
  return shape;
};

/** Free of paint after a junction, and at the end of a street (m) */
const PAINT_GAP = {
  junction: CORNER_RADIUS + CROSSING.length + CROSSING.gap,
  end: 0,
};

/** Lanes between two junctions */
const paintStretch = (
  paint: FaceBuilder,
  { street, axis, ...ends }: Stretch,
): void => {
  const from = clearOf(ends.from, axis, 1, PAINT_GAP);
  const to = clearOf(ends.to, axis, -1, PAINT_GAP);
  const mark = (across: number, along: number, length: number) => {
    const [x, z] =
      axis === "z" ? [street.at + across, along] : [along, street.at + across];
    const [sizeX, sizeZ] = axis === "z" ? [LINE, length] : [length, LINE];
    paint.floor(x, z, sizeX, sizeZ, PAINT_HEIGHT);
  };
  const dashes = (across: number) => {
    for (let at = from + 2; at + 2 < to; at += 5.5) mark(across, at + 1, 2);
  };
  if (street.lanes === 1) {
    dashes(0);
    return;
  }
  const middle = (from + to) / 2;
  mark(0.14, middle, to - from);
  mark(-0.14, middle, to - from);
  for (const side of [1, -1]) dashes((side * street.half) / 2);
};

const createPaint = ({ approaches, map }: City): Mesh => {
  const paint = new FaceBuilder();
  for (const stretch of map.stretches) paintStretch(paint, stretch);

  for (const { axis, heading, street, stop, control } of approaches) {
    const alongZ = axis === "z";
    if (control) {
      // Only across the lanes that arrive, on the driver's right half
      const right = street.half / 2;
      paint.floor(
        stop.x - heading.z * right,
        stop.z + heading.x * right,
        alongZ ? street.half - 0.3 : CROSSING.line,
        alongZ ? CROSSING.line : street.half - 0.3,
        PAINT_HEIGHT,
      );
    }
    const ahead = CROSSING.gap + CROSSING.length / 2;
    for (let at = -street.half + 0.6; at < street.half - 0.3; at += 1) {
      const x = stop.x + heading.x * ahead + (alongZ ? at : 0);
      const z = stop.z + heading.z * ahead + (alongZ ? 0 : at);
      paint.floor(
        x,
        z,
        alongZ ? 0.5 : CROSSING.length,
        alongZ ? CROSSING.length : 0.5,
        PAINT_HEIGHT,
      );
    }
  }
  return receive(
    paint.build(),
    new MeshStandardMaterial({ color: 0xdededa, roughness: 0.75 }),
  );
};

/** Asphalt, markings, sidewalks and the grass around */
export const createGround = (city: City): Group => {
  const group = new Group();
  const grassMap = speckledTexture([84, 112, 58], 20);
  const size = city.groundReach * 2;
  // One picture every 9 m
  grassMap.repeat.set(size / 9.2, size / 9.2);
  const asphalt = new FaceBuilder();
  for (const { minX, maxX, minZ, maxZ } of [city.map.area, ...city.gateAreas])
    asphalt.floor(
      (minX + maxX) / 2,
      (minZ + maxZ) / 2,
      maxX - minX,
      maxZ - minZ,
      0,
      6,
    );
  group.add(
    receive(
      // Below the street, and the edge is hidden by the outer sidewalk
      new PlaneGeometry(size, size)
        .rotateX(-Math.PI / 2)
        .translate(0, -0.04, 0),
      new MeshStandardMaterial({ map: grassMap, roughness: 1 }),
    ),
    receive(
      asphalt.build(),
      new MeshStandardMaterial({
        map: speckledTexture([70, 72, 76], 11),
        roughness: 0.93,
      }),
    ),
    createPaint(city),
  );

  const pavingMap = pavingTexture();
  // Extruded shapes measure their picture in meters
  pavingMap.repeat.set(1 / 2.4, 1 / 2.4);
  const paving = new MeshStandardMaterial({ map: pavingMap, roughness: 0.95 });
  const stone = new MeshStandardMaterial({ color: 0xb9b6ae, roughness: 0.9 });
  const slab = (shape: Shape) => {
    const geometry = new ExtrudeGeometry(shape, {
      depth: KERB_HEIGHT,
      bevelEnabled: false,
    });
    group.add(new Mesh(geometry.rotateX(-Math.PI / 2), [paving, stone]));
  };
  // Grass on top of paving would flicker from far away
  for (const { outline, lawns } of city.islands)
    slab(
      shapeOf(
        outline,
        lawns.map((lawn) => lawn.outline),
      ),
    );
  for (const outline of city.outerSidewalks) slab(shapeOf(outline));

  const parkMap = speckledTexture([88, 122, 60], 20);
  parkMap.repeat.set(1 / 9, 1 / 9);
  const grass = new MeshStandardMaterial({ map: parkMap, roughness: 1 });
  for (const { outline, holes } of city.islands.flatMap(({ lawns }) => lawns))
    group.add(
      new Mesh(
        new ShapeGeometry(shapeOf(outline, holes))
          .rotateX(-Math.PI / 2)
          .translate(0, KERB_HEIGHT, 0),
        grass,
      ),
    );
  for (const part of group.children) part.receiveShadow = true;
  return group;
};
