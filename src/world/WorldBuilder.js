import * as THREE from 'three';
import { clamp } from '../engine/Time.js';
import { DISTRICTS, getDistrictForPos } from './RoadNetwork.js';
import { createAsphaltTextures, createSidewalkTextures } from '../engine/ProceduralTextures.js';

const WORLD_SIZE = 252;
const ROAD_GAP = 30;
const ROAD_WIDTH = 12;
const SIDEWALK_WIDTH = 5;

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const asphaltTex = createAsphaltTextures();
const sidewalkTex = createSidewalkTextures();

const shared = {
  ground: mat(0x636c70, 0.94),
  road: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: asphaltTex.map,
    roughnessMap: asphaltTex.roughnessMap,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.035,
    roughness: 0.65,
    metalness: 0.12,
  }),
  sidewalk: new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: sidewalkTex.map,
    bumpMap: sidewalkTex.bumpMap,
    bumpScale: 0.025,
    roughness: 0.85,
    metalness: 0.05,
  }),
  lane: mat(0xf5d3a6, 0.65, 0.06),
  white: mat(0xe9e9e4, 0.45),
  dark: mat(0x111722, 0.65),
  // Enhanced glass with higher reflectivity for modern buildings
  glass: new THREE.MeshPhysicalMaterial({ 
    color: 0x5f9ca7, 
    roughness: 0.18, 
    metalness: 0.3, 
    transparent: true, 
    opacity: 0.8,
    reflectivity: 0.9,
    clearcoat: 0.3
  }),
  palm: mat(0x245d4e),
  trunk: mat(0x88654d),
  wallLight: mat(0xc4a4a0, 0.88),
  wallDark: mat(0x8d9ca6, 0.88),
  wallAccent: mat(0xc6b78f, 0.88),
  storefront: mat(0x3a4550, 0.45),
  roof: mat(0x4a5560, 0.88),
  roofDark: mat(0x2c3540, 0.88),
  trim: mat(0xd4c5b0, 0.55),
};

const buildingCollision = [];
const palmRecords = [];
const streetlightRecords = [];
const propRecords = [];
const skylineRecords = [];
const stuntRamps = [];
const tempObject = new THREE.Object3D();

function createFacadeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 512);
  g.addColorStop(0, '#5d6574'); g.addColorStop(0.55, '#313d50'); g.addColorStop(1, '#182537');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = 'rgba(255,255,255,.1)';
  for (let x = 0; x <= 256; x += 64) ctx.fillRect(x, 0, 3, 512);
  for (let y = 0; y <= 512; y += 64) ctx.fillRect(0, y, 256, 3);
  for (let y = 12; y < 500; y += 32) {
    for (let x = 10; x < 250; x += 32) {
      const n = Math.random();
      ctx.fillStyle = n > 0.35 ? (n > 0.8 ? 'rgba(255,205,148,.92)' : 'rgba(167,208,219,.54)') : 'rgba(9,17,30,.85)';
      ctx.fillRect(x, y, 18, 19);
      ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fillRect(x + 2, y + 2, 14, 1);
    }
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function createWindowTexture(lit = false) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = lit ? '#ffe0bd' : '#1a2330';
  ctx.fillRect(0, 0, 64, 64);
  if (lit) {
    ctx.fillStyle = 'rgba(255,255,255,.4)';
    ctx.fillRect(8, 8, 48, 48);
  } else {
    ctx.fillStyle = 'rgba(0,0,0,.5)';
    ctx.fillRect(8, 8, 48, 48);
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

const windowTex = createWindowTexture(false);
const windowTexLit = createWindowTexture(true);

function addGroundAndCoast(worldGroup, scene) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE), shared.ground);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.16; ground.receiveShadow = true; worldGroup.add(ground);

  const promenade = new THREE.Mesh(new THREE.PlaneGeometry(40, WORLD_SIZE), mat(0xb5a89b, 0.95));
  promenade.rotation.x = -Math.PI / 2; promenade.position.set(-116, -0.105, 0); worldGroup.add(promenade);

  const waterUniforms = {
    uTime: { value: 0 },
    uDay: { value: 0.5 },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.3, 0.5).normalize() },
  };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uDay;
      uniform vec3 uSunDir;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vec2 p = vWorldPos.xz * 0.14;
        float w1 = sin(p.x * 1.9 + uTime * 1.1) * cos(p.y * 1.4 - uTime * 0.8);
        float w2 = sin(p.x * 3.7 - uTime * 1.7 + p.y * 2.6) * 0.5;
        float w3 = cos(p.x * 7.2 + uTime * 2.3 - p.y * 5.8) * 0.25;
        vec3 n = normalize(vec3((w1 + w2 + w3) * 0.12, 1.0, (w2 - w1 + w3) * 0.12));

        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 3.2);

        // Deep ocean and shallow coastal gradients
        vec3 deep = mix(vec3(0.012, 0.055, 0.11), vec3(0.022, 0.17, 0.28), uDay);
        vec3 shallow = mix(vec3(0.07, 0.17, 0.26), vec3(0.15, 0.45, 0.55), uDay);
        
        // Enhanced sky reflection with multi-band color
        vec3 nightSky = vec3(0.08, 0.12, 0.22);
        vec3 daySky = vec3(0.92, 0.68, 0.55);
        vec3 horizonSky = mix(vec3(0.18, 0.14, 0.28), vec3(0.98, 0.72, 0.58), uDay);
        vec3 skyReflect = mix(nightSky, horizonSky, smoothstep(0.0, 0.3, viewDir.y));
        skyReflect = mix(skyReflect, daySky, smoothstep(0.3, 1.0, viewDir.y));

        float shore = smoothstep(0.0, 0.22, vUv.x);
        vec3 base = mix(shallow, deep, shore);
        vec3 col = mix(base, skyReflect, clamp(fresnel * 0.85, 0.0, 0.9));

        // Enhanced sun specular - tighter, brighter highlight
        vec3 halfVec = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(n, halfVec), 0.0), 128.0);
        col += vec3(1.0, 0.82, 0.55) * spec * (0.5 + uDay * 1.5);
        
        // Secondary broad specular for wet look
        float specBroad = pow(max(dot(n, halfVec), 0.0), 16.0);
        col += vec3(0.95, 0.75, 0.5) * specBroad * 0.08 * (0.3 + uDay * 0.7);

        // Enhanced shoreline foam with animated crests
        float foamBase = smoothstep(0.92, 0.995, vUv.x);
        float foamWave = 0.55 + 0.45 * sin(vWorldPos.z * 0.7 + uTime * 2.4);
        float foamDetail = 0.3 + 0.7 * sin(vWorldPos.x * 1.3 + vWorldPos.z * 0.9 + uTime * 1.8);
        float foam = foamBase * foamWave * foamDetail;
        col = mix(col, vec3(0.9, 0.94, 0.96), foam * (0.4 + uDay * 0.4));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(140, WORLD_SIZE + 25, 1, 1), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(-198, -0.24, 0); worldGroup.add(water);
  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.waterUniforms = waterUniforms;

  const roadGeo = new THREE.PlaneGeometry(WORLD_SIZE, ROAD_WIDTH);
  const roadsX = new THREE.InstancedMesh(roadGeo, shared.road, 7);
  const roadsZ = new THREE.InstancedMesh(roadGeo, shared.road, 7);
  for (let i = -3; i <= 3; i++) {
    tempObject.position.set(0, -0.095, i * ROAD_GAP); tempObject.rotation.set(-Math.PI / 2, 0, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); roadsX.setMatrixAt(i + 3, tempObject.matrix);
    tempObject.position.set(i * ROAD_GAP, -0.094, 0); tempObject.rotation.set(-Math.PI / 2, 0, Math.PI / 2); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); roadsZ.setMatrixAt(i + 3, tempObject.matrix);
  }
  roadsX.instanceMatrix.needsUpdate = true; roadsZ.instanceMatrix.needsUpdate = true;
  roadsX.receiveShadow = true; roadsZ.receiveShadow = true;
  worldGroup.add(roadsX, roadsZ);

  const sidewalkGeo = new THREE.PlaneGeometry(WORLD_SIZE, SIDEWALK_WIDTH);
  const swX = new THREE.InstancedMesh(sidewalkGeo, shared.sidewalk, 14);
  const swZ = new THREE.InstancedMesh(sidewalkGeo, shared.sidewalk, 14);
  let swi = 0;
  for (let i = -3; i <= 3; i++) {
    const z = i * ROAD_GAP;
    tempObject.position.set(0, -0.085, z + ROAD_WIDTH / 2 + SIDEWALK_WIDTH / 2); tempObject.rotation.set(-Math.PI / 2, 0, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); swX.setMatrixAt(swi++, tempObject.matrix);
    tempObject.position.set(0, -0.085, z - ROAD_WIDTH / 2 - SIDEWALK_WIDTH / 2); tempObject.rotation.set(-Math.PI / 2, 0, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); swX.setMatrixAt(swi++, tempObject.matrix);
    const x = i * ROAD_GAP;
    tempObject.position.set(x + ROAD_WIDTH / 2 + SIDEWALK_WIDTH / 2, -0.084, 0); tempObject.rotation.set(-Math.PI / 2, 0, Math.PI / 2); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); swZ.setMatrixAt(swi, tempObject.matrix);
    tempObject.position.set(x - ROAD_WIDTH / 2 - SIDEWALK_WIDTH / 2, -0.083, 0); tempObject.rotation.set(-Math.PI / 2, 0, Math.PI / 2); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); swZ.setMatrixAt(swi + 1, tempObject.matrix);
    swi += 2;
  }
  swX.instanceMatrix.needsUpdate = true; swZ.instanceMatrix.needsUpdate = true;
  swX.receiveShadow = true; swZ.receiveShadow = true;
  worldGroup.add(swX, swZ);

  const dashGeo = new THREE.BoxGeometry(3.2, 0.035, 0.16);
  const dashCount = 7 * 16 * 2;
  const dashes = new THREE.InstancedMesh(dashGeo, shared.lane, dashCount);
  let d = 0;
  for (let laneIndex = -3; laneIndex <= 3; laneIndex++) {
    for (let k = -8; k < 8; k++) {
      tempObject.position.set(k * 15 + 7.5, -0.06, laneIndex * ROAD_GAP); tempObject.rotation.set(0, 0, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); dashes.setMatrixAt(d++, tempObject.matrix);
      tempObject.position.set(laneIndex * ROAD_GAP, -0.06, k * 15 + 7.5); tempObject.rotation.set(0, Math.PI / 2, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); dashes.setMatrixAt(d++, tempObject.matrix);
    }
  }
  dashes.count = d; dashes.instanceMatrix.needsUpdate = true; worldGroup.add(dashes);

  const pierMat = mat(0x8a7969);
  for (let i = 0; i < 4; i++) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(10, 0.45, 24 + i * 4), pierMat);
    pier.position.set(-104, 0.05, -78 + i * 50); worldGroup.add(pier);
    for (let j = 0; j < 5; j++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.22, .27, 2.6, 6), shared.trunk);
      post.position.set(-108.7, -1.0, -86 + i * 50 + j * 5); worldGroup.add(post);
    }
  }

  const tlGeo = new THREE.BoxGeometry(0.45, 1.35, 0.38);
  const tlMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const trafficLights = new THREE.InstancedMesh(tlGeo, tlMat, 100);
  trafficLights.castShadow = false;
  const tlCoords = [];
  let tli = 0;
  for (let i = -2; i <= 2; i++) {
    for (let j = -2; j <= 2; j++) {
      const x = i * ROAD_GAP;
      const z = j * ROAD_GAP;
      if (Math.abs(x) > 110 || Math.abs(z) > 110) continue;
      const corners = [
        { x: x - 10, z: z - 10, rot: 0 }, { x: x + 10, z: z - 10, rot: Math.PI / 2 },
        { x: x + 10, z: z + 10, rot: Math.PI }, { x: x - 10, z: z + 10, rot: -Math.PI / 2 },
      ];
      for (const c of corners) {
        if (tli >= 100) break;
        tempObject.position.set(c.x, 0.7, c.z); tempObject.rotation.set(0, c.rot, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix();
        trafficLights.setMatrixAt(tli, tempObject.matrix);
        trafficLights.setColorAt(tli, new THREE.Color(0xff4444));
        tlCoords.push({ jx: x, jz: z, idx: tli });
        tli++;
      }
    }
  }
  trafficLights.count = tli;
  trafficLights.instanceMatrix.needsUpdate = true;
  if (trafficLights.instanceColor) trafficLights.instanceColor.needsUpdate = true;
  trafficLights.userData.tlCoords = tlCoords;
  worldGroup.add(trafficLights);
  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.trafficLights = trafficLights;
}

