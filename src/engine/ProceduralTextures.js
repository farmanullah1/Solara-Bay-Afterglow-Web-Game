import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

const managedTextures = [];

export function registerManagedTexture(tex) {
  if (tex) managedTextures.push(tex);
  return tex;
}

export function setManagedTextureAnisotropy(anisotropy) {
  const value = Math.max(1, anisotropy || 1);
  for (const tex of managedTextures) {
    if (tex) {
      tex.anisotropy = value;
      tex.needsUpdate = true;
    }
  }
}

function buildTangentNormalTexture(heightFn, size = 128, strength = 1.0) {
  const data = new Uint8Array(size * size * 4);
  const inv = 1 / size;
  for (let y = 0; y < size; y++) {
    const v = y * inv;
    for (let x = 0; x < size; x++) {
      const u = x * inv;
      const hL = heightFn((u - inv + 1) % 1, v);
      const hR = heightFn((u + inv) % 1, v);
      const hD = heightFn(u, (v - inv + 1) % 1);
      const hU = heightFn(u, (v + inv) % 1);
      const nx = Math.max(-1, Math.min(1, (hL - hR) * strength));
      const ny = Math.max(-1, Math.min(1, (hD - hU) * strength));
      const nz = Math.sqrt(Math.max(0.08, 1 - nx * nx - ny * ny));
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = registerManagedTexture(new THREE.DataTexture(data, size, size, THREE.RGBAFormat));
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function hash2D(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export function createAsphaltTextures() {
  const normalMap = buildTangentNormalTexture((u, v) => {
    const smoothNoise = (Math.sin(u * Math.PI * 10) * Math.cos(v * Math.PI * 8)
      + Math.sin((u + v) * Math.PI * 14) * 0.5) * 0.08;
    const fineGrit = (hash2D(Math.floor(u * 128), Math.floor(v * 128)) - 0.5) * 0.14;
    const rut = (Math.exp(-Math.pow((u - 0.28) / 0.13, 2)) + Math.exp(-Math.pow((u - 0.72) / 0.13, 2))) * 0.12;
    const microCrack = Math.abs(Math.sin(u * Math.PI * 6 + Math.sin(v * Math.PI * 4) * 1.1)) < 0.022 ? -0.14 : 0;
    return smoothNoise + fineGrit - rut + microCrack;
  }, 128, 0.34);
  normalMap.repeat.set(6, 2);
  normalMap.anisotropy = 8;

  if (typeof document === 'undefined') {
    return { map: null, roughnessMap: null, bumpMap: null, normalMap };
  }
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#232a34';
  ctx.fillRect(0, 0, S, S);

  // Fine micro-aggregate grit (512px crispness)
  for (let i = 0; i < 18000; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const v = 24 + Math.floor(Math.random() * 40);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Twin polished wheel wear tracks
  const wear = ctx.createLinearGradient(0, 0, S, 0);
  wear.addColorStop(0, 'rgba(10,14,20,0.14)');
  wear.addColorStop(0.28, 'rgba(8,12,18,0.42)');
  wear.addColorStop(0.5, 'rgba(20,25,33,0.06)');
  wear.addColorStop(0.72, 'rgba(8,12,18,0.42)');
  wear.addColorStop(1, 'rgba(10,14,20,0.14)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, S, S);

  // Subtle weathered tar cracks & coastal dust patches
  ctx.strokeStyle = 'rgba(12,16,22,0.52)';
  ctx.lineWidth = 1.25;
  for (let k = 0; k < 10; k++) {
    let px = Math.random() * S;
    let py = Math.random() * S;
    ctx.beginPath();
    ctx.moveTo(px, py);
    for (let step = 0; step < 5; step++) {
      px += (Math.random() - 0.5) * 48;
      py += (Math.random() - 0.5) * 48;
      ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  const map = registerManagedTexture(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 2);
  map.anisotropy = 8;

  const [rc, rctx] = makeCanvas(S, S);
  rctx.fillStyle = '#bababa';
  rctx.fillRect(0, 0, S, S);
  for (let i = 0; i < 12000; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const g = 135 + Math.floor(Math.random() * 98);
    rctx.fillStyle = `rgb(${g},${g},${g})`;
    rctx.fillRect(x, y, 2, 2);
  }
  const trackGrad = rctx.createLinearGradient(0, 0, S, 0);
  trackGrad.addColorStop(0.22, 'rgba(66,66,66,0.56)');
  trackGrad.addColorStop(0.5, 'rgba(198,198,198,0.14)');
  trackGrad.addColorStop(0.78, 'rgba(66,66,66,0.56)');
  rctx.fillStyle = trackGrad;
  rctx.fillRect(0, 0, S, S);

  // Darker low-roughness puddle pockets for wet-road sunset & neon mirror streaks
  if (typeof rctx.createRadialGradient === 'function') {
    for (let p = 0; p < 16; p++) {
      const px = Math.random() * S;
      const py = Math.random() * S;
      const pr = 22 + Math.random() * 54;
      const pg = rctx.createRadialGradient(px, py, 2, px, py, pr);
      pg.addColorStop(0, 'rgba(24,24,24,0.68)');
      pg.addColorStop(1, 'rgba(150,150,150,0)');
      rctx.fillStyle = pg;
      rctx.beginPath();
      rctx.arc(px, py, pr, 0, Math.PI * 2);
      rctx.fill();
    }
  }

  const roughnessMap = registerManagedTexture(new THREE.CanvasTexture(rc));
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 2);
  roughnessMap.anisotropy = 8;

  return { map, roughnessMap, bumpMap: roughnessMap, normalMap };
}

export function createSidewalkTextures() {
  const normalMap = buildTangentNormalTexture((u, v) => {
    const sx = Math.abs(((u * 4) % 1) - 0.5);
    const sy = Math.abs(((v * 4) % 1) - 0.5);
    const seam = sx > 0.47 || sy > 0.47 ? -0.58 : 0;
    const grit = hash2D(Math.floor(u * 128), Math.floor(v * 128)) * 0.22;
    return seam + grit;
  }, 128, 1.55);
  normalMap.repeat.set(36, 1);
  normalMap.anisotropy = 8;

  const rData = new Uint8Array(128 * 128 * 4);
  for (let y = 0; y < 128; y++) {
    const sy = Math.abs((((y / 128) * 4) % 1) - 0.5);
    for (let x = 0; x < 128; x++) {
      const sx = Math.abs((((x / 128) * 4) % 1) - 0.5);
      const isSeam = sx > 0.47 || sy > 0.47;
      const g = isSeam ? 242 : Math.round((0.76 + hash2D(x, y) * 0.16) * 255);
      const idx = (y * 128 + x) * 4;
      rData[idx] = g; rData[idx + 1] = g; rData[idx + 2] = g; rData[idx + 3] = 255;
    }
  }
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rData, 128, 128, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(36, 1);
  roughnessMap.anisotropy = 8;
  roughnessMap.needsUpdate = true;

  if (typeof document === 'undefined') {
    return { map: null, bumpMap: null, normalMap, roughnessMap };
  }
  const S = 512;
  const [c, ctx] = makeCanvas(S, S);
  ctx.fillStyle = '#a3a8ad';
  ctx.fillRect(0, 0, S, S);

  // Beveled concrete expansion slabs
  ctx.strokeStyle = 'rgba(42, 48, 58, 0.52)';
  ctx.lineWidth = 3;
  for (let x = 0; x <= S; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
  }
  for (let y = 0; y <= S; y += 128) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(S, y); ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 252, 245, 0.28)';
  ctx.lineWidth = 1.5;
  for (let x = 4; x < S; x += 128) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, S); ctx.stroke();
  }

  for (let i = 0; i < 9500; i++) {
    const x = Math.random() * S;
    const y = Math.random() * S;
    const g = 140 + Math.floor(Math.random() * 52);
    ctx.fillStyle = `rgba(${g},${g - 1},${g + 3},0.32)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const map = registerManagedTexture(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 1);
  map.anisotropy = 8;
  return { map, bumpMap: map, normalMap, roughnessMap };
}

let _cachedContactShadowTex = null;
export function createContactShadowTexture() {
  if (_cachedContactShadowTex) return _cachedContactShadowTex;
  if (typeof document === 'undefined') return null;
  const [c, ctx] = makeCanvas(128, 128);
  if (typeof ctx.createRadialGradient === 'function') {
    const g = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
    g.addColorStop(0, 'rgba(6,8,14,0.68)');
    g.addColorStop(0.55, 'rgba(6,8,14,0.34)');
    g.addColorStop(1, 'rgba(6,8,14,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = registerManagedTexture(new THREE.CanvasTexture(c));
  tex.colorSpace = THREE.SRGBColorSpace;
  _cachedContactShadowTex = tex;
  return tex;
}

/**
 * Tileable procedural normal map for animated coastal and marina water.
 */
export function createWaterNormalMap(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      const dx =
        Math.cos(u * 2 + v * 1) * 0.42 +
        Math.cos(u * 5 - v * 3) * 0.24 +
        Math.sin(u * 9 + v * 6) * 0.12;
      const dy =
        Math.sin(v * 3 - u * 1) * 0.42 +
        Math.sin(v * 6 + u * 4) * 0.24 +
        Math.cos(v * 8 - u * 7) * 0.12;
      const nx = Math.max(-1, Math.min(1, -dx * 0.45));
      const ny = Math.max(-1, Math.min(1, -dy * 0.45));
      const nz = Math.sqrt(Math.max(0.05, 1 - nx * nx - ny * ny));
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = registerManagedTexture(new THREE.DataTexture(data, size, size, THREE.RGBAFormat));
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a prefiltered mipmapped radiance environment map (PMREM) from the
 * procedural sky state. Call only when time-of-day or weather shifts significantly.
 */
export function createEnvironmentMap(renderer, envState = null) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const state = envState || {
    skyHorizon: new THREE.Color(0xf5a789),
    skyMid: new THREE.Color(0x734785),
    skyZenith: new THREE.Color(0x142957),
    sunDir: new THREE.Vector3(-0.75, 0.22, 0.45).normalize(),
    sunColor: new THREE.Color(0xffc78a),
    dayFactor: 0.5,
    overcast: 0,
  };

  const envScene = new THREE.Scene();
  const envGeo = new THREE.SphereGeometry(50, 32, 16);
  const envMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uHorizon: { value: state.skyHorizon.clone() },
      uMid: { value: state.skyMid.clone() },
      uZenith: { value: state.skyZenith.clone() },
      uSunDir: { value: state.sunDir.clone().normalize() },
      uSunColor: { value: state.sunColor.clone() },
      uDay: { value: state.dayFactor ?? 0.5 },
      uOvercast: { value: state.overcast ?? 0 },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uHorizon;
      uniform vec3 uMid;
      uniform vec3 uZenith;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uDay;
      uniform float uOvercast;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, -1.0, 1.0);
        vec3 nadir = mix(vec3(0.03, 0.05, 0.09), vec3(0.08, 0.11, 0.16), uDay);
        vec3 col = h < 0.0
          ? mix(uHorizon * 0.42, nadir, clamp(-h * 3.0, 0.0, 1.0))
          : (h < 0.28
              ? mix(uHorizon, uMid, h / 0.28)
              : mix(uMid, uZenith, (h - 0.28) / 0.72));

        float sunVis = 1.0 - uOvercast * 0.85;
        float sunGlow = pow(max(0.0, dot(dir, normalize(uSunDir))), 10.0);
        col += uSunColor * sunGlow * (0.4 + uDay * 1.1) * sunVis;

        // Subtle neon city bounce on lower hemisphere at night
        float neonBounce = (1.0 - uDay) * smoothstep(0.15, -0.35, h);
        col += vec3(0.16, 0.08, 0.26) * neonBounce * 0.55;

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(envGeo, envMat));
  const rt = pmrem.fromScene(envScene, 0.04);
  envGeo.dispose();
  envMat.dispose();
  pmrem.dispose();
  return rt;
}

export function createSkyDome() {
  const uniforms = {
    uDay: { value: 0.5 },
    uTime: { value: 0 },
    uOvercast: { value: 0 },
    uSunDir: { value: new THREE.Vector3(-0.6, 0.3, 0.5).normalize() },
    uMoonDir: { value: new THREE.Vector3(0.6, -0.3, -0.5).normalize() },
    uHorizonColor: { value: new THREE.Color(0xf5a789) },
    uMidColor: { value: new THREE.Color(0x734785) },
    uZenithColor: { value: new THREE.Color(0x142957) },
    uSunColor: { value: new THREE.Color(0xffd09c) },
    uMoonColor: { value: new THREE.Color(0xb6d0ff) },
    uStarIntensity: { value: 0.5 },
    uCloudCoverage: { value: 0.48 },
    uGodRayIntensity: { value: 0.42 },
  };
  const geo = new THREE.SphereGeometry(420, 32, 24);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uDay;
      uniform float uTime;
      uniform float uOvercast;
      uniform vec3 uSunDir;
      uniform vec3 uMoonDir;
      uniform vec3 uHorizonColor;
      uniform vec3 uMidColor;
      uniform vec3 uZenithColor;
      uniform vec3 uSunColor;
      uniform vec3 uMoonColor;
      uniform float uStarIntensity;
      uniform float uCloudCoverage;
      uniform float uGodRayIntensity;
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float hash2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      float noise2(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x),
          mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x),
          u.y
        );
      }

      float fbmClouds(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 4; i++) {
          v += a * noise2(p);
          p = rot * p * 2.03 + vec2(11.3, 4.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        vec3 col = h < 0.28
          ? mix(uHorizonColor, uMidColor, h / 0.28)
          : mix(uMidColor, uZenithColor, (h - 0.28) / 0.72);

        // Below horizon blends tightly into horizon color for seamless fog transition
        if (d.y < 0.0) {
          col = mix(uHorizonColor, uHorizonColor * 0.72, clamp(-d.y * 4.0, 0.0, 1.0));
        }

        // Subtle warm magenta-coral coastal twilight belt near the horizon
        float twilightMask = smoothstep(0.0, 0.08, d.y) * smoothstep(0.26, 0.05, d.y) * (1.0 - uOvercast * 0.7);
        float lowSunBelt = smoothstep(0.72, 0.08, abs(uSunDir.y - 0.14));
        col += vec3(0.95, 0.34, 0.56) * twilightMask * lowSunBelt * 0.14;

        // Soft anti-solar Venus-belt rose-lavender glow opposite the low sun
        vec3 sunN = normalize(uSunDir);
        float antiSun = smoothstep(0.05, 0.85, max(0.0, dot(d, -sunN)));
        float venusBelt = smoothstep(0.0, 0.12, d.y) * smoothstep(0.32, 0.09, d.y) * antiSun * lowSunBelt * (1.0 - uOvercast * 0.8);
        col += vec3(0.68, 0.42, 0.72) * venusBelt * 0.12;

        // Solar disc & atmospheric Mie halo
        float sunVis = (1.0 - uOvercast * 0.82) * smoothstep(-0.10, 0.12, sunN.y);
        float sunAmt = max(0.0, dot(d, sunN));
        col += uSunColor * pow(sunAmt, 12.0) * (0.38 + uDay * 0.56) * sunVis;
        col += vec3(1.0, 0.95, 0.84) * smoothstep(0.9974, 0.9994, sunAmt) * (0.28 + uDay * 1.15) * sunVis;

        // Soft sunset god-ray shafts radiating around the low solar azimuth
        if (uGodRayIntensity > 0.01 && sunVis > 0.02 && d.y > 0.01) {
          float lowSun = smoothstep(0.65, 0.05, max(0.0, sunN.y));
          float angle = atan(d.z - sunN.z, d.x - sunN.x);
          float rays = pow(max(0.0, sin(angle * 7.0 + uTime * 0.08) * 0.5 + 0.5), 3.0);
          rays *= pow(max(0.0, cos(angle * 13.0 - uTime * 0.05) * 0.5 + 0.5), 2.0);
          float rayMask = pow(sunAmt, 5.0) * smoothstep(0.0, 0.14, d.y) * smoothstep(0.75, 0.12, d.y);
          col += uSunColor * rays * rayMask * uGodRayIntensity * (0.35 + lowSun * 0.85) * sunVis;
        }

        // Lunar disc & cool night halo
        float moonVis = (1.0 - uOvercast * 0.85) * smoothstep(-0.05, 0.15, uMoonDir.y) * smoothstep(0.65, 0.15, uDay);
        float moonAmt = max(0.0, dot(d, normalize(uMoonDir)));
        col += uMoonColor * pow(moonAmt, 24.0) * 0.28 * moonVis;
        col += vec3(0.92, 0.96, 1.0) * smoothstep(0.9983, 0.9993, moonAmt) * 0.95 * moonVis;

        // Two-layer drifting procedural FBM coastal clouds with warm solar rim lighting
        if (d.y > 0.025 && uCloudCoverage > 0.02) {
          float invY = 1.0 / (d.y + 0.16);
          vec2 cuv1 = d.xz * invY * 0.95 + vec2(uTime * 0.011, uTime * 0.004);
          vec2 cuv2 = d.xz * invY * 1.65 - vec2(uTime * 0.007, -uTime * 0.009);
          float c1 = fbmClouds(cuv1);
          float c2 = fbmClouds(cuv2);
          float thresh = mix(0.62, 0.28, clamp(uCloudCoverage + uOvercast * 0.35, 0.0, 1.0));
          float density = smoothstep(thresh, thresh + 0.28, c1 * 0.72 + c2 * 0.34);
          float horizonFade = smoothstep(0.025, 0.22, d.y) * smoothstep(0.98, 0.45, d.y);
          float cloudAlpha = density * horizonFade * mix(0.68, 0.86, uOvercast);

          vec3 cloudShadow = mix(uMidColor * 0.56, uZenithColor * 0.62, 0.52);
          vec3 cloudLit = mix(uHorizonColor * 1.18, vec3(1.0, 0.96, 0.90), uDay * 0.68);
          float sunEdge = pow(sunAmt, 4.0) * (1.0 - uOvercast * 0.72);
          float selfShadow = clamp(1.0 - c1 * 0.55 + c2 * 0.38, 0.15, 1.0);
          vec3 cloudCol = mix(cloudShadow, cloudLit, clamp(0.28 + selfShadow * 0.52 + sunEdge * 0.68, 0.0, 1.0));
          cloudCol += uSunColor * sunEdge * (1.0 - density * 0.42) * 0.58 * sunVis;
          // Rayleigh amber/peach forward scatter hugging the low sun horizon
          col += uHorizonColor * pow(sunAmt, 6.0) * (1.0 - h) * 0.16 * (1.0 - uOvercast * 0.75);
          col = mix(col, cloudCol, cloudAlpha);
        }

        // Multi-scale twinkling star field at night
        float nightMask = uStarIntensity * smoothstep(0.06, 0.45, h) * (1.0 - uOvercast * 0.9);
        if (nightMask > 0.01) {
          float s1 = hash(floor(d * 210.0));
          if (s1 > 0.993) {
            float twinkle = 0.6 + 0.4 * sin(uTime * 2.4 + s1 * 120.0);
            col += vec3(0.84, 0.91, 1.0) * nightMask * twinkle * 0.95;
          }
          float s2 = hash(floor(d * 340.0));
          if (s2 > 0.9965) {
            float twinkle2 = 0.5 + 0.5 * cos(uTime * 3.1 + s2 * 85.0);
            col += vec3(1.0, 0.88, 0.82) * nightMask * twinkle2 * 0.65;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return { mesh, uniforms };
}

/**
 * Tileable ringed palm bark PBR maps (albedo sRGB + linear normal/roughness).
 * Headless-safe (pure DataTexture generation, zero DOM/CDN dependencies).
 */
export function createPalmBarkTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    const ring = Math.sin(v * 9) * 0.5 + 0.5;
    const groove = Math.pow(ring, 2.2);
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      const fiber = Math.sin(u * 14 + Math.sin(v * 3) * 0.8) * 0.5 + 0.5;
      const wear = Math.sin(u * 5 - v * 2) * 0.5 + 0.5;
      const lum = 0.42 + groove * 0.28 + fiber * 0.16 + wear * 0.1;
      const idx = (y * size + x) * 4;
      albedo[idx] = Math.min(255, Math.round(138 * lum));
      albedo[idx + 1] = Math.min(255, Math.round(104 * lum));
      albedo[idx + 2] = Math.min(255, Math.round(78 * lum));
      albedo[idx + 3] = 255;

      const rv = Math.min(255, Math.round((0.76 + (1 - groove) * 0.18 + fiber * 0.05) * 255));
      rough[idx] = rv; rough[idx + 1] = rv; rough[idx + 2] = rv; rough[idx + 3] = 255;

      const nx = Math.max(-1, Math.min(1, Math.cos(u * 14) * 0.28));
      const ny = Math.max(-1, Math.min(1, Math.cos(v * 9) * 0.52));
      const nz = Math.sqrt(Math.max(0.08, 1 - nx * nx - ny * ny));
      normal[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      normal[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normal[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normal[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;

  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;

  const normalMap = registerManagedTexture(new THREE.DataTexture(normal, size, size, THREE.RGBAFormat));
  normalMap.colorSpace = THREE.NoColorSpace;
  normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping;
  normalMap.needsUpdate = true;

  return { map, roughnessMap, normalMap };
}

/**
 * Tileable 1985 Miami terrazzo floor mosaic (warm cream matrix + pastel teal/coral/gold chips).
 */
export function createTerrazzoTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const hash = (a, b) => {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
    return s - Math.floor(s);
  };
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const gx = Math.floor(x / 6);
      const gy = Math.floor(y / 6);
      const h = hash(gx, gy);
      const lx = (x % 6) - 2.5;
      const ly = (y % 6) - 2.5;
      const dist = Math.hypot(lx, ly);
      let r = 224; let g = 216; let b = 204; let rv = 0.28;
      if (h > 0.62 && dist < 1.9) {
        if (h > 0.88) { r = 236; g = 104; b = 148; rv = 0.16; }
        else if (h > 0.76) { r = 82; g = 196; b = 186; rv = 0.15; }
        else { r = 232; g = 186; b = 120; rv = 0.20; }
      }
      albedo[idx] = r; albedo[idx + 1] = g; albedo[idx + 2] = b; albedo[idx + 3] = 255;
      const ri = Math.round(rv * 255);
      rough[idx] = ri; rough[idx + 1] = ri; rough[idx + 2] = ri; rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;
  return { map, roughnessMap };
}

/**
 * Tileable anisotropic brushed chrome/steel map for bumpers, trim, and weapon slides.
 */
export function createBrushedMetalTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const streak = Math.sin(y * 1.9) * 0.5 + Math.sin(y * 6.3) * 0.35 + 0.5;
    for (let x = 0; x < size; x++) {
      const micro = Math.sin(x * 0.15 + y * 4.1) * 0.08;
      const v = Math.max(0.6, Math.min(1.0, 0.78 + streak * 0.14 + micro));
      const idx = (y * size + x) * 4;
      const c = Math.round(v * 235);
      albedo[idx] = c; albedo[idx + 1] = Math.min(255, c + 4); albedo[idx + 2] = Math.min(255, c + 9); albedo[idx + 3] = 255;
      const rv = Math.round(Math.max(0.12, Math.min(0.42, 0.18 + (1 - streak) * 0.16)) * 255);
      rough[idx] = rv; rough[idx + 1] = rv; rough[idx + 2] = rv; rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace;
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.needsUpdate = true;
  return { map, roughnessMap };
}

/**
 * Tileable linear normal map for breakwater corrugated steel shipping containers.
 */
export function createCorrugatedSteelNormal(size = 128) {
  const data = new Uint8Array(size * size * 4);
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      const nx = Math.max(-1, Math.min(1, Math.cos(u * 12) * 0.72));
      const ny = Math.max(-1, Math.min(1, Math.sin((y / size) * tau * 4) * 0.04));
      const nz = Math.sqrt(Math.max(0.12, 1 - nx * nx - ny * ny));
      const idx = (y * size + x) * 4;
      data[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }
  const tex = registerManagedTexture(new THREE.DataTexture(data, size, size, THREE.RGBAFormat));
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Tileable Art Deco stucco (warm pink/cream plaster with subtle trowel bumps & salt weathering).
 */
export function createStuccoTextures(size = 128, baseRgb = [238, 206, 198]) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const tau = Math.PI * 2;
  for (let y = 0; y < size; y++) {
    const v = (y / size) * tau;
    const saltBand = Math.max(0, 1 - (y / size) * 2.4) * 0.14;
    for (let x = 0; x < size; x++) {
      const u = (x / size) * tau;
      const grit = Math.sin(u * 11 + v * 7) * 0.5 + Math.cos(u * 19 - v * 13) * 0.35 + 0.5;
      const lum = Math.max(0.7, Math.min(1.06, 0.88 + grit * 0.12 - saltBand * 0.45));
      const idx = (y * size + x) * 4;
      albedo[idx] = Math.min(255, Math.round(baseRgb[0] * lum + saltBand * 42));
      albedo[idx + 1] = Math.min(255, Math.round(baseRgb[1] * lum + saltBand * 38));
      albedo[idx + 2] = Math.min(255, Math.round(baseRgb[2] * lum + saltBand * 36));
      albedo[idx + 3] = 255;
      const rv = Math.min(255, Math.round((0.78 + grit * 0.14 + saltBand * 0.4) * 255));
      rough[idx] = rv; rough[idx + 1] = rv; rough[idx + 2] = rv; rough[idx + 3] = 255;
      const nx = Math.max(-1, Math.min(1, Math.cos(u * 11 + v * 7) * 0.2));
      const ny = Math.max(-1, Math.min(1, -Math.sin(u * 19 - v * 13) * 0.2));
      const nz = Math.sqrt(Math.max(0.12, 1 - nx * nx - ny * ny));
      normal[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      normal[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normal[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normal[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.needsUpdate = true;
  const normalMap = registerManagedTexture(new THREE.DataTexture(normal, size, size, THREE.RGBAFormat));
  normalMap.colorSpace = THREE.NoColorSpace; normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping; normalMap.needsUpdate = true;
  return { map, roughnessMap, normalMap };
}

/**
 * Height-blended dock & bayou piling maps (wet moss/barnacles at waterline -> dry bleached timber).
 */
export function createBarnacledPilingTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const h = y / size; // 0 = submerged, 1 = dry cap
    const wetMask = Math.max(0, Math.min(1, 1 - h * 2.1));
    const mossMask = Math.max(0, Math.min(1, 1 - Math.abs(h - 0.34) * 4.5));
    for (let x = 0; x < size; x++) {
      const grain = Math.sin((x / size) * Math.PI * 16 + Math.sin(h * 12) * 0.7) * 0.5 + 0.5;
      const barnacle = wetMask > 0.25 && Math.sin(x * 1.3 + y * 1.7) * Math.cos(x * 0.9 - y * 1.1) > 0.58 ? 1 : 0;
      const idx = (y * size + x) * 4;
      let r = 126 * (0.72 + grain * 0.34);
      let g = 102 * (0.72 + grain * 0.34);
      let b = 82 * (0.72 + grain * 0.34);
      if (mossMask > 0) {
        r = r * (1 - mossMask * 0.55) + 46 * mossMask * 0.55;
        g = g * (1 - mossMask * 0.55) + 92 * mossMask * 0.55;
        b = b * (1 - mossMask * 0.55) + 64 * mossMask * 0.55;
      }
      if (barnacle) { r = 178; g = 174; b = 162; }
      albedo[idx] = Math.min(255, Math.round(r));
      albedo[idx + 1] = Math.min(255, Math.round(g));
      albedo[idx + 2] = Math.min(255, Math.round(b));
      albedo[idx + 3] = 255;
      const rv = barnacle ? 0.92 : Math.max(0.24, Math.min(0.95, 0.88 - wetMask * 0.58));
      const ri = Math.round(rv * 255);
      rough[idx] = ri; rough[idx + 1] = ri; rough[idx + 2] = ri; rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.needsUpdate = true;
  return { map, roughnessMap };
}

/**
 * Coral Cays shore splatting textures (dry sun-bleached sand -> damp surf grit).
 */
export function createSandShoreTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const damp = Math.max(0, Math.min(1, 1 - v * 2.2));
    for (let x = 0; x < size; x++) {
      const ripple = Math.sin((x / size) * Math.PI * 10 + Math.sin(v * Math.PI * 6) * 0.8) * 0.5 + 0.5;
      const speckle = Math.sin(x * 3.1 + y * 5.7) * 0.05;
      const idx = (y * size + x) * 4;
      const dryScale = 0.86 + ripple * 0.1 + speckle;
      const dampScale = 0.58 + ripple * 0.08 + speckle;
      const s = dryScale * (1 - damp) + dampScale * damp;
      albedo[idx] = Math.min(255, Math.round(236 * s));
      albedo[idx + 1] = Math.min(255, Math.round(212 * s));
      albedo[idx + 2] = Math.min(255, Math.round(176 * s));
      albedo[idx + 3] = 255;
      const rv = Math.round(Math.max(0.28, Math.min(0.95, 0.90 - damp * 0.56)) * 255);
      rough[idx] = rv; rough[idx + 1] = rv; rough[idx + 2] = rv; rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.needsUpdate = true;
  return { map, roughnessMap };
}

/**
 * Cracked weathered Bayou pavement PBR maps (albedo sRGB + linear normal/roughness).
 */
export function createBayouPavementTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const normal = new Uint8Array(size * size * 4);
  const inv = 1 / size;
  const hAt = (u, v) => {
    const n = hash2D(Math.floor(u * 64), Math.floor(v * 64)) * 0.35;
    const crack = Math.abs(Math.sin(u * Math.PI * 5 + Math.sin(v * Math.PI * 3) * 1.4));
    const fissure = crack < 0.055 ? -0.65 : 0;
    const patch = Math.sin(u * Math.PI * 4) * Math.cos(v * Math.PI * 4) * 0.14;
    return n + fissure + patch;
  };
  for (let y = 0; y < size; y++) {
    const v = y * inv;
    for (let x = 0; x < size; x++) {
      const u = x * inv;
      const crack = Math.abs(Math.sin(u * Math.PI * 5 + Math.sin(v * Math.PI * 3) * 1.4)) < 0.055;
      const moss = Math.sin(u * Math.PI * 6 + v * Math.PI * 4) > 0.62 ? 1 : 0;
      const grit = 0.78 + hash2D(x, y) * 0.28;
      const idx = (y * size + x) * 4;
      let r = crack ? 22 : 52 * grit;
      let g = crack ? 26 : 56 * grit;
      let b = crack ? 24 : 50 * grit;
      if (moss && !crack) { r *= 0.85; g += 18; b *= 0.85; }
      albedo[idx] = Math.min(255, Math.round(r));
      albedo[idx + 1] = Math.min(255, Math.round(g));
      albedo[idx + 2] = Math.min(255, Math.round(b));
      albedo[idx + 3] = 255;

      const rv = crack ? 244 : Math.round((0.68 + hash2D(x + 7, y) * 0.26) * 255);
      rough[idx] = rv; rough[idx + 1] = rv; rough[idx + 2] = rv; rough[idx + 3] = 255;

      const nx = Math.max(-1, Math.min(1, (hAt((u - inv + 1) % 1, v) - hAt((u + inv) % 1, v)) * 1.8));
      const ny = Math.max(-1, Math.min(1, (hAt(u, (v - inv + 1) % 1) - hAt(u, (v + inv) % 1)) * 1.8));
      const nz = Math.sqrt(Math.max(0.08, 1 - nx * nx - ny * ny));
      normal[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      normal[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normal[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normal[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.needsUpdate = true;
  const normalMap = registerManagedTexture(new THREE.DataTexture(normal, size, size, THREE.RGBAFormat));
  normalMap.colorSpace = THREE.NoColorSpace; normalMap.wrapS = normalMap.wrapT = THREE.RepeatWrapping; normalMap.needsUpdate = true;
  return { map, roughnessMap, normalMap };
}

/**
 * Havana Quarter cobblestone alley PBR maps (staggered stone blocks + mortar).
 */
export function createCobblestoneTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const rows = 8;
  const cols = 6;
  const heightAt = (u, v) => {
    const ry = Math.floor(v * rows);
    const stagger = (ry % 2) * 0.5;
    const fx = ((u * cols + stagger) % 1 + 1) % 1;
    const fy = ((v * rows) % 1 + 1) % 1;
    const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
    if (edge < 0.08) return 0.0;
    const dome = Math.min(1, (edge - 0.08) * 3.8);
    return 0.45 + dome * 0.55;
  };
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ry = Math.floor(v * rows);
    const stagger = (ry % 2) * 0.5;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cx = Math.floor(u * cols + stagger);
      const fx = ((u * cols + stagger) % 1 + 1) % 1;
      const fy = ((v * rows) % 1 + 1) % 1;
      const edge = Math.min(fx, 1 - fx, fy, 1 - fy);
      const mortar = edge < 0.085;
      const stoneVar = 0.78 + hash2D(cx, ry) * 0.34;
      const warm = hash2D(cx + 17, ry + 5) * 18;
      const idx = (y * size + x) * 4;
      if (mortar) {
        albedo[idx] = 68; albedo[idx + 1] = 62; albedo[idx + 2] = 56;
        rough[idx] = rough[idx + 1] = rough[idx + 2] = 242;
      } else {
        albedo[idx] = Math.min(255, Math.round((138 + warm) * stoneVar));
        albedo[idx + 1] = Math.min(255, Math.round((122 + warm * 0.65) * stoneVar));
        albedo[idx + 2] = Math.min(255, Math.round((112 + warm * 0.35) * stoneVar));
        const rv = Math.round((0.58 + hash2D(x, y) * 0.24) * 255);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = rv;
      }
      albedo[idx + 3] = 255;
      rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(6, 2); map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.repeat.set(6, 2); roughnessMap.needsUpdate = true;
  const normalMap = buildTangentNormalTexture(heightAt, size, 2.2);
  normalMap.repeat.set(6, 2);
  return { map, roughnessMap, normalMap };
}

/**
 * Weathered coastal boardwalk / Bayou timber plank PBR maps.
 */
export function createBoardwalkPlankTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const planks = 8;
  const heightAt = (u, v) => {
    const py = ((v * planks) % 1 + 1) % 1;
    if (py < 0.06 || py > 0.94) return 0.0;
    const grain = Math.sin(u * Math.PI * 10 + Math.sin(v * Math.PI * 32) * 0.5) * 0.12;
    return 0.72 + grain;
  };
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const pi = Math.floor(v * planks);
    const py = ((v * planks) % 1 + 1) % 1;
    const seam = py < 0.065 || py > 0.935;
    const pTone = 0.78 + hash2D(pi, 3) * 0.34;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const grain = Math.sin(u * Math.PI * 14 + Math.sin(v * Math.PI * 48) * 0.6) * 0.09;
      const nail = (Math.abs(u - 0.06) < 0.015 || Math.abs(u - 0.94) < 0.015) && (Math.abs(py - 0.3) < 0.05 || Math.abs(py - 0.7) < 0.05);
      const idx = (y * size + x) * 4;
      if (seam) {
        albedo[idx] = 28; albedo[idx + 1] = 21; albedo[idx + 2] = 16;
        rough[idx] = rough[idx + 1] = rough[idx + 2] = 246;
      } else if (nail) {
        albedo[idx] = 64; albedo[idx + 1] = 60; albedo[idx + 2] = 56;
        rough[idx] = rough[idx + 1] = rough[idx + 2] = 148;
      } else {
        const s = pTone + grain;
        albedo[idx] = Math.min(255, Math.round(138 * s));
        albedo[idx + 1] = Math.min(255, Math.round(104 * s));
        albedo[idx + 2] = Math.min(255, Math.round(76 * s));
        const rv = Math.round((0.76 + grain * 0.8) * 255);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = Math.max(120, Math.min(245, rv));
      }
      albedo[idx + 3] = 255;
      rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.needsUpdate = true;
  const normalMap = buildTangentNormalTexture(heightAt, size, 1.9);
  return { map, roughnessMap, normalMap };
}

/**
 * Sunfield airstrip runway markings texture (piano-key thresholds, edge stripes, centerline, tire skids).
 */
export function createRunwayMarkingsTextures(width = 256, height = 128) {
  const albedo = new Uint8Array(width * height * 4);
  const rough = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const v = y / height;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const grit = 0.85 + hash2D(x, y) * 0.25;
      let r = 44 * grit; let g = 50 * grit; let b = 59 * grit;
      let rv = 0.82;
      // Touchdown tire skids
      const skidZone = Math.exp(-Math.pow((u - 0.24) / 0.14, 2)) + Math.exp(-Math.pow((u - 0.76) / 0.14, 2));
      const skidBand = Math.exp(-Math.pow((Math.abs(v - 0.5) - 0.11) / 0.055, 2));
      if (skidZone * skidBand > 0.25) {
        const k = Math.min(0.65, skidZone * skidBand * 0.7);
        r *= (1 - k); g *= (1 - k); b *= (1 - k);
        rv = Math.max(0.45, rv - k * 0.35);
      }
      // Edge stripes
      const isEdge = Math.abs(v - 0.055) < 0.018 || Math.abs(v - 0.945) < 0.018;
      // Dashed centerline
      const isCenter = Math.abs(v - 0.5) < 0.022 && ((u * 8) % 1) < 0.56 && u > 0.11 && u < 0.89;
      // Piano-key threshold bars
      const isThresholdEnd = (u > 0.03 && u < 0.095) || (u > 0.905 && u < 0.97);
      const isPianoKey = isThresholdEnd && v > 0.12 && v < 0.88 && (Math.floor(((v - 0.12) / 0.76) * 10) % 2 === 0);
      // Aiming point blocks
      const isAiming = ((u > 0.21 && u < 0.265) || (u > 0.735 && u < 0.79)) && (Math.abs(v - 0.28) < 0.05 || Math.abs(v - 0.72) < 0.05);
      if (isEdge || isCenter || isPianoKey || isAiming) {
        r = 240; g = 234; b = 220;
        rv = 0.62;
      }
      const idx = (y * width + x) * 4;
      albedo[idx] = Math.min(255, Math.round(r));
      albedo[idx + 1] = Math.min(255, Math.round(g));
      albedo[idx + 2] = Math.min(255, Math.round(b));
      albedo[idx + 3] = 255;
      const ri = Math.round(rv * 255);
      rough[idx] = ri; rough[idx + 1] = ri; rough[idx + 2] = ri; rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, width, height, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, width, height, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.needsUpdate = true;
  const normalMap = buildTangentNormalTexture((u, v) => hash2D(Math.floor(u * 128), Math.floor(v * 64)) * 0.25, 128, 1.1);
  return { map, roughnessMap, normalMap };
}

/**
 * Feathered organic puddle alpha mask for rain-reactive wet asphalt decals.
 */
export function createPuddleDecalTexture(size = 128) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const ny = (y / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = (x / size) * 2 - 1;
      const ang = Math.atan2(ny, nx);
      const lobe = 0.72 + Math.sin(ang * 3 + 0.8) * 0.14 + Math.cos(ang * 5 - 1.2) * 0.08;
      const dist = Math.hypot(nx, ny);
      const alpha = Math.max(0, Math.min(1, (lobe - dist) * 3.6));
      const idx = (y * size + x) * 4;
      data[idx] = 175;
      data[idx + 1] = 212;
      data[idx + 2] = 242;
      data[idx + 3] = Math.round(alpha * 255);
    }
  }
  const tex = registerManagedTexture(new THREE.DataTexture(data, size, size, THREE.RGBAFormat));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Art Deco illuminated window atlas (interior curtains, venetian blinds, warm/cool room glows).
 */
export function createWindowParallaxAtlasTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const cols = 4;
  const rows = 4;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const ry = Math.floor(v * rows);
    const fy = (v * rows) % 1;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const cx = Math.floor(u * cols);
      const fx = (u * cols) % 1;
      const cellHash = hash2D(cx + 2, ry + 5);
      const isMullion = fx < 0.08 || fx > 0.92 || fy < 0.10 || fy > 0.90;
      const isLit = cellHash > 0.16;
      const isWarm = cellHash > 0.45;
      const hasBlinds = cellHash < 0.54;
      const hasCurtains = !hasBlinds && (fx < 0.20 || fx > 0.80);
      const idx = (y * size + x) * 4;
      if (isMullion) {
        data[idx] = 28; data[idx + 1] = 36; data[idx + 2] = 50; data[idx + 3] = 255;
        continue;
      }
      if (!isLit) {
        const g = 0.42 + (1 - fy) * 0.34;
        data[idx] = Math.round(46 * g);
        data[idx + 1] = Math.round(70 * g);
        data[idx + 2] = Math.round(108 * g);
        data[idx + 3] = 255;
        continue;
      }
      let br = 0.78 + (1 - fy) * 0.26;
      if (hasBlinds && fy > 0.32 && ((Math.floor(fy * 12) % 2) === 0)) br *= 0.68;
      if (hasCurtains) br *= 0.68;
      if (isWarm) {
        data[idx] = Math.min(255, Math.round(255 * br));
        data[idx + 1] = Math.min(255, Math.round(206 * br));
        data[idx + 2] = Math.min(255, Math.round(146 * br));
      } else {
        data[idx] = Math.min(255, Math.round(112 * br));
        data[idx + 1] = Math.min(255, Math.round(234 * br));
        data[idx + 2] = Math.min(255, Math.round(248 * br));
      }
      data[idx + 3] = 255;
    }
  }
  const tex = registerManagedTexture(new THREE.DataTexture(data, size, size, THREE.RGBAFormat));
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 1985 Coral Diner checkered vinyl tile floor PBR maps.
 */
export function createCheckeredDinerTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const tiles = 8;
  for (let y = 0; y < size; y++) {
    const ty = Math.floor((y / size) * tiles);
    for (let x = 0; x < size; x++) {
      const tx = Math.floor((x / size) * tiles);
      const isDark = (tx + ty) % 2 === 0;
      const scuff = hash2D(x, y) * 0.08;
      const idx = (y * size + x) * 4;
      if (isDark) {
        albedo[idx] = Math.round((24 + scuff * 90));
        albedo[idx + 1] = Math.round((32 + scuff * 90));
        albedo[idx + 2] = Math.round((44 + scuff * 90));
        rough[idx] = rough[idx + 1] = rough[idx + 2] = Math.round((0.18 + scuff) * 255);
      } else {
        albedo[idx] = Math.round((238 - scuff * 70));
        albedo[idx + 1] = Math.round((228 - scuff * 70));
        albedo[idx + 2] = Math.round((214 - scuff * 70));
        rough[idx] = rough[idx + 1] = rough[idx + 2] = Math.round((0.22 + scuff) * 255);
      }
      albedo[idx + 3] = 255;
      rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 3); map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.repeat.set(3, 3); roughnessMap.needsUpdate = true;
  return { map, roughnessMap };
}

/**
 * Warm lacquered mahogany wood plank floor for Sal's Edge Bar.
 */
export function createWoodBarTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const planks = 6;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const pi = Math.floor(v * planks);
    const py = (v * planks) % 1;
    const seam = py < 0.05 || py > 0.95;
    const tone = 0.8 + hash2D(pi, 11) * 0.3;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const grain = Math.sin(u * Math.PI * 6 + Math.sin(v * Math.PI * 24) * 0.7) * 0.1;
      const idx = (y * size + x) * 4;
      if (seam) {
        albedo[idx] = 22; albedo[idx + 1] = 12; albedo[idx + 2] = 8;
        rough[idx] = rough[idx + 1] = rough[idx + 2] = 228;
      } else {
        albedo[idx] = Math.min(255, Math.round(108 * (tone + grain)));
        albedo[idx + 1] = Math.min(255, Math.round(64 * (tone + grain)));
        albedo[idx + 2] = Math.min(255, Math.round(42 * (tone + grain)));
        rough[idx] = rough[idx + 1] = rough[idx + 2] = Math.round((0.32 + Math.abs(grain) * 0.9) * 255);
      }
      albedo[idx + 3] = 255; rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 3); map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.repeat.set(3, 3); roughnessMap.needsUpdate = true;
  const normalMap = buildTangentNormalTexture((u, v) => {
    const py = (v * planks) % 1;
    return py < 0.05 || py > 0.95 ? 0 : 0.75 + Math.sin(u * Math.PI * 6 + v * 20) * 0.08;
  }, size, 1.5);
  normalMap.repeat.set(3, 3);
  return { map, roughnessMap, normalMap };
}

/**
 * Oil-stained epoxy concrete garage floor PBR maps for Sal's Auto Works.
 */
export function createGarageConcreteTextures(size = 128) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const joint = Math.abs(u - 0.5) < 0.015 || Math.abs(v - 0.5) < 0.015;
      const oilDist = Math.hypot(u - 0.42, v - 0.58);
      const oil = oilDist < 0.16 ? (1 - oilDist / 0.16) * 0.55 : 0;
      const grit = 0.86 + hash2D(x, y) * 0.22;
      const base = (joint ? 34 : 74 * grit) * (1 - oil * 0.55);
      const idx = (y * size + x) * 4;
      albedo[idx] = Math.round(base);
      albedo[idx + 1] = Math.round(base * 1.03);
      albedo[idx + 2] = Math.round(base * 1.1);
      albedo[idx + 3] = 255;
      const rv = joint ? 235 : Math.round((0.56 - oil * 0.42 + hash2D(x + 3, y) * 0.12) * 255);
      rough[idx] = rough[idx + 1] = rough[idx + 2] = Math.max(28, Math.min(245, rv));
      rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(2, 2); map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.repeat.set(2, 2); roughnessMap.needsUpdate = true;
  const normalMap = buildTangentNormalTexture((u, v) => {
    const joint = Math.abs(u - 0.5) < 0.015 || Math.abs(v - 0.5) < 0.015 ? -0.45 : 0;
    return joint + hash2D(Math.floor(u * 64), Math.floor(v * 64)) * 0.18;
  }, size, 1.3);
  normalMap.repeat.set(2, 2);
  return { map, roughnessMap, normalMap };
}

/**
 * Glossy dark marble & neon-grout dance floor for Club Afterglow and Pier Arcade.
 */
export function createClubFloorTextures(size = 128, accentRgb = [0, 240, 255], altRgb = [255, 95, 210]) {
  const albedo = new Uint8Array(size * size * 4);
  const rough = new Uint8Array(size * size * 4);
  const grid = 4;
  for (let y = 0; y < size; y++) {
    const v = y / size;
    const gy = (v * grid) % 1;
    const iy = Math.floor(v * grid);
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const gx = (u * grid) % 1;
      const ix = Math.floor(u * grid);
      const isGrout = gx < 0.045 || gx > 0.955 || gy < 0.045 || gy > 0.955;
      const idx = (y * size + x) * 4;
      if (isGrout) {
        const useAlt = (ix + iy) % 2 === 0;
        const c = useAlt ? altRgb : accentRgb;
        albedo[idx] = Math.round(c[0] * 0.72);
        albedo[idx + 1] = Math.round(c[1] * 0.72);
        albedo[idx + 2] = Math.round(c[2] * 0.72);
        rough[idx] = rough[idx + 1] = rough[idx + 2] = 68;
      } else {
        const vein = Math.sin(u * Math.PI * 6 + v * Math.PI * 4) * 0.5 + 0.5;
        const vLum = 18 + Math.round(vein * 14);
        albedo[idx] = vLum;
        albedo[idx + 1] = vLum + 4;
        albedo[idx + 2] = vLum + 14;
        rough[idx] = rough[idx + 1] = rough[idx + 2] = Math.round((0.12 + vein * 0.1) * 255);
      }
      albedo[idx + 3] = 255; rough[idx + 3] = 255;
    }
  }
  const map = registerManagedTexture(new THREE.DataTexture(albedo, size, size, THREE.RGBAFormat));
  map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(3, 3); map.needsUpdate = true;
  const roughnessMap = registerManagedTexture(new THREE.DataTexture(rough, size, size, THREE.RGBAFormat));
  roughnessMap.colorSpace = THREE.NoColorSpace; roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping; roughnessMap.repeat.set(3, 3); roughnessMap.needsUpdate = true;
  return { map, roughnessMap };
}

