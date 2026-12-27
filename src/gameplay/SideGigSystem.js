import * as THREE from 'three';

/**
 * Classic Vice-style replayable side gigs:
 *   - Taxi Fare (passenger pickup -> drop-off chain with tip streaks)
 *   - Vigilante Intercept (escalating suspect takedown beacons)
 *   - Boat Smuggler Run (coastal speedboat buoy/drop chain)
 */

export const SIDE_GIG_DEFS = Object.freeze([
  {
    id: 'gig.taxi',
    title: 'Vice Taxi Fare',
    vehicleHint: 'car',
    color: 0xfacc15,
    baseReward: 340,
    timeSec: 55,
    radius: 6.5,
    heatGain: 0,
    stops: [
      { x: -12, z: 38, label: 'Marina Strand Pickup' },
      { x: 26, z: -32, label: 'Downtown Plaza' },
      { x: -64, z: -22, label: 'Boardwalk Hotel' },
      { x: 52, z: 46, label: 'Palmetto Heights' },
      { x: -18, z: -72, label: 'Old Lantern Arcade' },
    ],
  },
  {
    id: 'gig.vigilante',
    title: 'Vigilante Intercept',
    vehicleHint: 'car',
    color: 0x60a5fa,
    baseReward: 520,
    timeSec: 65,
    radius: 8.0,
    heatGain: 0.14,
    stops: [
      { x: 42, z: -48, label: 'Speeding Getaway' },
      { x: -48, z: -56, label: 'Harbor Fence' },
      { x: 64, z: 18, label: 'Highway Hijacker' },
      { x: -24, z: 74, label: 'Southside Enforcer' },
    ],
  },
  {
    id: 'gig.smuggler',
    title: 'Boat Smuggler Run',
    vehicleHint: 'boat',
    color: 0x2dd4bf,
    baseReward: 680,
    timeSec: 75,
    radius: 9.5,
    heatGain: 0.22,
    stops: [
      { x: -152, z: -24, label: 'Pier Buoy Drop' },
      { x: -188, z: -64, label: 'North Reef Cache' },
      { x: -206, z: 12, label: 'Pelican Sandbar' },
      { x: -162, z: 58, label: 'Coral Cove Return' },
    ],
  },
]);

export const SIDE_GIG_HUBS = Object.freeze([
  { id: 'gig.taxi', label: 'Taxi Stand', x: -12, z: 38, color: '#facc15' },
  { id: 'gig.vigilante', label: 'Vigilante Dispatch', x: 42, z: -48, color: '#60a5fa' },
  { id: 'gig.smuggler', label: 'Smuggler Dock', x: -152, z: -24, color: '#2dd4bf' },
]);

export class SideGigSystem {
  constructor(scene = null) {
    this.scene = scene;
    this.activeGig = null;
    this._marker = null;
    this._time = 0;
    this.streaks = { 'gig.taxi': 0, 'gig.vigilante': 0, 'gig.smuggler': 0 };
    this._initMarker();
  }

  _initMarker() {
    if (!this.scene) return;
    const g = new THREE.Group();
    g.name = 'side_gig_marker';
    g.visible = false;
    const ringGeo = new THREE.RingGeometry(2.6, 3.3, 24);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = 0.16;
    const colGeo = new THREE.CylinderGeometry(0.16, 0.9, 14, 10, 1, true);
    const colMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const col = new THREE.Mesh(colGeo, colMat);
    col.position.y = 7;
    g.add(ring, col);
    this.scene.add(g);
    this._marker = g;
    this._ringMat = ringMat;
    this._colMat = colMat;
    this._ringMesh = ring;
  }

  isActive() {
    return this.activeGig !== null;
  }

  start(gigId) {
    const def = SIDE_GIG_DEFS.find((d) => d.id === gigId);
    if (!def) return null;
    const streak = this.streaks[gigId] || 0;
    const stopIdx = streak % def.stops.length;
    const target = def.stops[stopIdx];
    const nextTarget = def.stops[(stopIdx + 1) % def.stops.length];
    this.activeGig = {
      id: def.id,
      title: def.title,
      vehicleHint: def.vehicleHint,
      color: def.color,
      baseReward: def.baseReward,
      radius: def.radius,
      heatGain: def.heatGain,
      phase: def.id === 'gig.taxi' ? 'pickup' : 'target',
      stepIndex: 0,
      totalSteps: def.id === 'gig.smuggler' ? 3 : 2,
      target: { x: target.x, y: 0, z: target.z, label: target.label },
      stops: def.stops,
      cursor: (stopIdx + 1) % def.stops.length,
      timeLeft: def.timeSec,
      maxTime: def.timeSec,
      nextLabel: nextTarget.label,
    };
    this._syncMarker();
    return this.activeGig;
  }

