import {
  BoxGeometry,
  CylinderGeometry,
  Group,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  type Color,
  type Matrix4,
} from "three";

import { CulledInstances } from "../visibility";
import { merge } from "./merge";
import { policeTexture } from "./textures";

/** Places on the car: middle of the roof, and its sides (m) */
const BAR = { y: 1.45, z: -0.4, width: 0.95 } as const;
const BAND = {
  x: 0.877,
  y: 0.62,
  z: -0.05,
  length: 1.75,
  height: 0.3,
} as const;

/** Blue lamps: off and on. Brighter than white, so they shine */
const LAMP = { off: 0x16245c, on: 0x3a6bff, glow: 1.8 } as const;

/** Flashes per second of each side */
const FLASHES = 2.2;

/** What only police cars have: lights on the roof and blue bands */
export class PoliceParts {
  readonly root = new Group();
  private readonly lamps: readonly [CulledInstances, CulledInstances];
  private readonly fixed: readonly CulledInstances[];
  private count = 0;
  private shadows = 0;

  /** @param capacity - most police cars there can be */
  constructor(capacity: number) {
    const lamp = (side: number) =>
      new CulledInstances(
        new CylinderGeometry(0.075, 0.095, 0.36, 12)
          .rotateZ(Math.PI / 2)
          .translate(side * 0.27, BAR.y + 0.07, BAR.z),
        new MeshBasicMaterial({ toneMapped: false }),
        capacity,
      );
    this.lamps = [lamp(1), lamp(-1)];
    const bar = new CulledInstances(
      merge([
        new BoxGeometry(BAR.width, 0.04, 0.22).translate(0, BAR.y, BAR.z),
        new BoxGeometry(0.12, 0.11, 0.18).translate(0, BAR.y + 0.07, BAR.z),
      ]),
      new MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.6 }),
      capacity,
    );
    const material = new MeshStandardMaterial({
      map: policeTexture(),
      roughness: 0.45,
    });
    const band = (side: 1 | -1) =>
      new CulledInstances(
        new PlaneGeometry(BAND.length, BAND.height)
          .rotateY((side * Math.PI) / 2)
          .translate(side * BAND.x, BAND.y, BAND.z),
        material,
        capacity,
      );
    this.fixed = [bar, band(1), band(-1)];
    this.root.add(...this.lamps, ...this.fixed);
  }

  /** Before the cars of a frame */
  begin(): void {
    this.count = 0;
    this.shadows = 0;
  }

  /**
   * @param place - of the body of the car
   * @param color - to work with
   * @param flashing - lights on
   * @param clock - time, to flash with (s)
   * @param castShadow - whether its shadow can be seen
   */
  add(
    place: Matrix4,
    color: Color,
    flashing: boolean,
    clock: number,
    castShadow: boolean,
  ): void {
    const slot = this.count;
    this.count += 1;
    if (castShadow) this.shadows += 1;
    for (const part of this.fixed) part.setMatrixAt(slot, place);
    const phase = (clock * FLASHES) % 1;
    this.lamps.forEach((lamp, side) => {
      // Two short flashes on one side, then on the other
      const own = (phase + side * 0.5) % 1;
      const isOn = flashing && own < 0.4 && own % 0.2 < 0.12;
      lamp.setMatrixAt(slot, place);
      color.set(isOn ? LAMP.on : LAMP.off);
      if (isOn) color.multiplyScalar(LAMP.glow);
      lamp.setColorAt(slot, color);
    });
  }

  /** After the cars of a frame */
  show(): void {
    for (const part of [...this.lamps, ...this.fixed])
      part.show(this.count, this.shadows);
  }
}
