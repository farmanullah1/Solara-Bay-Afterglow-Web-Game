/**
 * Development-only movement debug overlay.
 * Imported conditionally inside `if (import.meta.env.DEV)` so production builds
 * tree-shake it out completely.
 */
export class MovementDebugOverlay {
  constructor() {
    this.visible = false;
    this.el = null;
    if (typeof document !== 'undefined' && document.body) {
      const el = document.createElement('div');
      el.id = 'movement-debug-overlay';
      el.style.cssText = [
        'position:fixed',
        'top:72px',
        'left:18px',
        'z-index:1200',
        'padding:10px 12px',
        'background:rgba(10,16,28,0.84)',
        'border:1px solid rgba(94,234,212,0.45)',
        'border-radius:8px',
        'color:#e6f6ff',
        'font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace',
        'pointer-events:none',
        'white-space:pre',
        'display:none',
      ].join(';');
      document.body.appendChild(el);
      this.el = el;
    }
  }

  toggle() {
    this.setVisible(!this.visible);
    return this.visible;
  }

  setVisible(vis) {
    this.visible = Boolean(vis);
    if (this.el) {
      this.el.style.display = this.visible ? 'block' : 'none';
    }
  }

  formatSnapshot(playerState, character, animator) {
    const v = playerState?.velocity || { x: 0, z: 0 };
    const vy = character ? character.verticalVel || 0 : 0;
    const hSpeed = Math.hypot(v.x || 0, v.z || 0);
    const groundTag = playerState?.inVehicle
      ? 'IN_VEHICLE'
      : playerState?.inBoat
        ? 'IN_BOAT'
        : playerState?.swimming
          ? 'SWIMMING'
          : playerState?.sliding
            ? 'SLIDING'
            : playerState?.grounded
              ? (playerState?.raycastGrounded ? 'GROUNDED (RAY)' : 'GROUNDED')
              : (playerState?.coyoteActive ? 'AIRBORNE (COYOTE)' : 'AIRBORNE');
    const slope = (playerState?.slopeAngleDeg || 0).toFixed(1);
    const surface = String(playerState?.surfaceType || 'dry').toUpperCase();
    const stamina = Math.round(playerState?.stamina ?? 100);
    const clip = animator?.state?.locomotion || 'idle';
    const posture = String(playerState?.traversalType || playerState?.posture || 'stand').toUpperCase();
    return [
      `MOVEMENT DEBUG [F4]`,
      `VEL  : (${(v.x || 0).toFixed(2)}, ${vy.toFixed(2)}, ${(v.z || 0).toFixed(2)}) | ${hSpeed.toFixed(2)} m/s`,
      `STATE: ${groundTag} | POSTURE: ${posture}`,
      `SLOPE: ${slope}° [${surface}]`,
      `STAM : ${stamina}%`,
      `ANIM : ${clip} (aim ${(animator?.aimBlending || 0).toFixed(2)})`,
    ].join('\n');
  }

  update(playerState, character, animator) {
    if (!this.visible || !this.el) return;
    this.el.textContent = this.formatSnapshot(playerState, character, animator);
  }

  dispose() {
    if (this.el && this.el.parentNode) {
      this.el.parentNode.removeChild(this.el);
    }
    this.el = null;
  }
}
