const MAP_WORLD_SIZE = 252;
const MAP_HALF = MAP_WORLD_SIZE / 2;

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

    // Background (water west, land)
    ctx.fillStyle = '#0b2535';
    ctx.fillRect(0, 0, w, h);

    const scale = (w / MAP_WORLD_SIZE) * this.zoom;
    const ox = this.offsetX;
    const oy = this.offsetY;

    const toScreenX = (x) => w / 2 + (x - ox) * scale;
    const toScreenY = (z) => h / 2 + (z - oy) * scale;

    // Draw water (west of -111)
    const waterRight = toScreenX(-111);
    ctx.fillStyle = '#0b2535';
    ctx.fillRect(0, 0, Math.max(0, waterRight), h);

    // Draw coast
    ctx.strokeStyle = 'rgba(255,255,255,.12)';
    ctx.lineWidth = 2 * scale;
    ctx.beginPath();
    ctx.moveTo(waterRight, 0);
    ctx.lineTo(waterRight, h);
    ctx.stroke();

    // Draw roads
    ctx.strokeStyle = 'rgba(90,100,110,.5)';
    ctx.lineWidth = 10 * scale;
    ctx.lineCap = 'round';
    for (let i = -3; i <= 3; i++) {
      const r = i * 30;
      // x-axis roads
      ctx.beginPath(); ctx.moveTo(toScreenX(-MAP_HALF), toScreenY(r)); ctx.lineTo(toScreenX(MAP_HALF), toScreenY(r)); ctx.stroke();
      // z-axis roads
      ctx.beginPath(); ctx.moveTo(toScreenX(r), toScreenY(-MAP_HALF)); ctx.lineTo(toScreenX(r), toScreenY(MAP_HALF)); ctx.stroke();
    }

    // Draw lane dashes
    ctx.strokeStyle = 'rgba(245,211,166,.35)';
    ctx.lineWidth = 3 * scale;
    ctx.setLineDash([14 * scale, 10 * scale]);
    for (let i = -3; i <= 3; i++) {
      const r = i * 30;
      ctx.beginPath(); ctx.moveTo(toScreenX(-MAP_HALF), toScreenY(r)); ctx.lineTo(toScreenX(MAP_HALF), toScreenY(r)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(toScreenX(r), toScreenY(-MAP_HALF)); ctx.lineTo(toScreenX(r), toScreenY(MAP_HALF)); ctx.stroke();
    }
    ctx.setLineDash([]);

    // Draw buildings (simplified blocks)
    ctx.fillStyle = 'rgba(140,145,150,.15)';
    for (let bx = -3; bx <= 3; bx++) {
      for (let bz = -3; bz <= 3; bz++) {
        const blockX = bx * 30;
        const blockZ = bz * 30;
        if (Math.abs(blockX) < 32 && Math.abs(blockZ) < 32) continue;
        if (blockX < -90 && Math.random() < 0.85) continue;
        const sx = toScreenX(blockX);
        const sy = toScreenY(blockZ);
        const sw = 24 * scale;
        const sh = 24 * scale;
        ctx.fillRect(sx - sw / 2, sy - sh / 2, sw, sh);
      }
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
