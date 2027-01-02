import {
  AdditiveBlending,
  Group,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type Fog,
  type Matrix4,
} from "three";

import { CulledInstances } from "../visibility";
import { Halos, HEADLIGHT_COLOR, TAIL_COLOR } from "../weather";
import { beamTexture } from "./textures";

/** Places of the lamps, from the ground below the middle of the car (m) */
const HEAD = { x: 0.64, y: 0.66, z: 2.05 } as const;
const TAIL = { x: 0.68, y: 0.78, z: -2.06 } as const;

/** Light of a car on the road: over the sidewalk, so it is never cut (m) */
const POOL = { width: 8.5, length: 19, start: 2, y: 0.15 } as const;

const SIDES = [1, -1];

/** Light that the lamps of other cars throw, without real lights */
export class CarGlow {
  readonly root = new Group();
  private readonly halos: Halos;
  private readonly pools: CulledInstances;
  private readonly light = new MeshBasicMaterial({
    map: beamTexture(),
    color: HEADLIGHT_COLOR,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
  });
  private count = 0;
  private readonly place = new Vector3();
  private readonly aim = new Vector3();

  /** @param cars - most there can be */
  constructor(cars: number) {
    this.halos = new Halos(cars * 4);
    this.pools = new CulledInstances(
      new PlaneGeometry(POOL.width, POOL.length)
        .rotateX(-Math.PI / 2)
        // The picture starts at the car
        .rotateY(Math.PI)
        .translate(0, POOL.y, POOL.start + POOL.length / 2),
      this.light,
      cars,
    );
    this.pools.castShadow = false;
    this.pools.receiveShadow = false;
    this.pools.renderOrder = 3;
    this.root.add(this.pools, this.halos);
  }

  /** Before the cars of a frame */
  begin(): void {
    this.count = 0;
    this.halos.begin();
  }

  /** @param body - place of the car */
  add(body: Matrix4, braking: boolean): void {
    this.pools.setMatrixAt(this.count, body);
    this.count += 1;
    const { place, aim, halos } = this;
    aim.setFromMatrixColumn(body, 2).normalize();
    for (const side of SIDES) {
      place.set(side * HEAD.x, HEAD.y, HEAD.z).applyMatrix4(body);
      halos.put(place, aim, HEADLIGHT_COLOR, 0.95);
    }
    aim.negate();
    for (const side of SIDES) {
      place.set(side * TAIL.x, TAIL.y, TAIL.z).applyMatrix4(body);
      halos.put(place, aim, TAIL_COLOR, braking ? 0.8 : 0.4);
    }
  }

  /** After the cars of a frame */
  show(): void {
    this.pools.show(this.count, 0);
    this.halos.show();
  }

  /**
   * @param on - whether cars have their lights on
   * @param dark - 0 to 1: by day they shine on nothing
   */
  shine(on: boolean, dark: number, fog: Fog): void {
    this.halos.shine(on ? 0.45 + 0.55 * dark : 0, fog);
    this.light.opacity = dark * 0.32;
    if (!on || dark < 0.05) this.pools.visible = false;
  }
}
