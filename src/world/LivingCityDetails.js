import * as THREE from 'three';

/**
 * Toggleable living-city visual details kit (zero-GC, instanced/pooled, headless-safe):
 * - Turn signals & brake-light beacon strips (trafficSignalsEnabled)
 * - Storm lightning power-flicker multiplier helper (stormPowerFlickerEnabled)
 * - Wind-swaying coastal palms, drifting harbor fog banks & surf spray (windSwayEnabled)
 * - Extra neon pier & storefront props (storefrontPropsEnabled)
 * - Safehouse Polaroid gallery photo wall frames (safehousePhotoWallEnabled)
 */
export class LivingCityDetails {
  constructor(scene = null) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'LivingCityDetails';

    this.settings = {
      trafficSignalsEnabled: true,
      stormPowerFlickerEnabled: true,
      windSwayEnabled: true,
      storefrontPropsEnabled: true,
      safehousePhotoWallEnabled: true,
    };
    this.qualityTier = 'medium';
    this._flickerFactor = 1;
    this._time = 0;

    this._disposables = [];
    this._signalMeshes = [];
    this._palmGroup = new THREE.Group();
    this._palmGroup.name = 'WindSwayPalms';
    this._fogGroup = new THREE.Group();
    this._fogGroup.name = 'HarborFogBanks';
    this._surfGroup = new THREE.Group();
    this._surfGroup.name = 'SurfSprayStrips';
    this._storefrontGroup = new THREE.Group();
    this._storefrontGroup.name = 'NeonStorefrontProps';
    this._signalGroup = new THREE.Group();
    this._signalGroup.name = 'TrafficSignalBeacons';
    this._photoWallGroup = new THREE.Group();
    this._photoWallGroup.name = 'SafehousePolaroidWall';

    this._palmFronds = [];
    this._fogBanks = [];
    this._surfStrips = [];
    this._storefrontMats = [];

