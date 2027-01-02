import { MathUtils, SpotLight, type Object3D } from "three";

import { Beam, MASS_HEIGHT } from "@/features/driving/sim";

import { BODY_SHIFT } from "../car";
import { HEADLIGHT_COLOR } from "./constants";

/** Half the width of the light (degrees), and where it meets the ground (m) */
const SHAPE = {
  low: { angle: 31, drop: 1.05, reach: 62 },
  high: { angle: 24, drop: 0.25, reach: 190 },
} as const;

const AHEAD = 30;

/** Headlights of the player's car: one light for both lamps, they are close */
export class BeamLight extends SpotLight {
  /** @param car - what carries it */
  constructor(car: Object3D) {
    super(HEADLIGHT_COLOR, 0);
    this.penumbra = 0.85;
    this.decay = 1.25;
    this.position.set(0, 0.72 - MASS_HEIGHT, 2.05 + BODY_SHIFT);
    car.add(this, this.target);
  }

  /**
   * It is always part of the scene: lights that come and go make every shader
   * start again
   * @param beam - what the driver chose
   * @param strength - from the options
   */
  show(beam: Beam, strength: number): void {
    this.intensity = beam === Beam.Off ? 0 : strength;
    if (beam === Beam.Off) return;
    const { angle, drop, reach } = SHAPE[beam];
    if (beam === Beam.High) this.intensity *= 2.2;
    this.angle = MathUtils.degToRad(angle);
    this.distance = reach;
    this.target.position.set(
      0,
      this.position.y - drop,
      this.position.z + AHEAD,
    );
  }
}
