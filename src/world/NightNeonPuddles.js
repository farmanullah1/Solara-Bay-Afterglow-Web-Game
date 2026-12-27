import * as THREE from 'three';

/**
 * Iconic Art Deco overhead neon district signs framing the major Palm Mirage avenues,
 * paired with a single-draw-call InstancedMesh of wet-road puddle reflections that
 * ripple in the wind, mirror pulsing district neon, and react dynamically to vehicle headlights.
 */

export const DISTRICT_SIGN_SPECS = Object.freeze([
  {
    id: 'sign.marina-crescent',
    district: 'MARINA CRESCENT',
    title: 'MARINA CRESCENT',
    sub: 'OCEAN MIRAGE STRIP',
    x: -90,
    z: 0,
    rotY: Math.PI / 2,
    primaryHex: 0xff4fa3,
    secondaryHex: 0x00f0ff,
    phase: 0.0,
    speed: 1.45,
  },
  {
    id: 'sign.old-lantern',
    district: 'OLD LANTERN',
    title: 'OLD LANTERN',
    sub: 'HAVANA QUARTER',
    x: 0,
    z: -60,
    rotY: 0,
    primaryHex: 0xffb878,
    secondaryHex: 0xff5f8f,
    phase: 1.1,
    speed: 1.25,
  },
  {
    id: 'sign.glassline',
    district: 'GLASSLINE',
    title: 'GLASSLINE',
    sub: 'MIRAGE DOWNTOWN',
    x: 60,
    z: -30,
    rotY: Math.PI / 2,
    primaryHex: 0x5eead4,
    secondaryHex: 0xff5fd2,
    phase: 2.3,
    speed: 1.72,
  },
  {
    id: 'sign.palmetto-heights',
    district: 'PALMETTO HEIGHTS',
    title: 'PALMETTO HEIGHTS',
    sub: 'ESTATE OVERLOOK',
    x: 0,
    z: 60,
    rotY: 0,
    primaryHex: 0xffcba4,
    secondaryHex: 0x7dd3fc,
    phase: 3.4,
    speed: 1.18,
  },
  {
    id: 'sign.breakwater-works',
    district: 'BREAKWATER WORKS',
    title: 'BREAKWATER DOCKS',
    sub: 'CONTAINER HARBOR',
    x: -60,
    z: -90,
    rotY: 0,
    primaryHex: 0xff9f68,
    secondaryHex: 0x67e8f9,
    phase: 4.5,
    speed: 1.6,
  },
  {
    id: 'sign.sunfield',
    district: 'SUNFIELD',
    title: 'SUNFIELD BAYOU',
    sub: 'AIRSTRIP & MARSH',
    x: 60,
    z: 90,
    rotY: Math.PI / 2,
    primaryHex: 0xffbd91,
    secondaryHex: 0x4ade80,
    phase: 5.2,
    speed: 1.35,
  },
]);

// Road-aligned puddle centers along the ROAD_GAP = 30 avenue network (y = -0.072 above asphalt)
export const PUDDLE_SPOTS = Object.freeze([
  { x: -90, z: -12, sx: 6.4, sz: 4.4, neonHex: 0xff4fa3, phase: 0.2 },
  { x: -90, z: 14, sx: 7.2, sz: 4.8, neonHex: 0x00f0ff, phase: 1.1 },
  { x: -90, z: 42, sx: 5.8, sz: 4.2, neonHex: 0xff5fd2, phase: 2.0 },
  { x: -72, z: 0, sx: 6.8, sz: 4.6, neonHex: 0x00f0ff, phase: 2.8 },
  { x: -60, z: -16, sx: 6.2, sz: 4.0, neonHex: 0xff4fa3, phase: 3.5 },
  { x: -60, z: 22, sx: 7.0, sz: 4.8, neonHex: 0xffbd91, phase: 4.2 },
  { x: -60, z: -76, sx: 6.5, sz: 4.5, neonHex: 0xff9f68, phase: 0.7 },
  { x: -30, z: -60, sx: 6.8, sz: 4.3, neonHex: 0xffb878, phase: 1.9 },
  { x: -30, z: 0, sx: 7.4, sz: 4.8, neonHex: 0x00f0ff, phase: 2.6 },
  { x: -30, z: 32, sx: 5.8, sz: 4.2, neonHex: 0xff5f8f, phase: 3.8 },
  { x: 0, z: -44, sx: 6.6, sz: 4.4, neonHex: 0xffb878, phase: 4.6 },
  { x: 0, z: -12, sx: 7.0, sz: 4.8, neonHex: 0x5eead4, phase: 5.1 },
  { x: 0, z: 46, sx: 6.4, sz: 4.2, neonHex: 0x7dd3fc, phase: 0.5 },
  { x: 30, z: -60, sx: 6.2, sz: 4.2, neonHex: 0xff5fd2, phase: 1.4 },
  { x: 30, z: 0, sx: 6.8, sz: 4.5, neonHex: 0x5eead4, phase: 2.2 },
  { x: 60, z: -44, sx: 7.2, sz: 4.8, neonHex: 0x5eead4, phase: 3.1 },
  { x: 60, z: -14, sx: 6.5, sz: 4.4, neonHex: 0xff5fd2, phase: 4.0 },
  { x: 60, z: 76, sx: 6.6, sz: 4.4, neonHex: 0x4ade80, phase: 5.4 },
]);

