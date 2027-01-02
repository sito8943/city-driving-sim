import {
  Color,
  Mesh,
  MeshStandardMaterial,
  type Material,
  type Object3D,
} from "three";

import { LAMP_HEIGHT, type Post } from "@/features/driving/sim";

import { LAMP_COLOR } from "./constants";
import { createLampMap } from "./lampMap";

const VERTEX = /* glsl */ `
vec4 lookAt = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  lookAt = instanceMatrix * lookAt;
#endif
vLook = ( modelMatrix * lookAt ).xyz;
`;

const FRAGMENT = /* glsl */ `
varying vec3 vLook;
uniform float uWater;
uniform float uLamps;
uniform float uLampHeight;
uniform vec3 uLampColor;
uniform vec4 uLampArea;
uniform sampler2D uLampMap;
float lookHash( vec2 at ) {
  vec3 p = fract( at.xyx * 0.1031 );
  p += dot( p, p.yzx + 33.33 );
  return fract( ( p.x + p.y ) * p.z );
}
float lookNoise( vec2 at ) {
  vec2 cell = floor( at );
  vec2 part = fract( at );
  part = part * part * ( 3.0 - 2.0 * part );
  return mix(
    mix( lookHash( cell ), lookHash( cell + vec2( 1.0, 0.0 ) ), part.x ),
    mix( lookHash( cell + vec2( 0.0, 1.0 ) ), lookHash( cell + 1.0 ), part.x ),
    part.y
  );
}
`;

/** Water makes flat ground darker and smooth, and stands in puddles */
const WET = /* glsl */ `
float lookUp = dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
float wet = 0.0;
#ifndef KEEPS_DRY
  if ( uWater > 0.0 ) {
    wet = uWater * smoothstep( 0.6, 0.95, lookUp );
    float puddle = smoothstep( 0.63, 0.76, lookNoise( vLook.xz * 0.27 ) * 0.7 + lookNoise( vLook.xz * 1.3 ) * 0.3 );
    diffuseColor.rgb *= 1.0 - wet * mix( 0.42, 0.55, puddle );
    roughnessFactor = mix( roughnessFactor, mix( 0.42, 0.1, puddle ), wet );
  }
#endif
`;

/** Street lamps shine down: most on the ground, and some on walls */
const LAMPS = /* glsl */ `
if ( uLamps > 0.0 ) {
  #ifdef KEEPS_DRY
    // The dials light up the inside of the car a little
    reflectedLight.indirectDiffuse += min( material.diffuseContribution, vec3( 0.06 ) ) * vec3( 0.42, 0.5, 0.62 ) * uLamps * 0.26;
  #endif
  vec2 lookPlace = ( vLook.xz - uLampArea.xy ) * uLampArea.zw;
  if ( lookPlace == clamp( lookPlace, 0.0, 1.0 ) ) {
    float lamp = texture2D( uLampMap, lookPlace ).r * uLamps;
    lamp *= 1.0 - smoothstep( uLampHeight * 0.55, uLampHeight + 2.0, vLook.y );
    lamp *= 0.4 + 0.6 * max( 0.0, lookUp );
    #ifdef KEEPS_DRY
      // The roof keeps most of it out too
      lamp *= 0.25;
    #endif
    // Far ahead a wet road is a mirror of the lamps
    float graze = pow( 1.0 - saturate( dot( normal, normalize( vViewPosition ) ) ), 4.0 );
    reflectedLight.directSpecular += uLampColor * lamp * wet * graze * 0.35;
    reflectedLight.directDiffuse += material.diffuseContribution * uLampColor * lamp;
  }
}
`;

/** Glows at night with this strength. Set on a material by whoever makes it */
const GLOW = "nightGlow";

/** @param strength - of `emissive` when it is completely dark */
export const glowsAtNight = <M extends MeshStandardMaterial>(
  material: M,
  strength: number,
): M => {
  material.emissiveIntensity = 0;
  material.userData[GLOW] = strength;
  return material;
};

/**
 * What water and street lamps do to everything, in the shader of each material.
 * Real lamps would cost too much: there are hundreds
 */
export class WorldLook {
  private readonly uniforms = {
    uWater: { value: 0 },
    uLamps: { value: 0 },
    uLampHeight: { value: LAMP_HEIGHT },
    uLampColor: { value: new Color(LAMP_COLOR) },
    uLampArea: { value: createLampMap([]).area },
    uLampMap: { value: createLampMap([]).texture },
  };
  private readonly known = new Set<Material>();
  private readonly glowing: Array<[MeshStandardMaterial, number]> = [];

  /** @param lamps - street lamps of the place */
  constructor(lamps: readonly Post[]) {
    const { texture, area } = createLampMap(lamps);
    this.uniforms.uLampMap.value = texture;
    this.uniforms.uLampArea.value = area;
  }

  /**
   * Call for everything that is added to the scene, before it is drawn
   * @param dry - under a roof
   */
  apply(root: Object3D, dry = false): void {
    root.traverse((part) => {
      if (!(part instanceof Mesh)) return;
      const materials: unknown[] = [part.material].flat();
      for (const one of materials)
        if (one instanceof MeshStandardMaterial) this.change(one, dry);
    });
  }

  /**
   * @param water - on the road, 0 to 1
   * @param night - how much the lamps are needed, 0 to 1
   * @param lampLight - strength of the street lamps
   */
  update(water: number, night: number, lampLight: number): void {
    this.uniforms.uWater.value = water;
    this.uniforms.uLamps.value = night * lampLight;
    for (const [material, strength] of this.glowing)
      material.emissiveIntensity = strength * night;
  }

  dispose(): void {
    this.uniforms.uLampMap.value.dispose();
  }

  private change(material: MeshStandardMaterial, dry: boolean): void {
    if (this.known.has(material)) return;
    this.known.add(material);
    const glow: unknown = material.userData[GLOW];
    if (typeof glow === "number") this.glowing.push([material, glow]);
    if (dry) material.defines = { ...material.defines, KEEPS_DRY: "" };
    material.customProgramCacheKey = () => (dry ? "look-dry" : "look");
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, this.uniforms);
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vLook;")
        .replace(
          "#include <project_vertex>",
          `#include <project_vertex>\n${VERTEX}`,
        );
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", `#include <common>\n${FRAGMENT}`)
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>\n${WET}`,
        )
        .replace(
          "#include <lights_fragment_end>",
          `#include <lights_fragment_end>\n${LAMPS}`,
        );
    };
    material.needsUpdate = true;
  }
}
