import { CITY_LAYOUT } from '../world/RoadNetwork.js';

const ZOOM_LEVELS = [1.0, 1.5, 0.72];

export function computeSpeedTargetZoom(speedMs = 0, inVehicle = false) {
  if (!inVehicle) return 1.15;
  const spd = Math.max(0, Math.abs(Number(speedMs) || 0));
  if (spd <= 6) return 1.1;
  const t = Math.min(1, (spd - 6) / 32);
  return 1.1 - t * 0.4; // smoothly zooms from 1.10 down to 0.70 at high speed
}

export class Minimap {
  constructor(canvas, worldSize, roadGap) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.worldSize = worldSize;
    this.roadGap = roadGap;
    this.w = canvas.width;
    this.h = canvas.height;
    this.zoomIndex = 0;
    this.zoom = ZOOM_LEVELS[0];
    this._manualZoomScale = 1.0;
    this.baseScale = (this.w / this.worldSize) * 1.35;
    this.scale = this.baseScale * this.zoom;
    this.orientationMode = 'heading'; // 'heading' | 'north'
    this.zoomBadge = typeof document !== 'undefined' ? document.getElementById('minimap-zoom-badge') : null;
  }

  toggleOrientationMode() {
    return this.setOrientationMode(this.orientationMode === 'heading' ? 'north' : 'heading');
  }

  setOrientationMode(mode) {
    this.orientationMode = mode === 'north' ? 'north' : 'heading';
    if (typeof document !== 'undefined') {
      const btn = document.getElementById('btn-minimap-mode');
      if (btn) btn.textContent = this.orientationMode === 'north' ? 'N' : 'HDG';
    }
    return this.orientationMode;
  }

  cycleZoom() {
    this.zoomIndex = (this.zoomIndex + 1) % ZOOM_LEVELS.length;
    this._manualZoomScale = ZOOM_LEVELS[this.zoomIndex];
    this.zoom = this._manualZoomScale;
    this.scale = this.baseScale * this.zoom;
    if (this.zoomBadge) this.zoomBadge.textContent = `${this.zoom.toFixed(1)}×`;
    return this.zoom;
  }

  setZoom(zoom) {
    const z = Math.max(0.6, Math.min(2.2, Number(zoom) || 1.0));
    this._manualZoomScale = z;
    this.zoom = z;
    this.scale = this.baseScale * this.zoom;
    if (this.zoomBadge) this.zoomBadge.textContent = `${this.zoom.toFixed(1)}×`;
  }

  updateDynamicZoom(dt, speedMs = 0, inVehicle = false) {
    const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0.016));
    const target = Math.max(0.6, Math.min(2.0, computeSpeedTargetZoom(speedMs, inVehicle) * this._manualZoomScale));
    const alpha = 1 - Math.exp(-3.5 * safeDt);
    this.zoom += (target - this.zoom) * alpha;
    this.scale = this.baseScale * this.zoom;
    if (this.zoomBadge) {
      const label = `${this.zoom.toFixed(1)}×`;
      if (this.zoomBadge.textContent !== label) this.zoomBadge.textContent = label;
    }
    return this.zoom;
  }

  draw(buildingCollision, missionState, contactPos, checkpoints, policePos, policeActive, focusPos, focusYaw, _inVehicle, extra = {}) {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const cx = w * 0.5;
    const cy = h * 0.5;
    const s = this.scale;

    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.5 - 2, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#122635';
    ctx.fillRect(0, 0, w, h);

    // Rotate circular minimap around player focus in Heading-Up mode, or lock north up
    const px = focusPos?.x || 0;
    const pz = focusPos?.z || 0;
    const yaw = focusYaw || 0;
    const mapRot = this.orientationMode === 'north' ? 0 : yaw;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(mapRot);
    ctx.translate(-px * s, -pz * s);

    // Coastal bay water + bathymetric depth contour
    const waterX = CITY_LAYOUT.waterEdgeX * s;
    ctx.fillStyle = '#072a3d';
    ctx.fillRect(-350 * s, -350 * s, waterX + 350 * s, 700 * s);
    ctx.fillStyle = 'rgba(16,130,152,0.28)';
    ctx.fillRect(waterX - 24 * s, -350 * s, 24 * s, 700 * s);
    ctx.strokeStyle = 'rgba(94,234,212,0.32)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(waterX - 16 * s, -350 * s);
    ctx.lineTo(waterX - 16 * s, 350 * s);
    ctx.stroke();

    // Coral Keys shallow reef halos & sandbars
    for (const isl of CITY_LAYOUT.islands) {
      const ix = isl.x * s;
      const iz = isl.z * s;
      const irx = Math.max(2, isl.rx * s);
      const irz = Math.max(2, isl.rz * s);
      ctx.fillStyle = 'rgba(45,212,191,0.28)';
      ctx.beginPath();
      ctx.ellipse(ix, iz, irx * 1.48, irz * 1.48, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#c9b18e';
      ctx.beginPath();
      ctx.ellipse(ix, iz, irx, irz, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,245,220,0.55)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // Gator Mist Bayou marsh tint
    ctx.fillStyle = 'rgba(38,94,76,0.42)';
    ctx.fillRect(74 * s, 14 * s, 50 * s, 60 * s);

    // Sunfield Airstrip runway strip
    ctx.fillStyle = 'rgba(56,64,74,0.88)';
    ctx.fillRect(63 * s, 86 * s, 58 * s, 14 * s);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(66 * s, 93 * s);
    ctx.lineTo(118 * s, 93 * s);
    ctx.stroke();
    ctx.setLineDash([]);

    // Marina Crescent promenade edge
    ctx.fillStyle = '#9aa19c';
    ctx.fillRect(CITY_LAYOUT.coastX * s - 2, -260 * s, 4, 520 * s);

    // Boat launch slips
    ctx.fillStyle = '#5eead4';
    for (const lz of CITY_LAYOUT.boatLaunches) {
      ctx.fillRect(lz.x * s - 3, lz.z * s - 2, 6, 4);
    }

    // Grid roads consistent with RoadNetwork
    ctx.strokeStyle = 'rgba(214,220,217,.30)';
    ctx.lineWidth = Math.max(3, 5.5 * s);
    for (let i = -3; i <= 3; i++) {
      const r = i * this.roadGap * s;
      ctx.beginPath(); ctx.moveTo(-126 * s, r); ctx.lineTo(126 * s, r); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r, -126 * s); ctx.lineTo(r, 126 * s); ctx.stroke();
    }

    // Pedestrian cut-through alleys
    ctx.strokeStyle = 'rgba(255,189,145,.36)';
    ctx.lineWidth = Math.max(1.5, 2.2 * s);
    for (const a of CITY_LAYOUT.alleys) {
      const x1 = (a.axis === 'x' ? a.min : a.fixed) * s;
      const z1 = (a.axis === 'x' ? a.fixed : a.min) * s;
      const x2 = (a.axis === 'x' ? a.max : a.fixed) * s;
      const z2 = (a.axis === 'x' ? a.fixed : a.max) * s;
      ctx.beginPath(); ctx.moveTo(x1, z1); ctx.lineTo(x2, z2); ctx.stroke();
    }

    // Building blocks
    ctx.fillStyle = 'rgba(255,205,158,.32)';
    for (const b of buildingCollision) {
      if (b.vehicleOnly) continue;
      ctx.fillRect(b.x * s - b.hx * s, b.z * s - b.hz * s, Math.max(3, b.hx * 2 * s), Math.max(3, b.hz * 2 * s));
    }

    // Discoverable landmarks & interiors
    for (const ent of CITY_LAYOUT.interiors) {
      ctx.fillStyle = `#${ent.color.toString(16).padStart(6, '0')}`;
      ctx.fillRect(ent.pos[0] * s - 2.5, ent.pos[2] * s - 2.5, 5, 5);
    }
    if (Array.isArray(extra.discoverables)) {
      for (const loc of extra.discoverables) {
        ctx.fillStyle = loc.discovered ? '#4ade80' : 'rgba(255,255,255,.45)';
        ctx.beginPath();
        ctx.arc(loc.x * s, loc.z * s, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Nearby vehicles (traffic & parked player cars)
    if (Array.isArray(extra.vehicles)) {
      ctx.fillStyle = 'rgba(125,211,252,.85)';
      for (const v of extra.vehicles) {
        if (!v) continue;
        ctx.fillRect(v.x * s - 2, v.z * s - 2, 4, 4);
      }
    }

    // Nearby NPCs
    if (Array.isArray(extra.peds)) {
      ctx.fillStyle = 'rgba(255,255,255,.65)';
      for (const p of extra.peds) {
        if (!p) continue;
        ctx.beginPath();
        ctx.arc(p.x * s, p.z * s, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Custom GPS waypoint route from Full Map (prefers A* street polyline when provided)
    if (extra.gpsTarget) {
      const gx = extra.gpsTarget.x * s;
      const gz = extra.gpsTarget.z * s;
      ctx.strokeStyle = 'rgba(0,229,255,.32)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      if (Array.isArray(extra.gpsRoutePoints) && extra.gpsRoutePoints.length >= 2) {
        ctx.moveTo(extra.gpsRoutePoints[0].x * s, extra.gpsRoutePoints[0].z * s);
        for (let i = 1; i < extra.gpsRoutePoints.length; i++) {
          ctx.lineTo(extra.gpsRoutePoints[i].x * s, extra.gpsRoutePoints[i].z * s);
        }
      } else {
        ctx.moveTo(px * s, pz * s);
        ctx.lineTo(gx, pz * s);
        ctx.lineTo(gx, gz);
      }
      ctx.stroke();
      ctx.strokeStyle = 'rgba(94,234,212,.95)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(gx, gz, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Active mission checkpoint
    if (missionState.isActive()) {
      const idx = missionState.state?.index || 0;
      const target = (Array.isArray(checkpoints) ? checkpoints[idx] : null)
        || missionState.objectives?.[idx]?.position
        || missionState.state?.checkpoints?.[idx];
      if (target) {
        ctx.beginPath();
        ctx.arc(target.x * s, target.z * s, 5, 0, Math.PI * 2);
        ctx.fillStyle = '#b8a0ff';
        ctx.fill();
      }
    } else if (contactPos) {
      ctx.beginPath();
      ctx.arc(contactPos.x * s, contactPos.z * s, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#ffb78e';
      ctx.fill();
    }

    // City services (Pay 'n' Spray, Speed Radar Traps, Vault Heist, live Street Event)
    if (Array.isArray(extra.sprayBays)) {
      ctx.fillStyle = '#00d8f0';
      for (const b of extra.sprayBays) {
        if (!b) continue;
        ctx.fillRect(b.x * s - 3, b.z * s - 3, 6, 6);
      }
    }
    if (Array.isArray(extra.speedTraps)) {
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.5;
      for (const t of extra.speedTraps) {
        if (!t) continue;
        ctx.beginPath();
        ctx.arc(t.x * s, t.z * s, 2.8, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (extra.eventPos) {
      ctx.fillStyle = '#ffc857';
      ctx.beginPath();
      ctx.arc(extra.eventPos.x * s, extra.eventPos.z * s, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (extra.heistPos) {
      ctx.fillStyle = '#ff3fa4';
      ctx.beginPath();
      ctx.arc(extra.heistPos.x * s, extra.heistPos.z * s, 4.6, 0, Math.PI * 2);
      ctx.fill();
    }
    if (Array.isArray(extra.boostPads)) {
      ctx.fillStyle = '#00f0ff';
      for (const p of extra.boostPads) {
        if (!p) continue;
        ctx.fillRect(p.x * s - 2, p.z * s - 2, 4, 4);
      }
    }
    if (Array.isArray(extra.juiceKiosks)) {
      ctx.fillStyle = '#34d399';
      for (const k of extra.juiceKiosks) {
        if (!k) continue;
        ctx.beginPath();
        ctx.arc(k.x * s, k.z * s, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (Array.isArray(extra.airSeaStarts)) {
      ctx.fillStyle = '#2dd4bf';
      for (const a of extra.airSeaStarts) {
        if (!a) continue;
        ctx.beginPath();
        ctx.arc(a.x * s, a.z * s, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (Array.isArray(extra.carWashBays)) {
      ctx.fillStyle = '#38bdf8';
      for (const w of extra.carWashBays) {
        if (!w) continue;
        ctx.fillRect(w.x * s - 2.6, w.z * s - 2.6, 5.2, 5.2);
      }
    }
    if (extra.lighthousePos) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(extra.lighthousePos.x * s, extra.lighthousePos.z * s, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
    if (Array.isArray(extra.cassettes)) {
      ctx.fillStyle = '#ff4fa3';
      for (const c of extra.cassettes) {
        if (!c) continue;
        ctx.fillRect(c.x * s - 2, c.z * s - 1.5, 4, 3);
      }
    }
    if (extra.convoyPos) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(extra.convoyPos.x * s, extra.convoyPos.z * s, 4.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Police units
    if (Array.isArray(extra.policeUnits) && extra.policeUnits.length > 0) {
      ctx.fillStyle = '#60a5fa';
      for (const pu of extra.policeUnits) {
        ctx.fillRect(pu.x * s - 3, pu.z * s - 3, 6, 6);
      }
    } else if (policeActive && policePos) {
      ctx.fillStyle = '#78b8ff';
      ctx.fillRect(policePos.x * s - 3, policePos.z * s - 3, 6, 6);
    }

    ctx.restore();

    // Fixed north indicator rotated along minimap rim
    const northDist = w * 0.5 - 11;
    const nx = cx + Math.sin(mapRot) * northDist;
    const ny = cy - Math.cos(mapRot) * northDist;
    ctx.fillStyle = '#ffcba5';
    ctx.font = "700 9px 'DM Mono',monospace";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);

    // Directional rim pips for nearest ready payphone (teal diamond) & Empire vault (amber triangle)
    const drawRimPip = (positions, color, shape) => {
      if (!Array.isArray(positions) || positions.length === 0) return;
      let best = null;
      let bestD2 = Infinity;
      for (let i = 0; i < positions.length; i++) {
        const pt = positions[i];
        if (!pt) continue;
        const dx = pt.x - px;
        const dz = pt.z - pz;
        const d2 = dx * dx + dz * dz;
        if (d2 < bestD2) {
          bestD2 = d2;
          best = pt;
        }
      }
      if (!best) return;
      // Rotate world delta into screen space matching canvas rotation by mapRot
      const wx = (best.x - px) * s;
      const wz = (best.z - pz) * s;
      const cosY = Math.cos(mapRot);
      const sinY = Math.sin(mapRot);
      let rx = wx * cosY - wz * sinY;
      let ry = wx * sinY + wz * cosY;
      const dist = Math.hypot(rx, ry);
      const rimR = w * 0.5 - 10;
      if (dist > rimR) {
        rx = (rx / dist) * rimR;
        ry = (ry / dist) * rimR;
      }
      ctx.save();
      ctx.translate(cx + rx, cy + ry);
      ctx.fillStyle = color;
      ctx.beginPath();
      if (shape === 'diamond') {
        ctx.moveTo(0, -4.5);
        ctx.lineTo(4.5, 0);
        ctx.lineTo(0, 4.5);
        ctx.lineTo(-4.5, 0);
      } else {
        ctx.moveTo(0, -5);
        ctx.lineTo(4.5, 3.5);
        ctx.lineTo(-4.5, 3.5);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };
    drawRimPip(extra.payphonePositions, '#5eead4', 'diamond');
    drawRimPip(extra.vaultPositions, '#ffb347', 'triangle');
    if (Array.isArray(extra.turfAlerts) && extra.turfAlerts.length > 0) {
      const hasRaid = extra.turfAlerts.some((a) => a.kind === 'raid');
      drawRimPip(extra.turfAlerts, hasRaid ? '#ff5f8f' : '#f59e0b', 'diamond');
    }

    // Player arrow centered; rotates relative to north in North-Up mode
    ctx.save();
    ctx.translate(cx, cy);
    if (this.orientationMode === 'north') ctx.rotate(-yaw);
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 3);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fillStyle = '#fff1d7';
    ctx.shadowColor = '#ffbd91';
    ctx.shadowBlur = 8;
    ctx.fill();
    ctx.restore();

    // Subtle time-of-day rim border glow (warm peach by day/sunset, electric cyan at night)
    const dayF = typeof extra.dayFactor === 'number' ? Math.max(0, Math.min(1, extra.dayFactor)) : 0.5;
    const rimR = Math.round(0 + dayF * 255);
    const rimG = Math.round(229 - dayF * 40);
    const rimB = Math.round(255 - dayF * 110);
    ctx.strokeStyle = `rgba(${rimR},${rimG},${rimB},0.58)`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.5 - 2.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
  }
}
