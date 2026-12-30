import * as THREE from 'three';
import { eventBus } from '../app/EventBus.ts';

/**
 * Dynamic open-world street encounters with real 3D props, rival silhouettes,
 * multi-checkpoint sprint combos, and heat-scaled risk-reward payouts:
 *   1. Armored Courier Intercept (armored van + rival guard + heat escalation)
 *   2. Sunset Checkpoint Sprint (neon arch + 3-checkpoint combo chain)
 *   3. Stranded Driver Rescue (disabled sedan + blinking hazards + turf rep)
 *   4. Gator Mist Bayou Drop (bobbing raft crate + ambush guard)
 */
export const STREET_EVENT_DEFS = Object.freeze([
  {
    id: 'event.armored-courier',
    kind: 'courier',
    title: 'Armored Courier',
    prompt: 'Intercept the armored van before it clears the strip.',
    reward: 950,
    turfRep: 18,
    durationSec: 75,
    triggerRadius: 6.0,
    heatGain: 1,
    color: 0xffc857,
    positions: [
      { x: -72, y: 0, z: -28 },
      { x: 48, y: 0, z: -18 },
      { x: 64, y: 0, z: 14 },
    ],
  },
  {
    id: 'event.checkpoint-sprint',
    kind: 'sprint',
    title: 'Sunset Sprint',
    prompt: 'Hit all 3 neon arches for a combo speed bonus.',
    reward: 750,
    turfRep: 12,
    durationSec: 70,
    triggerRadius: 6.8,
    heatGain: 0,
    color: 0x00d8f0,
    positions: [
      { x: -84, y: 0, z: 22 },
      { x: -24, y: 0, z: -48 },
      { x: 34, y: 0, z: 42 },
    ],
    routeOffsets: [
      { x: 0, y: 0, z: 0 },
      { x: 26, y: 0, z: -18 },
      { x: 54, y: 0, z: -4 },
    ],
  },
  {
    id: 'event.stranded-driver',
    kind: 'rescue',
    title: 'Stranded Driver',
    prompt: 'Swing by the hazard sedan and lend a tow kit.',
    reward: 620,
    turfRep: 16,
    durationSec: 70,
    triggerRadius: 6.2,
    heatGain: 0,
    color: 0x34d399,
    positions: [
      { x: -46, y: 0, z: 48 },
      { x: 18, y: 0, z: -64 },
      { x: -12, y: 0, z: 28 },
    ],
  },
  {
    id: 'event.bayou-drop',
    kind: 'drop',
    title: 'Bayou Smuggle Drop',
    prompt: 'Snatch the smuggler raft crate out of Gator Mist Bayou.',
    reward: 1150,
    turfRep: 24,
    durationSec: 85,
    triggerRadius: 6.8,
    heatGain: 2,
    color: 0xf472b6,
    positions: [
      { x: 88, y: 0, z: 38 },
      { x: 102, y: 0, z: 50 },
      { x: 96, y: 0, z: 28 },
    ],
  },
  {
    id: 'event.rival-crew-ambush',
    kind: 'rival-crew',
    title: 'Neon Viper Crew',
    prompt: 'Break up the rival Viper muscle meet and claim their stash.',
    reward: 1400,
    turfRep: 28,
    durationSec: 80,
    triggerRadius: 6.8,
    heatGain: 2,
    color: 0xff4fa3,
    positions: [
      { x: -34, y: 0, z: -64 },
      { x: 56, y: 0, z: -32 },
      { x: -94, y: 0, z: 12 },
    ],
  },
]);

