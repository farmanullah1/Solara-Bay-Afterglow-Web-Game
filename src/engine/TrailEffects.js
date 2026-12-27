import * as THREE from 'three';

/**
 * Lightweight zero-GC pooled trail decals & aerial contrails:
 *   - 64 persistent ground-hugging drift tire skid marks
 *   - 48 fading plane wingtip contrail ribbons
 */
export class TrailEffects {
  /**
   * @param {THREE.Scene|null} scene
   * @param {{maxSkids?:number,maxContrails?:number}} [opts]
   */
  constructor(scene = null, opts = {}) {
    this.scene = scene;
    this.maxSkids = Math.max(8, Number(opts.maxSkids) || 64);
    this.maxContrails = Math.max(8, Number(opts.maxContrails) || 48);
    this.maxNitro = Math.max(6, Number(opts.maxNitro) || 24);
    this.group = scene ? new THREE.Group() : null;
    if (this.group) {
      this.group.name = 'trail_effects_group';
      scene.add(this.group);
    }

    this._skids = [];
    this._skidCursor = 0;
    this._contrails = [];
    this._contrailCursor = 0;
    this._nitro = [];
    this._nitroCursor = 0;
    this._skidCooldown = 0;
    this._contrailCooldown = 0;
    this._nitroCooldown = 0;
    this._sharedSkidGeo = null;
    this._sharedContrailGeo = null;
    this._sharedNitroGeo = null;

    this._initPools();
  }

  _initPools() {
    if (!this.group) return;
    this._sharedSkidGeo = new THREE.PlaneGeometry(0.28, 1.35);
    this._sharedSkidGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < this.maxSkids; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x0b0d12,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this._sharedSkidGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this._skids.push({ mesh, mat, life: 0, maxLife: 12.0 });
    }

