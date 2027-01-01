import {
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  type BufferGeometry,
  type Material,
} from "three";

import {
  CITY,
  COLUMNS,
  CORNER_RADIUS,
  CROSSING,
  KERB_HEIGHT,
  ROWS,
  roundedOutline,
  shrink,
  SIDEWALK_WIDTH,
  type Area,
  type Axis,
  type City,
  type Street,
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

/** Flat shape of an area. Lies on XY with y = -z until it is turned */
const outline = (area: Area, radius: number): Shape => {
  const shape = new Shape();
  for (const [index, [x, z]] of roundedOutline(area, radius)
    .toReversed()
    .entries())
    if (index === 0) shape.moveTo(x, -z);
    else shape.lineTo(x, -z);
  return shape;
};

/** Lanes between two junctions */
const paintStretch = (
  paint: FaceBuilder,
  street: Street,
  axis: Axis,
  from: number,
  to: number,
): void => {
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

const createPaint = ({ approaches }: City): Mesh => {
  const paint = new FaceBuilder();
  const lines = (
    streets: readonly Street[],
    crossing: readonly Street[],
    axis: Axis,
  ) => {
    for (const street of streets)
      crossing.slice(0, -1).forEach((first, index) => {
        const next = crossing[index + 1];
        const clear = CORNER_RADIUS + CROSSING.length + CROSSING.gap;
        paintStretch(
          paint,
          street,
          axis,
          first.at + first.half + clear,
          next.at - next.half - clear,
        );
      });
  };
  lines(COLUMNS, ROWS, "z");
  lines(ROWS, COLUMNS, "x");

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
  const grassMap = speckledTexture([84, 112, 58], 40);
  const size = city.groundReach * 2;
  // One picture every 9 m
  grassMap.repeat.set(size / 9.2, size / 9.2);
  const asphalt = new FaceBuilder();
  const { minX, maxX, minZ, maxZ } = CITY;
  asphalt.floor(
    (minX + maxX) / 2,
    (minZ + maxZ) / 2,
    maxX - minX,
    maxZ - minZ,
    0,
    6,
  );
  for (const area of city.gateAreas)
    asphalt.floor(
      (area.minX + area.maxX) / 2,
      (area.minZ + area.maxZ) / 2,
      area.maxX - area.minX,
      area.maxZ - area.minZ,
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
        map: speckledTexture([70, 72, 76], 30),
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
  const lawnOf = (block: Area) => outline(shrink(block, SIDEWALK_WIDTH), 2);
  for (const block of city.blocks) {
    const shape = outline(block, CORNER_RADIUS);
    // Grass on top of paving would flicker from far away
    if (block.park) shape.holes.push(lawnOf(block));
    slab(shape);
  }
  for (const corners of city.outerSidewalks) {
    const shape = new Shape();
    for (const [index, [x, z]] of corners.entries())
      if (index === 0) shape.moveTo(x, -z);
      else shape.lineTo(x, -z);
    slab(shape);
  }

  const parkMap = speckledTexture([88, 122, 60], 40);
  parkMap.repeat.set(1 / 9, 1 / 9);
  const lawn = new MeshStandardMaterial({ map: parkMap, roughness: 1 });
  for (const block of city.blocks.filter(({ park }) => park))
    group.add(
      new Mesh(
        new ShapeGeometry(lawnOf(block))
          .rotateX(-Math.PI / 2)
          .translate(0, KERB_HEIGHT, 0),
        lawn,
      ),
    );
  for (const part of group.children) part.receiveShadow = true;
  return group;
};
