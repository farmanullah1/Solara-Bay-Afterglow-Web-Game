import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {
  createAsphaltTextures,
  createPalmBarkTextures,
  createPuddleDecalTexture,
  createSidewalkTextures,
  createWaterNormalMap,
  createWindowParallaxAtlasTexture,
  registerManagedTexture,
} from '../engine/ProceduralTextures.js';
import { disposeObject3DResources } from './WorldStreamer.js';
import {
  getDistrictDefinition,
  CORAL_KEY_ISLANDS,
  computeWaterDepthAt,
  isPointInBoatLaunch,
} from './DistrictRegistry.js';
import { isPointInAlley } from './RoadNetwork.js';
import {
  buildPedestrianAlleys,
  buildModularStorefrontsAndNeon,
  buildRoadSignage,
  buildInstancedStreetKit,
  buildOuterDistrictLandmarks,
  buildAuthoredMovementAffordances,
} from './DistrictKit.js';
import { NightNeonPuddles } from './NightNeonPuddles.js';
import { CityLandmarksExtras } from './CityLandmarksExtras.js';
import { StreetDetailKit } from './StreetDetailKit.js';
import { HarborAndAvenueDetails } from './HarborAndAvenueDetails.js';
import { BoardwalkAndSkylineDetails } from './BoardwalkAndSkylineDetails.js';
import { CoastalLifeAndPolish } from './CoastalLifeAndPolish.js';
import { WetNightLifeDetails } from './WetNightLifeDetails.js';
import { LivingCityDetails } from './LivingCityDetails.js';
import { CoastalBoardwalkLife } from './CoastalBoardwalkLife.js';
import { CinematicPassDetails } from './CinematicPassDetails.js';
import { DistrictPropsAndLandmarks } from './DistrictPropsAndLandmarks.js';
import { applyInteriorParallaxHook, sampleUnifiedWind } from '../engine/CinematicShaders.js';

const _unifiedWindScratch = { x: 0.86, z: 0.5, strength: 1.0, gust: 1.0 };

const WORLD_SIZE = 252;
const ROAD_GAP = 30;
const ROAD_WIDTH = 12;
const SIDEWALK_WIDTH = 5;

function seededRand(seed) {
  let s = seed >>> 0;
  return (min = 0, max = 1) => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return min + (s / 4294967296) * (max - min);
  };
}

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const asphaltTex = createAsphaltTextures();
const sidewalkTex = createSidewalkTextures();
const palmBarkTex = createPalmBarkTextures(128);
palmBarkTex.map.repeat.set(1.5, 4);
palmBarkTex.roughnessMap.repeat.set(1.5, 4);
palmBarkTex.normalMap.repeat.set(1.5, 4);
const waterNormalTex = createWaterNormalMap(256);

const shared = {
  ground: mat(0x636c70, 0.94),
  road: new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: asphaltTex.map,
    roughnessMap: asphaltTex.roughnessMap,
    normalMap: asphaltTex.normalMap,
    normalScale: new THREE.Vector2(0.16, 0.16),
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.008,
    roughness: 0.78,
    metalness: 0.08,
    clearcoat: 0.0,
    clearcoatRoughness: 0.45,
    reflectivity: 0.78,
  }),
  sidewalk: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sidewalkTex.map,
    roughnessMap: sidewalkTex.roughnessMap,
    normalMap: sidewalkTex.normalMap,
    normalScale: new THREE.Vector2(0.24, 0.24),
    bumpMap: sidewalkTex.bumpMap,
    bumpScale: 0.009,
    roughness: 0.86,
    metalness: 0.04,
  }),
  lane: mat(0xf5d3a6, 0.65, 0.06),
  white: mat(0xe9e9e4, 0.45),
  dark: mat(0x111722, 0.65),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0x5f9ca7,
    roughness: 0.18,
    metalness: 0.3,
    transparent: true,
    opacity: 0.8,
    reflectivity: 0.9,
    clearcoat: 0.3,
  }),
  palm: mat(0x245d4e, 0.78),
  trunk: mat(0x88654d, 0.9),
};

const buildingCollision = [];
const palmRecords = [];
const stuntRamps = [];
const tempObject = new THREE.Object3D();

/**
 * Bakes subtle ground-contact and cornice ambient occlusion into a geometry's
 * vertex colors so static city blocks retain grounded depth even when real-time
 * SSAO is off or restricted to near-field hero geometry.
 */
