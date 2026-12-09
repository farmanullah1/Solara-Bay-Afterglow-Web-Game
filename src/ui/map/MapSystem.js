import { CITY_LAYOUT } from '../../world/RoadNetwork.js';

const MAP_WORLD_SIZE = 320;
const MAP_HALF = CITY_LAYOUT.halfSize;

export class MapSystem {
  constructor(canvasEl, gameApp) {
    this.canvas = canvasEl;
    this.screen = canvasEl.closest('#map-screen') || document.getElementById('map-screen') || canvasEl.parentElement;
    this.ctx = canvasEl.getContext('2d');
    this.app = gameApp;
    this.scale = 1; // pixels per world unit
    this.offsetX = 0; // world units
    this.offsetY = 0;
    this.isDragging = false;
    this.dragStart = { x: 0, y: 0 };
    this.zoom = 1;
    this.minZoom = 0.5;
    this.maxZoom = 2.5;
    this.discoveredLocations = new Set([
      'safehouse.marina-loft',
      'garage.main',
    ]);
    this._boundWheel = this._onWheel.bind(this);
    this._boundMouseDown = this._onMouseDown.bind(this);
    this._boundMouseMove = this._onMouseMove.bind(this);
    this._boundMouseUp = this._onMouseUp.bind(this);
    this._install();
  }

  _install() {
    this.canvas.addEventListener('wheel', this._boundWheel, { passive: false });
    this.canvas.addEventListener('mousedown', this._boundMouseDown);
    this.canvas.addEventListener('mousemove', this._boundMouseMove);
    this.canvas.addEventListener('mouseup', this._boundMouseUp);
    this.canvas.addEventListener('mouseleave', this._boundMouseUp);
  }

  uninstall() {
    this.canvas.removeEventListener('wheel', this._boundWheel);
    this.canvas.removeEventListener('mousedown', this._boundMouseDown);
    this.canvas.removeEventListener('mousemove', this._boundMouseMove);
    this.canvas.removeEventListener('mouseup', this._boundMouseUp);
    this.canvas.removeEventListener('mouseleave', this._boundMouseUp);
  }

