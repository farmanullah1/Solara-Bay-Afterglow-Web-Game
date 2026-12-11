import * as THREE from 'three';

/**
 * Development-only AI debug overlay & 3D perception/path gizmo renderer.
 * Imported dynamically inside `if (import.meta.env.DEV)` so production builds
 * exclude it completely.
 */
export class AIDebugOverlay {
  constructor(scene = null) {
    this.scene = scene;
    this.visible = false;
    this.el = null;
    this.group = null;
    this._coneLines = null;
    this._pathLines = null;
    this._searchRing = null;
    this._lkpMarker = null;

    if (typeof document !== 'undefined' && document.body) {
      const el = document.createElement('div');
      el.id = 'ai-debug-overlay';
      el.style.cssText = [
        'position:fixed',
        'top:72px',
        'right:225px',
        'z-index:1200',
        'padding:10px 12px',
        'background:rgba(10,16,28,0.86)',
        'border:1px solid rgba(183,160,255,0.45)',
        'border-radius:8px',
        'color:#efe8ff',
        'font:11px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace',
        'pointer-events:none',
        'white-space:pre',
        'display:none',
      ].join(';');
      document.body.appendChild(el);
      this.el = el;
    }

    if (this.scene) {
      this._init3DGizmos();
    }
  }

  _init3DGizmos() {
    this.group = new THREE.Group();
    this.group.visible = false;

    const coneGeo = new THREE.BufferGeometry();
    coneGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(256 * 3), 3));
    coneGeo.setDrawRange(0, 0);
    this._coneLines = new THREE.LineSegments(
      coneGeo,
      new THREE.LineBasicMaterial({ color: 0x5eead4, transparent: true, opacity: 0.78 }),
    );
    this._coneLines.frustumCulled = false;

    const pathGeo = new THREE.BufferGeometry();
    pathGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(256 * 3), 3));
    pathGeo.setDrawRange(0, 0);
    this._pathLines = new THREE.LineSegments(
      pathGeo,
      new THREE.LineBasicMaterial({ color: 0xffbd91, transparent: true, opacity: 0.85 }),
    );
    this._pathLines.frustumCulled = false;

    const ringPts = [];
    for (let i = 0; i < 36; i++) {
      const a0 = (i / 36) * Math.PI * 2;
      const a1 = ((i + 1) / 36) * Math.PI * 2;
      ringPts.push(Math.cos(a0), 0.18, Math.sin(a0), Math.cos(a1), 0.18, Math.sin(a1));
    }
    const ringGeo = new THREE.BufferGeometry();
    ringGeo.setAttribute('position', new THREE.Float32BufferAttribute(ringPts, 3));
    this._searchRing = new THREE.LineSegments(
      ringGeo,
      new THREE.LineBasicMaterial({ color: 0xff6b6b, transparent: true, opacity: 0.75 }),
    );
    this._searchRing.visible = false;

    this._lkpMarker = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.6, 0),
      new THREE.MeshBasicMaterial({ color: 0xff6b6b, wireframe: true }),
    );
    this._lkpMarker.visible = false;

    this.group.add(this._coneLines, this._pathLines, this._searchRing, this._lkpMarker);
    this.scene.add(this.group);
  }

  toggle() {
    this.setVisible(!this.visible);
    return this.visible;
  }

  setVisible(vis) {
    this.visible = Boolean(vis);
    if (this.el) this.el.style.display = this.visible ? 'block' : 'none';
    if (this.group) this.group.visible = this.visible;
  }

  formatSnapshot({ wanted, police, pedestrianAI, trafficAI }) {
    const ped = pedestrianAI ? pedestrianAI.getDebugSummary() : null;
    const traf = trafficAI ? trafficAI.getDebugSummary() : null;
    const units = police ? police.getDebugUnits() : [];
    const activeUnits = units.filter((u) => u.state !== 'idle');
    const tier = police?.lastTierInfo?.tier || 'full';
    const lkp = wanted?.lastKnownPos
      ? `(${wanted.lastKnownPos.x.toFixed(0)}, ${wanted.lastKnownPos.z.toFixed(0)}) r=${Math.round(wanted.searchRadius || 0)}m`
      : 'NONE';

    const witnessCount = wanted?.evidenceReports?.length || 0;
    const lines = [
      `AI DEBUG [F5]`,
      `HEAT  : ${wanted ? `${wanted.level}★ [${String(wanted.status).toUpperCase()}]` : '0★'} | LOS=${wanted?.hasPoliceLOS ? 'YES' : 'NO'} | HIDE=${wanted?.isHiding ? 'YES' : 'NO'} | WIT=${witnessCount}`,
      `REASON: ${wanted?.lastHeatReason || 'CLEAR'}`,
      `LKP   : ${lkp}`,
      `POLICE: ${activeUnits.length}/${units.length} active (tier=${tier}, roadblocks=${police?.roadblockUnits || 0})`,
    ];

    for (const u of activeUnits.slice(0, 6)) {
      lines.push(`  - ${u.id}: ${u.state.toUpperCase()} (${u.aiState}) LOS=${u.hasLOS ? '1' : '0'} sup=${u.suppression ?? 0}`);
    }

    if (ped) {
      const c = ped.counts;
      lines.push(`PEDS  : idle=${c.idle} pat=${c.patrol} inv=${c.investigate} flee=${c.flee} chase=${c.chase || 0} crit=${c.critical}`);
      lines.push(`PEDLOD: near=${ped.lod.near} mid=${ped.lod.mid} far=${ped.lod.far} skip=${ped.lod.skippedUpdates}`);
    }
    if (traf) {
      const tc = traf.counts;
      lines.push(`TRAFF : pat=${tc.patrol} idle=${tc.idle} recov=${traf.metrics.recoveries} honks=${traf.metrics.honks}`);
    }
    return lines.join('\n');
  }

  _update3DGizmos({ wanted, police, pedestrianAI, trafficAI }) {
    if (!this.group || !this._coneLines || !this._pathLines) return;

    const coneArr = this._coneLines.geometry.attributes.position.array;
    const pathArr = this._pathLines.geometry.attributes.position.array;
    let coneVerts = 0;
    let pathVerts = 0;

    const pushSeg = (arr, idx, maxVerts, x1, y1, z1, x2, y2, z2) => {
      if (idx + 2 > maxVerts) return idx;
      const o = idx * 3;
      arr[o] = x1; arr[o + 1] = y1; arr[o + 2] = z1;
      arr[o + 3] = x2; arr[o + 4] = y2; arr[o + 5] = z2;
      return idx + 2;
    };

    const addCone = (pos, yaw, fovDeg, range) => {
      const half = ((fovDeg * 0.5) * Math.PI) / 180;
      const lx = pos.x + Math.sin(yaw - half) * range;
      const lz = pos.z + Math.cos(yaw - half) * range;
      const rx = pos.x + Math.sin(yaw + half) * range;
      const rz = pos.z + Math.cos(yaw + half) * range;
      const mx = pos.x + Math.sin(yaw) * range;
      const mz = pos.z + Math.cos(yaw) * range;
      const y = 0.65;
      coneVerts = pushSeg(coneArr, coneVerts, 256, pos.x, y, pos.z, lx, y, lz);
      coneVerts = pushSeg(coneArr, coneVerts, 256, pos.x, y, pos.z, rx, y, rz);
      coneVerts = pushSeg(coneArr, coneVerts, 256, lx, y, lz, mx, y, mz);
      coneVerts = pushSeg(coneArr, coneVerts, 256, mx, y, mz, rx, y, rz);
    };

    if (police) {
      const units = police.getDebugUnits();
      for (const u of units) {
        if (u.state === 'idle') continue;
        addCone(u.position, u.yaw, u.fovDeg, Math.min(28, u.viewRange));
        if (u.targetPos) {
          pathVerts = pushSeg(pathArr, pathVerts, 256, u.position.x, 0.85, u.position.z, u.targetPos.x, 0.85, u.targetPos.z);
        }
      }
    }

    if (pedestrianAI) {
      const npcs = pedestrianAI.getNPCs();
      let drawn = 0;
      for (let i = 0; i < npcs.length && drawn < 10; i++) {
        const n = npcs[i];
        if (n.dead || n.lodTier !== 'near') continue;
        addCone(n.position, n.direction, 95, 7.5);
        if (n.targetPos) {
          pathVerts = pushSeg(pathArr, pathVerts, 256, n.position.x, 0.55, n.position.z, n.targetPos.x, 0.55, n.targetPos.z);
        }
        drawn++;
      }
    }

    if (trafficAI) {
      const cars = trafficAI.getCars();
      for (let i = 0; i < Math.min(8, cars.length); i++) {
        const c = cars[i];
        if (c.hijacked || !c.targetPos) continue;
        pathVerts = pushSeg(pathArr, pathVerts, 256, c.position.x, 0.7, c.position.z, c.targetPos.x, 0.7, c.targetPos.z);
      }
    }

    this._coneLines.geometry.attributes.position.needsUpdate = true;
    this._coneLines.geometry.setDrawRange(0, coneVerts);
    this._pathLines.geometry.attributes.position.needsUpdate = true;
    this._pathLines.geometry.setDrawRange(0, pathVerts);

    if (wanted && wanted.lastKnownPos && wanted.level > 0) {
      this._lkpMarker.visible = true;
      this._lkpMarker.position.set(wanted.lastKnownPos.x, 1.4, wanted.lastKnownPos.z);
      this._lkpMarker.rotation.y += 0.04;
      this._searchRing.visible = true;
      this._searchRing.position.set(wanted.lastKnownPos.x, 0.05, wanted.lastKnownPos.z);
      const r = Math.max(8, wanted.searchRadius || 40);
      this._searchRing.scale.set(r, 1, r);
    } else {
      this._lkpMarker.visible = false;
      this._searchRing.visible = false;
    }
  }

  update(state) {
    if (!this.visible) return;
    if (this.el) this.el.textContent = this.formatSnapshot(state);
    this._update3DGizmos(state);
  }

  dispose() {
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
    if (this.group) {
      this.group.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) obj.material.dispose();
      });
      if (this.group.parent) this.group.parent.remove(this.group);
      this.group = null;
    }
  }
}
