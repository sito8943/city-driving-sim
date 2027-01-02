import {
  BufferAttribute,
  BufferGeometry,
  Color,
  LineSegments,
  ShaderMaterial,
  Vector3,
} from "three";

import { seededRandom } from "@/features/driving/sim";

import { DETAIL_LAYER } from "../visibility";
import { GLOW_ORDER } from "./constants";

/** Most drops there can be */
export const MOST_DROPS = 12000;

/** They fall inside of this box around the camera (m) */
const BOX = new Vector3(34, 16, 34);

/** Speed of a drop (m/s), and how long an eye keeps its trace (s) */
const FALL = new Vector3(0.8, -8.5, 0.3);
const TRACE = 0.022;

/** Inside of a car, drops closer than this are on the roof (m) */
const ROOF = 2.3;

/** Falling rain. All of it moves in the shader */
export class Rain extends LineSegments<BufferGeometry, ShaderMaterial> {
  private readonly last = new Vector3();
  private readonly speed = new Vector3();
  private clock = 0;

  constructor() {
    const random = seededRandom(404);
    const seeds = new Float32Array(MOST_DROPS * 2 * 3);
    // Each drop is a line: its two ends start in the same place
    const ends = new Float32Array(MOST_DROPS * 2);
    for (let drop = 0; drop < MOST_DROPS; drop += 1) {
      const place = [random(), random(), random()];
      seeds.set([...place, ...place], drop * 6);
      ends[drop * 2 + 1] = 1;
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute("position", new BufferAttribute(seeds, 3));
    geometry.setAttribute("end", new BufferAttribute(ends, 1));
    super(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        toneMapped: false,
        uniforms: {
          box: { value: BOX },
          fallen: { value: new Vector3() },
          trace: { value: new Vector3() },
          roof: { value: 0 },
          tint: { value: new Color() },
        },
        vertexShader: /* glsl */ `
          attribute float end;
          uniform vec3 box;
          uniform vec3 fallen;
          uniform vec3 trace;
          uniform float roof;
          varying float vShade;
          void main() {
            vec3 at = mod( position * box + fallen - cameraPosition, box ) - box * 0.5;
            float away = length( at );
            vShade = ( 1.0 - smoothstep( 10.0, 17.0, away ) ) * step( roof, length( at.xz ) );
            at += trace * end;
            gl_Position = projectionMatrix * viewMatrix * vec4( cameraPosition + at, 1.0 );
          }`,
        fragmentShader: /* glsl */ `
          uniform vec3 tint;
          varying float vShade;
          void main() {
            gl_FragColor = vec4( tint, 0.34 * vShade );
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.frustumCulled = false;
    this.renderOrder = GLOW_ORDER;
    // Too thin for a mirror
    this.layers.set(DETAIL_LAYER);
  }

  /**
   * @param rain - 0 to 1
   * @param drops - how many at most
   * @param camera - where it is seen from
   * @param inside - in the car
   * @param air - color of the air
   * @param elapsed - frame time (s)
   */
  update(
    rain: number,
    drops: number,
    camera: Readonly<Vector3>,
    inside: boolean,
    air: Color,
    elapsed: number,
  ): void {
    this.visible = rain > 0.02;
    if (elapsed > 0) {
      const moved = this.last.sub(camera).divideScalar(-elapsed);
      // A jump is another place, not speed
      if (moved.length() > 90) moved.setScalar(0);
      this.speed.lerp(moved, 0.3);
    }
    this.last.copy(camera);
    if (!this.visible) return;
    this.clock += elapsed;
    this.geometry.setDrawRange(0, Math.round(rain * drops) * 2);
    const { fallen, trace, roof, tint } = this.material.uniforms;
    fallen.value.copy(FALL).multiplyScalar(this.clock);
    trace.value.copy(FALL).sub(this.speed).multiplyScalar(TRACE);
    roof.value = inside ? ROOF : 0;
    tint.value.copy(air).multiplyScalar(1.25).addScalar(0.1);
  }
}
