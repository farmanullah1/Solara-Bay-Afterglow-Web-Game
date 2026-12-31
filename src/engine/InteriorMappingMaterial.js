/**
 * Interior Mapping Material — shader-only parallax room interiors behind building windows.
 * Zero extra geometry or draw calls. Reuses the interior parallax logic from CinematicShaders.
 */
import * as THREE from 'three';

export function createInteriorMappingMaterial({
  tint = 0x1e3b4e,
  nightWeight = 0.55,
} = {}) {
  return new THREE.ShaderMaterial({
    fog: true,
    uniforms: {
      uGlassTint: { value: new THREE.Color(tint) },
      uNightWeight: { value: nightWeight },
      uTime: { value: 0 },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vViewDir = normalize(cameraPosition - wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uGlassTint;
      uniform float uNightWeight;
      uniform float uTime;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vViewDir;

      float hash21(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec2 grid = vec2(6.0, 12.0);
        vec2 cell = floor(vUv * grid);
        vec2 local = fract(vUv * grid) - 0.5;
        float seed = hash21(cell + floor(vWorldPos.xz * 0.1));

        vec2 interiorUv = local - clamp(vViewDir.xy * 0.25, vec2(-0.22), vec2(0.22));
        float backWall = smoothstep(0.45, 0.05, max(abs(interiorUv.x), abs(interiorUv.y)));
        float blindLine = 0.85 + 0.15 * sin(vUv.y * grid.y * 28.0);
        float litChance = step(0.32, seed);
        vec3 roomLight = seed > 0.86 ? vec3(1.0, 0.25, 0.64) : (seed > 0.52 ? vec3(1.0, 0.78, 0.48) : vec3(0.34, 0.90, 0.96));
        float mullion = smoothstep(0.44, 0.49, max(abs(local.x), abs(local.y)));
        vec3 base = mix(uGlassTint, roomLight * (0.28 + backWall * 0.72) * blindLine, litChance * (0.18 + uNightWeight * 0.76));
        base = mix(base, vec3(0.05, 0.08, 0.13), mullion);
        gl_FragColor = vec4(base, 1.0);
      }
    `,
  });
}

export const INTERIOR_MAPPING_VERSION = 1;