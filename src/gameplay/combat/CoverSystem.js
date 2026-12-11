import * as THREE from 'three';

const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

/**
 * Contextual Cover & AI Suppression System.
 * Detects waist/head-high cover along buildings, crates/bins, and parked vehicles;
 * supports crouched cover, aiming peek, blind-fire spread penalties, and AI suppression.
 */
export class CoverSystem {
  constructor(opts = {}) {
    this.detectRange = opts.detectRange ?? 2.35;
    this.maxCoverRange = opts.maxCoverRange ?? 2.9;
    this.active = false;
    this.cover = null; // { kind, id, anchor, normal, tangent, heightClass, halfSpan, targetRef }
    this.peeking = false;
    this.blindFiring = false;
    this.blindFireTimer = 0;
  }

  /**
   * Scan nearby world AABBs, props, and vehicles to find the closest valid cover edge.
   */
  findNearestCover(pos, { worldBuilder = null, props = [], vehicles = [] } = {}) {
    if (!pos) return null;
    let best = null;
    let bestDist = this.detectRange;

    // 1. Buildings / barriers / planters
    if (worldBuilder && typeof worldBuilder.getBuildingCollision === 'function') {
      const boxes = worldBuilder.getBuildingCollision();
      for (let i = 0; i < boxes.length; i++) {
        const b = boxes[i];
        if (!b || b.isOpen || b.steppable) continue;
        const topY = b.topY ?? b.h ?? 3.5;
        if (topY < 0.72) continue;
        const hx = b.hx || 1;
        const hz = b.hz || 1;
        const dx = pos.x - b.x;
        const dz = pos.z - b.z;
        const clampedX = clamp(dx, -hx, hx);
        const clampedZ = clamp(dz, -hz, hz);
        const edgeX = b.x + clampedX;
        const edgeZ = b.z + clampedZ;
        const dist = Math.hypot(pos.x - edgeX, pos.z - edgeZ);
        if (dist > bestDist) continue;

        const penX = hx - Math.abs(dx);
        const penZ = hz - Math.abs(dz);
        let nx = 0;
        let nz = 0;
        let anchorX = edgeX;
        let anchorZ = edgeZ;
        let halfSpan = 1.5;

        if (penX < penZ) {
          nx = dx >= 0 ? 1 : -1;
          anchorX = b.x + nx * (hx + 0.52);
          anchorZ = clamp(pos.z, b.z - hz + 0.35, b.z + hz - 0.35);
          halfSpan = Math.max(0.4, hz - 0.3);
        } else {
          nz = dz >= 0 ? 1 : -1;
          anchorZ = b.z + nz * (hz + 0.52);
          anchorX = clamp(pos.x, b.x - hx + 0.35, b.x + hx - 0.35);
          halfSpan = Math.max(0.4, hx - 0.3);
        }

        bestDist = dist;
        best = {
          kind: 'wall',
          id: b.id || `wall_${i}`,
          anchor: new THREE.Vector3(anchorX, pos.y || 0, anchorZ),
          center: new THREE.Vector3(b.x, 0, b.z),
          normal: new THREE.Vector3(nx, 0, nz),
          tangent: new THREE.Vector3(-nz, 0, nx),
          heightClass: topY < 1.65 ? 'low' : 'high',
          halfSpan,
          hx,
          hz,
          targetRef: b,
        };
      }
    }

    // 2. Destructible street props (crates, bins)
    if (Array.isArray(props)) {
      for (let i = 0; i < props.length; i++) {
        const p = props[i];
        if (!p || p.destroyed || !p.pos) continue;
        const rad = Math.max(0.45, p.radius || 0.55);
        const dx = pos.x - p.pos.x;
        const dz = pos.z - p.pos.z;
        const distCenter = Math.hypot(dx, dz);
        const distEdge = Math.max(0, distCenter - rad);
        if (distEdge > bestDist || distCenter < 0.05) continue;

        const nx = dx / distCenter;
        const nz = dz / distCenter;
        bestDist = distEdge;
        best = {
          kind: 'prop',
          id: p.id || `prop_${i}`,
          anchor: new THREE.Vector3(p.pos.x + nx * (rad + 0.5), pos.y || 0, p.pos.z + nz * (rad + 0.5)),
          center: p.pos.clone(),
          normal: new THREE.Vector3(nx, 0, nz),
          tangent: new THREE.Vector3(-nz, 0, nx),
          heightClass: 'low',
          halfSpan: 0.75,
          hx: rad,
          hz: rad,
          targetRef: p,
        };
      }
    }

    // 3. Vehicles (parked or player car when on foot)
    if (Array.isArray(vehicles)) {
      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const vPos = v && (v.position || v.mesh?.position);
        if (!vPos || (v.visible === false)) continue;
        const dx = pos.x - vPos.x;
        const dz = pos.z - vPos.z;
        const distCenter = Math.hypot(dx, dz);
        const distEdge = Math.max(0, distCenter - 1.45);
        if (distEdge > bestDist || distCenter < 0.1) continue;

        const nx = dx / distCenter;
        const nz = dz / distCenter;
        bestDist = distEdge;
        best = {
          kind: 'vehicle',
          id: v.defId || `vehicle_${i}`,
          anchor: new THREE.Vector3(vPos.x + nx * 1.95, pos.y || 0, vPos.z + nz * 1.95),
          center: new THREE.Vector3(vPos.x, 0, vPos.z),
          normal: new THREE.Vector3(nx, 0, nz),
          tangent: new THREE.Vector3(-nz, 0, nx),
          heightClass: 'low',
          halfSpan: 1.5,
          hx: 1.45,
          hz: 1.45,
          targetRef: v,
        };
      }
    }