function addBuildings(worldGroup, scene) {
  const facadeTex = createFacadeTexture();
  const buildingMat = new THREE.MeshStandardMaterial({
    map: facadeTex,
    bumpMap: facadeTex,
    bumpScale: 0.06,
    roughness: 0.82,
    metalness: 0.12,
  });
  const litWindowMat = new THREE.MeshStandardMaterial({ map: windowTexLit, emissive: 0xffd29b, emissiveIntensity: 0.6 });
  const darkWindowMat = new THREE.MeshStandardMaterial({ map: windowTex, emissive: 0x050a10, emissiveIntensity: 0.2 });

  const MAX_BUILDINGS_PER_CHUNK = 30;
  const MAX_WINDOWS_PER_CHUNK = 120;

  // Per-chunk building instanced meshes
  const chunkBuildings = [];
  const chunkLitWindows = [];
  const chunkDarkWindows = [];
  const chunkGroups = [];

  const rand = (min, max) => min + Math.random() * (max - min);
  const palettes = [0xc4a4a0, 0x91a6b2, 0xc6b78f, 0x9e95ba, 0xb0a49a, 0x849b93];

  // Create per-chunk groups and instanced meshes
  for (let cz = 0; cz < 4; cz++) {
    for (let cx = 0; cx < 4; cx++) {
      const group = new THREE.Group();
      const buildings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMat, MAX_BUILDINGS_PER_CHUNK);
      buildings.castShadow = true; buildings.receiveShadow = true;
      const litWindows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), litWindowMat, MAX_WINDOWS_PER_CHUNK);
      const darkWindows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), darkWindowMat, MAX_WINDOWS_PER_CHUNK);
      group.add(buildings, litWindows, darkWindows);
      worldGroup.add(group);
      chunkGroups.push(group);
      chunkBuildings.push({ mesh: buildings, count: 0, colors: [] });
      chunkLitWindows.push({ mesh: litWindows, count: 0 });
      chunkDarkWindows.push({ mesh: darkWindows, count: 0 });
    }
  }

  function chunkIndexFor(x, z) {
    const cx = Math.floor((x + 126) / 64);
    const cz = Math.floor((z + 126) / 64);
    return Math.max(0, Math.min(3, cz)) * 4 + Math.max(0, Math.min(3, cx));
  }

  // Enhanced neon signage system - more varied colors and placements
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 2.5,
    roughness: 0.15,
  });
  const neonGeo = new THREE.BoxGeometry(1, 0.2, 0.2);
  const neonStrips = new THREE.InstancedMesh(neonGeo, neonMat, 96);
  // Expanded neon palette for richer Vice City nights
  const neonPalette = [0x00f0ff, 0xff3fa4, 0xffb347, 0x7b61ff, 0x44ff88, 0xffdd44, 0xff66aa];
  let neonCount = 0;
  
  // Neon tube sign geometry (vertical signs like real storefronts)
  const neonSignMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffffff,
    emissiveIntensity: 3.0,
    roughness: 0.1,
  });
  const neonSignGeo = new THREE.BoxGeometry(0.15, 1.8, 0.8);
  const neonSigns = new THREE.InstancedMesh(neonSignGeo, neonSignMat, 32);
  let neonSignCount = 0;

  const crownMat = mat(0x3b4859, 0.72, 0.18);
  const crownGeo = new THREE.BoxGeometry(1, 1, 1);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, 48);
  crowns.castShadow = true;
  let crownCount = 0;

  let bCount = 0;

  for (let bx = -3; bx <= 3; bx++) {
    for (let bz = -3; bz <= 3; bz++) {
      const blockX = bx * ROAD_GAP;
      const blockZ = bz * ROAD_GAP;
      if (Math.abs(blockX) < 32 && Math.abs(blockZ) < 32) continue;
      if (blockX < -90 && Math.random() < 0.85) continue;

      const width = rand(9, 17);
      const depth = rand(9, 17);
      const height = rand(16, blockX > 55 ? 64 : 44);
      const x = blockX + rand(-6, 6);
      const z = blockZ + rand(-6, 6);

      if (Math.abs(x % ROAD_GAP) < ROAD_WIDTH / 2 + 2 && Math.abs(z % ROAD_GAP) < ROAD_WIDTH / 2 + 2) continue;

      const ci = chunkIndexFor(x, z);
      const cb = chunkBuildings[ci];
      if (cb.count >= MAX_BUILDINGS_PER_CHUNK) continue;

      tempObject.position.set(x, height / 2 - 0.1, z);
      tempObject.rotation.set(0, Math.round(Math.random() * 3) * Math.PI / 2, 0);
      tempObject.scale.set(width, height, depth); tempObject.updateMatrix();
      cb.mesh.setMatrixAt(cb.count, tempObject.matrix);

      const palette = palettes[Math.floor(Math.random() * palettes.length)];
      const tint = new THREE.Color(palette); tint.multiplyScalar(rand(0.85, 1.1));
      cb.mesh.setColorAt(cb.count, tint);
      cb.colors.push(tint);
      cb.count++;

      buildingCollision.push({ x, z, hx: width * 0.5 + 1.2, hz: depth * 0.5 + 1.2, h: height });

      // Neon rooftop / mid-rise trim on select buildings for Vice City bloom
      if (neonCount < 96 && (height > 26 || Math.random() < 0.5)) {
        const neonColor = new THREE.Color(neonPalette[neonCount % neonPalette.length]);
        tempObject.position.set(x, height - 0.5, z + depth * 0.5 + 0.06);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(width * 0.78, 1, 1);
        tempObject.updateMatrix();
        neonStrips.setMatrixAt(neonCount, tempObject.matrix);
        neonStrips.setColorAt(neonCount, neonColor);
        neonCount++;
        
        // Sometimes add a second neon strip on different face
        if (neonCount < 96 && Math.random() < 0.4) {
          const neonColor2 = new THREE.Color(neonPalette[(neonCount + 2) % neonPalette.length]);
          tempObject.position.set(x, height - 0.5, z - depth * 0.5 - 0.06);
          tempObject.rotation.set(0, Math.PI, 0);
          tempObject.scale.set(width * 0.6, 1, 1);
          tempObject.updateMatrix();
          neonStrips.setMatrixAt(neonCount, tempObject.matrix);
          neonStrips.setColorAt(neonCount, neonColor2);
          neonCount++;
        }
      }
      
      // Neon vertical storefront signs on some buildings
      if (neonSignCount < 32 && height > 18 && Math.random() < 0.35) {
        const signColor = new THREE.Color(neonPalette[(neonSignCount + 3) % neonPalette.length]);
        tempObject.position.set(x + width * 0.4, height * 0.6, z + depth * 0.5 + 0.1);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(1, 1, 1);
        tempObject.updateMatrix();
        neonSigns.setMatrixAt(neonSignCount, tempObject.matrix);
        neonSigns.setColorAt(neonSignCount, signColor);
        neonSignCount++;
      }

      // Stepped Art Deco rooftop penthouse / spire on tall towers
      if (crownCount < 48 && height > 28) {
        const cw = width * 0.52;
        const cd = depth * 0.52;
        const ch = 2.8 + (height % 5);
        tempObject.position.set(x, height + ch * 0.5 - 0.1, z);
        tempObject.rotation.set(0, 0, 0);
        tempObject.scale.set(cw, ch, cd);
        tempObject.updateMatrix();
        crowns.setMatrixAt(crownCount++, tempObject.matrix);
      }

      const faces = [
        { nx: 1, nz: 0, ox: width / 2, oz: 0, rotY: 0 },
        { nx: -1, nz: 0, ox: -width / 2, oz: 0, rotY: Math.PI },
        { nx: 0, nz: 1, ox: 0, oz: depth / 2, rotY: Math.PI / 2 },
        { nx: 0, nz: -1, ox: 0, oz: -depth / 2, rotY: -Math.PI / 2 },
      ];
      const winW = 1.4; const winH = 1.8;
      const winSpacingX = 2.2; const winSpacingZ = 2.6;
      const rows = Math.floor(height / winSpacingZ);
      const colsX = Math.floor(width / winSpacingX);
      const colsZ = Math.floor(depth / winSpacingX);

      for (const face of faces) {
        const winCols = face.nx !== 0 ? colsX : colsZ;
        for (let r = 1; r < rows; r++) {
          const wy = -height / 2 + 2.5 + r * winSpacingZ;
          for (let c = 0; c < winCols; c++) {
            const wx = face.nx !== 0 ? -width / 2 + 1.5 + c * winSpacingX : -depth / 2 + 1.5 + c * winSpacingX;
            const lit = Math.random() < 0.3;
            const ox = face.ox + face.nx * (wx + 0.05);
            const oz = face.oz + face.nz * (wx + 0.05);
            const oy = wy + winH / 2;
            tempObject.position.set(ox, oy, oz);
            tempObject.rotation.set(0, face.rotY, 0);
            tempObject.scale.set(winW, winH, 1); tempObject.updateMatrix();
            const target = lit ? chunkLitWindows[ci] : chunkDarkWindows[ci];
            if (target.count < MAX_WINDOWS_PER_CHUNK) {
              if (lit) target.mesh.setMatrixAt(target.count++, tempObject.matrix);
              else target.mesh.setMatrixAt(target.count++, tempObject.matrix);
            }
          }
        }
      }

      bCount++;
    }
  }

  // Finalize counts
  for (let i = 0; i < chunkBuildings.length; i++) {
    const cb = chunkBuildings[i];
    cb.mesh.count = cb.count;
    cb.mesh.instanceMatrix.needsUpdate = true;
    if (cb.mesh.instanceColor) cb.mesh.instanceColor.needsUpdate = true;
    const clw = chunkLitWindows[i];
    clw.mesh.count = clw.count;
    clw.mesh.instanceMatrix.needsUpdate = true;
    const cdw = chunkDarkWindows[i];
    cdw.mesh.count = cdw.count;
    cdw.mesh.instanceMatrix.needsUpdate = true;
  }

  neonStrips.count = neonCount;
  neonStrips.instanceMatrix.needsUpdate = true;
  if (neonStrips.instanceColor) neonStrips.instanceColor.needsUpdate = true;
  worldGroup.add(neonStrips);
  
  neonSigns.count = neonSignCount;
  neonSigns.instanceMatrix.needsUpdate = true;
  if (neonSigns.instanceColor) neonSigns.instanceColor.needsUpdate = true;
  worldGroup.add(neonSigns);

  crowns.count = crownCount;
  crowns.instanceMatrix.needsUpdate = true;
  worldGroup.add(crowns);

  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.chunkBuildings = chunkBuildings;
  worldGroup.userData.chunkGroups = chunkGroups;
  worldGroup.userData.neonStrips = neonStrips;
}