function hexToCss(hex) {
  return `#${Number(hex).toString(16).padStart(6, '0')}`;
}

function createDistrictSignTexture(title, sub, primaryHex, secondaryHex) {
  if (typeof document === 'undefined') return null;
  const W = 512;
  const H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  const pCol = hexToCss(primaryHex);
  const sCol = hexToCss(secondaryHex);

  // Deep enameled Art Deco backdrop
  ctx.fillStyle = '#090e1c';
  ctx.fillRect(0, 0, W, H);

  // Subtle horizontal neon scan stripes
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 12; y < H - 12; y += 8) {
    ctx.fillRect(10, y, W - 20, 1);
  }

  // Stepped Art Deco outer border frame
  ctx.strokeStyle = pCol;
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, W - 16, H - 16);
  ctx.strokeStyle = sCol;
  ctx.lineWidth = 2;
  ctx.strokeRect(16, 16, W - 32, H - 32);

  // Glowing district wordmark
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = pCol;
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff5ea';
  ctx.font = '800 38px Manrope, sans-serif';
  ctx.fillText(title, W / 2, 54);

  // Secondary subtitle line
  ctx.shadowColor = sCol;
  ctx.shadowBlur = 10;
  ctx.fillStyle = sCol;
  ctx.font = '700 18px "DM Mono", monospace';
  ctx.fillText(sub, W / 2, 92);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

