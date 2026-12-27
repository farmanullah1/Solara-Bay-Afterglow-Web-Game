import * as THREE from 'three';

export const AIR_SEA_RACE_DEFS = [
  {
    id: 'air.sky-rings',
    title: 'Sunfield Sky Ring Race',
    kind: 'air',
    vehicleHint: 'Fly through 5 aerial neon rings above Sunfield & the Strip',
    reward: 1200,
    parTime: 48,
    color: 0x00d8f0,
    radius: 13,
    gates: [
      { x: 110, y: 14, z: 94 },
      { x: 105, y: 22, z: 35 },
      { x: 50, y: 28, z: -40 },
      { x: -40, y: 26, z: -70 },
      { x: -125, y: 20, z: 0 },
    ],
  },
  {
    id: 'sea.regatta',
    title: 'Coral Keys Boat Regatta',
    kind: 'sea',
    vehicleHint: 'Pilot a boat through 5 glowing buoy gates across Coral Keys',
    reward: 950,
    parTime: 42,
    color: 0x2dd4bf,
    radius: 12,
    gates: [
      { x: -155, y: 0.6, z: -28 },
      { x: -185, y: 0.6, z: -70 },
      { x: -215, y: 0.6, z: -10 },
      { x: -180, y: 0.6, z: 65 },
      { x: -145, y: 0.6, z: 25 },
    ],
  },
];

/**
 * Air & Sea Challenge Races:
 * - Sunfield Sky Ring Race (aerial glowing torus rings)
 * - Coral Keys Boat Regatta (bobbing illuminated buoy gates)
 * Reuses existing world plane/boat meshes; safe to run headless in Node tests.
 */
export class AirSeaRaceSystem {
  /**
   * @param {THREE.Scene|null} scene
   */
  constructor(scene = null) {
    this.scene = scene;
    this.activeRace = null;
    this.gateIndex = 0;
    this.elapsed = 0;
    this.animTime = 0;
    this.completedIds = new Set();
    this.group = scene ? new THREE.Group() : null;
    if (this.group) {
      this.group.name = 'air_sea_race_group';
      scene.add(this.group);
    }
    this.gateMeshes = [];
  }

  /** @returns {boolean} */
  isActive() {
    return this.activeRace !== null;
  }

  /**
   * Start an Air or Sea race by id.
   * @param {string} id
   * @returns {object|null}
   */
  start(id) {
    const def = AIR_SEA_RACE_DEFS.find((r) => r.id === id);
    if (!def) return null;
    this.cancel();
    this.activeRace = def;
    this.gateIndex = 0;
    this.elapsed = 0;
    this._buildGateMeshes(def);
    return def;
  }

  cancel() {
    this.activeRace = null;
    this.gateIndex = 0;
    this.elapsed = 0;
    this._clearGateMeshes();
  }

  /** @returns {object|null} */
  getWaypoint() {
    if (!this.activeRace) return null;
    const gate = this.activeRace.gates[this.gateIndex];
    if (!gate) return null;
    return {
      x: gate.x,
      y: gate.y,
      z: gate.z,
      label: `${this.activeRace.kind === 'air' ? 'RING' : 'BUOY'} ${this.gateIndex + 1}/${this.activeRace.gates.length}`,
      color: this.activeRace.kind === 'air' ? '#00d8f0' : '#2dd4bf',
    };
  }

  /** @returns {object|null} */
  getHudState() {
    if (!this.activeRace) return null;
    const total = this.activeRace.gates.length;
    const kindLabel = this.activeRace.kind === 'air' ? 'SKY RING' : 'REGATTA';
    return {
      title: `${kindLabel} · ${this.activeRace.title}`,
      objective: `Pass gate ${this.gateIndex + 1}/${total} · ${this.elapsed.toFixed(1)}s`,
      timer: `${Math.max(0, this.activeRace.parTime - this.elapsed).toFixed(0)}s`,
    };
  }

