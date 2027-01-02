import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CircleGeometry,
  Color,
  DirectionalLight,
  Float32BufferAttribute,
  Fog,
  Group,
  HemisphereLight,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  type Scene,
  SphereGeometry,
  Vector2,
  Vector3,
  type Material,
  type WebGLRenderer,
} from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";

import { heightOf, seededRandom, type Weather } from "@/features/driving/sim";

import type { GraphicsOptions } from "../options";
import { SkyReflection } from "./SkyReflection";

const { lerp, smoothstep } = MathUtils;

/** After everything solid: most of it is hidden, and it is slow to draw */
const ORDER = { sky: 2, veil: 2.5, stars: 3 } as const;

/** Distance of what is on the sky (m) */
const FAR = { stars: 640, moon: 630, veil: 660 } as const;

const STARS = 900;

/** Towards the moon: high, and away from the evening sun */
const TO_MOON = new Vector3(0.55, 0.62, 0.56).normalize();

const SUN = { high: new Color(0xfff1dc), low: new Color(0xff9a58) };
const MOON = new Color(0x9fb6e8);
const AIR = {
  day: new Color(0xb9cbdc),
  grey: new Color(0x98a2ab),
  dusk: new Color(0xd6a07c),
  night: new Color(0x0c121d),
};
const ABOVE = { day: new Color(0xcfe2f5), night: new Color(0x7f97c8) };

/** The sky is painted again when it is this different */
const REPAINT = { turn: MathUtils.degToRad(4), change: 0.06 } as const;

/** Height of the clouds that the wind carries (m) */
const CLOUD_HEIGHT = 1600;

/** What the sky asks the time for, and where the clouds are instead */
const CLOUD_CODE = [
  ["vec2 driftUV = vec2( time * cloudSpeed );", "vec2 driftUV = cloudPlace;"],
  ["float evolve = time * cloudSpeed * 200.0;", "float evolve = cloudShape;"],
  [
    "uniform float cloudSpeed;",
    "uniform vec2 cloudPlace;\nuniform float cloudShape;",
  ],
] as const;

/** Sky whose clouds the simulation moves, with wind from any side */
const createSky = (): Sky => {
  const sky = new Sky();
  const { material } = sky;
  for (const [from, to] of CLOUD_CODE) {
    if (!material.fragmentShader.includes(from))
      throw new Error(`The sky of three.js has changed: no "${from}"`);
    material.fragmentShader = material.fragmentShader.replace(from, to);
  }
  material.uniforms.cloudPlace = { value: new Vector2() };
  material.uniforms.cloudShape = { value: 0 };
  return sky;
};

/** Behind everything, however near a camera stops seeing: as `Sky` does */
const putLast = (material: Material): void => {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\ngl_Position.z = gl_Position.w;",
    );
  };
};

const createStars = (): Points<BufferGeometry, PointsMaterial> => {
  const random = seededRandom(1969);
  const places: number[] = [];
  while (places.length < STARS * 3) {
    const [x, y, z] = [random() * 2 - 1, random(), random() * 2 - 1];
    const length = Math.hypot(x, y, z);
    if (length > 1 || length < 0.1 || y / length < 0.04) continue;
    for (const part of [x, y, z]) places.push((part / length) * FAR.stars);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(places, 3));
  const stars = new Points(
    geometry,
    new PointsMaterial({
      color: 0xdfe8ff,
      size: 1.6,
      sizeAttenuation: false,
      fog: false,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      blending: AdditiveBlending,
    }),
  );
  stars.renderOrder = ORDER.stars;
  stars.frustumCulled = false;
  return stars;
};