function buildEventPropMesh(kind, colorHex) {
  const prop = new THREE.Group();
  prop.name = `event_prop_${kind}`;

  if (kind === 'courier') {
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x2a3444, roughness: 0.45, metalness: 0.55 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.35, roughness: 0.35 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.9, 5.1), bodyMat);
    hull.position.y = 1.15;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.25, 4.9), stripeMat);
    stripe.position.y = 1.1;
    // Rival guard silhouette beside the van
    const guard = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.24, 0.9, 3, 6),
      new THREE.MeshStandardMaterial({ color: 0x9f1239, roughness: 0.7 }),
    );
    guard.position.set(1.9, 0.95, 0.6);
    prop.add(hull, stripe, guard);
  } else if (kind === 'sprint') {
    const archMat = new THREE.MeshStandardMaterial({
      color: colorHex,
      emissive: colorHex,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    });
    const postGeo = new THREE.BoxGeometry(0.32, 4.5, 0.32);
    const l = new THREE.Mesh(postGeo, archMat);
    l.position.set(-3.1, 2.25, 0);
    const r = new THREE.Mesh(postGeo, archMat);
    r.position.set(3.1, 2.25, 0);
    const top = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.38, 0.38), archMat);
    top.position.set(0, 4.5, 0);
    prop.add(l, r, top);
  } else if (kind === 'rescue') {
    const carMat = new THREE.MeshStandardMaterial({ color: 0xc26d4a, roughness: 0.55, metalness: 0.2 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.65, 3.9), carMat);
    body.position.y = 0.55;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.56, 1.8), new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3 }));
    cab.position.set(0, 1.12, -0.2);
    const hazardMat = new THREE.MeshBasicMaterial({ color: 0xffb347 });
    const hz = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.16, 0.28), hazardMat);
    hz.name = 'event_hazard_lights';
    hz.position.set(0, 0.65, 1.9);
    prop.add(body, cab, hz);
  } else if (kind === 'rival-crew') {
    const sedan = new THREE.Mesh(
      new THREE.BoxGeometry(2.0, 0.72, 4.4),
      new THREE.MeshStandardMaterial({ color: 0x1e1b2e, roughness: 0.35, metalness: 0.65 }),
    );
    sedan.position.y = 0.56;
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(1.58, 0.54, 1.9),
      new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.38, roughness: 0.25 }),
    );
    roof.position.set(0, 1.16, -0.15);
    const guardMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.6 });
    const g1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.92, 3, 6), guardMat);
    g1.position.set(-1.8, 0.96, 0.8);
    const g2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.92, 3, 6), guardMat);
    g2.position.set(1.8, 0.96, -0.7);
    prop.add(sedan, roof, g1, g2);
  } else {
    // Bayou raft + smuggle crate + ambush lookout
    const raft = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.35, 3.8),
      new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.9 }),
    );
    raft.position.y = 0.2;
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.85, 1.1),
      new THREE.MeshStandardMaterial({ color: colorHex, emissive: colorHex, emissiveIntensity: 0.7, roughness: 0.35 }),
    );
    crate.position.set(0, 0.8, 0);
    const guard = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.22, 0.85, 3, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b4d3e, roughness: 0.85 }),
    );
    guard.position.set(-1.1, 0.95, 0.9);
    prop.add(raft, crate, guard);
  }
  return prop;
}

export class StreetEventSystem {
  constructor(scene = null, options = {}) {
    this.scene = scene;
    this.cooldownMinSec = Number(options.cooldownMinSec ?? 22);
    this.cooldownMaxSec = Number(options.cooldownMaxSec ?? 40);
    this.activeEvent = null;
    this._cooldown = Number(options.initialCooldownSec ?? 16);
    this._eventCursor = 0;
    this._completedCount = 0;
    this._markerGroup = null;
    this._pulseRing = null;
    this._beaconColumn = null;
    this._crateMesh = null;
    this._propGroup = null;
    this._time = 0;
    this._initMarker();
  }