function addPalm(x, z, scale = 1) {
  palmRecords.push({ x, z, scale, lean: (Math.random() - 0.5) * 0.16 });
}

function buildPalmInstances(worldGroup) {
  if (!palmRecords.length) return;
  const trunkGeo = new THREE.CylinderGeometry(.22, .36, 5.2, 7);
  const leafGeo = new THREE.ConeGeometry(.45, 4.8, 5, 1);
  const trunks = new THREE.InstancedMesh(trunkGeo, shared.trunk, palmRecords.length);
  const leaves = new THREE.InstancedMesh(leafGeo, shared.palm, palmRecords.length * 7);
  trunks.castShadow = false; leaves.castShadow = false;
  let leafIndex = 0;
  for (let i = 0; i < palmRecords.length; i++) {
    const p = palmRecords[i];
    tempObject.position.set(p.x, 2.5 * p.scale, p.z);
    tempObject.rotation.set(0, 0, p.lean); tempObject.scale.set(p.scale, p.scale, p.scale); tempObject.updateMatrix();
    trunks.setMatrixAt(i, tempObject.matrix);
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2;
      tempObject.position.set(p.x + Math.cos(a) * 1.65 * p.scale, 5.15 * p.scale, p.z + Math.sin(a) * 1.65 * p.scale);
      tempObject.rotation.set(Math.sin(a) * .72, a, -Math.cos(a) * .72);
      tempObject.scale.set(p.scale, p.scale, p.scale); tempObject.updateMatrix();
      leaves.setMatrixAt(leafIndex++, tempObject.matrix);
    }
  }
  trunks.instanceMatrix.needsUpdate = true; leaves.instanceMatrix.needsUpdate = true;
  worldGroup.add(trunks, leaves);
}

