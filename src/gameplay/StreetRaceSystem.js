import * as THREE from 'three';

/**
 * AI Rival Street Racing circuits with 3 moving 3D rival cars,
 * lap/position tracking, countdown-free rolling starts, and prize pools.
 */

export const STREET_RACE_CIRCUITS = Object.freeze([
  {
    id: 'race.strip',
    title: 'Ocean Strip Sprint',
    laps: 2,
    entryFee: 100,
    prizes: [950, 480, 220],
    color: 0xff4fa3,
    rivalBaseSpeed: 24.5,
    waypoints: [
      { x: -84, z: 42 },
      { x: -84, z: -42 },
      { x: -42, z: -42 },
      { x: -42, z: 42 },
    ],
  },
  {
    id: 'race.causeway',
    title: 'Causeway Express Loop',
    laps: 2,
    entryFee: 150,
    prizes: [1350, 680, 320],
    color: 0x00d8f0,
    rivalBaseSpeed: 27.5,
    waypoints: [
      { x: -104, z: 42 },
      { x: -104, z: -84 },
      { x: 0, z: -84 },
      { x: 0, z: 42 },
    ],
  },
  {
    id: 'race.downtown',
    title: 'Downtown Midnight GP',
    laps: 3,
    entryFee: 200,
    prizes: [1900, 950, 450],
    color: 0xfbbf24,
    rivalBaseSpeed: 29.0,
    waypoints: [
      { x: -42, z: 0 },
      { x: 42, z: 0 },
      { x: 42, z: -84 },
      { x: -42, z: -84 },
    ],
  },
]);

const RIVAL_COLORS = [0x00d8f0, 0xff4fa3, 0xfbbf24];
const RIVAL_NAMES = ['Vega', 'Sable', 'Rico'];

function buildFallbackRivalCar(colorHex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.72, 4.1),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.3, metalness: 0.5 }),
  );
  body.position.y = 0.65;
  const cab = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.52, 2.0),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.7 }),
  );
  cab.position.set(0, 1.2, -0.15);
  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(1.6, 0.14, 0.12),
    new THREE.MeshBasicMaterial({ color: 0xff3b30 }),
  );
  glow.position.set(0, 0.72, -2.06);
  g.add(body, cab, glow);
  return g;
}

export class StreetRaceSystem {
  constructor(scene = null, { vehicleMeshFactory = null } = {}) {
    this.scene = scene;
    this.vehicleMeshFactory = vehicleMeshFactory;
    this.activeRace = null;
    this._gateGroup = null;
    this._rivalsGroup = null;
    this._time = 0;
    this._initGate();
  }