    this._sharedContrailGeo = new THREE.PlaneGeometry(0.42, 3.8);
    this._sharedContrailGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < this.maxContrails; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: 0xf8fafc,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this._sharedContrailGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this._contrails.push({ mesh, mat, life: 0, maxLife: 3.4 });
    }

    this._sharedNitroGeo = new THREE.PlaneGeometry(0.26, 2.2);
    this._sharedNitroGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < this.maxNitro; i += 1) {
      const mat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x00f0ff : 0xff4fa3,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this._sharedNitroGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this._nitro.push({ mesh, mat, life: 0, maxLife: 0.48 });
    }
  }

  /**
   * Stamp twin dark tire marks beneath both rear wheels (optional tint for hot drifts).
   * @param {{x:number,y?:number,z:number}} pos
   * @param {number} yaw
   * @param {number|null} [colorHex]
   */
  emitDriftSkid(pos, yaw = 0, colorHex = null) {
    if (!pos || this._skids.length === 0 || this._skidCooldown > 0) return false;
    this._skidCooldown = 0.055;
    const backX = -Math.sin(yaw) * 1.45;
    const backZ = -Math.cos(yaw) * 1.45;
    const sideX = Math.cos(yaw) * 0.78;
    const sideZ = -Math.sin(yaw) * 0.78;
    const y = (pos.y || 0) + 0.06;

    for (const sign of [-1, 1]) {
      const slot = this._skids[this._skidCursor];
      this._skidCursor = (this._skidCursor + 1) % this._skids.length;
      slot.mesh.position.set(pos.x + backX + sideX * sign, y, pos.z + backZ + sideZ * sign);
      slot.mesh.rotation.y = yaw;
      slot.mat.color.setHex(colorHex !== null ? colorHex : 0x0b0d12);
      slot.life = slot.maxLife;
      slot.mat.opacity = 0.42;
      slot.mesh.visible = true;
    }
    return true;
  }

  /**
   * Emit fading twin wingtip contrails while flying above cruising speed.
   * @param {{x:number,y:number,z:number}} pos
   * @param {number} yaw
   */
  emitWingContrail(pos, yaw = 0) {
    if (!pos || this._contrails.length === 0 || this._contrailCooldown > 0) return false;
    this._contrailCooldown = 0.075;
    const backX = -Math.sin(yaw) * 0.6;
    const backZ = -Math.cos(yaw) * 0.6;
    const wingX = Math.cos(yaw) * 4.4;
    const wingZ = -Math.sin(yaw) * 4.4;
    const y = (pos.y || 0) + 0.25;

    for (const sign of [-1, 1]) {
      const slot = this._contrails[this._contrailCursor];
      this._contrailCursor = (this._contrailCursor + 1) % this._contrails.length;
      slot.mesh.position.set(pos.x + backX + wingX * sign, y, pos.z + backZ + wingZ * sign);
      slot.mesh.rotation.y = yaw;
      slot.life = slot.maxLife;
      slot.mat.opacity = 0.34;
      slot.mesh.visible = true;
    }
    return true;
  }

  /**
   * Emit additive neon exhaust streaks behind dual tailpipes while boosting.
   * @param {{x:number,y?:number,z:number}} pos
   * @param {number} yaw
   */
  emitNitroFlame(pos, yaw = 0) {
    if (!pos || this._nitro.length === 0 || this._nitroCooldown > 0) return false;
    this._nitroCooldown = 0.04;
    const backX = -Math.sin(yaw) * 2.45;
    const backZ = -Math.cos(yaw) * 2.45;
    const pipeX = Math.cos(yaw) * 0.56;
    const pipeZ = -Math.sin(yaw) * 0.56;
    const y = (pos.y || 0) + 0.36;

    for (const sign of [-1, 1]) {
      const slot = this._nitro[this._nitroCursor];
      this._nitroCursor = (this._nitroCursor + 1) % this._nitro.length;
      slot.mesh.position.set(pos.x + backX + pipeX * sign, y, pos.z + backZ + pipeZ * sign);
      slot.mesh.rotation.y = yaw;
      slot.mesh.scale.set(1, 1, 1);
      slot.life = slot.maxLife;
      slot.mat.opacity = 0.72;
      slot.mesh.visible = true;
    }
    return true;
  }

  /**
   * Fade active skids, contrails, and nitro streaks.
   * @param {number} dt
   */
  update(dt) {
    const step = Math.min(Math.max(Number(dt) || 0, 0), 0.1);
    if (this._skidCooldown > 0) this._skidCooldown = Math.max(0, this._skidCooldown - step);
    if (this._contrailCooldown > 0) this._contrailCooldown = Math.max(0, this._contrailCooldown - step);
    if (this._nitroCooldown > 0) this._nitroCooldown = Math.max(0, this._nitroCooldown - step);

    for (const s of this._skids) {
      if (s.life <= 0) continue;
      s.life = Math.max(0, s.life - step);
      if (s.life <= 0) {
        s.mesh.visible = false;
        s.mat.opacity = 0;
      } else {
        s.mat.opacity = 0.42 * (s.life / s.maxLife);
      }
    }

    for (const c of this._contrails) {
      if (c.life <= 0) continue;
      c.life = Math.max(0, c.life - step);
      if (c.life <= 0) {
        c.mesh.visible = false;
        c.mat.opacity = 0;
      } else {
        c.mat.opacity = 0.34 * (c.life / c.maxLife);
      }
    }

    for (const n of this._nitro) {
      if (n.life <= 0) continue;
      n.life = Math.max(0, n.life - step);
      if (n.life <= 0) {
        n.mesh.visible = false;
        n.mat.opacity = 0;
      } else {
        const ratio = n.life / n.maxLife;
        n.mat.opacity = 0.72 * ratio;
        n.mesh.scale.set(0.65 + (1 - ratio) * 0.55, 1, 0.7 + ratio * 0.65);
      }
    }
  }

  getActiveCount() {
    let skids = 0;
    let contrails = 0;
    let nitro = 0;
    for (const s of this._skids) if (s.life > 0) skids += 1;
    for (const c of this._contrails) if (c.life > 0) contrails += 1;
    for (const n of this._nitro) if (n.life > 0) nitro += 1;
    return { skids, contrails, nitro };
  }

  dispose() {
    if (this.group) {
      if (this.scene) this.scene.remove(this.group);
      this.group = null;
    }
    for (const s of this._skids) s.mat.dispose();
    for (const c of this._contrails) c.mat.dispose();
    for (const n of this._nitro) n.mat.dispose();
    this._sharedSkidGeo?.dispose?.();
    this._sharedContrailGeo?.dispose?.();
    this._sharedNitroGeo?.dispose?.();
    this._sharedSkidGeo = null;
    this._sharedContrailGeo = null;
    this._sharedNitroGeo = null;
    this._skids = [];
    this._contrails = [];
    this._nitro = [];
  }
}
