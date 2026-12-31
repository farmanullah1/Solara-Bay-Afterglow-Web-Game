import * as THREE from 'three';

/**
 * Zero-allocation unified coastal wind vector with gust modulation.
 * Shared across palm fronds, dune/verge grass, banners, and bayou mist wisps.
 */
export function sampleUnifiedWind(timeSec = 0, overcast = 0, wetness = 0, out = null) {
  const t = Number(timeSec) || 0;
  const gust = 0.65 + 0.35 * Math.sin(t * 0.43) + 0.18 * Math.sin(t * 1.17 + 1.3);
  const strength = Math.max(0.25, (0.9 + Math.max(0, overcast) * 0.65 + Math.max(0, wetness) * 0.28) * gust);
  const dirAngle = 0.52 + 0.16 * Math.sin(t * 0.19);
  const x = Math.cos(dirAngle);
  const z = Math.sin(dirAngle);
  if (out) {
    out.x = x;
    out.z = z;
    out.strength = strength;
    out.gust = gust;
    return out;
  }
  return { x, z, strength, gust };
}

/**
 * Upgrades an existing MeshStandardMaterial (e.g. instanced Glassline / Strip windows)
 * with shader-only 3D interior parallax mapping: recessed rooms, ceiling/floor depth,
 * Venetian blinds, varied warm/cyan/magenta lighting, and furniture silhouettes.
 * Zero extra geometry or draw calls.
 */
export function applyInteriorParallaxHook(material, uniforms = null) {
  if (!material) return uniforms;
  const shared = uniforms || {
    uParallaxNight: { value: 0.55 },
    uParallaxTime: { value: 0 },
  };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uParallaxNight = shared.uParallaxNight;
    shader.uniforms.uParallaxTime = shared.uParallaxTime;
    if (shader.vertexShader.includes('#include <common>')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vPmViewDir;\nvarying float vPmSeed;',
      );
    }
    if (shader.vertexShader.includes('#include <begin_vertex>')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vec4 pmWorldPos = modelMatrix * vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          pmWorldPos = modelMatrix * instanceMatrix * vec4(transformed, 1.0);
          vPmSeed = fract(sin(dot(instanceMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);
        #else
          vPmSeed = fract(sin(dot(pmWorldPos.xz, vec2(12.9898, 78.233))) * 43758.5453);
        #endif
        vPmViewDir = normalize(cameraPosition - pmWorldPos.xyz);`,
      );
    }
    if (shader.fragmentShader.includes('#include <common>')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        `#include <common>
        uniform float uParallaxNight;
        uniform float uParallaxTime;
        varying vec3 vPmViewDir;
        varying float vPmSeed;`,
      );
    }
    if (shader.fragmentShader.includes('#include <emissivemap_fragment>')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Shader-only parallax interior room depth (zero geometry cost)
        vec2 rUv = vMapUv - 0.5;
        vec2 rayOff = clamp(vPmViewDir.xy * 0.28, vec2(-0.26), vec2(0.26));
        vec2 roomUv = rUv - rayOff;
        float ceiling = smoothstep(0.22, 0.46, roomUv.y);
        float floorBand = smoothstep(-0.24, -0.46, roomUv.y);
        float wallEdge = smoothstep(0.32, 0.48, abs(roomUv.x));
        float blinds = 0.84 + 0.16 * step(0.35, fract(vMapUv.y * 12.0));
        float furniture = step(0.45, fract(vPmSeed * 7.3 + floor(vMapUv.x * 2.0) * 0.37)) * smoothstep(-0.08, -0.42, roomUv.y) * smoothstep(0.42, 0.08, abs(roomUv.x + (vPmSeed - 0.5) * 0.3));
        vec3 warmLamp = vec3(1.0, 0.72, 0.42);
        vec3 coolOffice = vec3(0.32, 0.88, 0.96);
        vec3 neonAccent = vec3(1.0, 0.25, 0.64);
        vec3 roomTint = vPmSeed > 0.78 ? neonAccent : (vPmSeed > 0.42 ? warmLamp : coolOffice);
        float roomMask = (1.0 - wallEdge * 0.52) * (1.0 - furniture * 0.62) * (0.65 + ceiling * 0.35 + floorBand * 0.18);
        float powerFlicker = 0.95 + 0.05 * sin(uParallaxTime * 1.4 + vPmSeed * 31.4);
        totalEmissiveRadiance += roomTint * roomMask * blinds * powerFlicker * (0.22 + uParallaxNight * 0.58);`,
      );
    }
  };
  material.customProgramCacheKey = () => 'interior-parallax-room-v1';
  material.needsUpdate = true;
  return shared;
}

/**
 * Adds a standalone ShaderMaterial for hero glass towers using full ray-projected
 * interior parallax rooms (walls, ceiling, blinds, furniture, warm/cool lighting).
 */
export function createInteriorParallaxMaterial({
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

        // Ray-projected room depth behind each curtain-wall bay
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

/**
 * Translucent backlit height-based coastal & Bayou mist shader.
 * Pools low along Gator Mist Bayou and shorelines with wind-drifted noise wisps.
 */
export function createBayouHeightFogMaterial({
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
