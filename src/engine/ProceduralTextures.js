import * as THREE from 'three';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

export function createAsphaltTextures() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#252c36';
  ctx.fillRect(0, 0, 256, 256);

  // Fine mineral aggregate noise
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const v = 26 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgb(${v},${v + 4},${v + 10})`;
    ctx.fillRect(x, y, 1.5, 1.5);
  }

  // Subtle tire wear tracks along lanes
  const wear = ctx.createLinearGradient(0, 0, 256, 0);
  wear.addColorStop(0, 'rgba(12,16,22,0.12)');
  wear.addColorStop(0.28, 'rgba(12,16,22,0.32)');
  wear.addColorStop(0.5, 'rgba(20,25,33,0.08)');
  wear.addColorStop(0.72, 'rgba(12,16,22,0.32)');
  wear.addColorStop(1, 'rgba(12,16,22,0.12)');
  ctx.fillStyle = wear;
  ctx.fillRect(0, 0, 256, 256);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(14, 2);
  map.anisotropy = 4;

  // Roughness / bump texture (smoother in tire tracks for wet-look Vice City reflections)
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

  const roughnessMap = new THREE.CanvasTexture(rc);
  roughnessMap.wrapS = roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(14, 2);
  roughnessMap.anisotropy = 4;

  return { map, roughnessMap, bumpMap: roughnessMap };
}

export function createSidewalkTextures() {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9aa0a6';
  ctx.fillRect(0, 0, 256, 256);

  // Concrete paver grid
  ctx.strokeStyle = 'rgba(42, 48, 58, 0.45)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 256; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 256); ctx.stroke();
  }
  for (let y = 0; y <= 256; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y); ctx.stroke();
  }

  // Subtle weathering speckles
  for (let i = 0; i < 3000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 135 + Math.floor(Math.random() * 45);
    ctx.fillStyle = `rgba(${g},${g},${g + 4},0.35)`;
    ctx.fillRect(x, y, 2, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(36, 1);
  map.anisotropy = 4;
  return { map, bumpMap: map };
}

export function createEnvironmentMap(renderer) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const envGeo = new THREE.SphereGeometry(50, 32, 16);
  const envMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, -1.0, 1.0);
        vec3 nadir = vec3(0.06, 0.11, 0.18);
        vec3 horizon = vec3(0.98, 0.62, 0.48);
        vec3 mid = vec3(0.45, 0.28, 0.52);
        vec3 zenith = vec3(0.08, 0.16, 0.34);
        vec3 col = h < 0.0
          ? mix(horizon * 0.45, nadir, clamp(-h * 3.0, 0.0, 1.0))
          : (h < 0.25
              ? mix(horizon, mid, h / 0.25)
              : mix(mid, zenith, (h - 0.25) / 0.75));
        // Warm sun glow on western bay horizon - enhanced for brighter reflections
        float sunGlow = pow(max(0.0, dot(dir, normalize(vec3(-0.75, 0.18, 0.45)))), 10.0);
        col += vec3(1.0, 0.78, 0.48) * sunGlow * 1.2;
        
        // Secondary glow band for richer horizon reflections (day-neutral in the PMREM env map)
        float horizonGlow = pow(max(0.0, dir.y + 0.1), 4.0) * (1.0 - abs(dir.y));
        col += vec3(0.98, 0.70, 0.55) * horizonGlow * 0.3;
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
  };
  const geo = new THREE.SphereGeometry(340, 32, 20);
  const mat = new THREE.ShaderMaterial({
    uniforms,
    side: THREE.BackSide,
    depthWrite: false,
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
      varying vec3 vDir;

      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, 0.0, 1.0);

        // Day / Sunset / Night palette
        // Richer, more saturated sunset/sunrise palette
        vec3 dayHorizon = vec3(1.0, 0.72, 0.55);
        vec3 dayMid     = vec3(0.55, 0.60, 0.82);
        vec3 dayZenith  = vec3(0.18, 0.45, 0.78);

        vec3 nightHorizon = vec3(0.16, 0.13, 0.28);
        vec3 nightMid     = vec3(0.07, 0.09, 0.22);
        vec3 nightZenith  = vec3(0.02, 0.04, 0.11);

        // Enhanced twilight transition colors
        vec3 twilightHorizon = vec3(0.95, 0.45, 0.38);
        vec3 twilightMid = vec3(0.35, 0.25, 0.55);
        
        float twilight = 1.0 - abs(uDay - 0.5) * 2.0; // peaks at dawn/dusk
        twilight = pow(twilight, 2.0) * 0.6; // soften and limit
        
        vec3 horizon = mix(nightHorizon, dayHorizon, uDay);
        horizon = mix(horizon, twilightHorizon, twilight * (1.0 - uDay) * uDay * 4.0);
        
        vec3 mid = mix(nightMid, dayMid, uDay);
        mid = mix(mid, twilightMid, twilight * 0.5);
        
        vec3 zenith = mix(nightZenith, dayZenith, uDay);

        vec3 col = h < 0.28
          ? mix(horizon, mid, h / 0.28)
          : mix(mid, zenith, (h - 0.28) / 0.72);

        // Stormy overcast tint
        vec3 stormCol = mix(vec3(0.08, 0.10, 0.16), vec3(0.24, 0.28, 0.36), uDay);
        col = mix(col, stormCol, clamp(uOvercast * 0.78, 0.0, 0.85));

        // Solar disc & atmospheric halo
        float sunVis = 1.0 - uOvercast * 0.85;
        float sunAmt = max(0.0, dot(d, normalize(uSunDir)));
        col += mix(vec3(0.95, 0.38, 0.52), vec3(1.0, 0.82, 0.55), uDay) * pow(sunAmt, 14.0) * (0.35 + uDay * 0.55) * sunVis;
        col += vec3(1.0, 0.94, 0.82) * smoothstep(0.9975, 0.9994, sunAmt) * (0.2 + uDay * 1.1) * sunVis;

        // Subtle twinkling stars at night
        float nightMask = smoothstep(0.45, 0.05, uDay) * smoothstep(0.08, 0.45, h) * (1.0 - uOvercast);
        if (nightMask > 0.01) {
          float s = hash(floor(d * 210.0));
          if (s > 0.993) {
            float twinkle = 0.65 + 0.35 * sin(uTime * 2.5 + s * 100.0);
            col += vec3(0.82, 0.90, 1.0) * nightMask * twinkle * 0.9;
          }
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}