const PUDDLE_VERTEX_SHADER = `
  attribute vec3 aNeonColor;
  attribute float aPhase;
  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNeonColor;
  varying float vPhase;

  void main() {
    vUv = uv;
    vNeonColor = aNeonColor;
    vPhase = aPhase;
    vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const PUDDLE_FRAGMENT_SHADER = `
  uniform float uTime;
  uniform float uWetness;
  uniform float uNight;
  uniform vec3 uHeadlightPos;
  uniform vec3 uHeadlightDir;
  uniform float uHeadlightIntensity;
  uniform vec3 uCarPos;
  uniform vec3 uUnderglowColor;
  uniform float uUnderglowIntensity;
  uniform float uLightningFlash;
  uniform vec3 uFogColor;
  uniform float uFogDensity;

  varying vec2 vUv;
  varying vec3 vWorldPos;
  varying vec3 vNeonColor;
  varying float vPhase;

  void main() {
    // Organic domain-warped puddle contour (never looks like a hard rectangle or oval)
    vec2 centered = vUv * 2.0 - 1.0;
    float ang = atan(centered.y, centered.x);
    float lobe = 0.78
      + 0.14 * sin(ang * 3.0 + vPhase * 2.3)
      + 0.08 * cos(ang * 5.0 - vPhase * 1.7);
    float distEdge = length(centered) / max(0.35, lobe);
    float puddleMask = smoothstep(1.0, 0.42, distEdge);
    if (puddleMask <= 0.01) discard;

    // Animated micro-ripples plus expanding tire wave when the player car drives nearby
    vec2 toCar = vWorldPos.xz - uCarPos.xz;
    float carDist = length(toCar);
    float splashZone = smoothstep(6.5, 0.8, carDist);
    float tireWave = sin(carDist * 7.5 - uTime * 9.0) * splashZone * 0.5;
    float rippleA = sin(vWorldPos.x * 3.4 + uTime * 2.6 + vPhase) * cos(vWorldPos.z * 2.9 - uTime * 2.1);
    float rippleB = sin(vWorldPos.x * 6.2 - vWorldPos.z * 4.8 + uTime * 3.4);
    vec3 n = normalize(vec3((rippleA * 0.14 + rippleB * 0.06 + tireWave * 0.25), 1.0, (rippleA * 0.11 - rippleB * 0.07 + tireWave * 0.25)));

    vec3 toCam = cameraPosition - vWorldPos;
    float camDist = length(toCam);
    vec3 viewDir = toCam / max(camDist, 0.001);
    float fresnel = pow(1.0 - max(dot(n, viewDir), 0.0), 2.4);

    // Base dark wet mirror sheen
    vec3 col = mix(vec3(0.03, 0.055, 0.09), vec3(0.09, 0.14, 0.22), fresnel);

    // Pulsing neon district sign reflection streaks stretched across rippled water
    float neonPulse = 0.72 + 0.28 * sin(uTime * 1.65 + vPhase * 2.1);
    float streak = 0.55 + 0.45 * sin(vWorldPos.z * 2.6 + n.x * 6.5 + uTime * 1.2 + vPhase);
    float neonReflect = (0.28 + fresnel * 0.95) * streak * neonPulse * (0.18 + uNight * 0.95);
    col += vNeonColor * neonReflect * 0.62;

    // Interactive vehicle headlight cone reflection & dual halogen shimmer
    if (uHeadlightIntensity > 0.01) {
      vec3 fromHead = vWorldPos - uHeadlightPos;
      float headDist = length(fromHead.xz);
      vec2 hDir = normalize(uHeadlightDir.xz + vec2(0.0001));
      vec2 fDir = fromHead.xz / max(headDist, 0.001);
      float coneDot = dot(fDir, hDir);
      float coneMask = smoothstep(0.56, 0.94, coneDot);
      float rangeMask = smoothstep(44.0, 4.0, headDist) * smoothstep(0.4, 2.2, headDist);

      // Dual lateral headlight specular streaks for left & right lamps
      vec2 rightVec = vec2(-hDir.y, hDir.x);
      float lateral = dot(fromHead.xz, rightVec);
      float lampL = exp(-pow((lateral + 0.85) * 0.72, 2.0));
      float lampR = exp(-pow((lateral - 0.85) * 0.72, 2.0));
      float dualBeam = 0.42 + 0.58 * max(lampL, lampR);

      float glint = 0.6 + 0.4 * max(0.0, dot(reflect(-vec3(fDir.x, -0.18, fDir.y), n), viewDir));
      vec3 halogen = vec3(1.0, 0.90, 0.72);
      col += halogen * coneMask * rangeMask * dualBeam * (0.65 + glint * 1.35) * uHeadlightIntensity * (0.55 + fresnel * 0.75);
    }

    // Live vehicle neon underglow mirror pool directly underneath chassis
    if (uUnderglowIntensity > 0.01) {
      float underPool = smoothstep(5.4, 0.7, carDist);
      float underRipple = 0.78 + 0.22 * sin(carDist * 6.0 - uTime * 7.0);
      col += uUnderglowColor * underPool * underRipple * uUnderglowIntensity * (0.45 + fresnel * 0.65);
    }

    // Distant storm lightning flash shimmering across wet puddles
    if (uLightningFlash > 0.01) {
      col += vec3(0.78, 0.90, 1.0) * uLightningFlash * (0.28 + fresnel * 0.92) * uWetness;
    }

    // Crisp rim highlight on rain puddles
    float edgeHighlight = smoothstep(0.38, 0.58, puddleMask) * smoothstep(0.95, 0.58, puddleMask);
    col += vec3(0.52, 0.68, 0.85) * edgeHighlight * 0.14 * uWetness;

    // Horizon-matched exponential fog
    float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
    col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

    float alpha = puddleMask * clamp(uWetness * (0.54 + fresnel * 0.34), 0.0, 0.88);
    gl_FragColor = vec4(col, alpha);
  }