  _onWheel(e) {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const beforeZoom = this.zoom;
    const delta = -e.deltaY * 0.001;
    this.zoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.zoom + delta));
    // Zoom toward mouse position
    const worldBefore = this.screenToWorld(mx, my);
    const scale = this.zoom / beforeZoom;
    this.offsetX = worldBefore.x - (worldBefore.x - this.offsetX) * scale;
    this.offsetY = worldBefore.y - (worldBefore.y - this.offsetY) * scale;
    this.draw();
  }

  _onMouseDown(e) {
    this.isDragging = true;
    this.dragStart = { x: e.clientX, y: e.clientY, ox: this.offsetX, oy: this.offsetY };
  }

  _onMouseMove(e) {
    if (!this.isDragging) return;
    const dx = e.clientX - this.dragStart.x;
    const dy = e.clientY - this.dragStart.y;
    const scale = this.canvas.width / MAP_WORLD_SIZE * this.zoom;
    this.offsetX = this.dragStart.ox - dx / scale;
    this.offsetY = this.dragStart.oy - dy / scale;
    this.draw();
  }

  _onMouseUp() {
    this.isDragging = false;
  }

  screenToWorld(sx, sy) {
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    const scale = (this.canvas.width / MAP_WORLD_SIZE) * this.zoom;
    return {
      x: this.offsetX + (sx - cx) / scale,
      y: this.offsetY + (sy - cy) / scale,
    };
  }

  worldToScreen(wx, wz) {
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    const scale = (this.canvas.width / MAP_WORLD_SIZE) * this.zoom;
    return {
      x: cx + (wx - this.offsetX) * scale,
      y: cy + (wz - this.offsetY) * scale,
    };
  }

  show() {
    if (this.app && this.app.settings && this.app.settings.isVisible()) {
      this.app.settings.hide();
    }
    if (this.app && this.app.ui && this.app.ui.shopScreen && !this.app.ui.shopScreen.classList.contains('hidden')) {
      this.app.closeShop();
    }
    if (this.screen) this.screen.classList.remove('hidden');
    this._fitToBounds();
    this.draw();
  }

  hide() {
    if (this.screen) this.screen.classList.add('hidden');
  }

  isVisible() {
    return this.screen ? !this.screen.classList.contains('hidden') : false;
  }

  _fitToBounds() {
    this.zoom = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Background land
    ctx.fillStyle = '#142433';
    ctx.fillRect(0, 0, w, h);

    const scale = (w / MAP_WORLD_SIZE) * this.zoom;
    const ox = this.offsetX;
    const oy = this.offsetY;

    const toScreenX = (x) => w / 2 + (x - ox) * scale;
    const toScreenY = (z) => h / 2 + (z - oy) * scale;

    // Draw coastal bay water (west of waterEdgeX)
    const waterRight = toScreenX(CITY_LAYOUT.waterEdgeX);
    ctx.fillStyle = '#092232';
    ctx.fillRect(0, 0, Math.max(0, waterRight), h);

    // Draw Coral Keys islands
    ctx.fillStyle = '#c8af8c';
    for (const isl of CITY_LAYOUT.islands) {
      ctx.beginPath();
      ctx.ellipse(toScreenX(isl.x), toScreenY(isl.z), isl.rx * scale, isl.rz * scale, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw coast promenade line
    ctx.strokeStyle = 'rgba(255,205,158,.24)';
    ctx.lineWidth = 3 * scale;
    ctx.beginPath();
    ctx.moveTo(waterRight, 0);
    ctx.lineTo(waterRight, h);
    ctx.stroke();

    // Draw roads
    ctx.strokeStyle = 'rgba(90,100,110,.5)';
    ctx.lineWidth = 10 * scale;
    ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      const r = i * CITY_LAYOUT.roadGap;
      ctx.beginPath(); ctx.moveTo(toScreenX(-MAP_HALF), toScreenY(r)); ctx.lineTo(toScreenX(MAP_HALF), toScreenY(r)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(toScreenX(r), toScreenY(-MAP_HALF)); ctx.lineTo(toScreenX(r), toScreenY(MAP_HALF)); ctx.stroke();
    }

    // Draw pedestrian cut-through alleys
    ctx.strokeStyle = 'rgba(255,189,145,.55)';
    ctx.lineWidth = 3.5 * scale;
    for (const a of CITY_LAYOUT.alleys) {
      const x1 = a.axis === 'x' ? a.min : a.fixed;
      const z1 = a.axis === 'x' ? a.fixed : a.min;
      const x2 = a.axis === 'x' ? a.max : a.fixed;
      const z2 = a.axis === 'x' ? a.fixed : a.max;
      ctx.beginPath(); ctx.moveTo(toScreenX(x1), toScreenY(z1)); ctx.lineTo(toScreenX(x2), toScreenY(z2)); ctx.stroke();
    }

    // Draw lane dashes
    ctx.strokeStyle = 'rgba(245,211,166,.35)';
    ctx.lineWidth = 2.5 * scale;
    ctx.setLineDash([12 * scale, 10 * scale]);
    for (let i = -3; i <= 3; i++) {
      const r = i * CITY_LAYOUT.roadGap;
      ctx.beginPath(); ctx.moveTo(toScreenX(-MAP_HALF), toScreenY(r)); ctx.lineTo(toScreenX(MAP_HALF), toScreenY(r)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(toScreenX(r), toScreenY(-MAP_HALF)); ctx.lineTo(toScreenX(r), toScreenY(MAP_HALF)); ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw actual building collision footprints from WorldBuilder (exact sync with 3D world)
    const collisions = this.app && this.app.worldBuilder ? this.app.worldBuilder.getBuildingCollision() : [];
    ctx.fillStyle = 'rgba(220,185,165,.22)';
    for (const b of collisions) {
      if (b.vehicleOnly) continue;
      const sx = toScreenX(b.x);
      const sy = toScreenY(b.z);
      const sw = b.hx * 2 * scale;
      const sh = b.hz * 2 * scale;
      ctx.fillRect(sx - sw / 2, sy - sh / 2, sw, sh);
    }

    // Draw boat launch slips
    ctx.fillStyle = '#5eead4';
    for (const lz of CITY_LAYOUT.boatLaunches) {
      const sx = toScreenX(lz.x);
      const sy = toScreenY(lz.z);
      ctx.fillRect(sx - 5 * scale, sy - 4 * scale, 10 * scale, 8 * scale);
    }

    // Draw 7 district labels
    ctx.fillStyle = 'rgba(255,224,198,.48)';
    ctx.font = `700 ${Math.max(8, Math.round(9 * scale))}px 'DM Mono',monospace`;
    ctx.textAlign = 'center';
    for (const d of Object.values(CITY_LAYOUT.districts)) {
      const cx = (d.bounds.minX + d.bounds.maxX) * 0.5;
      const cz = (d.bounds.minZ + d.bounds.maxZ) * 0.5;
      ctx.fillText(d.name, toScreenX(cx), toScreenY(cz));
    }

    // Draw safehouses
    const safehouses = [
      { id: 'safehouse.marina-loft', pos: [-110, 30], name: 'Marina Loft' },
      { id: 'safehouse.town-apartment', pos: [60, -80], name: 'Town Apartment' },
      { id: 'safehouse.heights-penthouse', pos: [110, 60], name: 'Heights Penthouse' },
    ];
    for (const sh of safehouses) {
      const owned = this.app.economy && this.app.economy.ownsSafehouse(sh.id);
      const [sx, sy] = [toScreenX(sh.pos[0]), toScreenY(sh.pos[1])];
      ctx.fillStyle = owned ? '#4ade80' : '#ffbd91';
      ctx.beginPath(); ctx.arc(sx, sy, 5 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1 * scale; ctx.stroke();
      if (this.discoveredLocations.has(sh.id) || owned) {
        ctx.fillStyle = '#fff';
        ctx.font = `10px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(sh.name, sx, sy - 10 * scale);
      }
    }

    // Draw garage
    const [gx, gy] = [toScreenX(-45), toScreenY(2)];
    ctx.fillStyle = '#ffd2a4';
    ctx.beginPath(); ctx.arc(gx, gy, 6 * scale, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1 * scale; ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = `10px 'DM Mono',monospace`;
    ctx.textAlign = 'center';
    ctx.fillText('Garage', gx, gy - 10 * scale);

    // Draw Sunfield runway tarmac & seaplane marker
    ctx.fillStyle = 'rgba(40,48,59,0.85)';
    ctx.fillRect(toScreenX(63), toScreenY(84), 58 * scale, 20 * scale);
    ctx.strokeStyle = 'rgba(255,228,184,0.6)';
    ctx.lineWidth = 1.5 * scale;
    ctx.strokeRect(toScreenX(63), toScreenY(84), 58 * scale, 20 * scale);
    if (this.app && this.app.planeMesh) {
      const [ax, ay] = [toScreenX(this.app.planeMesh.position.x), toScreenY(this.app.planeMesh.position.z)];
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath(); ctx.arc(ax, ay, 5 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.fillText('Airstrip', ax, ay - 9 * scale);
    }

    // Draw mission contact
    const contact = this.app.mission.getContactPosition();
    if (contact && !this.app.mission.isActive()) {
      const [cx, cy] = [toScreenX(contact[0]), toScreenY(contact[1])];
      ctx.fillStyle = '#ffbd91';
      ctx.beginPath(); ctx.arc(cx, cy, 6 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1 * scale; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `10px 'DM Mono',monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('Contact', cx, cy - 10 * scale);
    }

    // Draw active mission objective line + marker
    if (this.app.mission.isActive()) {
      const obj = this.app.mission.getCurrentObjective();
      if (obj) {
        const [ox2, oy2] = [toScreenX(obj.position.x), toScreenY(obj.position.z)];
        const focus = this.app.getFocusPosition();
        const [fx, fy] = [toScreenX(focus.x), toScreenY(focus.z)];
        // GPS line
        ctx.strokeStyle = 'rgba(183,160,255,.5)';
        ctx.lineWidth = 2 * scale;
        ctx.setLineDash([10 * scale, 8 * scale]);
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(ox2, oy2); ctx.stroke();
        ctx.setLineDash([]);
        // Objective marker
        ctx.fillStyle = '#b7a0ff';
        ctx.beginPath(); ctx.arc(ox2, oy2, 7 * scale, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * scale; ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `10px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('OBJ', ox2, oy2 - 12 * scale);
      }
    }

    // Draw player
    const focus = this.app.getFocusPosition();
    const yaw = this.app.playerState.inVehicle ? this.app.carState.yaw : this.app.playerState.yaw;
    const [px, py] = [toScreenX(focus.x), toScreenY(focus.z)];
    ctx.fillStyle = '#ffe0c6';
    ctx.beginPath();
    ctx.moveTo(px - 4 * scale, py + 4 * scale);
    ctx.lineTo(px + 4 * scale, py + 4 * scale);
    ctx.lineTo(px, py - 6 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * scale; ctx.stroke();
    // Direction indicator
    const dirLen = 14 * scale;
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + Math.sin(yaw) * dirLen, py - Math.cos(yaw) * dirLen);
    ctx.strokeStyle = '#ffe0c6'; ctx.lineWidth = 2 * scale; ctx.stroke();

    // Border
    ctx.strokeStyle = 'rgba(255,255,255,.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w, h);
  }

  centerOnPlayer() {
    const focus = this.app.getFocusPosition();
    this.offsetX = focus.x;
    this.offsetY = focus.z;
    this.draw();
  }
}