    return best;
  }

  enterCover(coverCandidate, playerPos = null) {
    if (!coverCandidate) return false;
    this.active = true;
    this.cover = {
      ...coverCandidate,
      anchor: coverCandidate.anchor.clone(),
      center: coverCandidate.center.clone(),
      normal: coverCandidate.normal.clone(),
      tangent: coverCandidate.tangent.clone(),
    };
    this.peeking = false;
    this.blindFiring = false;
    this.blindFireTimer = 0;
    if (playerPos) {
      playerPos.x = this.cover.anchor.x;
      playerPos.z = this.cover.anchor.z;
    }
    return true;
  }

  exitCover() {
    const wasActive = this.active;
    this.active = false;
    this.cover = null;
    this.peeking = false;
    this.blindFiring = false;
    this.blindFireTimer = 0;
    return wasActive;
  }

  setPeeking(peeking) {
    if (!this.active) {
      this.peeking = false;
      return false;
    }
    this.peeking = Boolean(peeking);
    if (this.peeking) {
      this.blindFiring = false;
    }
    return this.peeking;
  }

  notifyBlindFire(duration = 0.28) {
    if (!this.active || this.peeking) return false;
    this.blindFiring = true;
    this.blindFireTimer = Math.max(this.blindFireTimer, duration);
    return true;
  }

  /**
   * Maintain cover validity, decay blind-fire stance, and compute facing/peek state.
   */
  update(dt, playerPos, { inVehicle = false, inBoat = false, grounded = true, prone = false } = {}) {
    const safeDt = Math.max(0, dt || 0);
    if (this.blindFireTimer > 0) {
      this.blindFireTimer = Math.max(0, this.blindFireTimer - safeDt);
      if (this.blindFireTimer === 0) this.blindFiring = false;
    }

    if (!this.active || !this.cover) return { active: false, peeking: false, blindFiring: false };

    if (inVehicle || inBoat || !grounded || prone) {
      this.exitCover();
      return { active: false, exited: true };
    }

    if (this.cover.kind === 'prop' && this.cover.targetRef && this.cover.targetRef.destroyed) {
      this.exitCover();
      return { active: false, exited: true, reason: 'prop_destroyed' };
    }

    if (playerPos) {
      const dx = playerPos.x - this.cover.center.x;
      const dz = playerPos.z - this.cover.center.z;
      const maxDist = Math.max(this.cover.hx || 1.2, this.cover.hz || 1.2) + this.maxCoverRange;
      if (Math.hypot(dx, dz) > maxDist) {
        this.exitCover();
        return { active: false, exited: true, reason: 'moved_away' };
      }
    }

    return {
      active: true,
      peeking: this.peeking,
      blindFiring: this.blindFiring,
      heightClass: this.cover.heightClass,
    };
  }

  /**
   * Project world movement intent onto cover tangent when hugging cover,
   * or auto-exit if player pulls strongly away from the cover surface.
   */
  filterMovement(moveVec) {
    if (!this.active || !this.cover || !moveVec || moveVec.lengthSq() < 0.0001) return moveVec;
    const n = this.cover.normal;
    const t = this.cover.tangent;
    const awayDot = moveVec.x * n.x + moveVec.z * n.z;
    if (awayDot > 0.78) {
      this.exitCover();
      return moveVec;
    }
    const along = moveVec.x * t.x + moveVec.z * t.z;
    return new THREE.Vector3(t.x * along, 0, t.z * along);
  }

  /**
   * Incoming damage reduction when crouched in cover.
   */
  getDamageMultiplier() {
    if (!this.active) return 1.0;
    if (this.peeking) return 0.78;
    return 0.45;
  }

  /**
   * Compute muzzle/raycast origin offset when peeking vs blind-firing from cover.
   */
  getMuzzleOffset(aimYaw) {
    if (!this.active || !this.cover) return new THREE.Vector3(0, 1.32, 0);
    if (this.peeking) {
      const side = Math.cos(aimYaw) * 0.42;
      const forward = Math.sin(aimYaw) * 0.42;
      return new THREE.Vector3(side, this.cover.heightClass === 'low' ? 1.25 : 1.38, forward);
    }
    // Blind-fire reaches slightly over/around cover without exposing full torso
    return new THREE.Vector3(this.cover.normal.x * 0.25, 1.22, this.cover.normal.z * 0.25);
  }

  getHudLabel() {
    if (!this.active || !this.cover) return '';
    if (this.peeking) return 'COVER · PEEK';
    if (this.blindFiring) return 'COVER · BLIND FIRE';
    return 'COVER';
  }

  /**
   * Propagate suppressive fire around shot line/impact to nearby AI police units.
   */
  applySuppression({ origin, hitPoint, policeUnits = [], radius = 12, amount = 0.4 } = {}) {
    if (!Array.isArray(policeUnits) || policeUnits.length === 0 || !origin || !hitPoint) return 0;
    let suppressedCount = 0;
    const seg = new THREE.Vector3().subVectors(hitPoint, origin);
    const segLenSq = Math.max(0.001, seg.lengthSq());

    for (let i = 0; i < policeUnits.length; i++) {
      const u = policeUnits[i];
      if (!u || u.state === 'idle' || !u.mesh) continue;
      const p = u.mesh.position;
      const toUnit = new THREE.Vector3().subVectors(p, origin);
      const t = clamp(toUnit.dot(seg) / segLenSq, 0, 1);
      const closest = origin.clone().addScaledVector(seg, t);
      const dist = closest.distanceTo(p);
      if (dist <= radius) {
        const falloff = 1 - (dist / radius) * 0.65;
        const add = amount * falloff;
        u.suppression = clamp((u.suppression || 0) + add, 0, 1);
        u.suppressionTimer = Math.max(u.suppressionTimer || 0, 2.8);
        suppressedCount++;
      }
    }
    return suppressedCount;
  }
}
