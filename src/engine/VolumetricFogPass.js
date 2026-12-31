/**
 * Volumetric fog pass — height-based fog pooling for bayou, valleys, and low streets.
 * WebGL2 compatible, zero per-frame allocations.
 */
import * as THREE from 'three';

export function createVolumetricFogMaterial({
  color = 0x5ea8a2,
  opacity = 0.24,
} = {}) {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    uniforms: {
      uFogColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
      uTime: { value: 0 },
      uWindDir: { value: new THREE.Vector2(0.86, 0.5) },
      uSunColor: { value: new THREE.Color(0xffb884) },
      uSunBacklight: { value: 0.35 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying float vRadial;
      void main() {
        vUv = uv;
        vRadial = length((uv - 0.5) * 2.0);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uFogColor;
      uniform float uOpacity;
      uniform float uTime;
      uniform vec2 uWindDir;
      uniform vec3 uSunColor;
      uniform float uSunBacklight;
      varying vec2 vUv;
      varying float vRadial;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      void main() {
        vec2 p = vUv * 4.5 - uWindDir * uTime * 0.09;
        float wisp = vnoise(p) * 0.65 + vnoise(p * 2.1 + uTime * 0.04) * 0.35;
        float edge = smoothstep(1.0, 0.18, vRadial);
        float alpha = wisp * edge * uOpacity;
        if (alpha < 0.008) discard;
        vec3 col = mix(uFogColor, uSunColor, clamp(uSunBacklight * wisp * 0.42, 0.0, 0.55));
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export const VOLUMETRIC_FOG_VERSION = 1;