`;

export class NightNeonPuddles {
  constructor(parentGroup) {
    this.parentGroup = parentGroup;
    this.root = new THREE.Group();
    this.root.name = 'night_neon_puddles';
    this.signGroups = [];
    this.signAnimEntries = [];
    this.puddleMesh = null;
    this.puddleUniforms = null;
    this._tier = 'medium';
    this._sharedGeos = [];
    this._sharedMats = [];
    this._sharedTexs = [];
    this._lastState = {
      signCount: 0,
      puddleCount: 0,
      wetFactor: 0,
      headlightActive: false,
      underglowActive: false,
      lightningActive: false,
      neonPulseAvg: 1,
    };
  }

  build() {
    this._buildDistrictSigns();
    this._buildPuddleField();
    if (this.parentGroup) {
      this.parentGroup.add(this.root);
    }
    return this;
  }

  _buildDistrictSigns() {
    const pylonGeo = new THREE.CylinderGeometry(0.18, 0.24, 8.6, 8);
    const trussGeo = new THREE.BoxGeometry(15.2, 0.42, 0.45);
    const backingGeo = new THREE.BoxGeometry(10.6, 2.7, 0.46);
    const faceGeo = new THREE.PlaneGeometry(10.2, 2.48);
    const railGeo = new THREE.BoxGeometry(10.9, 0.14, 0.56);
    const beaconGeo = new THREE.SphereGeometry(0.24, 8, 8);
    const poolGeo = new THREE.PlaneGeometry(13.5, 10.5);
    poolGeo.rotateX(-Math.PI / 2);

    const metalMat = new THREE.MeshStandardMaterial({
      color: 0x162033,
      roughness: 0.42,
      metalness: 0.72,
    });
    const backingMat = new THREE.MeshStandardMaterial({
      color: 0x0b1220,
      roughness: 0.58,
      metalness: 0.35,
    });

    this._sharedGeos.push(pylonGeo, trussGeo, backingGeo, faceGeo, railGeo, beaconGeo, poolGeo);
    this._sharedMats.push(metalMat, backingMat);

    for (let i = 0; i < DISTRICT_SIGN_SPECS.length; i++) {
      const spec = DISTRICT_SIGN_SPECS[i];
      const g = new THREE.Group();
      g.name = spec.id;
      g.position.set(spec.x, 0, spec.z);
      g.rotation.y = spec.rotY;

      // Twin boulevard gantry pylons clearing the 12m road width cleanly
      const pylonL = new THREE.Mesh(pylonGeo, metalMat);
      pylonL.position.set(-7.3, 4.3, 0);
      const pylonR = new THREE.Mesh(pylonGeo, metalMat);
      pylonR.position.set(7.3, 4.3, 0);
      const truss = new THREE.Mesh(trussGeo, metalMat);
      truss.position.set(0, 8.2, 0);
      const backing = new THREE.Mesh(backingGeo, backingMat);
      backing.position.set(0, 7.65, 0);

      const tex = createDistrictSignTexture(spec.title, spec.sub, spec.primaryHex, spec.secondaryHex);
      if (tex) this._sharedTexs.push(tex);
      const faceMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: tex || null,
        emissive: new THREE.Color(spec.primaryHex),
        emissiveMap: tex || null,
        emissiveIntensity: 1.45,
        roughness: 0.25,
        metalness: 0.1,
      });
      const faceFront = new THREE.Mesh(faceGeo, faceMat);
      faceFront.position.set(0, 7.65, 0.25);
      const faceBack = new THREE.Mesh(faceGeo, faceMat);
      faceBack.position.set(0, 7.65, -0.25);
      faceBack.rotation.y = Math.PI;

      const tubeTopMat = new THREE.MeshBasicMaterial({ color: spec.secondaryHex });
      const tubeBotMat = new THREE.MeshBasicMaterial({ color: spec.primaryHex });
      const railTop = new THREE.Mesh(railGeo, tubeTopMat);
      railTop.position.set(0, 9.08, 0);
      const railBot = new THREE.Mesh(railGeo, tubeBotMat);
      railBot.position.set(0, 6.22, 0);

      const beaconMat = new THREE.MeshBasicMaterial({ color: spec.primaryHex });
      const beaconL = new THREE.Mesh(beaconGeo, beaconMat);
      beaconL.position.set(-7.3, 8.85, 0);
      const beaconR = new THREE.Mesh(beaconGeo, beaconMat);
      beaconR.position.set(7.3, 8.85, 0);

      // Additive neon light wash spilled onto the asphalt directly under the marquee
      const poolMat = new THREE.MeshBasicMaterial({
        color: spec.primaryHex,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const poolMesh = new THREE.Mesh(poolGeo, poolMat);
      poolMesh.position.set(0, -0.068, 0);

      this._sharedMats.push(faceMat, tubeTopMat, tubeBotMat, beaconMat, poolMat);

      g.add(pylonL, pylonR, truss, backing, faceFront, faceBack, railTop, railBot, beaconL, beaconR, poolMesh);
      this.root.add(g);
      this.signGroups.push(g);
      this.signAnimEntries.push({
        spec,
        faceMat,
        poolMat,
        poolMesh,
        beaconMat,
        tubeTopMat,
        tubeBotMat,
      });
    }
    this._lastState.signCount = this.signGroups.length;
  }

  _buildPuddleField() {
    const count = PUDDLE_SPOTS.length;
    const planeGeo = new THREE.PlaneGeometry(1, 1);
    planeGeo.rotateX(-Math.PI / 2);

    const neonColors = new Float32Array(count * 3);
    const phases = new Float32Array(count);
    const colorTmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const p = PUDDLE_SPOTS[i];
      colorTmp.setHex(p.neonHex);
      neonColors[i * 3] = colorTmp.r;
      neonColors[i * 3 + 1] = colorTmp.g;
      neonColors[i * 3 + 2] = colorTmp.b;
      phases[i] = p.phase;
    }

    planeGeo.setAttribute('aNeonColor', new THREE.InstancedBufferAttribute(neonColors, 3));
    planeGeo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phases, 1));

    this.puddleUniforms = {
      uTime: { value: 0 },
      uWetness: { value: 0.35 },
      uNight: { value: 0.5 },
      uHeadlightPos: { value: new THREE.Vector3(0, 0.9, 0) },
      uHeadlightDir: { value: new THREE.Vector3(0, 0, 1) },
      uHeadlightIntensity: { value: 0 },
      uCarPos: { value: new THREE.Vector3(0, -100, 0) },
      uUnderglowColor: { value: new THREE.Color(0xff4fa3) },
      uUnderglowIntensity: { value: 0 },
      uLightningFlash: { value: 0 },
      uFogColor: { value: new THREE.Color(0x161b33) },
      uFogDensity: { value: 0.0029 },
    };

    const puddleMat = new THREE.ShaderMaterial({
      uniforms: this.puddleUniforms,
      vertexShader: PUDDLE_VERTEX_SHADER,
      fragmentShader: PUDDLE_FRAGMENT_SHADER,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    const mesh = new THREE.InstancedMesh(planeGeo, puddleMat, count);
    mesh.name = 'interactive_puddles';
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const p = PUDDLE_SPOTS[i];
      dummy.position.set(p.x, -0.072, p.z);
      dummy.rotation.set(0, p.phase * 0.4, 0);
      dummy.scale.set(p.sx, 1, p.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();

    this._sharedGeos.push(planeGeo);
    this._sharedMats.push(puddleMat);
    this.puddleMesh = mesh;
    this.root.add(mesh);
    this._lastState.puddleCount = count;
  }

  setQuality(tier = 'medium') {
    this._tier = tier === 'low' || tier === 'high' ? tier : 'medium';
    if (this.puddleMesh) {
      this.puddleMesh.visible = this._tier !== 'low';
    }
  }

  /**
   * Per-frame animation with zero heap allocations.
   */
  update({
    timeSec = 0,
    dayFactor = 0.5,
    wetness = 0,
    fogColor = null,
    fogDensity = 0.0029,
    headlightPosX = 0,
    headlightPosY = 0.9,
    headlightPosZ = 0,
    headlightDirX = 0,
    headlightDirZ = 1,
    headlightIntensity = 0,
    carPosX = 0,
    carPosZ = -999,
    underglowColor = null,
    underglowIntensity = 0,
    lightningFlash = 0,
    reducedMotion = false,
  } = {}) {
    const t = Number(timeSec) || 0;
    const df = Math.max(0, Math.min(1, Number(dayFactor)));
    const nightWeight = Math.max(0, Math.min(1, (0.68 - df) / 0.48));
    const rainWet = Math.max(0, Math.min(1, Number(wetness) || 0));
    // Keep subtle damp coastal sheen at night so puddle reflections shine even between storms
    const effectiveWet = Math.max(rainWet, nightWeight * 0.52);

    // 1. Update pulsing neon district signs & downward asphalt color wash
    let pulseSum = 0;
    const animatePulse = this._tier !== 'low' && !reducedMotion;
    for (let i = 0; i < this.signAnimEntries.length; i++) {
      const entry = this.signAnimEntries[i];
      const { spec } = entry;
      const baseWave = animatePulse ? (0.82 + 0.22 * Math.sin(t * spec.speed + spec.phase)) : 1.0;
      // Subtle authentic 1985 fluorescent micro-flicker on Harbor Docks sign only
      const flicker = animatePulse && i === 4 && Math.sin(t * 23.0) > 0.965 ? 0.52 : 1.0;
      const pulse = baseWave * flicker;
      pulseSum += pulse;

      entry.faceMat.emissiveIntensity = (0.35 + nightWeight * 1.48) * pulse;
      entry.poolMesh.visible = this._tier !== 'low' && nightWeight > 0.04;
      if (entry.poolMesh.visible) {
        entry.poolMat.opacity = (0.04 + nightWeight * 0.17 + rainWet * 0.08) * pulse;
      }
    }

    // 2. Update interactive puddle uniforms for neon & vehicle headlight reaction
    if (this.puddleMesh && this.puddleUniforms) {
      const showPuddles = this._tier !== 'low' && effectiveWet > 0.03;
      this.puddleMesh.visible = showPuddles;
      if (showPuddles) {
        const u = this.puddleUniforms;
        u.uTime.value = reducedMotion ? 0 : t;
        u.uWetness.value = effectiveWet;
        u.uNight.value = nightWeight;
        u.uHeadlightPos.value.set(headlightPosX, headlightPosY, headlightPosZ);
        u.uHeadlightDir.value.set(headlightDirX, 0, headlightDirZ);
        u.uHeadlightIntensity.value = Math.max(0, Number(headlightIntensity) || 0);
        u.uCarPos.value.set(carPosX, 0, carPosZ);
        if (underglowColor && underglowColor.isColor) {
          u.uUnderglowColor.value.copy(underglowColor);
        }
        u.uUnderglowIntensity.value = Math.max(0, Number(underglowIntensity) || 0);
        u.uLightningFlash.value = Math.max(0, Math.min(1, Number(lightningFlash) || 0));
        if (fogColor && fogColor.isColor) {
          u.uFogColor.value.copy(fogColor);
        }
        u.uFogDensity.value = Math.max(0.0005, Number(fogDensity) || 0.0029);
      }
    }

    this._lastState.wetFactor = effectiveWet;
    this._lastState.headlightActive = headlightIntensity > 0.05;
    this._lastState.underglowActive = underglowIntensity > 0.05;
    this._lastState.lightningActive = lightningFlash > 0.05;
    this._lastState.neonPulseAvg = this.signAnimEntries.length > 0 ? pulseSum / this.signAnimEntries.length : 1;
  }

  getState() {
    return { ...this._lastState };
  }

  dispose() {
    if (this.parentGroup && this.root) {
      this.parentGroup.remove(this.root);
    }
    for (const g of this._sharedGeos) g.dispose();
    for (const m of this._sharedMats) m.dispose();
    for (const tex of this._sharedTexs) tex.dispose();
    this._sharedGeos = [];
    this._sharedMats = [];
    this._sharedTexs = [];
    this.signGroups = [];
    this.signAnimEntries = [];
    this.puddleMesh = null;
    this.puddleUniforms = null;
    this._lastState.signCount = 0;
    this._lastState.puddleCount = 0;
  }
}