  /**
   * Advance active race and check gate proximity.
   * @param {number} dt
   * @param {{x:number,y?:number,z:number}|null} focusPos
   * @param {{paused?:boolean,reducedMotion?:boolean}} [opts]
   * @returns {{gateHit?:boolean,completed?:object}}
   */
  update(dt, focusPos, opts = {}) {
    if (!this.activeRace || opts.paused) return {};
    const step = Math.min(Math.max(dt || 0, 0), 0.1);
    this.elapsed += step;
    this.animTime += step;

    const reduced = Boolean(opts.reducedMotion);
    for (let i = 0; i < this.gateMeshes.length; i += 1) {
      const entry = this.gateMeshes[i];
      const isCurrent = i === this.gateIndex;
      const isDone = i < this.gateIndex;
      entry.mesh.visible = !isDone;
      if (isDone) continue;

      if (this.activeRace.kind === 'air') {
        entry.mesh.rotation.z += reduced ? 0 : step * (isCurrent ? 1.4 : 0.4);
        const s = isCurrent ? 1 + Math.sin(this.animTime * 5) * 0.06 : 0.85;
        entry.mesh.scale.setScalar(s);
      } else {
        entry.mesh.position.y = entry.baseY + (reduced ? 0 : Math.sin(this.animTime * 2.8 + i) * 0.35);
      }

      if (entry.ringMat) {
        entry.ringMat.opacity = isCurrent ? 0.9 : 0.34;
        entry.ringMat.emissiveIntensity = isCurrent ? 2.1 : 0.7;
      }
    }

    if (!focusPos) return {};
    const gate = this.activeRace.gates[this.gateIndex];
    if (!gate) return {};

    const dx = focusPos.x - gate.x;
    const dz = focusPos.z - gate.z;
    const dy = this.activeRace.kind === 'air' ? ((focusPos.y ?? gate.y) - gate.y) : 0;
    const dist = Math.hypot(dx, dy, dz);
    if (dist <= this.activeRace.radius) {
      this.gateIndex += 1;
      if (this.gateIndex >= this.activeRace.gates.length) {
        const finished = this.activeRace;
        const elapsed = this.elapsed;
        const speedBonus = elapsed <= finished.parTime
          ? Math.round((finished.parTime - elapsed) * 20)
          : 0;
        this.completedIds.add(finished.id);
        this.cancel();
        return {
          gateHit: true,
          completed: {
            id: finished.id,
            title: finished.title,
            kind: finished.kind,
            reward: finished.reward,
            speedBonus,
            totalPayout: finished.reward + speedBonus,
            elapsed,
          },
        };
      }
      return { gateHit: true };
    }

    return {};
  }

  /**
   * @param {object} def
   */
  _buildGateMeshes(def) {
    this._clearGateMeshes();
    if (!this.group) return;

    def.gates.forEach((gate, i) => {
      const holder = new THREE.Group();
      holder.position.set(gate.x, gate.y, gate.z);

      const next = def.gates[(i + 1) % def.gates.length];
      if (def.kind === 'air' && next) {
        holder.lookAt(next.x, next.y, next.z);
      }

      const ringMat = new THREE.MeshStandardMaterial({
        color: def.color,
        emissive: def.color,
        emissiveIntensity: i === 0 ? 2.1 : 0.7,
        roughness: 0.25,
        metalness: 0.35,
        transparent: true,
        opacity: i === 0 ? 0.9 : 0.34,
      });

      if (def.kind === 'air') {
        const torus = new THREE.Mesh(new THREE.TorusGeometry(6.8, 0.55, 10, 28), ringMat);
        holder.add(torus);
      } else {
        const buoyGeo = new THREE.CylinderGeometry(0.65, 1.0, 2.8, 10);
        const leftBuoy = new THREE.Mesh(buoyGeo, ringMat);
        leftBuoy.position.set(-5.8, 1.2, 0);
        const rightBuoy = new THREE.Mesh(buoyGeo, ringMat);
        rightBuoy.position.set(5.8, 1.2, 0);
        const waterRing = new THREE.Mesh(
          new THREE.RingGeometry(4.4, 5.8, 24),
          new THREE.MeshBasicMaterial({
            color: def.color,
            side: THREE.DoubleSide,
            transparent: true,
            opacity: i === 0 ? 0.55 : 0.22,
          })
        );
        waterRing.rotation.x = -Math.PI / 2;
        waterRing.position.y = 0.08;
        holder.add(leftBuoy, rightBuoy, waterRing);
      }

      this.group.add(holder);
      this.gateMeshes.push({ mesh: holder, ringMat, baseY: gate.y });
    });
  }

  _clearGateMeshes() {
    if (!this.group) {
      this.gateMeshes = [];
      return;
    }
    for (const child of [...this.group.children]) {
      child.traverse((node) => {
        if (node.geometry) node.geometry.dispose();
        if (node.material) {
          if (Array.isArray(node.material)) node.material.forEach((m) => m.dispose());
          else node.material.dispose();
        }
      });
      this.group.remove(child);
    }
    this.gateMeshes = [];
  }

  dispose() {
    this._clearGateMeshes();
    if (this.group && this.scene) {
      this.scene.remove(this.group);
    }
    this.group = null;
  }
}