  _initGate() {
    if (!this.scene) return;
    const g = new THREE.Group();
    g.name = 'street_race_gate';
    g.visible = false;
    const pillarGeo = new THREE.BoxGeometry(0.45, 4.8, 0.45);
    const barGeo = new THREE.BoxGeometry(10.6, 0.55, 0.55);
    const mat = new THREE.MeshStandardMaterial({
      color: 0xff4fa3,
      emissive: 0xff4fa3,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const lp = new THREE.Mesh(pillarGeo, mat);
    lp.position.set(-5.0, 2.4, 0);
    const rp = new THREE.Mesh(pillarGeo, mat);
    rp.position.set(5.0, 2.4, 0);
    const top = new THREE.Mesh(barGeo, mat);
    top.position.set(0, 4.9, 0);
    const startLights = [];
    const lightGeo = new THREE.SphereGeometry(0.32, 8, 8);
    const lightColors = [0xff3b30, 0xfbbf24, 0x4ade80];
    for (let i = 0; i < 3; i++) {
      const lm = new THREE.Mesh(
        lightGeo,
        new THREE.MeshBasicMaterial({ color: lightColors[i], transparent: true, opacity: 0.25 }),
      );
      lm.position.set((i - 1) * 1.4, 4.35, 0.36);
      g.add(lm);
      startLights.push(lm);
    }
    g.add(lp, rp, top);
    this.scene.add(g);
    this._gateGroup = g;
    this._gateMat = mat;
    this._startLights = startLights;
  }

  _clearRivals() {
    if (this._rivalsGroup) {
      if (this.scene) this.scene.remove(this._rivalsGroup);
      this._rivalsGroup.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
      this._rivalsGroup = null;
    }
  }

  isActive() {
    return this.activeRace !== null;
  }

  start(raceId) {
    const def = STREET_RACE_CIRCUITS.find((c) => c.id === raceId) || STREET_RACE_CIRCUITS[0];
    this._clearRivals();

    const wps = def.waypoints;
    const rivals = RIVAL_NAMES.map((name, i) => {
      const startPt = wps[0];
      const nextPt = wps[1];
      const yaw = Math.atan2(nextPt.x - startPt.x, nextPt.z - startPt.z);
      const laneOffset = (i - 1) * 2.4;
      const mesh = this.vehicleMeshFactory
        ? this.vehicleMeshFactory('vehicle.sport', RIVAL_COLORS[i])
        : buildFallbackRivalCar(RIVAL_COLORS[i]);
      mesh.position.set(startPt.x + Math.cos(yaw) * laneOffset, 0, startPt.z - Math.sin(yaw) * laneOffset);
      mesh.rotation.y = yaw;
      return {
        name,
        mesh,
        segIndex: 0,
        segT: 0.02 + i * 0.015,
        lap: 1,
        progress: 0.02 + i * 0.015,
        laneOffset,
        speed: def.rivalBaseSpeed + (i === 0 ? 1.8 : i === 1 ? 0.5 : -0.9),
      };
    });

    if (this.scene) {
      const rg = new THREE.Group();
      rg.name = 'street_race_rivals';
      for (const r of rivals) rg.add(r.mesh);
      this.scene.add(rg);
      this._rivalsGroup = rg;
    }

    this.activeRace = {
      id: def.id,
      title: def.title,
      color: def.color,
      laps: def.laps,
      prizes: [...def.prizes],
      waypoints: wps,
      playerWpIndex: 1,
      playerLap: 1,
      playerProgress: 0,
      position: 4,
      elapsed: 0,
      rivals,
      target: wps[1],
      countdownTimer: 1.8,
      launched: false,
    };

    this._syncGate();
    return this.activeRace;
  }

  _syncGate() {
    if (!this._gateGroup) return;
    if (!this.activeRace) {
      this._gateGroup.visible = false;
      return;
    }
    const { waypoints, playerWpIndex, target, color } = this.activeRace;
    const prev = waypoints[(playerWpIndex - 1 + waypoints.length) % waypoints.length];
    const yaw = Math.atan2(target.x - prev.x, target.z - prev.z);
    this._gateGroup.visible = true;
    this._gateGroup.position.set(target.x, 0, target.z);
    this._gateGroup.rotation.y = yaw;
    this._gateMat?.color?.setHex?.(color);
    this._gateMat?.emissive?.setHex?.(color);
  }

  cancel() {
    this._clearRivals();
    if (this._gateGroup) this._gateGroup.visible = false;
    const prev = this.activeRace;
    this.activeRace = null;
    return prev;
  }

  getWaypoint() {
    if (!this.activeRace) return null;
    return {
      id: this.activeRace.id,
      label: `Lap ${this.activeRace.playerLap}/${this.activeRace.laps} · P${this.activeRace.position}`,
      position: { x: this.activeRace.target.x, y: 2.0, z: this.activeRace.target.z },
      color: this.activeRace.color,
      kind: 'race',
    };
  }

  getHudState() {
    if (!this.activeRace) return null;
    return {
      id: this.activeRace.id,
      title: this.activeRace.title,
      objective: `POS ${this.activeRace.position}/4 · LAP ${this.activeRace.playerLap}/${this.activeRace.laps}`,
      timeLeft: Number(this.activeRace.elapsed.toFixed(1)),
      position: this.activeRace.target,
    };
  }

  update(dt, focusPos, { paused = false } = {}) {
    if (!this.activeRace) return null;
    if (paused) {
      if (this._gateGroup) this._gateGroup.visible = false;
      return null;
    }
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    this._time += safeDt;
    const race = this.activeRace;
    race.elapsed += safeDt;
    if (this._gateGroup) this._gateGroup.visible = true;

    const wps = race.waypoints;
    const n = wps.length;
    let justLaunched = false;

    if (race.countdownTimer > 0) {
      race.countdownTimer = Math.max(0, race.countdownTimer - safeDt);
      if (Array.isArray(this._startLights) && this._startLights.length === 3) {
        const phase = race.countdownTimer > 1.2 ? 0 : (race.countdownTimer > 0.6 ? 1 : 2);
        this._startLights.forEach((m, i) => {
          if (m?.material) m.material.opacity = i === phase ? 1.0 : 0.2;
        });
      }
      if (race.countdownTimer === 0 && !race.launched) {
        race.launched = true;
        justLaunched = true;
      }
    } else if (Array.isArray(this._startLights) && this._startLights.length === 3) {
      this._startLights.forEach((m, i) => {
        if (m?.material) m.material.opacity = i === 2 ? 0.85 : 0.12;
      });
    }

    // Move AI rival vehicles along closed circuit
    for (const rival of race.rivals) {
      const a = wps[rival.segIndex];
      const b = wps[(rival.segIndex + 1) % n];
      const segLen = Math.max(1, Math.hypot(b.x - a.x, b.z - a.z));
      const wobble = Math.sin(this._time * 0.9 + rival.laneOffset) * 1.4;
      rival.segT += ((rival.speed + wobble) * safeDt) / segLen;
      while (rival.segT >= 1) {
        rival.segT -= 1;
        rival.segIndex = (rival.segIndex + 1) % n;
        if (rival.segIndex === 0) rival.lap += 1;
      }
      const na = wps[rival.segIndex];
      const nb = wps[(rival.segIndex + 1) % n];
      const yaw = Math.atan2(nb.x - na.x, nb.z - na.z);
      const px = na.x + (nb.x - na.x) * rival.segT + Math.cos(yaw) * rival.laneOffset;
      const pz = na.z + (nb.z - na.z) * rival.segT - Math.sin(yaw) * rival.laneOffset;
      rival.mesh.position.set(px, 0, pz);
      rival.mesh.rotation.y = yaw;
      rival.progress = (rival.lap - 1) * n + rival.segIndex + rival.segT;
    }

    // Player checkpoint progression
    let gateHit = false;
    if (focusPos) {
      const dist = Math.hypot((focusPos.x || 0) - race.target.x, (focusPos.z || 0) - race.target.z);
      const prev = wps[(race.playerWpIndex - 1 + n) % n];
      const segLen = Math.max(1, Math.hypot(race.target.x - prev.x, race.target.z - prev.z));
      const segFrac = Math.max(0, Math.min(0.99, 1 - dist / segLen));
      const completedSegs = (race.playerLap - 1) * n + ((race.playerWpIndex - 1 + n) % n);
      race.playerProgress = completedSegs + segFrac;

      if (dist <= 9.5) {
        gateHit = true;
        if (race.playerWpIndex === 0) {
          if (race.playerLap >= race.laps) {
            const place = this._computePlayerPlace(race);
            const prize = race.prizes[place - 1] || 100;
            const finished = {
              id: race.id,
              title: race.title,
              place,
              reward: prize,
              elapsed: Number(race.elapsed.toFixed(2)),
              won: place === 1,
            };
            this.cancel();
            return { completed: finished };
          }
          race.playerLap += 1;
        }
        race.playerWpIndex = (race.playerWpIndex + 1) % n;
        race.target = wps[race.playerWpIndex];
        this._syncGate();
      }
    }

    race.position = this._computePlayerPlace(race);
    return (gateHit || justLaunched) ? { gateHit, justLaunched, lap: race.playerLap, laps: race.laps, position: race.position } : null;
  }

  _computePlayerPlace(race) {
    let ahead = 0;
    for (const r of race.rivals) {
      if (r.progress > race.playerProgress) ahead += 1;
    }
    return Math.min(4, Math.max(1, 1 + ahead));
  }

  dispose() {
    this._clearRivals();
    if (this._gateGroup) {
      if (this.scene) this.scene.remove(this._gateGroup);
      this._gateGroup.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
      this._gateGroup = null;
      this._gateMat = null;
    }
    this.activeRace = null;
  }
}