function applyVertexAO(geometry, { bottomFactor = 0.52, midFactor = 0.96, topFactor = 0.84 } = {}) {
  const pos = geometry.attributes.position;
  if (!pos) return geometry;
  geometry.computeBoundingBox();
  const minY = geometry.boundingBox.min.y;
  const maxY = geometry.boundingBox.max.y;
  const span = Math.max(0.001, maxY - minY);
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const yNorm = (pos.getY(i) - minY) / span;
    let ao;
    if (yNorm < 0.25) {
      const t = yNorm / 0.25;
      ao = bottomFactor + (midFactor - bottomFactor) * t;
    } else if (yNorm > 0.85) {
      const t = (yNorm - 0.85) / 0.15;
      ao = midFactor + (topFactor - midFactor) * t;
    } else {
      ao = midFactor;
    }
    colors[i * 3] = ao;
    colors[i * 3 + 1] = ao;
    colors[i * 3 + 2] = ao;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function createFacadeTexture() {
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 512;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#6a7282');
  g.addColorStop(0.5, '#3b485c');
  g.addColorStop(1, '#1c2a3e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Fine Art Deco stucco texture grain
  for (let i = 0; i < 6000; i++) {
    const sx = Math.random() * W;
    const sy = Math.random() * H;
    const shade = Math.random() > 0.5 ? 'rgba(255,250,242,0.045)' : 'rgba(8,14,24,0.06)';
    ctx.fillStyle = shade;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Vertical Art Deco pilasters and horizontal cornice bands with highlight bevels
  for (let x = 0; x <= W; x += 64) {
    ctx.fillStyle = 'rgba(255,255,255,0.11)';
    ctx.fillRect(x, 0, 3, H);
    ctx.fillStyle = 'rgba(8,14,22,0.22)';
    ctx.fillRect(x + 3, 0, 2, H);
  }
  for (let y = 0; y <= H; y += 64) {
    ctx.fillStyle = 'rgba(255,248,238,0.16)';
    ctx.fillRect(0, y, W, 3);
    ctx.fillStyle = 'rgba(6,12,20,0.3)';
    ctx.fillRect(0, y + 3, W, 3);
  }

  // Crisp multi-tone window bays with blinds, sills, and diagonal glass sheen
  for (let y = 10; y < H - 10; y += 32) {
    for (let x = 10; x < W - 10; x += 32) {
      const n = Math.random();
      if (n > 0.8) {
        ctx.fillStyle = 'rgba(255,212,158,0.94)';
      } else if (n > 0.52) {
        ctx.fillStyle = 'rgba(176,214,228,0.62)';
      } else if (n > 0.34) {
        ctx.fillStyle = 'rgba(130,152,174,0.42)';
      } else {
        ctx.fillStyle = 'rgba(10,18,32,0.88)';
      }
      ctx.fillRect(x, y, 20, 21);

      // Subtle Venetian blind lines on lit windows
      if (n > 0.72) {
        ctx.fillStyle = 'rgba(60,40,24,0.2)';
        for (let by = y + 3; by < y + 18; by += 3) {
          ctx.fillRect(x + 1, by, 18, 1);
        }
      }
      // Top frame specular highlight & center mullion
      ctx.fillStyle = 'rgba(255,255,255,0.24)';
      ctx.fillRect(x + 1, y + 1, 18, 1.5);
      ctx.fillStyle = 'rgba(15,24,38,0.38)';
      ctx.fillRect(x + 9, y, 2, 21);
      // Window sill shadow
      ctx.fillStyle = 'rgba(240,244,248,0.18)';
      ctx.fillRect(x - 1, y + 21, 22, 2);
    }
  }
  const texture = registerManagedTexture(new THREE.CanvasTexture(c));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  return texture;
}

function createWindowTexture(lit = false) {
  if (typeof document === 'undefined') return null;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, S);
  if (lit) {
    g.addColorStop(0, '#ffefd4');
    g.addColorStop(0.55, '#ffd49b');
    g.addColorStop(1, '#e8a86b');
  } else {
    g.addColorStop(0, '#2a3c52');
    g.addColorStop(0.5, '#192638');
    g.addColorStop(1, '#0e1622');
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);

  // Subtle blind/curtain gradient bands
  ctx.fillStyle = lit ? 'rgba(120,76,38,0.14)' : 'rgba(255,255,255,0.04)';
  for (let y = 12; y < S - 12; y += 10) {
    ctx.fillRect(10, y, S - 20, 2);
  }
  // Diagonal glass reflection highlight
  ctx.fillStyle = lit ? 'rgba(255,255,255,0.22)' : 'rgba(180,220,245,0.14)';
  if (typeof ctx.beginPath === 'function' && typeof ctx.closePath === 'function') {
    ctx.beginPath();
    ctx.moveTo(16, 12);
    ctx.lineTo(54, 12);
    ctx.lineTo(28, S - 12);
    ctx.lineTo(10, S - 12);
    ctx.closePath();
    ctx.fill();
  }

  // Outer window casing & mullion cross
  ctx.strokeStyle = lit ? 'rgba(84,58,40,0.45)' : 'rgba(6,10,16,0.72)';
  ctx.lineWidth = 8;
  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeRect(4, 4, S - 8, S - 8);
  }
  ctx.fillStyle = lit ? 'rgba(92,66,46,0.38)' : 'rgba(6,10,16,0.62)';
  ctx.fillRect(S * 0.5 - 2, 6, 4, S - 12);

  const texture = registerManagedTexture(new THREE.CanvasTexture(c));
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

const windowTex = createWindowTexture(false);
const windowTexLit = createWindowTexture(true);

function addGroundAndCoast(worldGroup) {
  worldGroup.userData = worldGroup.userData || {};

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE), shared.ground);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.16;
  ground.receiveShadow = true;
  worldGroup.add(ground);

  const promenade = new THREE.Mesh(new THREE.PlaneGeometry(40, WORLD_SIZE), mat(0xb5a89b, 0.94));
  promenade.rotation.x = -Math.PI / 2;
  promenade.position.set(-116, -0.105, 0);
  promenade.receiveShadow = true;
  worldGroup.add(promenade);

  // Sloping crescent beach sand strip along Marina Crescent shoreline (x = -124..-134)
  const beachSand = new THREE.Mesh(new THREE.PlaneGeometry(14, WORLD_SIZE + 12), mat(0xd8c19e, 0.96, 0.01));
  beachSand.rotation.x = -Math.PI / 2;
  beachSand.rotation.y = 0.05;
  beachSand.position.set(-128, -0.26, 0);
  beachSand.receiveShadow = true;
  worldGroup.add(beachSand);

  // Coastal & Marina Water Plane with animated normal maps, Fresnel reflection,
  // shoreline foam, and Low/Medium quality modes.
  const isl0 = CORAL_KEY_ISLANDS[0] || { x: -188, z: -56, rx: 18 };
  const isl1 = CORAL_KEY_ISLANDS[1] || { x: -196, z: 36, rx: 22 };
  const isl2 = CORAL_KEY_ISLANDS[2] || { x: -178, z: 94, rx: 16 };
  const waterUniforms = {
    uTime: { value: 0 },
    uDay: { value: 0.5 },
    uQuality: { value: 1.0 }, // 1.0 = Medium/High animated normal maps, 0.0 = Low cheap mode
    uWaveAmp: { value: 1.0 },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.3, 0.5).normalize() },
    uSunColor: { value: new THREE.Color(0xffd09c) },
    uHorizonColor: { value: new THREE.Color(0xf5a789) },
    uFogColor: { value: new THREE.Color(0xf5a789) },
    uFogDensity: { value: 0.0027 },
    uNormalMap: { value: waterNormalTex },
    uIsland0: { value: new THREE.Vector3(isl0.x, isl0.z, isl0.rx) },
    uIsland1: { value: new THREE.Vector3(isl1.x, isl1.z, isl1.rx) },
    uIsland2: { value: new THREE.Vector3(isl2.x, isl2.z, isl2.rx) },
  };

  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `
      uniform float uTime;
      uniform float uQuality;
      uniform float uWaveAmp;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vWaveHeight;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float wave = 0.0;
        float amp = uQuality * uWaveAmp;
        if (amp > 0.01) {
          float shoreAtten = smoothstep(0.0, 0.2, 1.0 - uv.x);
          float w1 = sin(wp.x * 0.095 + wp.z * 0.042 + uTime * 1.15) * 0.32;
          float w2 = sin(wp.x * 0.16 - wp.z * 0.12 + uTime * 1.55) * 0.16;
          float w3 = cos(wp.z * 0.075 + uTime * 0.85) * 0.2;
          wave = (w1 + w2 + w3) * amp * (0.25 + shoreAtten * 0.75);
          wp.y += wave;
        }
        vWaveHeight = wave;
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDay;
      uniform float uQuality;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      uniform sampler2D uNormalMap;
      uniform vec3 uIsland0;
      uniform vec3 uIsland1;
      uniform vec3 uIsland2;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying float vWaveHeight;

      void main() {
        vec3 n = vec3(0.0, 1.0, 0.0);
        if (uQuality > 0.5) {
          vec2 uvA = vWorldPos.xz * 0.045 + vec2(uTime * 0.032, uTime * 0.018);
          vec2 uvB = vWorldPos.xz * 0.085 - vec2(uTime * 0.022, -uTime * 0.029);
          vec3 mapA = texture2D(uNormalMap, uvA).xyz * 2.0 - 1.0;
          vec3 mapB = texture2D(uNormalMap, uvB).xyz * 2.0 - 1.0;
          vec3 ripple = normalize(vec3((mapA.x + mapB.x) * 0.3, 1.0, (mapA.y + mapB.y) * 0.3));
          n = ripple;
        } else {
          float w = sin(vWorldPos.x * 0.22 + uTime * 1.4) * cos(vWorldPos.z * 0.18 - uTime * 1.1);
          n = normalize(vec3(w * 0.09, 1.0, -w * 0.09));
        }

        vec3 toCam = cameraPosition - vWorldPos;
        float dist = length(toCam);
        vec3 viewDir = toCam / max(dist, 0.001);
        float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.4);

        vec3 deep = mix(vec3(0.012, 0.055, 0.11), vec3(0.022, 0.17, 0.28), uDay);
        vec3 shallow = mix(vec3(0.07, 0.17, 0.26), vec3(0.15, 0.45, 0.55), uDay);
        vec3 turquoise = mix(vec3(0.10, 0.26, 0.32), vec3(0.22, 0.66, 0.72), uDay);
        vec3 sandTint = mix(vec3(0.18, 0.22, 0.20), vec3(0.54, 0.62, 0.50), uDay);
        float shore = smoothstep(0.0, 0.24, 1.0 - vUv.x);

        // Shallow turquoise reef & animated shoreline rings around all 3 Coral Keys islands
        float d0 = length(vWorldPos.xz - uIsland0.xy) - uIsland0.z;
        float d1 = length(vWorldPos.xz - uIsland1.xy) - uIsland1.z;
        float d2 = length(vWorldPos.xz - uIsland2.xy) - uIsland2.z;
        float islandDist = min(d0, min(d1, d2));
        float reefMask = smoothstep(22.0, -2.0, islandDist);
        float islandFoam = smoothstep(5.5, 0.0, islandDist) * smoothstep(-2.0, 0.4, islandDist) * (0.55 + 0.45 * sin(islandDist * 1.4 - uTime * 2.2));
        float slipShallow = smoothstep(14.0, 0.0, abs(vWorldPos.x + 124.0)) * smoothstep(28.0, 4.0, abs(vWorldPos.z + 28.0));

        vec3 base = mix(shallow, deep, shore);
        base = mix(base, turquoise, clamp(reefMask * 0.72 + slipShallow * 0.45 + (1.0 - shore) * 0.35 + max(0.0, vWaveHeight) * 0.22, 0.0, 0.90));
        base = mix(base, sandTint, clamp(smoothstep(7.0, -1.0, islandDist) * 0.32, 0.0, 0.32));

        vec3 skyReflect = mix(uHorizonColor * 0.45, uHorizonColor, smoothstep(0.0, 0.35, fresnel));
        vec3 col = mix(base, skyReflect, clamp(fresnel * 0.84, 0.0, 0.88));

        vec3 sunDirN = normalize(uSunDir);
        vec3 halfVec = normalize(sunDirN + viewDir);
        float specPow = uQuality > 0.5 ? 128.0 : 32.0;
        float spec = pow(max(dot(n, halfVec), 0.0), specPow);
        col += uSunColor * spec * (0.45 + uDay * 1.35);

        float sunPath = pow(max(dot(reflect(-viewDir, n), sunDirN), 0.0), 28.0);
        col += uSunColor * sunPath * (0.14 + uDay * 0.32);

        // Dusk & night neon Strip reflection shimmer + harbor buoy glow pool
        float nightReflect = smoothstep(0.65, 0.12, uDay) * smoothstep(0.45, 0.96, vUv.x);
        if (nightReflect > 0.01) {
          float waveRibbon = 0.5 + 0.5 * sin(vWorldPos.z * 0.28 + n.x * 5.0 + uTime * 0.9);
          vec3 neonRefCol = mix(vec3(0.0, 0.94, 1.0), vec3(1.0, 0.25, 0.64), waveRibbon);
          col += neonRefCol * nightReflect * (0.12 + fresnel * 0.24);
        }
        float buoyDist = length(vWorldPos.xz - vec2(-164.0, 36.0));
        float buoyGlow = exp(-buoyDist * 0.18) * (0.55 + 0.45 * sin(uTime * 2.1 + 0.7)) * smoothstep(0.75, 0.1, uDay);
        col += vec3(1.0, 0.36, 0.26) * buoyGlow * 0.45;

        if (uQuality > 0.5) {
          float specBroad = pow(max(dot(n, halfVec), 0.0), 16.0);
          col += uSunColor * specBroad * 0.08 * (0.3 + uDay * 0.7);
          // Subtle backlit aqua subsurface scatter through rolling wave crests
          float sss = pow(max(dot(viewDir, -sunDirN), 0.0), 3.0) * smoothstep(-0.08, 0.42, vWaveHeight);
          col += vec3(0.14, 0.72, 0.78) * sss * (0.18 + uDay * 0.28);
        }

        // Layered shoreline foam + coral island rings + subtle wave-crest highlights
        float foamEdge = smoothstep(0.90, 0.995, vUv.x);
        float secondaryBand = smoothstep(0.84, 0.90, vUv.x) * (1.0 - smoothstep(0.90, 0.94, vUv.x));
        float foamWave = 0.55 + 0.45 * sin(vWorldPos.z * 0.65 + uTime * 2.4);
        float foamDetail = uQuality > 0.5 ? (0.35 + 0.65 * sin(vWorldPos.x * 1.3 + vWorldPos.z * 0.9 + uTime * 1.8)) : 0.75;
        float secondaryWave = 0.5 + 0.5 * sin(vWorldPos.z * 0.48 - uTime * 1.65);
        float crestFoam = smoothstep(0.32, 0.58, vWaveHeight) * 0.32 * uQuality;
        float foam = clamp(foamEdge * foamWave * foamDetail + secondaryBand * secondaryWave * 0.48 + crestFoam + islandFoam * 0.78, 0.0, 1.0);
        col = mix(col, vec3(0.9, 0.96, 0.99), foam * (0.38 + uDay * 0.42));

        // Exponential distance fog matching skybox horizon
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * dist * dist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const water = new THREE.Mesh(new THREE.PlaneGeometry(240, WORLD_SIZE + 180, 40, 56), waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.set(-248, -0.24, 0);
  water.receiveShadow = false;
  water.castShadow = false;
  worldGroup.add(water);
  worldGroup.userData.waterUniforms = waterUniforms;
  worldGroup.userData.waterMesh = water;

  // Instanced road and sidewalk strips
  const roadGeo = new THREE.PlaneGeometry(WORLD_SIZE, ROAD_WIDTH);
  const roadsX = new THREE.InstancedMesh(roadGeo, shared.road, 7);
  const roadsZ = new THREE.InstancedMesh(roadGeo, shared.road, 7);
  for (let i = -3; i <= 3; i++) {
    tempObject.position.set(0, -0.095, i * ROAD_GAP);
    tempObject.rotation.set(-Math.PI / 2, 0, 0);
    tempObject.scale.set(1, 1, 1);
    tempObject.updateMatrix();
    roadsX.setMatrixAt(i + 3, tempObject.matrix);

    tempObject.position.set(i * ROAD_GAP, -0.094, 0);
    tempObject.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    tempObject.updateMatrix();
    roadsZ.setMatrixAt(i + 3, tempObject.matrix);
  }
  roadsX.instanceMatrix.needsUpdate = true;
  roadsZ.instanceMatrix.needsUpdate = true;
  roadsX.computeBoundingSphere();
  roadsZ.computeBoundingSphere();
  roadsX.receiveShadow = true;
  roadsZ.receiveShadow = true;
  roadsX.castShadow = false;
  roadsZ.castShadow = false;
  worldGroup.add(roadsX, roadsZ);
  worldGroup.userData.reflectiveTargets = [roadsX, roadsZ];

  const sidewalkGeo = new THREE.PlaneGeometry(WORLD_SIZE, SIDEWALK_WIDTH);
  const swX = new THREE.InstancedMesh(sidewalkGeo, shared.sidewalk, 14);
  const swZ = new THREE.InstancedMesh(sidewalkGeo, shared.sidewalk, 14);
  let swi = 0;
  for (let i = -3; i <= 3; i++) {
    const z = i * ROAD_GAP;
    tempObject.position.set(0, -0.085, z + ROAD_WIDTH / 2 + SIDEWALK_WIDTH / 2);
    tempObject.rotation.set(-Math.PI / 2, 0, 0);
    tempObject.scale.set(1, 1, 1);
    tempObject.updateMatrix();
    swX.setMatrixAt(swi, tempObject.matrix);

    tempObject.position.set(0, -0.085, z - ROAD_WIDTH / 2 - SIDEWALK_WIDTH / 2);
    tempObject.updateMatrix();
    swX.setMatrixAt(swi + 1, tempObject.matrix);

    const x = i * ROAD_GAP;
    tempObject.position.set(x + ROAD_WIDTH / 2 + SIDEWALK_WIDTH / 2, -0.084, 0);
    tempObject.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
    tempObject.updateMatrix();
    swZ.setMatrixAt(swi, tempObject.matrix);

    tempObject.position.set(x - ROAD_WIDTH / 2 - SIDEWALK_WIDTH / 2, -0.083, 0);
    tempObject.updateMatrix();
    swZ.setMatrixAt(swi + 1, tempObject.matrix);
    swi += 2;
  }
  swX.instanceMatrix.needsUpdate = true;
  swZ.instanceMatrix.needsUpdate = true;
  swX.computeBoundingSphere();
  swZ.computeBoundingSphere();
  swX.receiveShadow = true;
  swZ.receiveShadow = true;
  worldGroup.add(swX, swZ);

  // Double-yellow centerlines + dashed white shoulder/bike lane stripes
  const yellowLineMat = mat(0xf2be54, 0.62, 0.05);
  const dashGeo = new THREE.BoxGeometry(3.2, 0.032, 0.14);
  const dashCount = 7 * 16 * 4;
  const dashes = new THREE.InstancedMesh(dashGeo, yellowLineMat, dashCount);
  const shoulderGeo = new THREE.BoxGeometry(2.6, 0.025, 0.11);
  const shoulderDashes = new THREE.InstancedMesh(shoulderGeo, shared.white, 7 * 16 * 4);
  let d = 0;
  let sd = 0;
  for (let laneIndex = -3; laneIndex <= 3; laneIndex++) {
    const fixed = laneIndex * ROAD_GAP;
    for (let k = -8; k < 8; k++) {
      const along = k * 15 + 7.5;
      if (Math.abs((along + 126) % ROAD_GAP - 6) < 4.5 && Math.abs(along) <= 95) continue;
      // Double yellow centerline X
      for (const off of [-0.18, 0.18]) {
        tempObject.position.set(along, -0.064, fixed + off);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        dashes.setMatrixAt(d++, tempObject.matrix);
      }
      // Double yellow centerline Z
      for (const off of [-0.18, 0.18]) {
        tempObject.position.set(fixed + off, -0.064, along);
        tempObject.rotation.set(0, Math.PI / 2, 0);
        tempObject.updateMatrix();
        dashes.setMatrixAt(d++, tempObject.matrix);
      }
      // Dashed bike/shoulder stripes
      for (const side of [-4.6, 4.6]) {
        tempObject.position.set(along, -0.066, fixed + side);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        shoulderDashes.setMatrixAt(sd++, tempObject.matrix);
        tempObject.position.set(fixed + side, -0.066, along);
        tempObject.rotation.set(0, Math.PI / 2, 0);
        tempObject.updateMatrix();
        shoulderDashes.setMatrixAt(sd++, tempObject.matrix);
      }
    }
  }
  dashes.count = d;
  dashes.instanceMatrix.needsUpdate = true;
  dashes.computeBoundingSphere();
  dashes.castShadow = false;
  shoulderDashes.count = sd;
  shoulderDashes.instanceMatrix.needsUpdate = true;
  shoulderDashes.computeBoundingSphere();
  shoulderDashes.castShadow = false;
  worldGroup.add(dashes, shoulderDashes);

  // Crisp zebra crosswalks, stop bars, manhole covers, storm drains & beveled red/yellow curb zones at intersections
  const zebraGeo = new THREE.PlaneGeometry(0.65, 2.5);
  zebraGeo.rotateX(-Math.PI / 2);
  const zebras = new THREE.InstancedMesh(zebraGeo, shared.white, 25 * 4 * 5);
  const stopBarGeo = new THREE.PlaneGeometry(4.4, 0.42);
  stopBarGeo.rotateX(-Math.PI / 2);
  const stopBars = new THREE.InstancedMesh(stopBarGeo, shared.white, 25 * 4);
  const manholeGeo = new THREE.CylinderGeometry(0.46, 0.46, 0.025, 10);
  const manholeMat = mat(0x28313a, 0.48, 0.72);
  const manholes = new THREE.InstancedMesh(manholeGeo, manholeMat, 49);
  const curbTrimGeo = new THREE.BoxGeometry(1, 0.14, 0.34);
  const curbTrimMat = mat(0xffffff, 0.72, 0.06);
  const curbTrims = new THREE.InstancedMesh(curbTrimGeo, curbTrimMat, 100);
  const curbColor = new THREE.Color();
  let zi = 0; let sbi = 0; let mhi = 0; let cti = 0;
  for (let ix = -2; ix <= 2; ix++) {
    for (let iz = -2; iz <= 2; iz++) {
      const cx = ix * ROAD_GAP;
      const cz = iz * ROAD_GAP;
      // Manhole slightly off-center in intersection
      if (mhi < 49) {
        tempObject.position.set(cx + 1.8, -0.072, cz - 1.6);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        manholes.setMatrixAt(mhi++, tempObject.matrix);
      }
      // Crosswalks + stop bars on 4 sides
      for (const dir of [
        { ox: 0, oz: 7.4, rot: 0, barOx: -2.4, barOz: 9.2 },
        { ox: 0, oz: -7.4, rot: 0, barOx: 2.4, barOz: -9.2 },
        { ox: 7.4, oz: 0, rot: Math.PI / 2, barOx: 9.2, barOz: 2.4 },
        { ox: -7.4, oz: 0, rot: Math.PI / 2, barOx: -9.2, barOz: -2.4 },
      ]) {
        for (let st = -2; st <= 2; st++) {
          if (zi >= zebras.count) break;
          const sp = st * 1.8;
          tempObject.position.set(cx + dir.ox + (dir.rot === 0 ? sp : 0), -0.07, cz + dir.oz + (dir.rot === 0 ? 0 : sp));
          tempObject.rotation.set(0, dir.rot, 0);
          tempObject.scale.set(1, 1, 1);
          tempObject.updateMatrix();
          zebras.setMatrixAt(zi++, tempObject.matrix);
        }
        if (sbi < stopBars.count) {
          tempObject.position.set(cx + dir.barOx, -0.068, cz + dir.barOz);
          tempObject.rotation.set(0, dir.rot, 0);
          tempObject.scale.set(1, 1, 1);
          tempObject.updateMatrix();
          stopBars.setMatrixAt(sbi++, tempObject.matrix);
        }
      }
      // Beveled red/yellow painted corner curb strips
      if (cti + 4 <= curbTrims.count) {
        const cornerDefs = [
          { x: cx - 7.8, z: cz - 6.1, sx: 2.6, sz: 1, col: (ix + iz) % 2 === 0 ? 0xd94848 : 0xf2c14e },
          { x: cx + 7.8, z: cz - 6.1, sx: 2.6, sz: 1, col: (ix + iz) % 2 === 0 ? 0xf2c14e : 0xd94848 },
          { x: cx - 7.8, z: cz + 6.1, sx: 2.6, sz: 1, col: 0xd94848 },
          { x: cx + 7.8, z: cz + 6.1, sx: 2.6, sz: 1, col: 0xf2c14e },
        ];
        for (const cd of cornerDefs) {
          tempObject.position.set(cd.x, -0.03, cd.z);
          tempObject.rotation.set(0, 0, 0);
          tempObject.scale.set(cd.sx, 1, cd.sz);
          tempObject.updateMatrix();
          curbTrims.setMatrixAt(cti, tempObject.matrix);
          curbTrims.setColorAt(cti, curbColor.setHex(cd.col));
          cti++;
        }
      }
    }
  }
  zebras.count = zi; zebras.instanceMatrix.needsUpdate = true; zebras.computeBoundingSphere();
  stopBars.count = sbi; stopBars.instanceMatrix.needsUpdate = true; stopBars.computeBoundingSphere();
  manholes.count = mhi; manholes.instanceMatrix.needsUpdate = true; manholes.computeBoundingSphere();
  curbTrims.count = cti; curbTrims.instanceMatrix.needsUpdate = true; if (curbTrims.instanceColor) curbTrims.instanceColor.needsUpdate = true; curbTrims.computeBoundingSphere();
  worldGroup.add(zebras, stopBars, manholes, curbTrims);

  // Subtle rain-reactive asphalt puddle decals that glisten in wet weather
  const puddleTex = createPuddleDecalTexture(128);
  const puddleMat = new THREE.MeshPhysicalMaterial({
    color: 0xaad8f5,
    map: puddleTex,
    transparent: true,
    opacity: 0.0,
    roughness: 0.06,
    metalness: 0.48,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    depthWrite: false,
  });
  const puddleGeo = new THREE.PlaneGeometry(4.4, 3.1);
  puddleGeo.rotateX(-Math.PI / 2);
  const puddleSpots = [
    [-90, -14], [-90, 12], [-60, -28], [-60, 14], [-30, -18], [-30, 22],
    [0, -16], [0, 26], [30, -22], [30, 18], [60, -14], [60, 12],
    [-94, 46], [-48, 42], [-18, -56], [24, -46],
  ];
  const puddles = new THREE.InstancedMesh(puddleGeo, puddleMat, puddleSpots.length);
  puddleSpots.forEach(([px, pz], idx) => {
    tempObject.position.set(px, -0.062, pz);
    tempObject.rotation.set(0, idx * 1.13, 0);
    const sc = 0.8 + (idx % 3) * 0.25;
    tempObject.scale.set(sc, 1, sc * 0.88);
    tempObject.updateMatrix();
    puddles.setMatrixAt(idx, tempObject.matrix);
  });
  puddles.instanceMatrix.needsUpdate = true;
  puddles.computeBoundingSphere();
  puddles.visible = false;
  worldGroup.add(puddles);
  worldGroup.userData.puddleDecals = { mesh: puddles, material: puddleMat };

  // Tire skid mark streaks near stunt ramp approaches
  const skidMat = new THREE.MeshBasicMaterial({ color: 0x0c1016, transparent: true, opacity: 0.42, depthWrite: false });
  const skidGeo = new THREE.PlaneGeometry(0.32, 6.2);
  skidGeo.rotateX(-Math.PI / 2);
  const skidCoords = [
    [-90, -32.5], [0, -76.5], [60, 23.5], [-82, -104.5], [62, -56.5],
  ];
  const skids = new THREE.InstancedMesh(skidGeo, skidMat, skidCoords.length * 2);
  skidCoords.forEach(([sx, sz], idx) => {
    for (let side = 0; side < 2; side++) {
      tempObject.position.set(sx + (side === 0 ? -0.78 : 0.78), -0.065, sz);
      tempObject.rotation.set(0, 0, 0);
      tempObject.scale.set(1, 1, 1);
      tempObject.updateMatrix();
      skids.setMatrixAt(idx * 2 + side, tempObject.matrix);
    }
  });
  skids.instanceMatrix.needsUpdate = true;
  skids.computeBoundingSphere();
  worldGroup.add(skids);

  // Merge static Marina piers and pilings into 2 batched draw calls
  const pierGeos = [];
  const pilingGeos = [];
  for (let i = 0; i < 4; i++) {
    const pg = applyVertexAO(new THREE.BoxGeometry(10, 0.45, 24 + i * 4), { bottomFactor: 0.72, midFactor: 1.0, topFactor: 0.98 });
    pg.translate(-104, 0.05, -78 + i * 50);
    pierGeos.push(pg);
    for (let j = 0; j < 5; j++) {
      const postGeo = applyVertexAO(new THREE.CylinderGeometry(0.22, 0.27, 2.6, 6), { bottomFactor: 0.48, midFactor: 0.9, topFactor: 0.95 });
      postGeo.translate(-108.7, -1.0, -86 + i * 50 + j * 5);
      pilingGeos.push(postGeo);
    }
  }
  const mergedPiersGeo = mergeGeometries(pierGeos, false);
  const mergedPilingsGeo = mergeGeometries(pilingGeos, false);
  pierGeos.forEach((g) => g.dispose());
  pilingGeos.forEach((g) => g.dispose());
  if (mergedPiersGeo) {
    const pierMesh = new THREE.Mesh(mergedPiersGeo, mat(0x8a7969, 0.9, 0.02, { vertexColors: true }));
    pierMesh.receiveShadow = true;
    pierMesh.castShadow = false;
    worldGroup.add(pierMesh);
  }
  if (mergedPilingsGeo) {
    const pilingMesh = new THREE.Mesh(mergedPilingsGeo, mat(0x88654d, 0.92, 0.02, { vertexColors: true }));
    pilingMesh.castShadow = false;
    worldGroup.add(pilingMesh);
  }

  // Sleek dark-charcoal corner signal pedestals + overhead mast arms with glowing R/Y/G housings
  const tlGeo = new THREE.BoxGeometry(0.24, 1.05, 0.24);
  const tlPedestalMat = new THREE.MeshStandardMaterial({ color: 0x24303e, roughness: 0.46, metalness: 0.58 });
  const trafficLights = new THREE.InstancedMesh(tlGeo, tlPedestalMat, 100);
  const sigMastGeo = new THREE.CylinderGeometry(0.08, 0.11, 5.2, 6);
  const sigArmGeo = new THREE.BoxGeometry(3.4, 0.1, 0.1);
  const sigBoxGeo = new THREE.BoxGeometry(0.32, 0.92, 0.28);
  const sigLensGeo = new THREE.SphereGeometry(0.095, 6, 5);
  const sigMasts = new THREE.InstancedMesh(sigMastGeo, tlPedestalMat, 25);
  const sigArms = new THREE.InstancedMesh(sigArmGeo, tlPedestalMat, 25);
  const sigBoxes = new THREE.InstancedMesh(sigBoxGeo, tlPedestalMat, 25);
  const sigGreenMat = new THREE.MeshStandardMaterial({ color: 0x34d399, emissive: 0x10b981, emissiveIntensity: 1.9, roughness: 0.2 });
  const sigRedMat = new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xef4444, emissiveIntensity: 1.8, roughness: 0.2 });
  const sigGreens = new THREE.InstancedMesh(sigLensGeo, sigGreenMat, 25);
  const sigReds = new THREE.InstancedMesh(sigLensGeo, sigRedMat, 25);
  trafficLights.castShadow = false;
  let tli = 0; let smi = 0;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const x = i * ROAD_GAP;
      const z = j * ROAD_GAP;
      if (Math.abs(x) > 110 || Math.abs(z) > 110) continue;
      const corners = [
        { x: x - 10, z: z - 10, rot: 0 },
        { x: x + 10, z: z - 10, rot: Math.PI / 2 },
        { x: x + 10, z: z + 10, rot: Math.PI },
        { x: x - 10, z: z + 10, rot: -Math.PI / 2 },
      ];
      for (const c of corners) {
        if (tli >= 100) break;
        tempObject.position.set(c.x, 0.525, c.z);
        tempObject.rotation.set(0, c.rot, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        trafficLights.setMatrixAt(tli++, tempObject.matrix);
      }
      if (smi < 25) {
        const px = x - 7.4; const pz = z - 7.4;
        tempObject.position.set(px, 2.55, pz);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        sigMasts.setMatrixAt(smi, tempObject.matrix);
        tempObject.position.set(px + 1.6, 5.05, pz);
        tempObject.updateMatrix();
        sigArms.setMatrixAt(smi, tempObject.matrix);
        tempObject.position.set(px + 3.1, 4.78, pz);
        tempObject.updateMatrix();
        sigBoxes.setMatrixAt(smi, tempObject.matrix);
        tempObject.position.set(px + 3.1, 4.5, pz + 0.14);
        tempObject.updateMatrix();
        sigGreens.setMatrixAt(smi, tempObject.matrix);
        tempObject.position.set(px + 3.1, 5.05, pz + 0.14);
        tempObject.updateMatrix();
        sigReds.setMatrixAt(smi, tempObject.matrix);
        smi++;
      }
    }
  }
  trafficLights.count = tli;
  trafficLights.instanceMatrix.needsUpdate = true;
  trafficLights.computeBoundingSphere();
  sigMasts.count = smi; sigMasts.instanceMatrix.needsUpdate = true; sigMasts.computeBoundingSphere();
  sigArms.count = smi; sigArms.instanceMatrix.needsUpdate = true; sigArms.computeBoundingSphere();
  sigBoxes.count = smi; sigBoxes.instanceMatrix.needsUpdate = true; sigBoxes.computeBoundingSphere();
  sigGreens.count = smi; sigGreens.instanceMatrix.needsUpdate = true; sigGreens.computeBoundingSphere();
  sigReds.count = smi; sigReds.instanceMatrix.needsUpdate = true; sigReds.computeBoundingSphere();
  worldGroup.add(trafficLights, sigMasts, sigArms, sigBoxes, sigGreens, sigReds);
  worldGroup.userData.trafficLights = trafficLights;
}

function addBuildings(worldGroup, neonCollector) {
  const facadeTex = createFacadeTexture();
  const buildingGeo = applyVertexAO(new THREE.BoxGeometry(1, 1, 1), { bottomFactor: 0.54, midFactor: 0.96, topFactor: 0.84 });
  // Matte coastal stucco / masonry material for Marina Crescent, Old Lantern & Palmetto Heights
  const buildingMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    bumpMap: facadeTex,
    bumpScale: 0.045,
    roughness: 0.78,
    metalness: 0.06,
    emissive: 0x161224,
    emissiveIntensity: 0.36,
    vertexColors: true,
  });
  // Reflective corporate curtain-wall material for Glassline high-rises (>= 0.25 roughness differentiation)
  const glassBuildingMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    roughness: 0.24,
    metalness: 0.54,
    envMapIntensity: 1.35,
    emissive: 0x0c182c,
    emissiveIntensity: 0.32,
    vertexColors: true,
  });
  const windowAtlasTex = createWindowParallaxAtlasTexture(256);
  const litWindowMat = new THREE.MeshStandardMaterial({
    map: windowAtlasTex || windowTexLit,
    emissive: 0xffe4c2,
    emissiveMap: windowAtlasTex || windowTexLit,
    emissiveIntensity: 1.05,
  });
  const interiorParallaxUniforms = applyInteriorParallaxHook(litWindowMat);
  worldGroup.userData.interiorParallaxUniforms = interiorParallaxUniforms;
  const darkWindowMat = new THREE.MeshStandardMaterial({ map: windowTex, emissive: 0x050a10, emissiveIntensity: 0.2 });
  const windowFrameMat = mat(0x202935, 0.58, 0.22);

  const MAX_BUILDINGS_PER_CHUNK = 30;
  const MAX_WINDOWS_PER_CHUNK = 180;

  const farBuildingGeo = new THREE.BoxGeometry(1, 1, 1);
  const farBuildingMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const chunkBuildings = [];
  const chunkGlassBuildings = [];
  const chunkFarBuildings = [];
  const chunkLitWindows = [];
  const chunkDarkWindows = [];
  const chunkWindowFrames = [];
  const chunkGroups = [];
  const chunkMidGroups = [];
  const chunkDetailGroups = [];
  const chunkImpostorGroups = [];
  const chunkCollisionSlices = Array.from({ length: 16 }, () => []);

  const rand = seededRand(19860517);

  for (let cz = 0; cz < 4; cz++) {
    for (let cx = 0; cx < 4; cx++) {
      const group = new THREE.Group();
      const midGroup = new THREE.Group();
      const detailGroup = new THREE.Group();
      const farGroup = new THREE.Group();
      farGroup.visible = false;

      const buildings = new THREE.InstancedMesh(buildingGeo, buildingMat, MAX_BUILDINGS_PER_CHUNK);
      buildings.castShadow = true;
      buildings.receiveShadow = true;

      const glassBuildings = new THREE.InstancedMesh(buildingGeo, glassBuildingMat, MAX_BUILDINGS_PER_CHUNK);
      glassBuildings.castShadow = true;
      glassBuildings.receiveShadow = true;

      const farBuildings = new THREE.InstancedMesh(farBuildingGeo, farBuildingMat, MAX_BUILDINGS_PER_CHUNK * 2);
      farBuildings.castShadow = false;
      farBuildings.receiveShadow = false;

      const litWindows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), litWindowMat, MAX_WINDOWS_PER_CHUNK);
      const darkWindows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), darkWindowMat, MAX_WINDOWS_PER_CHUNK);
      const windowFrames = new THREE.InstancedMesh(new THREE.BoxGeometry(1.12, 0.14, 0.12), windowFrameMat, MAX_WINDOWS_PER_CHUNK);
      litWindows.castShadow = false;
      darkWindows.castShadow = false;
      windowFrames.castShadow = false;

      midGroup.add(buildings, glassBuildings);
      detailGroup.add(litWindows, darkWindows, windowFrames);
      farGroup.add(farBuildings);
      group.add(midGroup, detailGroup, farGroup);
      worldGroup.add(group);
      chunkGroups.push(group);
      chunkMidGroups.push(midGroup);
      chunkDetailGroups.push(detailGroup);
      chunkImpostorGroups.push(farGroup);
      chunkBuildings.push({ mesh: buildings, count: 0, colors: [] });
      chunkGlassBuildings.push({ mesh: glassBuildings, count: 0 });
      chunkFarBuildings.push({ mesh: farBuildings, count: 0 });
      chunkLitWindows.push({ mesh: litWindows, count: 0 });
      chunkDarkWindows.push({ mesh: darkWindows, count: 0 });
      chunkWindowFrames.push({ mesh: windowFrames, count: 0 });
    }
  }

  function chunkIndexFor(x, z) {
    const cx = Math.floor((x + 126) / 64);
    const cz = Math.floor((z + 126) / 64);
    return Math.max(0, Math.min(3, cz)) * 4 + Math.max(0, Math.min(3, cx));
  }

  const neonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.65,
    roughness: 0.18,
  });
  neonMat.userData = { baseEmissiveIntensity: 1.65 };
  neonCollector.push(neonMat);

  const neonGeo = new THREE.BoxGeometry(1, 0.2, 0.2);
  const neonStrips = new THREE.InstancedMesh(neonGeo, neonMat, 96);
  neonStrips.castShadow = false;
  const neonPalette = [0xffbd91, 0xff7fa8, 0x5eead4, 0xb7a0ff, 0x73c2d9, 0xffd185];
  let neonCount = 0;

  const neonSignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 1.85,
    roughness: 0.14,
  });
  neonSignMat.userData = { baseEmissiveIntensity: 1.85 };
  neonCollector.push(neonSignMat);

  const neonSignGeo = new THREE.BoxGeometry(0.15, 1.8, 0.8);
  const neonSigns = new THREE.InstancedMesh(neonSignGeo, neonSignMat, 32);
  neonSigns.castShadow = false;
  let neonSignCount = 0;

  const crownMat = mat(0x28384c, 0.72, 0.18, { vertexColors: true });
  const crownGeo = applyVertexAO(new THREE.BoxGeometry(1, 1, 1), { bottomFactor: 0.65, midFactor: 0.95, topFactor: 0.88 });
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, 48);
  crowns.castShadow = true;
  crowns.receiveShadow = true;
  let crownCount = 0;

  // Horizontal Art Deco eyebrow fins & stepped parapet caps for richer silhouettes
  const finMat = mat(0xe8dfd5, 0.68, 0.12);
  const finGeo = new THREE.BoxGeometry(1, 0.26, 1);
  const eyebrowFins = new THREE.InstancedMesh(finGeo, finMat, 96);
  eyebrowFins.castShadow = false;
  let finCount = 0;

  for (let bx = -3; bx <= 3; bx++) {
    for (let bz = -3; bz <= 3; bz++) {
      const blockX = bx * ROAD_GAP;
      const blockZ = bz * ROAD_GAP;
      if (Math.abs(blockX) < 32 && Math.abs(blockZ) < 32) continue;
      if (blockX < -90 && rand(0, 1) < 0.72) continue;
      // Keep Sunfield airstrip, Gator Mist Bayou, Salazar Mansion, Palm Mall & Sal's Bar open
      if (blockX >= 70 && blockZ >= 10) continue;
      if (Math.abs(blockX - 18) < 24 && blockZ >= 72) continue;
      if (Math.abs(blockX - 78) < 16 && Math.abs(blockZ + 22) < 16) continue;
      if (Math.abs(blockX - 46) < 16 && blockZ >= 90) continue;

      const districtDef = getDistrictDefinition(blockX, blockZ);
      const width = rand(9, 16);
      const depth = rand(9, 16);
      const height = rand(districtDef.heightRange[0], districtDef.heightRange[1]);
      const x = blockX + rand(-4.5, 4.5);
      const z = blockZ + rand(-4.5, 4.5);

      if (Math.abs(x % ROAD_GAP) < ROAD_WIDTH / 2 + 2 && Math.abs(z % ROAD_GAP) < ROAD_WIDTH / 2 + 2) continue;
      if (isPointInAlley(x, z, Math.max(width, depth) * 0.5 + 1.6)) continue;

      const ci = chunkIndexFor(x, z);
      const isGlassline = districtDef.id === 'district.glassline';
      const cb = isGlassline ? chunkGlassBuildings[ci] : chunkBuildings[ci];
      if (cb.count >= MAX_BUILDINGS_PER_CHUNK) continue;

      tempObject.position.set(x, height / 2 - 0.1, z);
      tempObject.rotation.set(0, 0, 0);
      tempObject.scale.set(width, height, depth);
      tempObject.updateMatrix();
      cb.mesh.setMatrixAt(cb.count, tempObject.matrix);

      const palette = districtDef.palette[Math.floor(rand(0, districtDef.palette.length))];
      const tint = new THREE.Color(palette);
      tint.multiplyScalar(rand(0.88, 1.08));
      cb.mesh.setColorAt(cb.count, tint);
      if (cb.colors) cb.colors.push(tint);
      cb.count++;

      const cfb = chunkFarBuildings[ci];
      if (cfb.count < MAX_BUILDINGS_PER_CHUNK * 2) {
        cfb.mesh.setMatrixAt(cfb.count, tempObject.matrix);
        // Slightly cool/darken distant building impostors for atmospheric depth
        tint.multiplyScalar(0.55);
        cfb.mesh.setColorAt(cfb.count, tint);
        cfb.count++;
      }

      const boxRecord = { x, z, hx: width * 0.5 + 1.2, hz: depth * 0.5 + 1.2, h: height, chunkIdx: ci };
      buildingCollision.push(boxRecord);
      chunkCollisionSlices[ci].push(boxRecord);

      if (neonCount < 96 && (rand(0, 1) < districtDef.neonDensity || height > 28)) {
        const accents = districtDef.accentPalette || neonPalette;
        const neonColor = new THREE.Color(accents[neonCount % accents.length]);
        tempObject.position.set(x, height - 0.5, z + depth * 0.5 + 0.06);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(width * 0.78, 1, 1);
        tempObject.updateMatrix();
        neonStrips.setMatrixAt(neonCount, tempObject.matrix);
        neonStrips.setColorAt(neonCount, neonColor);
        neonCount++;

        if (neonCount < 96 && rand(0, 1) < 0.4) {
          const neonColor2 = new THREE.Color(accents[(neonCount + 1) % accents.length]);
          tempObject.position.set(x, height - 0.5, z - depth * 0.5 - 0.06);
          tempObject.rotation.set(0, Math.PI, 0);
          tempObject.scale.set(width * 0.6, 1, 1);
          tempObject.updateMatrix();
          neonStrips.setMatrixAt(neonCount, tempObject.matrix);
          neonStrips.setColorAt(neonCount, neonColor2);
          neonCount++;
        }
      }

      if (neonSignCount < 32 && height > 14 && rand(0, 1) < districtDef.neonDensity * 0.45) {
        const accents = districtDef.accentPalette || neonPalette;
        const signColor = new THREE.Color(accents[(neonSignCount + 2) % accents.length]);
        tempObject.position.set(x + width * 0.4, Math.min(8.5, height * 0.5), z + depth * 0.5 + 0.12);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        neonSigns.setMatrixAt(neonSignCount, tempObject.matrix);
        neonSigns.setColorAt(neonSignCount, signColor);
        neonSignCount++;
      }

      if (crownCount < 48 && height > 26) {
        const cw = width * 0.52;
        const cd = depth * 0.52;
        const ch = 2.8 + (height % 5);
        tempObject.position.set(x, height + ch * 0.5 - 0.1, z);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(cw, ch, cd);
        tempObject.updateMatrix();
        crowns.setMatrixAt(crownCount++, tempObject.matrix);
      }

      if (finCount < 96 && !isGlassline) {
        tempObject.position.set(x, height - 0.15, z);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(width + 0.55, 1.35, depth + 0.55);
        tempObject.updateMatrix();
        eyebrowFins.setMatrixAt(finCount++, tempObject.matrix);
        if (finCount < 96 && height > 12) {
          tempObject.position.set(x, 4.4, z);
          tempObject.scale.set(width + 0.9, 1.0, depth + 0.9);
          tempObject.updateMatrix();
          eyebrowFins.setMatrixAt(finCount++, tempObject.matrix);
        }
      }

      // Ground-floor & lower-story window details + mullions in world space
      const faces = [
        { nx: 0, nz: 1, rotY: 0, span: width, halfD: depth * 0.5 },
        { nx: 0, nz: -1, rotY: Math.PI, span: width, halfD: depth * 0.5 },
        { nx: 1, nz: 0, rotY: Math.PI / 2, span: depth, halfD: width * 0.5 },
        { nx: -1, nz: 0, rotY: -Math.PI / 2, span: depth, halfD: width * 0.5 },
      ];
      const winW = 1.35;
      const winH = 1.85;
      const colsStep = 3.2;
      const rowsStep = 4.2;
      const maxRows = Math.min(4, Math.floor((height - 3) / rowsStep));

      for (const face of faces) {
        const winCols = Math.max(1, Math.floor((face.span - 2.4) / colsStep));
        for (let r = 0; r < maxRows; r++) {
          const wy = 2.6 + r * rowsStep;
          for (let c = 0; c < winCols; c++) {
            const localAlong = -((winCols - 1) * colsStep) * 0.5 + c * colsStep;
            const wx = x + (face.nx !== 0 ? face.nx * (face.halfD + 0.04) : localAlong);
            const wz = z + (face.nz !== 0 ? face.nz * (face.halfD + 0.04) : localAlong);

            const lit = rand(0, 1) < 0.42;
            const target = lit ? chunkLitWindows[ci] : chunkDarkWindows[ci];
            if (target.count < MAX_WINDOWS_PER_CHUNK) {
              tempObject.position.set(wx, wy, wz);
              tempObject.rotation.set(0, face.rotY, 0);
              tempObject.scale.set(winW, winH, 1);
              tempObject.updateMatrix();
              target.mesh.setMatrixAt(target.count++, tempObject.matrix);
            }

            const wf = chunkWindowFrames[ci];
            if (wf.count < MAX_WINDOWS_PER_CHUNK) {
              tempObject.position.set(wx, wy - winH * 0.5 - 0.08, wz);
              tempObject.rotation.set(0, face.rotY, 0);
              tempObject.scale.set(winW, 1, 1);
              tempObject.updateMatrix();
              wf.mesh.setMatrixAt(wf.count++, tempObject.matrix);
            }
          }
        }
      }
    }
  }

  for (let i = 0; i < chunkBuildings.length; i++) {
    const cb = chunkBuildings[i];
    cb.mesh.count = cb.count;
    cb.mesh.instanceMatrix.needsUpdate = true;
    cb.mesh.computeBoundingSphere();
    if (cb.mesh.instanceColor) cb.mesh.instanceColor.needsUpdate = true;

    const cgb = chunkGlassBuildings[i];
    cgb.mesh.count = cgb.count;
    cgb.mesh.instanceMatrix.needsUpdate = true;
    cgb.mesh.computeBoundingSphere();
    if (cgb.mesh.instanceColor) cgb.mesh.instanceColor.needsUpdate = true;

    const cfb = chunkFarBuildings[i];
    cfb.mesh.count = cfb.count;
    cfb.mesh.instanceMatrix.needsUpdate = true;
    cfb.mesh.computeBoundingSphere();
    if (cfb.mesh.instanceColor) cfb.mesh.instanceColor.needsUpdate = true;

    const clw = chunkLitWindows[i];
    clw.mesh.count = clw.count;
    clw.mesh.instanceMatrix.needsUpdate = true;
    clw.mesh.computeBoundingSphere();

    const cdw = chunkDarkWindows[i];
    cdw.mesh.count = cdw.count;
    cdw.mesh.instanceMatrix.needsUpdate = true;
    cdw.mesh.computeBoundingSphere();

    const cwf = chunkWindowFrames[i];
    cwf.mesh.count = cwf.count;
    cwf.mesh.instanceMatrix.needsUpdate = true;
    cwf.mesh.computeBoundingSphere();
  }

  neonStrips.count = neonCount;
  neonStrips.instanceMatrix.needsUpdate = true;
  if (neonStrips.instanceColor) neonStrips.instanceColor.needsUpdate = true;
  neonStrips.computeBoundingSphere();
  worldGroup.add(neonStrips);

  neonSigns.count = neonSignCount;
  neonSigns.instanceMatrix.needsUpdate = true;
  if (neonSigns.instanceColor) neonSigns.instanceColor.needsUpdate = true;
  neonSigns.computeBoundingSphere();
  worldGroup.add(neonSigns);

  crowns.count = crownCount;
  crowns.instanceMatrix.needsUpdate = true;
  crowns.computeBoundingSphere();
  worldGroup.add(crowns);

  eyebrowFins.count = finCount;
  eyebrowFins.instanceMatrix.needsUpdate = true;
  eyebrowFins.computeBoundingSphere();
  worldGroup.add(eyebrowFins);

  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.chunkBuildings = chunkBuildings;
  worldGroup.userData.chunkGroups = chunkGroups;
  worldGroup.userData.chunkMidGroups = chunkMidGroups;
  worldGroup.userData.chunkDetailGroups = chunkDetailGroups;
  worldGroup.userData.chunkImpostorGroups = chunkImpostorGroups;
  worldGroup.userData.chunkCollisionSlices = chunkCollisionSlices;
  worldGroup.userData.litWindowMat = litWindowMat;
  worldGroup.userData.neonStrips = neonStrips;
}

function addPalm(x, z, scale = 1) {
  palmRecords.push({ x, z, scale, lean: (Math.random() - 0.5) * 0.16 });
}

function createCurvedPalmFrondGeometry() {
  const geo = new THREE.PlaneGeometry(0.95, 4.9, 2, 7);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, (y + 2.45) / 4.9));
    // Taper smoothly toward stem (t=0) and tip (t=1), widest around t=0.42
    const widthProfile = Math.sin(t * Math.PI) * (0.85 + 0.35 * (1 - t));
    const nx = x * Math.max(0.08, widthProfile);
    // Natural arched coastal droop + V-fold midrib crease
    const arch = Math.sin(t * Math.PI * 0.92) * 0.72 - t * t * 1.12;
    const midribV = -Math.abs(nx) * 0.42;
    pos.setX(i, nx);
    pos.setZ(i, arch + midribV);
  }
  geo.computeVertexNormals();
  return geo;
}

function createCurvedPalmTrunkGeometry() {
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.24, 1.75, 0.08),
    new THREE.Vector3(0.46, 3.6, 0.14),
    new THREE.Vector3(0.32, 5.2, 0.08),
  ]);
  const geo = new THREE.TubeGeometry(curve, 10, 0.25, 7, false);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const t = Math.max(0, Math.min(1, y / 5.2));
    const taper = 1.38 - t * 0.58;
    const cx = t * 0.36;
    const cz = t * 0.10;
    pos.setX(i, cx + (pos.getX(i) - cx) * taper);
    pos.setZ(i, cz + (pos.getZ(i) - cz) * taper);
  }
  geo.computeVertexNormals();
  return applyVertexAO(geo, { bottomFactor: 0.52, midFactor: 0.94, topFactor: 0.86 });
}

function buildPalmInstances(worldGroup) {
  if (!palmRecords.length) return;
  const trunkGeo = createCurvedPalmTrunkGeometry();
  const leafGeo = createCurvedPalmFrondGeometry();
  const grateGeo = new THREE.CylinderGeometry(0.95, 1.05, 0.12, 8);
  const grateMat = mat(0x3a3228, 0.92, 0.04);
  const trunkMat = mat(0xffffff, 0.92, 0.02, {
    map: palmBarkTex.map,
    roughnessMap: palmBarkTex.roughnessMap,
    normalMap: palmBarkTex.normalMap,
    normalScale: new THREE.Vector2(0.35, 0.35),
    vertexColors: true,
  });
  const palmMat = mat(0xffffff, 0.72, 0.02, { side: THREE.DoubleSide });
  const palmWindUniforms = {
    uWindTime: { value: 0 },
    uWindStrength: { value: 1.0 },
    uSunTranslucency: { value: 0.38 },
  };
  palmMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = palmWindUniforms.uWindTime;
    shader.uniforms.uWindStrength = palmWindUniforms.uWindStrength;
    shader.uniforms.uSunTranslucency = palmWindUniforms.uSunTranslucency;
    if (shader.vertexShader.includes('#include <common>')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <common>',
        '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;',
      );
    }
    if (shader.vertexShader.includes('#include <begin_vertex>')) {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float tipWeight = clamp((position.y + 2.4) / 4.8, 0.0, 1.0);
        #ifdef USE_INSTANCING
          float phase = instanceMatrix[3].x * 0.14 + instanceMatrix[3].z * 0.11;
        #else
          float phase = 0.0;
        #endif
        float gust = sin(uWindTime * 1.45 + phase) + 0.38 * sin(uWindTime * 2.85 + phase * 1.7);
        transformed.x += gust * 0.24 * tipWeight * tipWeight * uWindStrength;
        transformed.z += cos(uWindTime * 1.15 + phase * 0.9) * 0.16 * tipWeight * uWindStrength;`,
      );
    }
    if (shader.fragmentShader.includes('#include <common>')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <common>',
        '#include <common>\nuniform float uSunTranslucency;',
      );
    }
    if (shader.fragmentShader.includes('#include <emissivemap_fragment>')) {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        // Golden-hour backlit palm frond subsurface translucency glow
        totalEmissiveRadiance += vec3(0.42, 0.62, 0.24) * uSunTranslucency * 0.14;`,
      );
    }
  };
  palmMat.customProgramCacheKey = () => 'palm-frond-sway-sss-v2';

  const frondsPerPalm = 11; // 7 outer arched + 4 upper crown fronds
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmRecords.length);
  const grates = new THREE.InstancedMesh(grateGeo, grateMat, palmRecords.length);
  const leaves = new THREE.InstancedMesh(leafGeo, palmMat, palmRecords.length * frondsPerPalm);
  trunks.castShadow = false;
  grates.castShadow = false;
  leaves.castShadow = false;
  let leafIndex = 0;
  const leafTints = [0x245d4e, 0x2d6b58, 0x1f5244, 0x35735c];
  const colorScratch = new THREE.Color();
  for (let i = 0; i < palmRecords.length; i++) {
    const p = palmRecords[i];
    const yaw = (i * 1.37) % (Math.PI * 2);
    tempObject.position.set(p.x, 0.0, p.z);
    tempObject.rotation.set(0, yaw, p.lean * 0.4);
    tempObject.scale.set(p.scale, p.scale, p.scale);
    tempObject.updateMatrix();
    trunks.setMatrixAt(i, tempObject.matrix);

    tempObject.position.set(p.x, 0.02, p.z);
    tempObject.rotation.set(0, 0, 0);
    tempObject.scale.set(p.scale, 1, p.scale);
    tempObject.updateMatrix();
    grates.setMatrixAt(i, tempObject.matrix);

    // Match frond cluster tip to curved trunk top in world space
    const crownX = p.x + Math.cos(yaw) * 0.32 * p.scale + Math.sin(yaw) * 0.08 * p.scale;
    const crownZ = p.z - Math.sin(yaw) * 0.32 * p.scale + Math.cos(yaw) * 0.08 * p.scale;
    const crownY = 5.18 * p.scale;
    colorScratch.setHex(leafTints[i % leafTints.length]);
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2 + yaw;
      tempObject.position.set(crownX + Math.cos(a) * 1.65 * p.scale, crownY, crownZ + Math.sin(a) * 1.65 * p.scale);
      tempObject.rotation.set(Math.sin(a) * 0.72, a, -Math.cos(a) * 0.72);
      tempObject.scale.set(p.scale, p.scale, p.scale);
      tempObject.updateMatrix();
      leaves.setMatrixAt(leafIndex, tempObject.matrix);
      leaves.setColorAt(leafIndex, colorScratch);
      leafIndex++;
    }
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + yaw + 0.4;
      tempObject.position.set(crownX + Math.cos(a) * 1.15 * p.scale, crownY + 0.42 * p.scale, crownZ + Math.sin(a) * 1.15 * p.scale);
      tempObject.rotation.set(Math.sin(a) * 0.42, a, -Math.cos(a) * 0.42);
      tempObject.scale.set(p.scale * 0.76, p.scale * 0.78, p.scale * 0.76);
      tempObject.updateMatrix();
      leaves.setMatrixAt(leafIndex, tempObject.matrix);
      leaves.setColorAt(leafIndex, colorScratch);
      leafIndex++;
    }
  }
  trunks.instanceMatrix.needsUpdate = true;
  grates.instanceMatrix.needsUpdate = true;
  leaves.instanceMatrix.needsUpdate = true;
  if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  grates.computeBoundingSphere();
  leaves.computeBoundingSphere();
  worldGroup.add(trunks, grates, leaves);
  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.palmWindUniforms = palmWindUniforms;
}

function addCoastalGulls(worldGroup) {
  const wingShape = new Float32Array([
    // Left wing triangle (V silhouette)
    0.0, 0.0, 0.14,  -1.05, 0.24, -0.18,   0.0, 0.0, -0.22,
    // Right wing triangle
    0.0, 0.0, 0.14,   0.0, 0.0, -0.22,     1.05, 0.24, -0.18,
  ]);
  const gullGeo = new THREE.BufferGeometry();
  gullGeo.setAttribute('position', new THREE.BufferAttribute(wingShape, 3));
  gullGeo.computeVertexNormals();
  const gullMat = new THREE.MeshBasicMaterial({
    color: 0xf4f7fb,
    side: THREE.DoubleSide,
  });

  const count = 14;
  const gullMesh = new THREE.InstancedMesh(gullGeo, gullMat, count);
  gullMesh.name = 'coastal_gulls';
  gullMesh.frustumCulled = false;
  gullMesh.castShadow = false;
  gullMesh.receiveShadow = false;

  const rand = seededRand(198508);
  const orbits = [];
  for (let i = 0; i < count; i++) {
    const centerX = i < 8 ? -136 - rand(0, 48) : -118 - rand(-16, 26);
    const centerZ = rand(-88, 88);
    const orbit = {
      cx: centerX,
      cz: centerZ,
      radius: rand(12, 28),
      baseY: rand(14, 30),
      speed: rand(0.18, 0.34) * (i % 2 === 0 ? 1 : -1),
      phase: rand(0, Math.PI * 2),
      bobAmp: rand(0.8, 2.2),
      flapFreq: rand(4.2, 6.4),
      scale: rand(0.75, 1.2),
    };
    orbits.push(orbit);
    tempObject.position.set(
      orbit.cx + Math.cos(orbit.phase) * orbit.radius,
      orbit.baseY,
      orbit.cz + Math.sin(orbit.phase) * orbit.radius,
    );
    tempObject.rotation.set(0, -orbit.phase, 0);
    tempObject.scale.set(orbit.scale, orbit.scale, orbit.scale);
    tempObject.updateMatrix();
    gullMesh.setMatrixAt(i, tempObject.matrix);
  }
  gullMesh.instanceMatrix.needsUpdate = true;
  gullMesh.computeBoundingSphere();
  worldGroup.add(gullMesh);
  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.gullFlock = { mesh: gullMesh, orbits };
}

function addBayouFireflies(worldGroup) {
  const count = 36;
  const fireflyGeo = new THREE.SphereGeometry(0.085, 5, 4);
  const fireflyMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(fireflyGeo, fireflyMat, count);
  mesh.name = 'bayou_fireflies';
  mesh.visible = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const rand = seededRand(198512);
  const palette = [0xd8ff66, 0xffe066, 0x9eff7a];
  const color = new THREE.Color();
  const seeds = [];
  for (let i = 0; i < count; i++) {
    const s = {
      x: rand(78, 118),
      y: rand(0.9, 3.6),
      z: rand(22, 68),
      orbitR: rand(0.6, 2.2),
      orbitSpeed: rand(0.35, 0.85) * (i % 2 === 0 ? 1 : -1),
      bobAmp: rand(0.22, 0.65),
      bobSpeed: rand(0.9, 1.8),
      blinkSpeed: rand(1.6, 3.4),
      phase: rand(0, Math.PI * 2),
      baseScale: rand(0.75, 1.45),
    };
    seeds.push(s);
    tempObject.position.set(s.x, s.y, s.z);
    tempObject.rotation.set(0, 0, 0);
    tempObject.scale.setScalar(s.baseScale);
    tempObject.updateMatrix();
    mesh.setMatrixAt(i, tempObject.matrix);
    color.setHex(palette[i % palette.length]);
    mesh.setColorAt(i, color);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
  worldGroup.add(mesh);
  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.bayouFireflies = { mesh, material: fireflyMat, seeds };
}

function addStreetlights(worldGroup) {
  const poleGeo = new THREE.CylinderGeometry(0.09, 0.13, 5.6, 6);
  const poleMat = mat(0x34414a, 0.5, 0.38);
  const armGeo = new THREE.BoxGeometry(1.7, 0.12, 0.12);
  const lampGeo = new THREE.SphereGeometry(0.24, 8, 6);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffb86c,
    emissiveIntensity: 1.5,
    roughness: 0.3,
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
  });
  const lampGlowGeo = new THREE.SphereGeometry(0.8, 8, 6);

  const positions = [];
  for (let i = -3; i <= 3; i++) {
    for (let j = -3; j <= 3; j++) {
      if ((i + j) % 2 !== 0 && Math.random() < 0.4) continue;
      positions.push({ x: i * ROAD_GAP + (i > 0 ? 8.3 : -8.3), z: j * ROAD_GAP + (j > 0 ? 8.3 : -8.3) });
    }
  }

  // Soft vertical alpha-gradient texture for volumetric dusk/night street lamp cones
  const coneData = new Uint8Array(4 * 32 * 4);
  for (let y = 0; y < 32; y++) {
    const v = y / 31; // 0 = bottom (road), 1 = top (bulb)
    const alpha = Math.round(Math.pow(v, 1.55) * 255);
    for (let x = 0; x < 4; x++) {
      const idx = (y * 4 + x) * 4;
      coneData[idx] = 255;
      coneData[idx + 1] = 255;
      coneData[idx + 2] = 255;
      coneData[idx + 3] = alpha;
    }
  }
  const coneAlphaTex = new THREE.DataTexture(coneData, 4, 32, THREE.RGBAFormat);
  coneAlphaTex.needsUpdate = true;
  const coneGeo = new THREE.ConeGeometry(3.2, 5.1, 10, 1, true);
  const coneMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: coneAlphaTex,
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, positions.length);
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, positions.length);
  const glowHalos = new THREE.InstancedMesh(lampGlowGeo, lampGlowMat, positions.length);
  const lampCones = new THREE.InstancedMesh(coneGeo, coneMat, positions.length);
  poles.castShadow = false;
  arms.castShadow = false;
  lamps.castShadow = false;
  glowHalos.castShadow = false;
  lampCones.castShadow = false;
  lampCones.visible = false;

  const lampLights = [];
  const lampTint = new THREE.Color();
  positions.forEach((p, i) => {
    const ox = p.x > 0 ? 1.45 : -1.45;
    const lx = p.x + (p.x > 0 ? 2.9 : -2.9);
    // Ocean Mirage Strip gets alternating cyan/pink neon washes; downtown & others stay warm sodium-amber
    const isStrip = p.x < -56;
    const lightHex = isStrip ? (i % 2 === 0 ? 0x00e5ff : 0xff5fd2) : 0xff9f45;
    lampTint.setHex(lightHex);

    tempObject.position.set(p.x, 2.8, p.z);
    tempObject.rotation.set(0, 0, 0);
    tempObject.scale.set(1, 1, 1);
    tempObject.updateMatrix();
    poles.setMatrixAt(i, tempObject.matrix);

    tempObject.position.set(p.x + ox, 5.35, p.z);
    tempObject.updateMatrix();
    arms.setMatrixAt(i, tempObject.matrix);

    tempObject.position.set(lx, 5.2, p.z);
    tempObject.updateMatrix();
    lamps.setMatrixAt(i, tempObject.matrix);
    lamps.setColorAt(i, lampTint);

    tempObject.position.set(lx, 5.1, p.z);
    tempObject.updateMatrix();
    glowHalos.setMatrixAt(i, tempObject.matrix);
    glowHalos.setColorAt(i, lampTint);

    tempObject.position.set(lx, 2.6, p.z);
    tempObject.updateMatrix();
    lampCones.setMatrixAt(i, tempObject.matrix);
    lampCones.setColorAt(i, lampTint);

    const glow = new THREE.PointLight(lightHex, 0, 18, 2);
    glow.position.set(lx, 5.1, p.z);
    worldGroup.add(glow);
    lampLights.push(glow);
  });

  poles.instanceMatrix.needsUpdate = true;
  arms.instanceMatrix.needsUpdate = true;
  lamps.instanceMatrix.needsUpdate = true;
  if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
  glowHalos.instanceMatrix.needsUpdate = true;
  if (glowHalos.instanceColor) glowHalos.instanceColor.needsUpdate = true;
  lampCones.instanceMatrix.needsUpdate = true;
  if (lampCones.instanceColor) lampCones.instanceColor.needsUpdate = true;
  poles.computeBoundingSphere();
  arms.computeBoundingSphere();
  lamps.computeBoundingSphere();
  glowHalos.computeBoundingSphere();
  lampCones.computeBoundingSphere();
  worldGroup.add(poles, arms, lamps, glowHalos, lampCones);

  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.streetlightLights = lampLights;
  worldGroup.userData.lampCones = { mesh: lampCones, material: coneMat };
}

function addStreetFurniture(worldGroup) {
  const rand = (min, max) => min + Math.random() * (max - min);

  // 1. Benches (InstancedMesh)
  const benchGeo = new THREE.BoxGeometry(1.6, 0.5, 0.7);
  const benchMat = mat(0x5d6574, 0.8);
  const benchRecords = [];
  for (let i = -3; i <= 3; i++) {
    const z = i * ROAD_GAP;
    benchRecords.push({ x: -108, z: z + 4, rot: Math.PI / 2 });
    benchRecords.push({ x: 108, z: z - 4, rot: -Math.PI / 2 });
    benchRecords.push({ x: z + 4, z: -108, rot: 0 });
    benchRecords.push({ x: z - 4, z: 108, rot: Math.PI });
  }
  const benches = new THREE.InstancedMesh(benchGeo, benchMat, benchRecords.length);
  benches.castShadow = false;
  benchRecords.forEach((b, i) => {
    tempObject.position.set(b.x, 0.25, b.z);
    tempObject.rotation.set(0, b.rot, 0);
    tempObject.scale.set(1, 1, 1);
    tempObject.updateMatrix();
    benches.setMatrixAt(i, tempObject.matrix);
  });
  benches.instanceMatrix.needsUpdate = true;
  benches.computeBoundingSphere();
  worldGroup.add(benches);

  // 2. Sidewalk Trash Bins (InstancedMesh)
  const binGeo = new THREE.CylinderGeometry(0.26, 0.23, 0.78, 8);
  const binMat = mat(0x283642, 0.65, 0.35);
  const binRecords = [];
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      binRecords.push({ x: i * ROAD_GAP + 8.6, z: j * ROAD_GAP - 9.2 });
    }
  }
  const bins = new THREE.InstancedMesh(binGeo, binMat, binRecords.length);
  bins.castShadow = false;
  binRecords.forEach((b, i) => {
    tempObject.position.set(b.x, 0.39, b.z);
    tempObject.rotation.set(0, 0, 0);
    tempObject.scale.set(1, 1, 1);
    tempObject.updateMatrix();
    bins.setMatrixAt(i, tempObject.matrix);
  });
  bins.instanceMatrix.needsUpdate = true;
  bins.computeBoundingSphere();
  worldGroup.add(bins);

  // 3. Traffic Cones along Marina & Stunt Approach corners (InstancedMesh)
  const coneGeo = new THREE.ConeGeometry(0.24, 0.68, 7);
  const coneMat = new THREE.MeshStandardMaterial({ color: 0xff6229, roughness: 0.42, metalness: 0.05 });
  const coneSpots = [
    [-97, -28], [-97, -20], [-97, 22], [-97, 30],
    [-4, -63], [4, -63], [56, 27], [64, 27],
    [-86, -24], [-94, -24], [0, -75], [60, 38],
  ];
  const cones = new THREE.InstancedMesh(coneGeo, coneMat, coneSpots.length);
  cones.castShadow = false;
  coneSpots.forEach(([cx, cz], i) => {
    tempObject.position.set(cx, 0.34, cz);
    tempObject.rotation.set(0, 0, 0);
    tempObject.scale.set(1, 1, 1);
    tempObject.updateMatrix();
    cones.setMatrixAt(i, tempObject.matrix);
  });
  cones.instanceMatrix.needsUpdate = true;
  cones.computeBoundingSphere();
  worldGroup.add(cones);

  // 4. Distant Crowd Silhouettes along Promenade & Plaza perimeter (InstancedMesh)
  const crowdGeo = new THREE.CapsuleGeometry(0.22, 1.05, 3, 5);
  const crowdMat = mat(0x2a3548, 0.9, 0.02);
  const crowdCount = 44;
  const crowdSilhouettes = new THREE.InstancedMesh(crowdGeo, crowdMat, crowdCount);
  crowdSilhouettes.castShadow = false;
  const crowdColors = [0x263244, 0x3b354f, 0x2f434a, 0x4b3847];
  const cc = new THREE.Color();
  for (let i = 0; i < crowdCount; i++) {
    const px = i < 28 ? -113 + rand(-5, 5) : rand(-42, 42);
    const pz = i < 28 ? -105 + i * 7.4 : (i % 2 === 0 ? -109 : 109);
    const sc = rand(0.9, 1.12);
    tempObject.position.set(px, 0.8 * sc, pz);
    tempObject.rotation.set(0, rand(0, Math.PI * 2), 0);
    tempObject.scale.set(sc, sc, sc);
    tempObject.updateMatrix();
    crowdSilhouettes.setMatrixAt(i, tempObject.matrix);
    cc.setHex(crowdColors[i % crowdColors.length]);
    crowdSilhouettes.setColorAt(i, cc);
  }
  crowdSilhouettes.instanceMatrix.needsUpdate = true;
  if (crowdSilhouettes.instanceColor) crowdSilhouettes.instanceColor.needsUpdate = true;
  crowdSilhouettes.computeBoundingSphere();
  worldGroup.add(crowdSilhouettes);

  // 5. Palms along beachfront & inner avenues
  for (let i = 0; i < 26; i++) {
    const x = -112 + Math.random() * 24;
    const z = -112 + i * 10 + rand(-3, 3);
    addPalm(x, z, rand(0.8, 1.1));
  }
  for (let i = 0; i < 14; i++) {
    const x = -52 + (i % 4) * 16;
    const z = -42 + Math.floor(i / 4) * 40;
    addPalm(x, z, rand(0.7, 0.95));
  }
  buildPalmInstances(worldGroup);
}

function addMarinaSign(worldGroup) {
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const sctx = signCanvas.getContext('2d');
  sctx.fillStyle = '#172b39';
  sctx.fillRect(0, 0, 512, 128);
  sctx.strokeStyle = '#ffb58d';
  sctx.lineWidth = 5;
  sctx.strokeRect(5, 5, 502, 118);
  sctx.fillStyle = '#ffe0bd';
  sctx.font = '800 43px Arial';
  sctx.textAlign = 'center';
  sctx.fillText('MIRAGE MARINA', 256, 78);
  const signTexture = new THREE.CanvasTexture(signCanvas);
  signTexture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(13, 0.12, 2.8), mat(0x263b48));
  board.position.set(-78, 6, -112);
  worldGroup.add(board);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 2.4), new THREE.MeshBasicMaterial({ map: signTexture }));
  sign.position.set(-78, 6, -110.54);
  worldGroup.add(sign);

  const clubCanvas = document.createElement('canvas');
  clubCanvas.width = 512;
  clubCanvas.height = 128;
  const cctx = clubCanvas.getContext('2d');
  cctx.fillStyle = '#140c24';
  cctx.fillRect(0, 0, 512, 128);
  cctx.strokeStyle = '#ff3fa4';
  cctx.lineWidth = 6;
  cctx.strokeRect(6, 6, 500, 116);
  cctx.fillStyle = '#00f0ff';
  cctx.font = '800 42px Arial';
  cctx.textAlign = 'center';
  cctx.fillText('CLUB AFTERGLOW', 256, 78);
  const clubTex = new THREE.CanvasTexture(clubCanvas);
  clubTex.colorSpace = THREE.SRGBColorSpace;
  const clubBoard = new THREE.Mesh(new THREE.BoxGeometry(11, 2.4, 0.25), mat(0x161224));
  clubBoard.position.set(-96, 5.2, 42);
  clubBoard.rotation.y = Math.PI / 2;
  worldGroup.add(clubBoard);
  const clubFace = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.1), new THREE.MeshBasicMaterial({ map: clubTex }));
  clubFace.position.set(-96.15, 5.2, 42);
  clubFace.rotation.y = -Math.PI / 2;
  worldGroup.add(clubFace);

  const yachtHullMat = new THREE.MeshPhysicalMaterial({ color: 0xf4f6f9, roughness: 0.25, clearcoat: 0.8 });
  const yachtCabinMat = new THREE.MeshStandardMaterial({ color: 0x1e2c3a, roughness: 0.35 });
  const yachtGlowMat = new THREE.MeshStandardMaterial({ color: 0xffdca8, emissive: 0xffb347, emissiveIntensity: 1.8 });
  const yachtCoords = [[-162, -62, 0.2], [-178, 12, -0.35], [-168, 76, 0.15]];
  for (const [yx, yz, yrot] of yachtCoords) {
    const yacht = new THREE.Group();
    const hull = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.2, 10.5), yachtHullMat);
    hull.position.y = 0.2;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.3, 5.2), yachtCabinMat);
    cabin.position.set(0, 1.35, -0.4);
    const cabinGlow = new THREE.Mesh(new THREE.BoxGeometry(2.48, 0.45, 4.2), yachtGlowMat);
    cabinGlow.position.set(0, 1.45, -0.4);
    yacht.add(hull, cabin, cabinGlow);
    yacht.position.set(yx, -0.15, yz);
    yacht.rotation.y = yrot;
    worldGroup.add(yacht);
  }

  const rampSpecs = [
    { id: 'stunt.marina-leap', name: 'Marina Seawall Leap', bonusCash: 500, x: -90, z: -24, hx: 3.2, hz: 5.5, height: 2.6 },
    { id: 'stunt.lantern-jump', name: 'Havana Alley Jump', bonusCash: 550, x: 0, z: -68, hx: 3.2, hz: 5.5, height: 2.8 },
    { id: 'stunt.sunfield-launch', name: 'Sunfield Tarmac Launch', bonusCash: 600, x: 60, z: 32, hx: 3.2, hz: 5.5, height: 2.6 },
    { id: 'stunt.bayou-airboat-ramp', name: 'Gator Mist Bayou Ramp', bonusCash: 650, x: 94, z: 46, hx: 3.0, hz: 5.2, height: 2.5 },
    { id: 'stunt.docks-crane-gap', name: 'Breakwater Container Gap', bonusCash: 700, x: -82, z: -96, hx: 3.2, hz: 5.4, height: 2.9 },
    { id: 'stunt.downtown-overpass', name: 'Mirage Plaza Skyjump', bonusCash: 750, x: 62, z: -48, hx: 3.2, hz: 5.5, height: 3.0 },
    { id: 'stunt.mansion-wall-vault', name: 'Estate Hedge Launcher', bonusCash: 850, x: 28, z: 74, hx: 3.2, hz: 5.2, height: 3.1 },
  ];
  const rampMat = mat(0x283444, 0.55, 0.25);
  const rampTrimMat = new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 1.8 });
  for (const r of rampSpecs) {
    const slopeAngle = Math.atan2(r.height, r.hz * 2);
    const slopeLen = Math.hypot(r.hz * 2, r.height);
    const rampMesh = new THREE.Mesh(new THREE.BoxGeometry(r.hx * 2, 0.28, slopeLen), rampMat);
    rampMesh.position.set(r.x, r.height * 0.5 - 0.14, r.z);
    rampMesh.rotation.x = -slopeAngle;
    rampMesh.castShadow = true;
    rampMesh.receiveShadow = true;
    const lip = new THREE.Mesh(new THREE.BoxGeometry(r.hx * 2, 0.18, 0.35), rampTrimMat);
    lip.position.set(r.x, r.height - 0.05, r.z + r.hz);
    worldGroup.add(rampMesh, lip);
    stuntRamps.push(r);
  }
}

/**
 * Adds simplified distant LOD city silhouette impostors around unreachable
 * outer districts and a coastal breakwater island so the horizon feels vast
 * without loading full street/window geometry.
 */
function addDistantSkyline(worldGroup) {
  const skylineGeo = applyVertexAO(new THREE.BoxGeometry(1, 1, 1), { bottomFactor: 0.45, midFactor: 0.85, topFactor: 0.95 });
  const skylineMat = mat(0x2d3848, 0.96, 0.04, { vertexColors: true });
  const skyline = new THREE.InstancedMesh(skylineGeo, skylineMat, 56);
  skyline.castShadow = false;
  skyline.receiveShadow = false;

  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xff9466 });
  const beacons = new THREE.InstancedMesh(new THREE.BoxGeometry(0.8, 0.4, 0.8), beaconMat, 24);
  beacons.castShadow = false;

  let si = 0;
  let bi = 0;
  const tint = new THREE.Color();

  // Eastern high-rise horizon + Northern & Southern perimeter rings
  const rings = [
    { axis: 'z', fixed: 162, span: 190, count: 14, hMin: 34, hMax: 84 },
    { axis: 'z', fixed: 205, span: 230, count: 12, hMin: 42, hMax: 96 },
    { axis: 'x', fixed: -165, span: 185, count: 12, hMin: 24, hMax: 62 },
    { axis: 'x', fixed: 165, span: 185, count: 12, hMin: 24, hMax: 62 },
  ];

  for (const ring of rings) {
    for (let i = 0; i < ring.count && si < 56; i++) {
      const along = -ring.span + (i / Math.max(1, ring.count - 1)) * ring.span * 2 + (Math.random() - 0.5) * 10;
      const height = ring.hMin + Math.random() * (ring.hMax - ring.hMin);
      const w = 11 + Math.random() * 14;
      const d = 11 + Math.random() * 14;
      const px = ring.axis === 'z' ? ring.fixed + (Math.random() - 0.5) * 14 : along;
      const pz = ring.axis === 'z' ? along : ring.fixed + (Math.random() - 0.5) * 14;

      tempObject.position.set(px, height / 2 - 0.5, pz);
      tempObject.rotation.set(0, 0, 0);
      tempObject.scale.set(w, height, d);
      tempObject.updateMatrix();
      skyline.setMatrixAt(si, tempObject.matrix);
      tint.setHex(i % 3 === 0 ? 0x354356 : 0x263242);
      skyline.setColorAt(si, tint);
      si++;

      if (bi < 24 && height > 52) {
        tempObject.position.set(px, height + 0.2, pz);
        tempObject.scale.set(1.2, 1, 1.2);
        tempObject.updateMatrix();
        beacons.setMatrixAt(bi++, tempObject.matrix);
      }
    }
  }

  // Far bay breakwater lighthouse silhouette to the west
  if (si < 56) {
    tempObject.position.set(-285, 6, -40);
    tempObject.scale.set(14, 14, 48);
    tempObject.updateMatrix();
    skyline.setMatrixAt(si, tempObject.matrix);
    skyline.setColorAt(si, tint.setHex(0x1f2b3a));
    si++;
  }

  skyline.count = si;
  skyline.instanceMatrix.needsUpdate = true;
  if (skyline.instanceColor) skyline.instanceColor.needsUpdate = true;
  skyline.computeBoundingSphere();

  beacons.count = bi;
  beacons.instanceMatrix.needsUpdate = true;
  beacons.computeBoundingSphere();

  worldGroup.add(skyline, beacons);
}

function collidesWithBuildings(pos, radius = 0.65, { allowWater = false, y = pos.y || 0 } = {}) {
  const minX = allowWater ? -242 : -120;
  if (pos.x < minX || pos.x > 120 || Math.abs(pos.z) > 120) return true;
  const isFoot = radius < 0.8;
  for (const b of buildingCollision) {
    if (b.vehicleOnly && isFoot) continue;
    if (b.breakable && b.vehiclePassThrough && !isFoot) continue;
    if (b.isOpen) continue;
    if (isFoot && (b.climbable || b.steppable) && y >= (b.topY ?? b.h) - 0.08) continue;
    if (Math.abs(pos.x - b.x) < b.hx + radius && Math.abs(pos.z - b.z) < b.hz + radius) return true;
  }
  return false;
}

export { computeWaterDepthAt, isPointInBoatLaunch };

export class WorldBuilder {
  constructor(worldGroup, scene) {
    this.worldGroup = worldGroup;
    this.scene = scene;
  }

  build() {
    buildingCollision.length = 0;
    palmRecords.length = 0;
    stuntRamps.length = 0;

    const neonMaterials = [];
    this.worldGroup.userData = this.worldGroup.userData || {};
    this.worldGroup.userData.neonMaterials = neonMaterials;

    addGroundAndCoast(this.worldGroup);
    addBuildings(this.worldGroup, neonMaterials);
    buildPedestrianAlleys(this.worldGroup, buildingCollision, mat);
    buildModularStorefrontsAndNeon(this.worldGroup, neonMaterials, mat);
    buildRoadSignage(this.worldGroup, mat);
    buildInstancedStreetKit(this.worldGroup, buildingCollision, neonMaterials, mat);
    buildOuterDistrictLandmarks(this.worldGroup, buildingCollision, neonMaterials, mat, addPalm);
    const authored = buildAuthoredMovementAffordances(this.worldGroup, buildingCollision, mat);
    this.worldGroup.userData.movementAffordances = authored.affordances;
    this.worldGroup.userData.walkableMeshes = authored.walkableMeshes;
    this.worldGroup.userData.doors = authored.doors;
    this.worldGroup.userData.slickZones = authored.slickZones;
    addStreetlights(this.worldGroup);
    addStreetFurniture(this.worldGroup);
    addCoastalGulls(this.worldGroup);
    addBayouFireflies(this.worldGroup);
    addDistantSkyline(this.worldGroup);
    addMarinaSign(this.worldGroup);
    this.nightNeonPuddles = new NightNeonPuddles(this.worldGroup).build();
    this.worldGroup.userData.nightNeonPuddles = this.nightNeonPuddles;
    this.cityLandmarksExtras = new CityLandmarksExtras(this.worldGroup).build();
    this.worldGroup.userData.cityLandmarksExtras = this.cityLandmarksExtras;
    this.streetDetailKit = new StreetDetailKit(this.worldGroup).build(buildingCollision);
    this.worldGroup.userData.streetDetailKit = this.streetDetailKit;
    this.harborAndAvenueDetails = new HarborAndAvenueDetails(this.worldGroup).build();
    this.worldGroup.userData.harborAndAvenueDetails = this.harborAndAvenueDetails;
    this.boardwalkAndSkylineDetails = new BoardwalkAndSkylineDetails(this.worldGroup).build();
    this.worldGroup.userData.boardwalkAndSkylineDetails = this.boardwalkAndSkylineDetails;
    this.coastalLifeAndPolish = new CoastalLifeAndPolish(this.worldGroup).build();
    this.worldGroup.userData.coastalLifeAndPolish = this.coastalLifeAndPolish;
    this.wetNightLifeDetails = new WetNightLifeDetails(this.worldGroup).build();
    this.worldGroup.userData.wetNightLifeDetails = this.wetNightLifeDetails;
    this.livingCityDetails = new LivingCityDetails(this.worldGroup);
    this.worldGroup.userData.livingCityDetails = this.livingCityDetails;
    this.coastalBoardwalkLife = new CoastalBoardwalkLife(this.worldGroup);
    this.worldGroup.userData.coastalBoardwalkLife = this.coastalBoardwalkLife;
    this.cinematicPassDetails = new CinematicPassDetails(this.worldGroup);
    this.worldGroup.userData.cinematicPassDetails = this.cinematicPassDetails;
    this.districtProps = new DistrictPropsAndLandmarks(this.worldGroup).build(buildingCollision, neonMaterials);
    this.worldGroup.userData.districtProps = this.districtProps;

    // Genuine THREE.LOD hero environment structures (LOD0 detail / LOD1 mid / LOD2 simplified impostor)
    const heroSpecs = [
      { id: 'lod.marina-tower', x: -102, z: -28, w: 12, h: 24, d: 12, color: 0x3b4d63, accent: 0xffbd91 },
      { id: 'lod.sunset-spire', x: -24, z: -64, w: 14, h: 32, d: 14, color: 0x343f54, accent: 0xb7a0ff },
      { id: 'lod.sunfield-hangar', x: 86, z: 96, w: 18, h: 11, d: 14, color: 0x45505c, accent: 0x5eead4 },
    ];
    const harborBeacons = this.worldGroup.userData.harborBeacons || (this.worldGroup.userData.harborBeacons = []);
    const heroLods = [];
    for (let idx = 0; idx < heroSpecs.length; idx++) {
      const spec = heroSpecs[idx];
      const lod = new THREE.LOD();
      lod.name = spec.id;
      lod.position.set(spec.x, 0, spec.z);

      // LOD0: multi-part detailed mesh with base, cornice, roof beacon & facade trim
      const g0 = new THREE.Group();
      const body0 = new THREE.Mesh(
        applyVertexAO(new THREE.BoxGeometry(spec.w, spec.h, spec.d)),
        mat(spec.color, 0.72, 0.22, { vertexColors: true })
      );
      body0.position.y = spec.h * 0.5;
      body0.castShadow = true;
      body0.receiveShadow = true;
      const trim0 = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w + 0.5, 0.55, spec.d + 0.5),
        new THREE.MeshStandardMaterial({ color: spec.accent, emissive: spec.accent, emissiveIntensity: 0.9, roughness: 0.25 })
      );
      trim0.position.y = spec.h - 0.6;
      const spire0 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 3.2, 1.4), mat(0x1f2836, 0.6, 0.4));
      spire0.position.y = spec.h + 1.6;
      const beaconMat0 = new THREE.MeshStandardMaterial({
        color: 0xff4455,
        emissive: 0xff1e33,
        emissiveIntensity: 2.2,
        roughness: 0.25,
      });
      const beacon0 = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 6), beaconMat0);
      beacon0.name = `${spec.id}.aviation-beacon`;
      beacon0.position.y = spec.h + 3.25;
      const beaconHalo0 = new THREE.Mesh(
        new THREE.SphereGeometry(0.82, 8, 6),
        new THREE.MeshBasicMaterial({
          color: 0xff2233,
          transparent: true,
          opacity: 0.24,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        })
      );
      beacon0.add(beaconHalo0);
      g0.add(body0, trim0, spire0, beacon0);
      harborBeacons.push({
        mesh: beacon0,
        lightMesh: beacon0,
        baseY: spec.h + 3.25,
        speed: 2.6 + idx * 0.45,
        phase: idx * 1.9,
        baseIntensity: 0.25,
        ampIntensity: 2.9,
        bobAmp: 0,
        isAviationBeacon: true,
      });

      // LOD1: simplified mid-range mesh
      const m1 = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w, spec.h, spec.d),
        mat(spec.color, 0.85, 0.08)
      );
      m1.position.y = spec.h * 0.5;
      m1.castShadow = true;

      // LOD2: low-cost distant impostor silhouette
      const m2 = new THREE.Mesh(
        new THREE.BoxGeometry(spec.w, spec.h, spec.d),
        new THREE.MeshBasicMaterial({ color: spec.color })
      );
      m2.position.y = spec.h * 0.5;

      lod.addLevel(g0, 0);
      lod.addLevel(m1, 55);
      lod.addLevel(m2, 115);
      this.worldGroup.add(lod);
      heroLods.push(lod);
      buildingCollision.push({ x: spec.x, z: spec.z, hx: spec.w * 0.5, hz: spec.d * 0.5, h: spec.h });
    }
    this.worldGroup.userData.heroLods = heroLods;
  }

  updateTimeOfDayMaterials(neonIntensity, windowIntensity) {
    const ud = this.worldGroup.userData;
    if (!ud) return;
    if (ud.litWindowMat) {
      ud.litWindowMat.emissiveIntensity = windowIntensity;
    }
    if (Array.isArray(ud.neonMaterials)) {
      const ratio = neonIntensity / 1.65;
      ud._neonBaseRatio = ratio;
      for (const m of ud.neonMaterials) {
        if (!m) continue;
        if (!m.userData || m.userData.baseEmissiveIntensity === undefined) {
          m.userData = { ...(m.userData || {}), baseEmissiveIntensity: m.emissiveIntensity || 1.2 };
        }
        if (Number.isFinite(m.emissiveIntensity)) {
          m.emissiveIntensity = m.userData.baseEmissiveIntensity * ratio;
        }
      }
    }
  }

  setWaterQuality(mode = 'medium') {
    const wu = this.getWaterUniforms();
    if (wu && wu.uQuality) {
      wu.uQuality.value = mode === 'low' ? 0.0 : 1.0;
    }
    if (wu && wu.uWaveAmp) {
      wu.uWaveAmp.value = mode === 'low' ? 0.0 : (mode === 'ultra' ? 1.18 : (mode === 'high' ? 1.0 : 0.7));
    }
  }

  setAtmosphereQuality(tier = 'medium') {
    const normalized = tier === 'low' || tier === 'high' || tier === 'ultra' ? tier : 'medium';
    const detailTier = normalized === 'ultra' ? 'high' : normalized;
    this._atmosphereTier = normalized;
    this.setWaterQuality(normalized);
    const ud = this.worldGroup?.userData;
    if (!ud) return;
    if (ud.lampCones?.mesh && normalized === 'low') {
      ud.lampCones.mesh.visible = false;
    }
    if (ud.gullFlock?.mesh) {
      ud.gullFlock.mesh.visible = normalized !== 'low';
    }
    if (ud.bayouFireflies?.mesh && normalized === 'low') {
      ud.bayouFireflies.mesh.visible = false;
    }
    this.nightNeonPuddles?.setQuality(detailTier);
    this.cityLandmarksExtras?.setQuality(detailTier);
    this.streetDetailKit?.setQuality(detailTier);
    this.harborAndAvenueDetails?.setQuality(detailTier);
    this.boardwalkAndSkylineDetails?.setQuality(detailTier);
    this.coastalLifeAndPolish?.setQuality(detailTier);
    this.wetNightLifeDetails?.setQuality(detailTier);
    this.livingCityDetails?.setQuality(detailTier);
    this.coastalBoardwalkLife?.setQuality(detailTier);
    this.cinematicPassDetails?.setQuality(detailTier);
    this.districtProps?.setQuality(detailTier);
  }

  updateAtmosphereVisuals(timeSec = 0, dayFactor = 0.5, wetness = 0, overcast = 0, moodCfg = null) {
    const ud = this.worldGroup?.userData;
    if (!ud) return;
    const t = Number(timeSec) || 0;
    const tier = this._atmosphereTier || 'medium';
    const duskWeight = Math.max(0, Math.min(1, (0.62 - dayFactor) / 0.42));
    const reducedMotion = Boolean(moodCfg?.reducedMotion);

    // 1. Unified GPU wind sway on palm fronds, grass & Bayou mist wisps (zero allocations)
    const wind = sampleUnifiedWind(t, overcast, wetness, _unifiedWindScratch);
    if (ud.palmWindUniforms) {
      const tierMult = tier === 'low' ? 0.45 : (tier === 'ultra' ? 1.25 : (tier === 'high' ? 1.15 : 0.85));
      const goldenHour = Math.max(0.06, Math.min(1, 1 - Math.abs(dayFactor - 0.35) * 1.9));
      ud.palmWindUniforms.uWindTime.value = t;
      ud.palmWindUniforms.uWindStrength.value = wind.strength * tierMult;
      if (ud.palmWindUniforms.uSunTranslucency) {
        ud.palmWindUniforms.uSunTranslucency.value = goldenHour * (1 - overcast * 0.55);
      }
    }
    if (ud.puddleDecals?.mesh && ud.puddleDecals?.material) {
      const showPuddles = tier !== 'low' && wetness > 0.08;
      ud.puddleDecals.mesh.visible = showPuddles;
      if (showPuddles) {
        const wetBoost = tier === 'ultra' ? 0.68 : (tier === 'high' ? 0.56 : 0.42);
        ud.puddleDecals.material.opacity = Math.min(wetBoost, wetness * wetBoost);
      }
    }
    if (ud.interiorParallaxUniforms) {
      ud.interiorParallaxUniforms.uParallaxNight.value = duskWeight;
      ud.interiorParallaxUniforms.uParallaxTime.value = t;
    }
    if (this.cinematicPassDetails) {
      this.cinematicPassDetails.update(0.016, { dayFactor, overcast, wetness });
    }
    if (this.districtProps) {
      this.districtProps.update(t, dayFactor, overcast, wetness);
    }

    // 2. Volumetric dusk/night street lamp cones (hidden in daytime or Low preset)
    if (ud.lampCones?.mesh && ud.lampCones?.material) {
      const baseOpacity = Number.isFinite(moodCfg?.lampConeOpacity) ? moodCfg.lampConeOpacity : 0.14;
      const showCones = tier !== 'low' && duskWeight > 0.04;
      ud.lampCones.mesh.visible = showCones;
      if (showCones) {
        ud.lampCones.material.opacity = baseOpacity * duskWeight * (1.0 + wetness * 0.2);
      }
    }

    // 3. Instanced soaring coastal gull flock (zero allocations per frame)
    if (ud.gullFlock?.mesh && ud.gullFlock.mesh.visible) {
      const { mesh, orbits } = ud.gullFlock;
      for (let i = 0; i < orbits.length; i++) {
        const o = orbits[i];
        const a = t * o.speed + o.phase;
        const x = o.cx + Math.cos(a) * o.radius;
        const z = o.cz + Math.sin(a) * o.radius;
        const y = o.baseY + Math.sin(t * 0.9 + o.phase) * o.bobAmp;
        const yaw = a + (o.speed >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        const bank = o.speed >= 0 ? -0.22 : 0.22;
        const flap = Math.sin(t * o.flapFreq + o.phase) * 0.26;
        tempObject.position.set(x, y, z);
        tempObject.rotation.set(0, -yaw, bank);
        tempObject.scale.set(o.scale, o.scale * (0.7 + Math.abs(flap) * 0.9), o.scale);
        tempObject.updateMatrix();
        mesh.setMatrixAt(i, tempObject.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }

    // 4. Staggered pulsing Art Deco neon signs (preserves base ratio, disabled on Low/reduced-motion)
    if (Array.isArray(ud.neonMaterials) && ud.neonMaterials.length > 0) {
      const baseRatio = Number.isFinite(ud._neonBaseRatio) ? ud._neonBaseRatio : 1.0;
      const animateNeon = tier !== 'low' && !reducedMotion;
      for (let i = 0; i < ud.neonMaterials.length; i++) {
        const m = ud.neonMaterials[i];
        if (!m || !Number.isFinite(m.emissiveIntensity)) continue;
        if (!m.userData || m.userData.baseEmissiveIntensity === undefined) {
          m.userData = { ...(m.userData || {}), baseEmissiveIntensity: m.emissiveIntensity || 1.2 };
        }
        const pulse = animateNeon
          ? (1.0 + 0.14 * Math.sin(t * (1.35 + (i % 5) * 0.32) + i * 1.17))
          : 1.0;
        m.emissiveIntensity = m.userData.baseEmissiveIntensity * baseRatio * pulse;
      }
    }

    // 5. Gator Mist Bayou fireflies (visible at dusk/night, hidden in midday or Low tier)
    if (ud.bayouFireflies?.mesh && ud.bayouFireflies?.material) {
      const showFireflies = tier !== 'low' && duskWeight > 0.08;
      ud.bayouFireflies.mesh.visible = showFireflies;
      if (showFireflies) {
        ud.bayouFireflies.material.opacity = 0.88 * duskWeight;
        const { mesh, seeds } = ud.bayouFireflies;
        for (let i = 0; i < seeds.length; i++) {
          const s = seeds[i];
          const a = reducedMotion ? s.phase : (t * s.orbitSpeed + s.phase);
          const x = s.x + Math.cos(a) * s.orbitR;
          const z = s.z + Math.sin(a) * s.orbitR;
          const y = s.y + (reducedMotion ? 0 : Math.sin(t * s.bobSpeed + s.phase) * s.bobAmp);
          const blink = reducedMotion ? 0.85 : (0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * s.blinkSpeed + s.phase)));
          tempObject.position.set(x, y, z);
          tempObject.rotation.set(0, 0, 0);
          tempObject.scale.setScalar(s.baseScale * blink);
          tempObject.updateMatrix();
          mesh.setMatrixAt(i, tempObject.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
      }
    }
  }

  setReflectionMode(mode = 'pmrem') {
    if (shared.road) {
      shared.road.envMapIntensity = mode === 'off' ? 0.15 : mode === 'ssr' ? 1.25 : 0.9;
    }
  }

  getWaterDepthAt(x, z) {
    return computeWaterDepthAt(x, z);
  }

  isBoatLaunchAt(x, z) {
    return isPointInBoatLaunch(x, z);
  }

  groundHeightAt(x, z) {
    let h = 0;
    for (const isl of CORAL_KEY_ISLANDS) {
      const dx = (x - isl.x) / Math.max(1, isl.rx);
      const dz = (z - isl.z) / Math.max(1, isl.rz);
      const r2 = dx * dx + dz * dz;
      if (r2 <= 1.0) {
        h = Math.max(h, isl.height * (1 - r2));
      }
    }
    for (const r of stuntRamps) {
      const dx = x - r.x;
      const dz = z - r.z;
      if (Math.abs(dx) < r.hx && Math.abs(dz) < r.hz) {
        const t = Math.max(0, Math.min(1, (dz + r.hz) / (r.hz * 2)));
        h = Math.max(h, t * r.height);
      }
    }
    return h;
  }

  getCollisionForChunks(activeChunkSet) {
    const slices = this.worldGroup.userData && this.worldGroup.userData.chunkCollisionSlices;
    if (!slices || !activeChunkSet || activeChunkSet.size === 0) return buildingCollision;
    const active = [];
    for (const chunk of activeChunkSet) {
      const idx = chunk.cz * 4 + chunk.cx;
      if (slices[idx]) active.push(...slices[idx]);
    }
    return active.length > 0 ? active : buildingCollision;
  }

  getReflectiveTargets() {
    return (this.worldGroup.userData && this.worldGroup.userData.reflectiveTargets) || [];
  }

  getMovementAffordances() {
    return (this.worldGroup.userData && this.worldGroup.userData.movementAffordances) || [];
  }

  getWalkableMeshes() {
    return (this.worldGroup.userData && this.worldGroup.userData.walkableMeshes) || [];
  }

  getSurfaceAt(x, z) {
    const zones = (this.worldGroup.userData && this.worldGroup.userData.slickZones) || [];
    for (let i = 0; i < zones.length; i++) {
      const s = zones[i];
      if (Math.abs(x - s.x) <= s.hx && Math.abs(z - s.z) <= s.hz) {
        return { surface: s.surface, friction: s.friction };
      }
    }
    return { surface: 'dry', friction: 1.0 };
  }

  getFootstepSurfaceAt(x, z, inInterior = false) {
    if (inInterior) return 'wood';
    if (x >= 76 && x <= 122 && z >= 16 && z <= 70) {
      if ((Math.abs(z - 42) < 2 && x >= 81 && x <= 99) || (Math.abs(x - 102) < 2 && z >= 22 && z <= 42)) return 'wood';
      return 'wet';
    }
    if (x < -123 && x > -135 && Math.abs(z) < 42) return 'wood'; // Marina pier boardwalk
    if (x < -122) return 'sand'; // Beachfront & Coral Keys
    if (x >= 60 && z >= 80 && Math.abs(x - 86) < 16 && Math.abs(z - 96) < 14) return 'metal'; // Sunfield hangar apron
    if (Math.abs(x) < 28 && Math.abs(z) < 28 && Math.abs(x % ROAD_GAP) > 7 && Math.abs(z % ROAD_GAP) > 7) return 'grass';
    return 'concrete';
  }

  toggleDoor(doorId) {
    const doors = (this.worldGroup.userData && this.worldGroup.userData.doors) || [];
    const door = doors.find((d) => d.id === doorId);
    if (!door) return null;
    door.isOpen = !door.isOpen;
    door.targetAngle = door.isOpen ? Math.PI * 0.48 : 0;
    if (door.colBox) door.colBox.isOpen = door.isOpen;
    door.label = door.isOpen ? 'CLOSE DOOR' : 'OPEN DOOR';
    return door;
  }

  updateDoors(dt) {
    const doors = (this.worldGroup.userData && this.worldGroup.userData.doors) || [];
    const rate = Math.min(1, (dt || 0.016) * 8);
    for (let i = 0; i < doors.length; i++) {
      const d = doors[i];
      if (Math.abs(d.angle - d.targetAngle) > 0.002) {
        d.angle += (d.targetAngle - d.angle) * rate;
        if (d.pivot) d.pivot.rotation.y = d.angle;
      }
    }
  }

  getBuildingCollision() { return buildingCollision; }
  getStuntRamps() { return stuntRamps; }
  getRoadMaterial() { return shared.road; }
  getNightNeonPuddles() { return this.nightNeonPuddles || null; }
  getCityLandmarksExtras() { return this.cityLandmarksExtras || null; }
  getStreetDetailKit() { return this.streetDetailKit || null; }
  getHarborAndAvenueDetails() { return this.harborAndAvenueDetails || null; }
  getBoardwalkAndSkylineDetails() { return this.boardwalkAndSkylineDetails || null; }
  getCoastalLifeAndPolish() { return this.coastalLifeAndPolish || null; }
  getWetNightLifeDetails() { return this.wetNightLifeDetails || null; }
  getLivingCityDetails() { return this.livingCityDetails || null; }
  getCoastalBoardwalkLife() { return this.coastalBoardwalkLife || null; }
  getCinematicPassDetails() { return this.cinematicPassDetails || null; }
  getDistrictProps() { return this.districtProps || null; }
  getWaterUniforms() { return this.worldGroup.userData && this.worldGroup.userData.waterUniforms; }
  getStreetlightLights() { return this.worldGroup.userData && this.worldGroup.userData.streetlightLights; }
  getTrafficLights() { return this.worldGroup.userData && this.worldGroup.userData.trafficLights; }
  getChunkGroups() { return this.worldGroup.userData && this.worldGroup.userData.chunkGroups; }
  getChunkMidGroups() { return this.worldGroup.userData && this.worldGroup.userData.chunkMidGroups; }
  getChunkDetailGroups() { return this.worldGroup.userData && this.worldGroup.userData.chunkDetailGroups; }
  getChunkImpostorGroups() { return this.worldGroup.userData && this.worldGroup.userData.chunkImpostorGroups; }
  collidesWithBuildings(pos, radius, opts) { return collidesWithBuildings(pos, radius, opts); }

  updateBeacons(timeSec = 0) {
    const beacons = this.worldGroup?.userData?.harborBeacons;
    if (!beacons || beacons.length === 0) return;
    const t = Number(timeSec) || 0;
    for (let i = 0; i < beacons.length; i++) {
      const b = beacons[i];
      const wave = 0.5 + 0.5 * Math.sin(t * b.speed + b.phase);
      const target = b.lightMesh || b.mesh;
      if (target?.material && Number.isFinite(target.material.emissiveIntensity)) {
        target.material.emissiveIntensity = b.baseIntensity + b.ampIntensity * wave;
      }
      if (b.bobAmp > 0 && b.mesh) {
        b.mesh.position.y = b.baseY + Math.sin(t * (b.speed * 0.85) + b.phase) * b.bobAmp;
      }
    }
  }

  dispose() {
    this.nightNeonPuddles?.dispose?.();
    this.nightNeonPuddles = null;
    this.cityLandmarksExtras?.dispose?.();
    this.cityLandmarksExtras = null;
    this.streetDetailKit?.dispose?.();
    this.streetDetailKit = null;
    this.harborAndAvenueDetails?.dispose?.();
    this.harborAndAvenueDetails = null;
    this.boardwalkAndSkylineDetails?.dispose?.();
    this.boardwalkAndSkylineDetails = null;
    this.coastalLifeAndPolish?.dispose?.();
    this.coastalLifeAndPolish = null;
    this.wetNightLifeDetails?.dispose?.();
    this.wetNightLifeDetails = null;
    this.livingCityDetails?.dispose?.();
    this.livingCityDetails = null;
    this.coastalBoardwalkLife?.dispose?.();
    this.coastalBoardwalkLife = null;
    this.cinematicPassDetails?.dispose?.();
    this.cinematicPassDetails = null;
    this.districtProps?.dispose?.();
    this.districtProps = null;
    disposeObject3DResources(this.worldGroup);
  }
}