function addStreetlights(worldGroup, scene) {
  const poleGeo = new THREE.CylinderGeometry(.09, .13, 5.6, 6);
  const poleMat = mat(0x34414a, .5, .38);
  const armGeo = new THREE.BoxGeometry(1.7, .12, .12);
  const lampGeo = new THREE.SphereGeometry(.24, 8, 6);
  // Warmer, brighter streetlamp glow for better night ambiance
  const lampMat = new THREE.MeshStandardMaterial({ 
    color: 0xffd29b, 
    emissive: 0xff8c42, 
    emissiveIntensity: 2.0,
    roughness: 0.3
  });
  const lampGlowMat = new THREE.MeshBasicMaterial({ 
    color: 0xffaa66, 
    transparent: true, 
    opacity: 0.15,
    side: THREE.DoubleSide
  });
  const lampGlowGeo = new THREE.SphereGeometry(0.8, 8, 6);

  const positions = [];
  const rand = (min, max) => min + Math.random() * (max - min);
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (Math.random() < 0.3) continue;
    positions.push({ x: i * ROAD_GAP + (i > 0 ? 8.3 : -8.3), z: j * ROAD_GAP + (j > 0 ? 8.3 : -8.3) });
  }

  const poles = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, positions.length);
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, positions.length);
  positions.forEach((p, i) => {
    tempObject.position.set(p.x, 2.8, p.z); tempObject.rotation.set(0, 0, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); poles.setMatrixAt(i, tempObject.matrix);
    tempObject.position.set(p.x + (p.x > 0 ? 1.45 : -1.45), 5.35, p.z); tempObject.updateMatrix(); arms.setMatrixAt(i, tempObject.matrix);
    tempObject.position.set(p.x + (p.x > 0 ? 2.9 : -2.9), 5.2, p.z); tempObject.updateMatrix(); lamps.setMatrixAt(i, tempObject.matrix);
  });
  poles.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true; lamps.instanceMatrix.needsUpdate = true;
  worldGroup.add(poles, arms, lamps);

  const lampLights = [];
  positions.forEach((p) => {
    // Brighter point light for better night illumination
    const glow = new THREE.PointLight(0xff9944, 0, 18, 2);
    glow.position.set(p.x + (p.x > 0 ? 2.9 : -2.9), 5.1, p.z);
    worldGroup.add(glow);
    lampLights.push(glow);
    
    // Add visible glow sphere around lamp
    const glowSphere = new THREE.Mesh(lampGlowGeo, lampGlowMat);
    glowSphere.position.set(p.x + (p.x > 0 ? 2.9 : -2.9), 5.1, p.z);
    worldGroup.add(glowSphere);
  });
  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.streetlightLights = lampLights;
}

