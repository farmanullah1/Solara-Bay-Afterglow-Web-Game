import * as THREE from 'three';
import { createBayouHeightFogMaterial, sampleUnifiedWind } from '../engine/CinematicShaders.js';

function seededUnit(seed) {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Cinematic world atmosphere layer (headless-safe, zero-GC, deterministic, disposable):
 * - Instanced curved coastal grass blades on Estate Heights lawns, verges & Coral Cays dunes
 * - Low-lying height-fog mist banks pooling over Gator Mist Bayou & shorelines
 * - Distant 360-degree skyline silhouette ring & open horizon ocean skirt beyond the 252 m grid
 * - Wind-driven Art Deco cloth banners along oceanfront/marina avenues
 * - Drifting golden-hour coastal dust motes
 */
export class CinematicPassDetails {
  constructor(scene = null) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'CinematicPassDetails';
    this.qualityTier = 'high';
    this._time = 0;
    this._windScratch = { x: 0.86, z: 0.5, strength: 1.0, gust: 1.0 };
    this._disposables = [];

    this._grassGroup = new THREE.Group();
    this._grassGroup.name = 'CoastalInstancedGrass';
    this._fogGroup = new THREE.Group();
    this._fogGroup.name = 'BayouHeightFog';
    this._horizonGroup = new THREE.Group();
    this._horizonGroup.name = 'HorizonSkylineRing';
    this._clothGroup = new THREE.Group();
    this._clothGroup.name = 'WindDrivenClothBanners';

    this._grassWindUniforms = {
      uWindTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uWindDir: { value: new THREE.Vector2(0.86, 0.5) },
    };
    this._fogMats = [];
    this._skylineMat = null;
    this._oceanSkirtMat = null;
    this._grassMesh = null;
    this._clothMats = [];
    this._moteMesh = null;
    this._moteData = [];
    this._moteDummy = new THREE.Object3D();

    this._buildGrass();
    this._buildHeightFog();
    this._buildHorizonRing();
    this._buildClothBanners();
    this._buildDustMotes();

    this.root.add(this._grassGroup, this._fogGroup, this._horizonGroup, this._clothGroup);
    if (this.scene) this.scene.add(this.root);
    this._applyQuality();
  }

  _track(res) {
    if (res && typeof res.dispose === 'function') this._disposables.push(res);
    return res;
  }

  _buildGrass() {
    const bladeGeo = new THREE.PlaneGeometry(0.24, 0.95, 1, 3);
    bladeGeo.translate(0, 0.475, 0);
    const pos = bladeGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const t = Math.max(0, Math.min(1, y / 0.95));
      pos.setX(i, pos.getX(i) * (1 - t * 0.78));
      pos.setZ(i, t * t * 0.16);
    }
    bladeGeo.computeVertexNormals();
    bladeGeo.computeBoundingSphere?.();
    this._track(bladeGeo);

    const bladeMat = this._track(new THREE.MeshStandardMaterial({
      color: 0x3b6e4c,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }));
    bladeMat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = this._grassWindUniforms.uWindTime;
      shader.uniforms.uWindStrength = this._grassWindUniforms.uWindStrength;
      shader.uniforms.uWindDir = this._grassWindUniforms.uWindDir;
      if (shader.vertexShader.includes('#include <common>')) {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          '#include <common>\nuniform float uWindTime;\nuniform float uWindStrength;\nuniform vec2 uWindDir;',
        );
      }
      if (shader.vertexShader.includes('#include <begin_vertex>')) {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float grassTip = clamp(position.y / 0.95, 0.0, 1.0);
          float phase = 0.0;
          #ifdef USE_INSTANCING
            phase = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.53;
          #endif
          float sway = (sin(uWindTime * 2.4 + phase) * 0.18 + sin(uWindTime * 5.2 + phase * 1.7) * 0.05) * uWindStrength * grassTip * grassTip;
          transformed.x += uWindDir.x * sway;
          transformed.z += uWindDir.y * sway;`,
        );
      }
    };
    bladeMat.customProgramCacheKey = () => 'coastal-grass-wind-v1';

    const zones = [
      { cx: 58, cz: 36, rx: 18, rz: 16, count: 90, tint: 0x3f7a49 },   // Estate Heights lawns
      { cx: -112, cz: 58, rx: 14, rz: 10, count: 75, tint: 0x5c8552 }, // Coral Cays dune grass
      { cx: -92, cz: -14, rx: 4, rz: 36, count: 70, tint: 0x4b7850 },  // Beachfront verge west
      { cx: -82, cz: 20, rx: 4, rz: 30, count: 65, tint: 0x47734d },   // Beachfront verge east
      { cx: 28, cz: -46, rx: 18, rz: 10, count: 80, tint: 0x3a6445 },  // Bayou-Sunfield edge reeds
    ];
    let total = 0;
    for (let i = 0; i < zones.length; i++) total += zones[i].count;

    const inst = new THREE.InstancedMesh(bladeGeo, bladeMat, total);
    inst.name = 'InstancedCoastalGrass';
    inst.frustumCulled = false;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    let idx = 0;
    for (let z = 0; z < zones.length; z++) {
      const zone = zones[z];
      for (let i = 0; i < zone.count; i++) {
        const seed = z * 1000 + i;
        const px = zone.cx + (seededUnit(seed * 1.3) * 2 - 1) * zone.rx;
        const pz = zone.cz + (seededUnit(seed * 2.1) * 2 - 1) * zone.rz;
        const s = 0.65 + seededUnit(seed * 3.7) * 0.72;
        dummy.position.set(px, 0.02, pz);
        dummy.rotation.set(0, seededUnit(seed * 5.3) * Math.PI * 2, 0);
        dummy.scale.set(0.9 + seededUnit(seed * 4.1) * 0.45, s, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);

        color.setHex(zone.tint);
        const shade = 0.8 + seededUnit(seed * 6.7) * 0.4;
        color.multiplyScalar(shade);
        inst.setColorAt(idx, color);
        idx++;
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.computeBoundingSphere();
    this._grassMesh = inst;
    this._grassGroup.add(inst);
  }

  _buildHeightFog() {
    const banks = [
      { x: 42, y: 1.4, z: -52, w: 68, d: 52, color: 0x4c8a7d, opacity: 0.28 },   // Gator Mist Bayou core
      { x: 18, y: 1.8, z: -48, w: 46, d: 34, color: 0x5c968b, opacity: 0.2 },    // Bayou west bank
      { x: -120, y: 1.1, z: 54, w: 58, d: 44, color: 0x6ea8b8, opacity: 0.16 },  // Coral Cays sea mist
      { x: -102, y: 2.0, z: -26, w: 42, d: 56, color: 0x8ea4be, opacity: 0.14 }, // Breakwater harbor mist
    ];
    for (let i = 0; i < banks.length; i++) {
      const b = banks[i];
      const geo = this._track(new THREE.PlaneGeometry(b.w, b.d, 1, 1));
      geo.rotateX(-Math.PI / 2);
      const mat = this._track(createBayouHeightFogMaterial({ color: b.color, opacity: b.opacity }));
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(b.x, b.y, b.z);
      mesh.renderOrder = 2;
      this._fogGroup.add(mesh);
      this._fogMats.push({ mat, baseOpacity: b.opacity });
    }
  }

  _buildHorizonRing() {
    // Open horizon ocean skirt extending beyond the playable 252 m grid
    const skirtGeo = this._track(new THREE.RingGeometry(210, 440, 48, 1));
    skirtGeo.rotateX(-Math.PI / 2);
    this._oceanSkirtMat = this._track(new THREE.MeshBasicMaterial({
      color: 0x16364d,
      fog: true,
      depthWrite: true,
    }));
    const skirt = new THREE.Mesh(skirtGeo, this._oceanSkirtMat);
    skirt.position.set(0, -0.58, 0);
    this._horizonGroup.add(skirt);

    // Distant 360-degree skyline silhouette ring (North/East backdrop arc)
    const towerGeo = this._track(new THREE.BoxGeometry(1, 1, 1));
    towerGeo.translate(0, 0.5, 0);
    this._skylineMat = this._track(new THREE.MeshBasicMaterial({
      color: 0x222c4a,
      fog: true,
    }));
    const count = 28;
    const skyline = new THREE.InstancedMesh(towerGeo, this._skylineMat, count);
    skyline.name = 'DistantSkylineRing';
    skyline.frustumCulled = false;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const t = i / count;
      const angle = Math.PI * 0.12 + t * Math.PI * 1.15;
      const radius = 235 + seededUnit(i * 4.3) * 42;
      const w = 12 + seededUnit(i * 7.1) * 18;
      const h = 18 + seededUnit(i * 2.9) * 58;
      const d = 10 + seededUnit(i * 5.7) * 14;
      dummy.position.set(Math.cos(angle) * radius, -1, Math.sin(angle) * radius);
      dummy.rotation.set(0, -angle + Math.PI * 0.5, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      skyline.setMatrixAt(i, dummy.matrix);
    }
    skyline.instanceMatrix.needsUpdate = true;
    skyline.computeBoundingSphere();
    this._horizonGroup.add(skyline);
  }

  _buildClothBanners() {
    const geo = this._track(new THREE.PlaneGeometry(1.15, 3.2, 3, 6));
    geo.computeBoundingSphere?.();
    const bannerSpots = [
      { x: -78, y: 6.4, z: 32, color: 0xff3fa4 },
      { x: -78, y: 6.4, z: 12, color: 0x00f0ff },
      { x: -78, y: 6.4, z: -12, color: 0xffb884 },
      { x: -78, y: 6.4, z: -34, color: 0x5eead4 },
      { x: -102, y: 5.8, z: -18, color: 0xff3fa4 },
      { x: -102, y: 5.8, z: -38, color: 0x00f0ff },
      { x: -18, y: 6.6, z: -32, color: 0xb7a0ff },
      { x: 42, y: 6.8, z: -18, color: 0x5eead4 },
    ];
    for (let i = 0; i < bannerSpots.length; i++) {
      const sp = bannerSpots[i];
      const mat = this._track(new THREE.MeshStandardMaterial({
        color: sp.color,
        emissive: sp.color,
        emissiveIntensity: 0.22,
        roughness: 0.68,
        metalness: 0.04,
        side: THREE.DoubleSide,
      }));
      const uRef = { uTime: { value: 0 }, uWind: { value: 1.0 }, uPhase: { value: i * 1.1 } };
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uClothTime = uRef.uTime;
        shader.uniforms.uClothWind = uRef.uWind;
        shader.uniforms.uClothPhase = uRef.uPhase;
        if (shader.vertexShader.includes('#include <common>')) {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <common>',
            '#include <common>\nuniform float uClothTime;\nuniform float uClothWind;\nuniform float uClothPhase;',
          );
        }
        if (shader.vertexShader.includes('#include <begin_vertex>')) {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `#include <begin_vertex>
            float pin = clamp((1.6 - position.y) / 3.2, 0.0, 1.0);
            float flutter = sin(uClothTime * 4.2 + position.y * 2.1 + uClothPhase) * 0.24
              + cos(uClothTime * 7.1 + position.x * 3.0 + uClothPhase) * 0.08;
            transformed.z += flutter * pin * pin * uClothWind;`,
          );
        }
      };
      mat.customProgramCacheKey = () => 'vice-cloth-banner-v1';
      this._clothMats.push(uRef);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(sp.x, sp.y, sp.z);
      mesh.rotation.y = i % 2 === 0 ? Math.PI * 0.5 : 0.15;
      this._clothGroup.add(mesh);
    }
  }

  _buildDustMotes() {
    const moteGeo = this._track(new THREE.PlaneGeometry(0.14, 0.14));
    moteGeo.computeBoundingSphere?.();
    const moteMat = this._track(new THREE.MeshBasicMaterial({
      color: 0xffd2a1,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    const count = 48;
    const inst = new THREE.InstancedMesh(moteGeo, moteMat, count);
    inst.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const bx = -110 + seededUnit(i * 3.7) * 200;
      const by = 1.6 + seededUnit(i * 8.1) * 9.5;
      const bz = -68 + seededUnit(i * 5.3) * 140;
      this._moteData.push({ bx, by, bz, phase: seededUnit(i * 11.9) * Math.PI * 2, speed: 0.6 + seededUnit(i * 2.9) * 0.9 });
      this._moteDummy.position.set(bx, by, bz);
      this._moteDummy.updateMatrix();
      inst.setMatrixAt(i, this._moteDummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    this._moteMesh = inst;
    this._clothGroup.add(inst);
  }

  setQuality(tier = 'high') {
    this.qualityTier = tier === 'low' || tier === 'medium' || tier === 'high' || tier === 'ultra' ? tier : 'high';
    this._applyQuality();
  }

  _applyQuality() {
    this._grassGroup.visible = this.qualityTier !== 'low';
    this._fogGroup.visible = this.qualityTier !== 'low';
    this._clothGroup.visible = this.qualityTier !== 'low';
    this._horizonGroup.visible = true;
  }

  update(dt = 0.016, ctx = {}) {
    const safeDt = Math.max(0, Math.min(0.25, Number(dt) || 0));
    this._time += safeDt;
    const overcast = Number(ctx.overcast) || 0;
    const wetness = Number(ctx.wetness) || 0;
    const wind = sampleUnifiedWind(this._time, overcast, wetness, this._windScratch);

    this._grassWindUniforms.uWindTime.value = this._time;
    this._grassWindUniforms.uWindStrength.value = wind.strength;
    this._grassWindUniforms.uWindDir.value.set(wind.x, wind.z);

    if (this._clothGroup.visible) {
      for (let i = 0; i < this._clothMats.length; i++) {
        this._clothMats[i].uTime.value = this._time;
        this._clothMats[i].uWind.value = wind.strength;
      }
      if (this._moteMesh) {
        for (let i = 0; i < this._moteData.length; i++) {
          const m = this._moteData[i];
          const t = this._time * m.speed + m.phase;
          this._moteDummy.position.set(
            m.bx + Math.sin(t * 0.6) * 2.4 + wind.x * Math.sin(t * 0.2) * 3.0,
            m.by + Math.sin(t * 0.9) * 0.85,
            m.bz + Math.cos(t * 0.5) * 2.1,
          );
          this._moteDummy.rotation.set(0, t * 0.4, 0);
          this._moteDummy.scale.setScalar(0.85 + 0.35 * Math.sin(t * 1.4));
          this._moteDummy.updateMatrix();
          this._moteMesh.setMatrixAt(i, this._moteDummy.matrix);
        }
        this._moteMesh.instanceMatrix.needsUpdate = true;
      }
    }

    const sunBacklight = ctx.dayFactor !== undefined ? Math.max(0.08, Math.min(1, 1 - Math.abs(Number(ctx.dayFactor) - 0.35) * 1.4)) : 0.35;
    for (let i = 0; i < this._fogMats.length; i++) {
      const entry = this._fogMats[i];
      entry.mat.uniforms.uTime.value = this._time;
      entry.mat.uniforms.uWindDir.value.set(wind.x, wind.z);
      entry.mat.uniforms.uOpacity.value = entry.baseOpacity * (1 + overcast * 0.35 + wetness * 0.15);
      entry.mat.uniforms.uSunBacklight.value = sunBacklight;
      if (ctx.sunColor) entry.mat.uniforms.uSunColor.value.copy(ctx.sunColor);
    }
    if (ctx.fogColor && this._skylineMat) {
      this._skylineMat.color.copy(ctx.fogColor).multiplyScalar(0.62);
    }
    if (ctx.fogColor && this._oceanSkirtMat) {
      this._oceanSkirtMat.color.copy(ctx.fogColor).multiplyScalar(0.45);
    }
    return wind;
  }

  dispose() {
    if (this.root.parent) this.root.parent.remove(this.root);
    for (let i = 0; i < this._disposables.length; i++) {
      try { this._disposables[i].dispose(); } catch {}
    }
    this._disposables.length = 0;
  }
}