    this._build();
    this.root.add(
      this._signalGroup,
      this._palmGroup,
      this._fogGroup,
      this._surfGroup,
      this._storefrontGroup,
      this._photoWallGroup,
    );
    if (this.scene) this.scene.add(this.root);
    this._applyVisibility();
  }

  _track(res) {
    if (res && typeof res.dispose === 'function') this._disposables.push(res);
    return res;
  }

  _build() {
    // 1. Traffic turn-signal & brake-light beacon strips along main strip intersections
    const signalGeo = this._track(new THREE.BoxGeometry(0.45, 0.22, 0.18));
    signalGeo.computeBoundingSphere?.();
    const amberMat = this._track(new THREE.MeshBasicMaterial({ color: 0xffb347 }));
    const redMat = this._track(new THREE.MeshBasicMaterial({ color: 0xff3b5c }));
    const intersections = [
      [-60, -24], [-18, -24], [24, -24], [62, -24],
      [-60, 24], [-18, 24], [24, 24], [62, 24],
    ];
    intersections.forEach(([x, z], idx) => {
      const m = new THREE.Mesh(signalGeo, idx % 2 === 0 ? amberMat : redMat);
      m.position.set(x, 3.85, z);
      this._signalGroup.add(m);
      this._signalMeshes.push({ mesh: m, phase: idx * 0.78, isAmber: idx % 2 === 0 });
    });

    // 2. Wind-swaying coastal palm crowns
    const frondGeo = this._track(new THREE.ConeGeometry(1.15, 2.8, 5));
    frondGeo.computeBoundingSphere?.();
    const trunkGeo = this._track(new THREE.CylinderGeometry(0.18, 0.28, 6.2, 6));
    trunkGeo.computeBoundingSphere?.();
    const trunkMat = this._track(new THREE.MeshStandardMaterial({ color: 0x5c4332, roughness: 0.92 }));
    const frondMat = this._track(new THREE.MeshStandardMaterial({ color: 0x1e6b4f, roughness: 0.85 }));
    const palmSpots = [
      [-86, 48], [-58, 52], [-22, 54], [14, 52], [48, 50], [82, 48],
    ];
    palmSpots.forEach(([x, z], idx) => {
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(x, 3.1, z);
      const crown = new THREE.Mesh(frondGeo, frondMat);
      crown.position.set(x, 6.6, z);
      crown.rotation.z = 0.08 * (idx % 2 === 0 ? 1 : -1);
      this._palmGroup.add(trunk, crown);
      this._palmFronds.push({ mesh: crown, phase: idx * 1.15 });
    });

    // 3. Drifting harbor fog banks & surf spray strips
    const fogGeo = this._track(new THREE.PlaneGeometry(28, 9));
    fogGeo.computeBoundingSphere?.();
    const fogMat = this._track(new THREE.MeshBasicMaterial({
      color: 0xaedcf2,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    }));
    for (let i = 0; i < 4; i++) {
      const bank = new THREE.Mesh(fogGeo, fogMat);
      bank.rotation.x = -Math.PI * 0.5;
      const baseX = -75 + i * 52;
      bank.position.set(baseX, 0.85 + (i % 2) * 0.4, 88 + (i % 2) * 14);
      this._fogGroup.add(bank);
      this._fogBanks.push({ mesh: bank, baseX, phase: i * 1.7 });
    }

    const surfGeo = this._track(new THREE.PlaneGeometry(18, 2.6));
    surfGeo.computeBoundingSphere?.();
    const surfMat = this._track(new THREE.MeshBasicMaterial({
      color: 0xe6fbff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }));
    for (let i = 0; i < 6; i++) {
      const strip = new THREE.Mesh(surfGeo, surfMat);
      strip.rotation.x = -Math.PI * 0.5;
      const baseZ = 66 + (i % 2) * 4;
      strip.position.set(-70 + i * 28, 0.12, baseZ);
      this._surfGroup.add(strip);
      this._surfStrips.push({ mesh: strip, baseZ, phase: i * 0.9 });
    }

    // 4. Extra neon pier bollards & storefront awning bars
    const postGeo = this._track(new THREE.BoxGeometry(0.28, 1.45, 0.28));
    postGeo.computeBoundingSphere?.();
    const neonColors = [0xff3fa4, 0x00f0ff, 0xfde047, 0x34d399];
    const pierSpots = [
      [-104, 62], [-92, 62], [-80, 62], [38, 62], [50, 62], [62, 62],
    ];
    pierSpots.forEach(([x, z], idx) => {
      const mat = this._track(new THREE.MeshStandardMaterial({
        color: neonColors[idx % neonColors.length],
        emissive: neonColors[idx % neonColors.length],
        emissiveIntensity: 1.4,
        roughness: 0.35,
      }));
      this._storefrontMats.push(mat);
      const post = new THREE.Mesh(postGeo, mat);
      post.position.set(x, 0.72, z);
      this._storefrontGroup.add(post);
    });

    // 5. In-world Safehouse Polaroid photo wall frames (4 lit keepsakes inside Loft wall zone)
    const frameGeo = this._track(new THREE.BoxGeometry(1.15, 1.32, 0.08));
    frameGeo.computeBoundingSphere?.();
    const frameMat = this._track(new THREE.MeshStandardMaterial({ color: 0xf8f3e6, roughness: 0.45 }));
    const printGeo = this._track(new THREE.PlaneGeometry(0.95, 0.95));
    printGeo.computeBoundingSphere?.();
    const printTints = [0xff7eb6, 0x38bdf8, 0xfbbf24, 0x34d399];
    for (let i = 0; i < 4; i++) {
      const frame = new THREE.Mesh(frameGeo, frameMat);
      frame.position.set(-48 + i * 1.45, 2.35, -39.4);
      const pMat = this._track(new THREE.MeshBasicMaterial({ color: printTints[i] }));
      const print = new THREE.Mesh(printGeo, pMat);
      print.position.set(-48 + i * 1.45, 2.42, -39.35);
      this._photoWallGroup.add(frame, print);
    }
  }

  setSettings(settings = {}) {
    for (const key of Object.keys(this.settings)) {
      if (key in settings) {
        this.settings[key] = Boolean(settings[key]);
      }
    }
    this._applyVisibility();
  }

  setQuality(tier = 'medium') {
    this.qualityTier = tier === 'low' || tier === 'high' ? tier : 'medium';
    this._applyVisibility();
  }

  _applyVisibility() {
    const low = this.qualityTier === 'low';
    this._signalGroup.visible = Boolean(this.settings.trafficSignalsEnabled);
    this._palmGroup.visible = Boolean(this.settings.windSwayEnabled);
    this._fogGroup.visible = Boolean(this.settings.windSwayEnabled) && !low;
    this._surfGroup.visible = Boolean(this.settings.windSwayEnabled);
    this._storefrontGroup.visible = Boolean(this.settings.storefrontPropsEnabled);
    this._photoWallGroup.visible = Boolean(this.settings.safehousePhotoWallEnabled);
  }

  getPowerFlickerMultiplier() {
    return this._flickerFactor;
  }

  update(dt = 0.016, { stormIntensity = 0, settings = null } = {}) {
    if (settings) this.setSettings(settings);
    const safeDt = Math.max(0, Math.min(0.2, Number(dt) || 0));
    this._time += safeDt;

    // Blink turn signals & brake beacons
    if (this._signalGroup.visible) {
      for (const s of this._signalMeshes) {
        const wave = Math.sin(this._time * (s.isAmber ? 5.2 : 1.8) + s.phase);
        s.mesh.visible = s.isAmber ? wave > -0.15 : wave > -0.45;
      }
    }

    // Wind-swaying coastal palms, drifting fog banks, and surf spray
    if (this.settings.windSwayEnabled) {
      const gust = 1 + Math.max(0, Math.min(1, Number(stormIntensity) || 0)) * 1.4;
      for (const p of this._palmFronds) {
        p.mesh.rotation.z = Math.sin(this._time * 1.8 * gust + p.phase) * 0.11 * gust;
        p.mesh.rotation.x = Math.cos(this._time * 1.3 * gust + p.phase) * 0.05 * gust;
      }
      for (const f of this._fogBanks) {
        f.mesh.position.x = f.baseX + Math.sin(this._time * 0.18 + f.phase) * 9.5;
      }
      for (const sr of this._surfStrips) {
        sr.mesh.position.z = sr.baseZ + Math.sin(this._time * 0.95 + sr.phase) * 2.1;
      }
    }

    // Storm power-grid flicker
    const storm = Math.max(0, Math.min(1, Number(stormIntensity) || 0));
    if (this.settings.stormPowerFlickerEnabled && storm > 0.25) {
      const pulse = Math.sin(this._time * 19.3) * Math.sin(this._time * 7.1);
      this._flickerFactor = pulse > 0.72 ? 0.38 : (pulse > 0.5 ? 0.72 : 1);
    } else {
      this._flickerFactor = 1;
    }

    for (const mat of this._storefrontMats) {
      mat.emissiveIntensity = 1.4 * this._flickerFactor;
    }

    return { flickerFactor: this._flickerFactor };
  }

  dispose() {
    if (this.scene && this.root) {
      this.scene.remove(this.root);
    }
    for (const d of this._disposables) {
      d?.dispose?.();
    }
    this._disposables = [];
    this._signalMeshes = [];
    this._palmFronds = [];
    this._fogBanks = [];
    this._surfStrips = [];
    this._storefrontMats = [];
  }
}