  _initMarker() {
    if (!this.scene) return;
    const g = new THREE.Group();
    g.name = 'street_event_marker';
    g.visible = false;

    const ringGeo = new THREE.RingGeometry(2.6, 3.25, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this._pulseRing = new THREE.Mesh(ringGeo, ringMat);
    this._pulseRing.position.y = 0.14;

    const colGeo = new THREE.CylinderGeometry(0.18, 0.95, 16, 12, 1, true);
    const colMat = new THREE.MeshBasicMaterial({
      color: 0xffc857,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this._beaconColumn = new THREE.Mesh(colGeo, colMat);
    this._beaconColumn.position.y = 8.0;

    const crateGeo = new THREE.OctahedronGeometry(0.65, 0);
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0xffc857,
      emissive: 0xff9f1c,
      emissiveIntensity: 0.9,
      roughness: 0.28,
      metalness: 0.55,
    });
    this._crateMesh = new THREE.Mesh(crateGeo, crateMat);
    this._crateMesh.position.y = 2.65;

    g.add(this._pulseRing, this._beaconColumn, this._crateMesh);
    this.scene.add(g);
    this._markerGroup = g;
  }

  _clearPropGroup() {
    if (this._propGroup && this._markerGroup) {
      this._markerGroup.remove(this._propGroup);
      this._propGroup.traverse((c) => {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
    }
    this._propGroup = null;
  }

  getActiveEvent() {
    return this.activeEvent;
  }

  getCompletedCount() {
    return this._completedCount;
  }

  getWaypoint() {
    if (!this.activeEvent) return null;
    const label = this.activeEvent.totalStages > 1
      ? `${this.activeEvent.title} ${this.activeEvent.stageIndex + 1}/${this.activeEvent.totalStages}`
      : this.activeEvent.title;
    return {
      id: this.activeEvent.id,
      label,
      position: this.activeEvent.position,
      color: this.activeEvent.color,
      kind: 'event',
    };
  }

  spawnEvent(defOrId = null, customPos = null) {
    let def = null;
    if (typeof defOrId === 'string') {
      def = STREET_EVENT_DEFS.find((d) => d.id === defOrId) || STREET_EVENT_DEFS[0];
    } else if (defOrId && typeof defOrId === 'object' && defOrId.id) {
      def = defOrId;
    } else {
      def = STREET_EVENT_DEFS[this._eventCursor % STREET_EVENT_DEFS.length];
      this._eventCursor += 1;
    }
    const posList = def.positions || [{ x: 0, y: 0, z: 0 }];
    const picked = customPos || posList[this._eventCursor % posList.length];
    const basePos = { x: Number(picked.x) || 0, y: Number(picked.y) || 0, z: Number(picked.z) || 0 };
    const stages = Array.isArray(def.routeOffsets) && !customPos
      ? def.routeOffsets.map((o) => ({ x: basePos.x + o.x, y: basePos.y + (o.y || 0), z: basePos.z + o.z }))
      : [basePos];

    this.activeEvent = {
      id: def.id,
      kind: def.kind,
      title: def.title,
      prompt: def.prompt,
      reward: def.reward,
      turfRep: def.turfRep || 10,
      heatGain: def.heatGain || 0,
      color: def.color || 0xffc857,
      triggerRadius: def.triggerRadius || 6.0,
      stages,
      stageIndex: 0,
      totalStages: stages.length,
      position: stages[0],
      timeLeft: def.durationSec || 70,
      maxTime: def.durationSec || 70,
    };

    if (this._markerGroup) {
      this._clearPropGroup();
      this._propGroup = buildEventPropMesh(def.kind, this.activeEvent.color);
      this._markerGroup.add(this._propGroup);
      this._markerGroup.position.set(basePos.x, basePos.y, basePos.z);
      this._markerGroup.visible = true;
      this._pulseRing?.material?.color?.setHex?.(this.activeEvent.color);
      this._beaconColumn?.material?.color?.setHex?.(this.activeEvent.color);
      if (this._crateMesh?.material) {
        this._crateMesh.material.color.setHex(this.activeEvent.color);
        this._crateMesh.material.emissive.setHex(this.activeEvent.color);
      }
    }

    eventBus.emit('streetEvent:started', {
      eventId: this.activeEvent.id,
      title: this.activeEvent.title,
      reward: this.activeEvent.reward,
    });
    return this.activeEvent;
  }

  clearEvent(reason = 'expired') {
    if (!this.activeEvent) return null;
    const prev = this.activeEvent;
    this.activeEvent = null;
    this._clearPropGroup();
    if (this._markerGroup) this._markerGroup.visible = false;
    this._cooldown = this.cooldownMinSec + Math.random() * Math.max(1, this.cooldownMaxSec - this.cooldownMinSec);
    if (reason !== 'completed') {
      eventBus.emit('streetEvent:expired', {
        eventId: prev.id,
        reason,
      });
    }
    return prev;
  }

  update(dt, focusPos, { paused = false, inMission = false, inInterior = false, reducedMotion = false, wantedLevel = 0 } = {}) {
    const safeDt = Math.min(0.1, Math.max(0, Number(dt) || 0));
    this._time += safeDt;

    if (paused || inMission || inInterior) {
      if (this._markerGroup) this._markerGroup.visible = false;
      return null;
    }

    if (!this.activeEvent) {
      this._cooldown -= safeDt;
      if (this._cooldown <= 0 && focusPos) {
        this.spawnEvent();
      }
      return null;
    }

    this.activeEvent.timeLeft -= safeDt;
    if (this.activeEvent.timeLeft <= 0) {
      this.clearEvent('timeout');
      return null;
    }

    if (this._markerGroup) {
      this._markerGroup.visible = true;
      if (!reducedMotion) {
        const pulse = 1 + Math.sin(this._time * 3.8) * 0.16;
        this._pulseRing?.scale?.set(pulse, 1, pulse);
        if (this._crateMesh) {
          this._crateMesh.position.y = 2.65 + Math.sin(this._time * 2.6) * 0.25;
          this._crateMesh.rotation.y += safeDt * 1.8;
        }
        if (this._propGroup && this.activeEvent.kind === 'drop') {
          this._propGroup.position.y = Math.sin(this._time * 2.2) * 0.18;
        }
        const hz = this._propGroup?.getObjectByName?.('event_hazard_lights');
        if (hz) hz.visible = Math.floor(this._time * 4) % 2 === 0;
      }
    }

    if (focusPos) {
      const dx = (focusPos.x || 0) - this.activeEvent.position.x;
      const dz = (focusPos.z || 0) - this.activeEvent.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist <= this.activeEvent.triggerRadius) {
        if (this.activeEvent.stageIndex + 1 < this.activeEvent.totalStages) {
          this.activeEvent.stageIndex += 1;
          const nextPos = this.activeEvent.stages[this.activeEvent.stageIndex];
          this.activeEvent.position = nextPos;
          this.activeEvent.timeLeft = Math.min(this.activeEvent.maxTime, this.activeEvent.timeLeft + 18);
          if (this._markerGroup) {
            this._markerGroup.position.set(nextPos.x, nextPos.y, nextPos.z);
          }
          return {
            stageAdvanced: true,
            stage: this.activeEvent.stageIndex + 1,
            totalStages: this.activeEvent.totalStages,
            title: this.activeEvent.title,
          };
        }

        const heatMult = wantedLevel > 0 ? 1 + Math.min(0.75, wantedLevel * 0.15) : 1.0;
        const comboMult = this.activeEvent.totalStages > 1 ? 1.25 : 1.0;
        const finalReward = Math.round(this.activeEvent.reward * heatMult * comboMult);
        const completed = {
          ...this.activeEvent,
          reward: finalReward,
          heatBonusApplied: wantedLevel > 0,
        };
        this._completedCount += 1;
        this.clearEvent('completed');
        eventBus.emit('streetEvent:completed', {
          eventId: completed.id,
          title: completed.title,
          reward: completed.reward,
          turfRep: completed.turfRep,
        });
        return { completed };
      }
    }
    return null;
  }

  dispose() {
    this._clearPropGroup();
    if (this._markerGroup) {
      if (this.scene) this.scene.remove(this._markerGroup);
      this._markerGroup.traverse((child) => {
        if (child.geometry) child.geometry.dispose();
        if (child.material) child.material.dispose();
      });
      this._markerGroup = null;
      this._pulseRing = null;
      this._beaconColumn = null;
      this._crateMesh = null;
    }
    this.activeEvent = null;
  }
}
