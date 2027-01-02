import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DynamicDrawUsage,
  Points,
  ShaderMaterial,
  Vector3,
  type Fog,
} from "three";

import { GLOW_ORDER } from "./constants";

/** Glow around lamps, without drawing the picture twice as a bloom does */
export class Halos extends Points<BufferGeometry, ShaderMaterial> {
  private written = 0;
  private readonly capacity: number;
  private readonly color = new Color();

  /** @param capacity - most lamps there can be */
  constructor(capacity: number) {
    const geometry = new BufferGeometry();
    for (const [name, size] of [
      ["position", 3],
      ["aim", 3],
      ["tint", 3],
      ["size", 1],
    ] as const)
      geometry.setAttribute(
        name,
        new BufferAttribute(new Float32Array(capacity * size), size).setUsage(
          DynamicDrawUsage,
        ),
      );
    super(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: AdditiveBlending,
        toneMapped: false,
        uniforms: {
          strength: { value: 1 },
          near: { value: 1 },
          far: { value: 1 },
        },
        vertexShader: /* glsl */ `
          attribute vec3 aim;
          attribute vec3 tint;
          attribute float size;
          uniform float strength;
          uniform float near;
          uniform float far;
          varying vec3 vTint;
          void main() {
            vec4 seen = viewMatrix * vec4( position, 1.0 );
            vec3 towards = normalize( cameraPosition - position );
            // Lamps that aim nowhere are seen from every side
            float turned = dot( aim, aim ) > 0.0 ? smoothstep( 0.1, 0.95, dot( aim, towards ) ) : 1.0;
            float away = -seen.z;
            // Light goes farther through fog than the things it shines on
            float clear = 1.0 - smoothstep( near, far * 1.6, away );
            vTint = tint * strength * turned * clear;
            gl_Position = projectionMatrix * seen;
            gl_PointSize = clamp( size * projectionMatrix[ 1 ][ 1 ] * 700.0 / max( 0.5, away ), 2.0, 180.0 );
            if ( turned * clear < 0.01 ) gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );
          }`,
        fragmentShader: /* glsl */ `
          varying vec3 vTint;
          void main() {
            float away = length( gl_PointCoord - 0.5 ) * 2.0;
            float glow = max( 0.0, 1.0 - away );
            gl_FragColor = vec4( vTint * ( glow * glow * 0.45 + smoothstep( 0.25, 0.0, away ) ), 1.0 );
          }`,
      }),
    );
    this.capacity = capacity;
    this.renderOrder = GLOW_ORDER;
    this.frustumCulled = false;
  }

  /** Before the lamps of a frame */
  begin(): void {
    this.written = 0;
  }

  /**
   * @param place - of the lamp
   * @param aim - where it shines, or a zero vector for every side
   * @param tint - color
   * @param size - across (m)
   */
  put(place: Vector3, aim: Vector3, tint: number, size: number): void {
    if (this.written >= this.capacity) return;
    const { position, aim: aims, tint: tints, size: sizes } = this.attributes;
    const slot = this.written;
    this.written += 1;
    position.setXYZ(slot, place.x, place.y, place.z);
    aims.setXYZ(slot, aim.x, aim.y, aim.z);
    const { r, g, b } = this.color.set(tint);
    tints.setXYZ(slot, r, g, b);
    sizes.setX(slot, size);
  }

  /** After the lamps of a frame */
  show(): void {
    this.geometry.setDrawRange(0, this.written);
    for (const attribute of Object.values(this.attributes)) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, this.written * attribute.itemSize);
      attribute.needsUpdate = true;
    }
  }

  /**
   * @param strength - 0 to 1
   * @param fog - of this frame
   */
  shine(strength: number, { near, far }: Fog): void {
    this.visible = strength > 0.01;
    const { uniforms } = this.material;
    uniforms.strength.value = strength;
    uniforms.near.value = near;
    uniforms.far.value = far;
  }

  private get attributes() {
    const { attributes } = this.geometry;
    return attributes as Record<
      "position" | "aim" | "tint" | "size",
      BufferAttribute
    >;
  }
}
