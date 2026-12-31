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

    this._grassWindUniforms = {
      uWindTime: { value: 0 },
      uWindStrength: { value: 1.0 },
      uWindDir: { value: new THREE.Vector2(0.86, 0.5) },
    };
    this._fogMats = [];
    this._skylineMat = null;
    this._oceanSkirtMat = null;
    this._grassMesh = null;

    this._buildGrass();
    this._buildHeightFog();
    this._buildHorizonRing();

    this.root.add(this._grassGroup, this._fogGroup, this._horizonGroup);
    if (this.scene) this.scene.add(this.root);
    this._applyQuality();
  }

  _track(res) {
    if (res && typeof res.dispose === 'function') this._disposables.push(res);
    return res;
  }

  _buildGrass() {
    // Tapered curved grass blade silhouette (3 vertical segments)
    const geo = this._track(new THREE.PlaneGeometry(0.18, 0.65, 1, 3));
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) + 0.325;
      const t = Math.max(0, Math.min(1, y / 0.65));
      pos.setY(i, y);
      pos.setX(i, pos.getX(i) * (1 - t * 0.86));
      pos.setZ(i, t * t * 0.08);
    }
    geo.computeVertexNormals();
    geo.computeBoundingSphere?.();

    const mat = this._track(new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }));
    const uniforms = this._grassWindUniforms;
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.uWindTime = uniforms.uWindTime;
      shader.uniforms.uWindStrength = uniforms.uWindStrength;
      shader.uniforms.uWindDir = uniforms.uWindDir;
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
          float bw = clamp(position.y / 0.65, 0.0, 1.0);
          #ifdef USE_INSTANCING
            float p = instanceMatrix[3].x * 0.27 + instanceMatrix[3].z * 0.23;
          #else
            float p = 0.0;
          #endif
          float sway = sin(uWindTime * 2.1 + p) + 0.35 * sin(uWindTime * 3.7 + p * 1.4);
          transformed.x += uWindDir.x * sway * 0.16 * bw * bw * uWindStrength;
          transformed.z += uWindDir.y * sway * 0.16 * bw * bw * uWindStrength;`,
        );
      }
    };
    mat.customProgramCacheKey = () => 'coastal-grass-wind-v1';

    // Deterministic grass clusters: Estate Heights lawns, roadside verges, Coral Cays dunes
    const zones = [
      { cx: 68, cz: -46, spread: 24, count: 96 }, // Estate Heights lawns
      { cx: -168, cz: 26, spread: 18, count: 72 }, // Coral Cays dunes
      { cx: -86, cz: 54, spread: 22, count: 64 }, // Beachfront verge west
      { cx: 28, cz: 54, spread: 22, count: 64 }, // Beachfront verge east
      { cx: 88, cz: 78, spread: 26, count: 84 }, // Bayou-Sunfield edge reeds
    ];
    const total = zones.reduce((acc, z) => acc + z.count, 0);
    const mesh = new THREE.InstancedMesh(geo, mat, total);
    mesh.castShadow = false;
    mesh.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const palette = [0x3d7d57, 0x4c8c5b, 0x2e644a, 0x628c4e];
    let idx = 0;
    for (let zIdx = 0; zIdx < zones.length; zIdx++) {
      const z = zones[zIdx];
      for (let i = 0; i < z.count; i++) {
        const s1 = seededUnit(idx * 3.17 + zIdx * 17.3);
        const s2 = seededUnit(idx * 7.31 + zIdx * 23.9);
        const s3 = seededUnit(idx * 11.13 + 5.1);
        const x = z.cx + (s1 - 0.5) * z.spread * 2;
        const zz = z.cz + (s2 - 0.5) * z.spread * 2;
        const sc = 0.78 + s3 * 0.52;
        dummy.position.set(x, 0, zz);
        dummy.rotation.set(0, s1 * Math.PI * 2, (s2 - 0.5) * 0.14);
        dummy.scale.set(sc, sc * (0.85 + s2 * 0.45), sc);
        dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix);
        tint.setHex(palette[idx % palette.length]);
        mesh.setColorAt(idx, tint);
        idx += 1;
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere?.();
    this._grassMesh = mesh;
    this._grassGroup.add(mesh);
  }

  _buildHeightFog() {
    const spots = [
      { x: 96, y: 1.4, z: 102, w: 92, d: 78, op: 0.28, color: 0x568d84 }, // Gator Mist Bayou core
      { x: 64, y: 1.1, z: 112, w: 72, d: 60, op: 0.22, color: 0x4c807c }, // Bayou west bank
      { x: -162, y: 0.9, z: 24, w: 78, d: 84, op: 0.16, color: 0x6ea8b8 }, // Coral Cays sea mist
      { x: -112, y: 0.9, z: -78, w: 80, d: 52, op: 0.16, color: 0x507694 }, // Breakwater harbor mist
    ];
    const planeGeo = this._track(new THREE.PlaneGeometry(1, 1, 1, 1));
    planeGeo.computeBoundingSphere?.();
    for (const sp of spots) {
      const mat = this._track(createBayouHeightFogMaterial({ color: sp.color, opacity: sp.op }));
      this._fogMats.push({ mat, baseOpacity: sp.op });
      const mesh = new THREE.Mesh(planeGeo, mat);
      mesh.position.set(sp.x, sp.y, sp.z);
      mesh.rotation.x = -Math.PI * 0.5;
      mesh.scale.set(sp.w, sp.d, 1);
      mesh.renderOrder = 2;
      this._fogGroup.add(mesh);
    }
  }

  _buildHorizonRing() {
    // Open horizon ocean skirt expanding far beyond the playable grid to eliminate void edges
    const skirtGeo = this._track(new THREE.RingGeometry(210, 440, 48, 1));
    skirtGeo.computeBoundingSphere?.();
    this._oceanSkirtMat = this._track(new THREE.MeshBasicMaterial({
      color: 0x0f2c44,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    }));
    const skirt = new THREE.Mesh(skirtGeo, this._oceanSkirtMat);
    skirt.rotation.x = -Math.PI * 0.5;
    skirt.position.set(0, -0.34, 0);
    this._horizonGroup.add(skirt);

    // Distant low-poly skyline silhouette towers on the northern/eastern horizon
    const towerGeo = this._track(new THREE.BoxGeometry(1, 1, 1));
    towerGeo.computeBoundingSphere?.();
    this._skylineMat = this._track(new THREE.MeshBasicMaterial({ color: 0x16223a }));
    const count = 28;
    const towers = new THREE.InstancedMesh(towerGeo, this._skylineMat, count);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = -0.65 + (i / (count - 1)) * 2.15; // North & East urban arc
      const r = 248 + seededUnit(i * 4.1) * 44;
      const h = 18 + seededUnit(i * 9.7) * 52;
      const w = 10 + seededUnit(i * 2.3) * 14;
      const d = 10 + seededUnit(i * 5.9) * 12;
      dummy.position.set(Math.sin(a) * r, h * 0.5 - 0.5, -Math.cos(a) * r);
      dummy.rotation.set(0, -a, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      towers.setMatrixAt(i, dummy.matrix);
    }
    towers.instanceMatrix.needsUpdate = true;
    towers.computeBoundingSphere?.();
    this._horizonGroup.add(towers);
  }

  setQuality(tier = 'high') {
    this.qualityTier = tier === 'low' || tier === 'medium' || tier === 'high' || tier === 'ultra' ? tier : 'high';
    this._applyQuality();
  }

  _applyQuality() {
    this._grassGroup.visible = this.qualityTier !== 'low';
    this._fogGroup.visible = this.qualityTier !== 'low';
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