const destructiblePropMeshes = [];

function addStreetFurniture(worldGroup) {
  const rand = (min, max) => min + Math.random() * (max - min);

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
  benchRecords.forEach((b, i) => {
    tempObject.position.set(b.x, 0.25, b.z); tempObject.rotation.set(0, b.rot, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); benches.setMatrixAt(i, tempObject.matrix);
  });
  benches.instanceMatrix.needsUpdate = true; worldGroup.add(benches);

  // Destructible street props: bins and crates placed along sidewalks
  const propRecords = [];
  const trashBinMat = mat(0x3a3a3a, 0.85, 0.08);
  const crateMat = mat(0x7a5a3a, 0.92, 0.02);
  for (let i = -3; i <= 3; i++) {
    const z = i * ROAD_GAP;
    // Bins near intersections/sidewalks
    if (Math.random() < 0.55) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = side * (ROAD_WIDTH / 2 + SIDEWALK_WIDTH / 2 + 1.2);
      const off = (Math.random() - 0.5) * 6;
      propRecords.push({ kind: 'bin', x: x + off, z: z + off, rot: Math.random() * Math.PI * 2, mat: trashBinMat });
    }
    // Crates near sidewalks
    if (Math.random() < 0.45) {
      const side = Math.random() < 0.5 ? -1 : 1;
      const x = side * (ROAD_WIDTH / 2 + SIDEWALK_WIDTH / 2 + 2.4);
      const off = (Math.random() - 0.5) * 8;
      propRecords.push({ kind: 'crate', x: x + off, z: z + off + (Math.random() - 0.5) * 4, rot: Math.random() * Math.PI * 2, mat: crateMat });
    }
  }
  // Some extra props near the marina edge and downtown
  for (let i = 0; i < 10; i++) {
    const x = -112 + Math.random() * 24;
    const z = -112 + i * 10 + rand(-3, 3);
    if (Math.random() < 0.5) {
      propRecords.push({ kind: 'bin', x, z, rot: Math.random() * Math.PI * 2, mat: trashBinMat });
    } else {
      propRecords.push({ kind: 'crate', x, z, rot: Math.random() * Math.PI * 2, mat: crateMat });
    }
  }

  const binGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.75, 9);
  const crateGeo = new THREE.BoxGeometry(0.9, 0.7, 0.9);
  for (const p of propRecords) {
    const geo = p.kind === 'bin' ? binGeo : crateGeo;
    const mesh = new THREE.Mesh(geo, p.mat);
    mesh.position.set(p.x, 0.375, p.z);
    mesh.rotation.y = p.rot;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.userData.isDestructible = true;
    mesh.userData.propKind = p.kind;
    mesh.userData.propMaxHealth = 100;
    mesh.userData.propHealth = 100;
    worldGroup.add(mesh);
    destructiblePropMeshes.push(mesh);
  }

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
  return propRecords;
}

