export class Minimap {
  constructor(canvas, worldSize, roadGap) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.worldSize = worldSize;
    this.roadGap = roadGap;
    this.w = canvas.width;
    this.h = canvas.height;
    this.scale = this.w / this.worldSize;
  }

  draw(buildingCollision, missionState, contactPos, checkpoints, policePos, policeActive, focusPos, focusYaw, inVehicle) {
    const ctx = this.ctx;
    const w = this.w, h = this.h;
    ctx.clearRect(0, 0, w, h);
    ctx.save();
    ctx.beginPath(); ctx.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2); ctx.clip();
    ctx.fillStyle = '#142b39'; ctx.fillRect(0, 0, w, h);
    const map = (x, z) => [w / 2 + x * this.scale, h / 2 + z * this.scale];
    const water = map(-190, 0);
    ctx.fillStyle = '#0b5061'; ctx.fillRect(0, 0, Math.max(0, water[0] + 62), h);
    ctx.fillStyle = '#7d8580'; const coast = map(-111, 0); ctx.fillRect(coast[0] - 2, 0, 5, h);
    ctx.strokeStyle = 'rgba(214,220,217,.25)'; ctx.lineWidth = 5;
    for (let i = -3; i <= 3; i++) {
      const p = i * this.roadGap;
      let a = map(-126, p), b = map(126, p);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      a = map(p, -126); b = map(p, 126);
      ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,205,158,.36)';
    for (const b of buildingCollision) {
      const p = map(b.x, b.z);
      ctx.fillRect(p[0] - 2, p[1] - 2, 4, 4);
    }
    if (missionState.isActive()) {
      const target = missionState.state.checkpoints[missionState.state.index];
      const p = map(target.x, target.z);
      ctx.beginPath(); ctx.arc(p[0], p[1], 5, 0, Math.PI * 2); ctx.fillStyle = '#b8a0ff'; ctx.fill();
    }
    if (!missionState.isActive() && contactPos) {
      const p = map(contactPos.x, contactPos.z);
      ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, Math.PI * 2); ctx.fillStyle = '#ffb78e'; ctx.fill();
    }
    if (policeActive && policePos) {
      const p = map(policePos.x, policePos.z);
      ctx.fillStyle = '#78b8ff'; ctx.fillRect(p[0] - 3, p[1] - 3, 6, 6);
    }
    const playerP = map(focusPos.x, focusPos.z);
    ctx.save(); ctx.translate(playerP[0], playerP[1]); ctx.rotate(-(inVehicle ? focusYaw : focusYaw));
    ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(4.5, 5); ctx.lineTo(0, 3); ctx.lineTo(-4.5, 5); ctx.closePath();
    ctx.fillStyle = '#fff1d7'; ctx.shadowColor = '#ffbd91'; ctx.shadowBlur = 8; ctx.fill(); ctx.restore();
    ctx.restore();
  }
}