  _syncMarker() {
    if (!this._marker) return;
    if (!this.activeGig) {
      this._marker.visible = false;
      return;
    }
    this._marker.visible = true;
    this._marker.position.set(this.activeGig.target.x, 0, this.activeGig.target.z);
    this._ringMat?.color?.setHex?.(this.activeGig.color);
    this._colMat?.color?.setHex?.(this.activeGig.color);
  }

  cancel(reason = 'cancelled') {
    if (!this.activeGig) return null;
    const prev = this.activeGig;
    this.activeGig = null;
    if (this._marker) this._marker.visible = false;
    return { ...prev, reason };
  }

  getWaypoint() {
    if (!this.activeGig) return null;
    return {
      id: this.activeGig.id,
      label: `${this.activeGig.title} · ${this.activeGig.target.label}`,
      position: { x: this.activeGig.target.x, y: 1.8, z: this.activeGig.target.z },
      color: this.activeGig.color,
      kind: 'gig',
    };
  }

  getHudState() {
    if (!this.activeGig) return null;
    return {
      id: this.activeGig.id,
      title: this.activeGig.title,
      objective: `${this.activeGig.target.label} (${this.activeGig.stepIndex + 1}/${this.activeGig.totalSteps})`,
      timeLeft: Math.max(0, Math.ceil(this.activeGig.timeLeft)),
      position: this.activeGig.target,
    };
  }

  update(dt, focusPos, { paused = false, wantedLevel = 0, reducedMotion = false } = {}) {
    if (!this.activeGig) return null;
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    this._time += safeDt;

    if (paused) {
      if (this._marker) this._marker.visible = false;
      return null;
    }
    if (this._marker) {
      this._marker.visible = true;
      if (!reducedMotion && this._ringMesh) {
        const s = 1 + Math.sin(this._time * 4.2) * 0.12;
        this._ringMesh.scale.set(s, s, 1);
      }
    }

    this.activeGig.timeLeft -= safeDt;
    if (this.activeGig.timeLeft <= 0) {
      const failed = this.cancel('timeout');
      this.streaks[failed.id] = 0;
      return { failed };
    }

    if (focusPos) {
      const dist = Math.hypot((focusPos.x || 0) - this.activeGig.target.x, (focusPos.z || 0) - this.activeGig.target.z);
      if (dist <= this.activeGig.radius) {
        this.activeGig.stepIndex += 1;
        if (this.activeGig.stepIndex < this.activeGig.totalSteps) {
          const next = this.activeGig.stops[this.activeGig.cursor % this.activeGig.stops.length];
          this.activeGig.cursor = (this.activeGig.cursor + 1) % this.activeGig.stops.length;
          this.activeGig.target = { x: next.x, y: 0, z: next.z, label: next.label };
          this.activeGig.phase = this.activeGig.id === 'gig.taxi' ? 'dropoff' : 'target';
          this.activeGig.timeLeft = Math.min(this.activeGig.maxTime, this.activeGig.timeLeft + 24);
          this._syncMarker();
          return {
            stepAdvanced: true,
            step: this.activeGig.stepIndex + 1,
            totalSteps: this.activeGig.totalSteps,
            label: next.label,
            title: this.activeGig.title,
          };
        }

        const id = this.activeGig.id;
        const streak = (this.streaks[id] || 0) + 1;
        this.streaks[id] = streak;
        const streakMult = 1 + Math.min(0.6, (streak - 1) * 0.15);
        const heatMult = wantedLevel > 0 ? 1 + Math.min(0.5, wantedLevel * 0.1) : 1.0;
        const timeBonus = Math.round(Math.max(0, this.activeGig.timeLeft) * 4);
        const reward = Math.round(this.activeGig.baseReward * streakMult * heatMult) + timeBonus;
        const completed = {
          id,
          title: this.activeGig.title,
          reward,
          streak,
          heatGain: this.activeGig.heatGain,
          heatBonusApplied: wantedLevel > 0,
        };
        this.activeGig = null;
        if (this._marker) this._marker.visible = false;
        return { completed };
      }
    }
    return null;
  }

  dispose() {
    if (this._marker) {
      if (this.scene) this.scene.remove(this._marker);
      this._marker.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
      this._marker = null;
      this._ringMat = null;
      this._colMat = null;
      this._ringMesh = null;
    }
    this.activeGig = null;
  }
}
