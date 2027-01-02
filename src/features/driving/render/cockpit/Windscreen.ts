import {
  BoxGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  BufferGeometry,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  Vector3,
  Vector4,
} from "three";

import { CABIN } from "../car";

/** Later than everything seen through the glass */
const ORDER = 6;

/** Wipers on the glass: pivot from the middle and from below, length (m) */
const WIPERS = [
  { x: 0.56, y: 0.015, length: 0.6 },
  { x: -0.08, y: 0.015, length: 0.52 },
] as const;

/** They rest flat, and turn this far (rad) */
const REST = 0.06;
const SWEEP = 1.72;

/** One way and back (s), and the wait after it in little rain */
const STROKE = 1.15;
const WAIT = 2.2;

/** Drops need this long to cover the glass (s) */
const COVER = 2.6;

/** Drops on the glass in front of the driver, and the wipers that take them */
export class Windscreen {
  readonly root = new Group();
  private readonly arms: Group[];
  private readonly drops: Mesh<BufferGeometry, ShaderMaterial>;
  /** Since the last stroke began (s) */
  private clock = 0;
  private working = false;

  constructor() {
    const { beltFront, roofFront } = CABIN;
    const bottom = new Vector3(0, beltFront.y, beltFront.z);
    const up = new Vector3(0, roofFront.y, roofFront.z).sub(bottom);
    const height = up.length();
    up.normalize();
    const right = new Vector3(1, 0, 0);
    // On the glass, X goes to the driver's side and Y up along it
    this.root.applyMatrix4(
      new Matrix4()
        .makeBasis(right, up, new Vector3().crossVectors(right, up))
        .setPosition(bottom),
    );

    const [low, high] = [beltFront.x, roofFront.x];
    const geometry = new BufferGeometry();
    geometry.setAttribute(
      "position",
      new Float32BufferAttribute(
        [
          [-low, 0],
          [low, 0],
          [high, height],
          [-low, 0],
          [high, height],
          [-high, height],
        ].flatMap(([x, y]) => [x, y, 0]),
        3,
      ),
    );
    this.drops = new Mesh(
      geometry,
      new ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: DoubleSide,
        toneMapped: false,
        uniforms: {
          rain: { value: 0 },
          clock: { value: 0 },
          period: { value: STROKE },
          tint: { value: new Color() },
          wipers: {
            value: WIPERS.map(
              ({ x, y, length }) => new Vector4(x, y, length, 0),
            ),
          },
        },
        vertexShader: /* glsl */ `
          varying vec2 vAt;
          void main() {
            vAt = position.xy;
            gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
          }`,
        fragmentShader: /* glsl */ `
          uniform float rain;
          uniform float clock;
          uniform float period;
          uniform vec3 tint;
          uniform vec4 wipers[ 2 ];
          varying vec2 vAt;
          const float STROKE = ${STROKE.toFixed(3)};
          vec3 hash( vec2 at ) {
            vec3 p = fract( at.xyx * vec3( 0.1031, 0.103, 0.0973 ) );
            p += dot( p, p.yxz + 33.33 );
            return fract( ( p.xxy + p.yzz ) * p.zyx );
          }
          // Time since a wiper went over this place
          float dryFor( vec2 at ) {
            float since = 20.0;
            for ( int i = 0; i < 2; i ++ ) {
              vec2 from = at - wipers[ i ].xy;
              float away = length( from );
              // Mirrored: they turn from the left side of the car to the right
              float turn = ( atan( from.y, from.x ) - ${REST.toFixed(3)} ) / ${SWEEP.toFixed(3)};
              if ( away > wipers[ i ].z || away < 0.12 || turn < 0.0 || turn > 1.0 ) continue;
              float there = acos( 1.0 - 2.0 * turn ) / 6.2831853 * STROKE;
              since = min( since, mod( clock - there, period ) );
              since = min( since, mod( clock - ( STROKE - there ), period ) );
            }
            return since;
          }
          float layer( vec2 at, float cell, float seed, float share ) {
            vec2 place = at / cell;
            vec3 lot = hash( floor( place ) + seed );
            vec2 middle = 0.3 + 0.4 * lot.xy;
            float size = 0.12 + 0.2 * lot.z;
            vec2 from = fract( place ) - middle;
            float drop = smoothstep( size, size * 0.55, length( from * vec2( 1.0, 0.85 ) ) );
            // A drop shows the sky upside down: bright below
            return drop * step( hash( floor( place ) + seed + 7.0 ).x, share ) * ( 0.62 - from.y / size * 0.5 );
          }
          void main() {
            float share = rain * ( 1.0 - exp( -dryFor( vAt ) / ${COVER.toFixed(3)} ) );
            float drops = max( layer( vAt, 0.011, 3.0, share * 0.6 ), layer( vAt + 0.004, 0.021, 41.0, share * 0.42 ) );
            if ( drops < 0.02 ) discard;
            gl_FragColor = vec4( tint * ( 0.45 + drops * 0.9 ), 0.5 );
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.drops.renderOrder = ORDER;

    const rubber = new MeshStandardMaterial({
      color: 0x101214,
      roughness: 0.8,
    });
    this.arms = WIPERS.map(({ x, y, length }) => {
      const arm = new Group();
      const blade = new Mesh(
        new BoxGeometry(length - 0.12, 0.012, 0.01).translate(
          (length + 0.12) / 2,
          0,
          0.012,
        ),
        rubber,
      );
      const lever = new Mesh(
        new BoxGeometry(length * 0.6, 0.008, 0.01).translate(
          length * 0.3,
          0,
          0.02,
        ),
        rubber,
      );
      arm.add(blade, lever);
      arm.position.set(x, y, 0);
      return arm;
    });
    this.root.add(this.drops, ...this.arms);
  }

  /**
   * @param rain - 0 to 1
   * @param air - color of what is outside
   * @param elapsed - frame time (s)
   */
  update(rain: number, air: Color, elapsed: number): void {
    const { uniforms } = this.drops.material;
    const period = STROKE + WAIT * (1 - rain);
    this.clock += elapsed;
    if (this.clock >= period) {
      // A stroke that has begun is always finished
      this.clock = this.working && rain > 0.03 ? this.clock % period : 0;
      this.working = rain > 0.03;
    }
    if (!this.working && rain > 0.03) {
      this.working = true;
      this.clock = 0;
    }
    if (!this.working) this.clock = 0;
    const share = Math.min(1, this.clock / STROKE);
    const turn = REST + (SWEEP * (1 - Math.cos(share * Math.PI * 2))) / 2;
    for (const arm of this.arms) arm.rotation.z = turn;
    this.drops.visible = rain > 0.03;
    uniforms.rain.value = rain;
    uniforms.clock.value = this.clock;
    uniforms.period.value = period;
    uniforms.tint.value.copy(air).multiplyScalar(1.15).addScalar(0.06);
  }
}