/** Sky, sun, moon and fog, as the clock and the weather ask for */
export class Daylight {
  /** Lights the scene. The moon takes its place at night */
  readonly sun = new DirectionalLight();
  readonly fog = new Fog(0xffffff);
  readonly skyLight = new HemisphereLight(0xffffff, 0x5d6b45);
  /** What is always as far away: follows the camera */
  readonly dome = new Group();
  /** Direction of the light with shadows, unit vector */
  readonly toSun = new Vector3(0, 1, 0);
  /** Color of the air, for what shines through it */
  readonly air = new Color();
  exposure = 1;
  private readonly sky = createSky();
  private readonly stars = createStars();
  private readonly moon = new Mesh(
    new CircleGeometry(8, 32),
    new MeshBasicMaterial({
      color: 0xe9eef8,
      fog: false,
      transparent: true,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  /** Hides the sky in the rain and in fog */
  private readonly veil = new Mesh(
    new SphereGeometry(FAR.veil, 24, 12),
    new MeshBasicMaterial({
      side: BackSide,
      fog: false,
      transparent: true,
      toneMapped: false,
      depthWrite: false,
    }),
  );
  private readonly scene: Scene;
  private readonly reflection: SkyReflection;
  private painted: { sun: Vector3; look: readonly number[] } | undefined;

  constructor(renderer: WebGLRenderer, scene: Scene) {
    this.scene = scene;
    this.reflection = new SkyReflection(renderer);
    const { sky, moon, veil, stars } = this;
    sky.scale.setScalar(1400);
    sky.renderOrder = ORDER.sky;
    veil.renderOrder = ORDER.veil;
    moon.renderOrder = ORDER.stars;
    const { uniforms } = sky.material;
    uniforms.rayleigh.value = 1.1;
    uniforms.mieCoefficient.value = 0.008;
    uniforms.mieDirectionalG.value = 0.8;
    for (const { material } of [veil, moon, stars]) putLast(material);
    moon.position.copy(TO_MOON).multiplyScalar(FAR.moon);
    moon.lookAt(0, 0, 0);
    this.dome.add(sky, veil, stars, moon);
    scene.environmentIntensity = 0.16;
    scene.fog = this.fog;
    scene.add(this.dome, this.sun, this.sun.target, this.skyLight);
  }

  /** @param weather - of this frame */
  update(weather: Weather, graphics: Readonly<GraphicsOptions>): void {
    const { sun, dark, air } = weather;
    const height = heightOf(sun);
    /** From night to a low sun */
    const light = smoothstep(height, -8, 10);
    const overcast = smoothstep(air.clouds, 0.5, 1);
    /** Sun close to the horizon: long shadows, and little light in them */
    const evening = 1 - smoothstep(height, 4, 18);
    const isDay = height > -2;
    this.toSun.copy(isDay ? sun : TO_MOON);
    const shine = isDay
      ? graphics.sunLight * smoothstep(height, -2, 14)
      : graphics.moonLight * dark;
    this.sun.intensity = shine * (1 - 0.94 * overcast) * (1 - 0.7 * air.fog);
    if (isDay)
      this.sun.color.lerpColors(SUN.low, SUN.high, smoothstep(height, 3, 24));
    else this.sun.color.copy(MOON);

    this.skyLight.intensity =
      graphics.skyLight *
      lerp(graphics.nightSky, 1, light) *
      (1 + 0.5 * Math.max(overcast, evening) * light);
    this.skyLight.color.lerpColors(ABOVE.night, ABOVE.day, light);
    this.exposure = lerp(
      graphics.exposure,
      graphics.nightExposure,
      Math.max(dark, evening * 0.8),
    );

    const low = evening * (1 - overcast);
    this.air
      .lerpColors(AIR.day, AIR.grey, overcast)
      .lerp(AIR.dusk, low * 0.7)
      .lerp(AIR.night, 1 - light);
    this.fog.color.copy(this.air);
    const reach = (clear: number, rain: number, fog: number) =>
      lerp(lerp(clear, rain, air.rain), fog, air.fog);
    const { fogStart, fogEnd, rainSight, fogSight } = graphics;
    this.fog.near = reach(fogStart, rainSight * 0.15, 0);
    this.fog.far = Math.max(
      this.fog.near + 1,
      reach(fogEnd, Math.min(rainSight, fogEnd), Math.min(fogSight, fogEnd)),
    );

    this.paint(weather, { overcast, light });
  }

  dispose(): void {
    this.reflection.dispose();
    this.sky.dispose();
    this.sun.dispose();
  }

  private paint(
    { sun, dark, air, clouds }: Weather,
    { overcast, light }: { overcast: number; light: number },
  ): void {
    const { uniforms } = this.sky.material;
    uniforms.sunPosition.value.copy(sun);
    uniforms.cloudCoverage.value = air.clouds;
    uniforms.cloudDensity.value = lerp(0.4, 0.75, overcast);
    // Against the wind: it says which part of the sky is over the camera
    const { cloudScale, cloudElevation, cloudPlace, cloudShape } = uniforms;
    const size =
      cloudScale.value / lerp(1, 0.1, cloudElevation.value) / CLOUD_HEIGHT;
    cloudPlace.value.set(-clouds.x * size, -clouds.z * size);
    cloudShape.value = clouds.shape;
    const hidden = Math.max(
      air.fog,
      air.rain * 0.85,
      // Towns are never completely dark
      dark * 0.6,
    );
    this.veil.material.color.copy(this.air);
    this.veil.material.opacity = hidden;
    this.veil.visible = hidden > 0.01;
    const clear = dark * (1 - overcast) * (1 - Math.max(air.fog, air.rain));
    this.stars.material.opacity = clear;
    this.stars.visible = clear > 0.01;
    this.moon.material.opacity = clear;
    this.moon.visible = clear > 0.01;

    const look = [air.clouds, hidden, light];
    const { painted } = this;
    const same =
      painted &&
      painted.sun.angleTo(sun) < REPAINT.turn &&
      look.every(
        (part, index) => Math.abs(part - painted.look[index]) < REPAINT.change,
      );
    if (same) {
      this.reflection.finish();
      return;
    }
    this.painted = { sun: sun.clone(), look };
    // The same sky lights the scene and shows up in the car paint
    this.reflection.take([this.sky, this.veil]);
    this.scene.environment = this.reflection.texture ?? null;
  }
}