function addMarinaSign(worldGroup) {
  const signCanvas = document.createElement('canvas'); signCanvas.width = 512; signCanvas.height = 128;
  const sctx = signCanvas.getContext('2d'); sctx.fillStyle = '#172b39'; sctx.fillRect(0, 0, 512, 128); sctx.strokeStyle = '#ffb58d'; sctx.lineWidth = 5; sctx.strokeRect(5, 5, 502, 118);
  sctx.fillStyle = '#ffe0bd'; sctx.font = '800 43px Arial'; sctx.textAlign = 'center'; sctx.fillText('SOLARA MARINA', 256, 78);
  const signTexture = new THREE.CanvasTexture(signCanvas); signTexture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(13, 0.12, 2.8), mat(0x263b48)); board.position.set(-78, 6, -112); worldGroup.add(board);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12.8, 2.4), new THREE.MeshBasicMaterial({ map: signTexture })); sign.position.set(-78, 6, -110.54); worldGroup.add(sign);

  // Neon Oceanfront Club Sign
  const clubCanvas = document.createElement('canvas'); clubCanvas.width = 512; clubCanvas.height = 128;
  const cctx = clubCanvas.getContext('2d');
  cctx.fillStyle = '#140c24'; cctx.fillRect(0, 0, 512, 128);
  cctx.strokeStyle = '#ff3fa4'; cctx.lineWidth = 6; cctx.strokeRect(6, 6, 500, 116);
  cctx.fillStyle = '#00f0ff'; cctx.font = '800 42px Arial'; cctx.textAlign = 'center';
  cctx.fillText('CLUB AFTERGLOW', 256, 78);
  const clubTex = new THREE.CanvasTexture(clubCanvas); clubTex.colorSpace = THREE.SRGBColorSpace;
  const clubBoard = new THREE.Mesh(new THREE.BoxGeometry(11, 2.4, 0.25), mat(0x161224));
  clubBoard.position.set(-96, 5.2, 42);
  clubBoard.rotation.y = Math.PI / 2;
  worldGroup.add(clubBoard);
  const clubFace = new THREE.Mesh(new THREE.PlaneGeometry(10.6, 2.1), new THREE.MeshBasicMaterial({ map: clubTex }));
  clubFace.position.set(-96.15, 5.2, 42);
  clubFace.rotation.y = -Math.PI / 2;
  worldGroup.add(clubFace);

  // Anchored Harbor Yachts in Solara Bay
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

  // Neon Stunt Ramps on Marina & Main Boulevards
  const rampSpecs = [
    { x: -90, z: -24, hx: 3.2, hz: 5.5, height: 2.6 },
    { x: 0, z: -68, hx: 3.2, hz: 5.5, height: 2.8 },
    { x: 60, z: 32, hx: 3.2, hz: 5.5, height: 2.6 },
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

function addDistantSkyline(worldGroup) {
  const skylineMat = mat(0x2c3540, 0.95);
  const skylineGeo = new THREE.BoxGeometry(1, 1, 1);
  const skyline = new THREE.InstancedMesh(skylineGeo, skylineMat, 12);
  let si = 0;
  const farX = [-150, 150];
  for (const fx of farX) {
    for (let i = 0; i < 6; i++) {
      const height = 28 + Math.random() * 42;
      const depth = 6 + Math.random() * 10;
      const z = -90 + i * 36 + (Math.random() - 0.5) * 8;
      tempObject.position.set(fx, height / 2, z);
      tempObject.rotation.set(0, 0, 0);
      tempObject.scale.set(depth, height, depth);
      tempObject.updateMatrix();
      skyline.setMatrixAt(si++, tempObject.matrix);
    }
  }
  skyline.count = si; skyline.instanceMatrix.needsUpdate = true;
  worldGroup.add(skyline);
  skylineRecords.push(skyline);
}

function collidesWithBuildings(pos, radius = 0.65) {
  if (Math.abs(pos.x) > 120 || Math.abs(pos.z) > 120) return true;
  for (const b of buildingCollision) {
    if (Math.abs(pos.x - b.x) < b.hx + radius && Math.abs(pos.z - b.z) < b.hz + radius) return true;
  }
  return false;
}

export class WorldBuilder {
  constructor(worldGroup, scene) {
    this.worldGroup = worldGroup;
    this.scene = scene;
    this.destructibleProps = destructiblePropMeshes;
  }

  build() {
    destructiblePropMeshes.length = 0;
    addGroundAndCoast(this.worldGroup, this.scene);
    addBuildings(this.worldGroup, this.scene);
    addStreetlights(this.worldGroup, this.scene);
    addStreetFurniture(this.worldGroup);
    addDistantSkyline(this.worldGroup);
    addMarinaSign(this.worldGroup);
    this.destructibleProps = destructiblePropMeshes.slice();
  }

  getBuildingCollision() { return buildingCollision; }
  getStuntRamps() { return stuntRamps; }
  getRoadMaterial() { return shared.road; }
  getWaterUniforms() { return this.worldGroup.userData && this.worldGroup.userData.waterUniforms; }
  getStreetlightLights() { return this.worldGroup.userData && this.worldGroup.userData.streetlightLights; }
  getTrafficLights() { return this.worldGroup.userData && this.worldGroup.userData.trafficLights; }
  getChunkGroups() { return this.worldGroup.userData && this.worldGroup.userData.chunkGroups; }
  getDestructibleProps() { return this.destructibleProps; }
  collidesWithBuildings(pos, radius) { return collidesWithBuildings(pos, radius); }
}
