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

export function createAsphaltTextures() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#252c36';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 26 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  const wear = ctx.createLinearGradient(0, 0, 256, 0);
  wear.addColorStop(0, 'rgba(12,16,22,0.12)');
  wear.addColorStop(0.28, 'rgba(12,16,22,0.32)');
  wear.addColorStop(0.5, 'rgba(20,25,33,0.08)');
  wear.addColorStop(0.72, 'rgba(12,16,22,0.32)');
  wear.addColorStop(1, 'rgba(12,16,22,0.12)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, 256, 256);

  const map = registerManagedTexture(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 2);
  map.anisotropy = 4;

  const [rc, rctx] = makeCanvas(256, 256);
  rctx.fillStyle = '#b0b0b0';
  rctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 140 + Math.floor(Math.random() * 90);
    rctx.fillStyle = `rgb(${g},${g},${g})`;
    rctx.fillRect(x, y, 2, 2);
  }
  const trackGrad = rctx.createLinearGradient(0, 0, 256, 0);
  trackGrad.addColorStop(0.2, 'rgba(90,90,90,0.45)');
  trackGrad.addColorStop(0.5, 'rgba(180,180,180,0.15)');
  trackGrad.addColorStop(0.8, 'rgba(90,90,90,0.45)');
  rctx.fillStyle = trackGrad;
  rctx.fillRect(0, 0, 256, 256);

  const roughnessMap = registerManagedTexture(new THREE.CanvasTexture(rc));
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 2);
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap, bumpMap: roughnessMap };
}

export function createSidewalkTextures() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(42, 48, 58, 0.45)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }

  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 135 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${g},${g},${g + 4},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const map = registerManagedTexture(new THREE.CanvasTexture(c));
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 1);
  map.anisotropy = 4;
  return { map, bumpMap: map };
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
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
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

        // Solar disc & atmospheric Mie halo
        float sunVis = (1.0 - uOvercast * 0.85) * smoothstep(-0.08, 0.12, uSunDir.y);
        float sunAmt = max(0.0, dot(d, normalize(uSunDir)));
        col += uSunColor * pow(sunAmt, 14.0) * (0.35 + uDay * 0.55) * sunVis;
        col += vec3(1.0, 0.95, 0.84) * smoothstep(0.9975, 0.9994, sunAmt) * (0.25 + uDay * 1.15) * sunVis;

        // Lunar disc & cool night halo
        float moonVis = (1.0 - uOvercast * 0.85) * smoothstep(-0.05, 0.15, uMoonDir.y) * smoothstep(0.65, 0.15, uDay);
        float moonAmt = max(0.0, dot(d, normalize(uMoonDir)));
        col += uMoonColor * pow(moonAmt, 24.0) * 0.28 * moonVis;
        col += vec3(0.92, 0.96, 1.0) * smoothstep(0.9983, 0.9993, moonAmt) * 0.95 * moonVis;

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
