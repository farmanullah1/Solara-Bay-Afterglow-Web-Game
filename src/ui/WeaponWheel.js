import { getWeapon } from '../data/combat/equipment-catalog.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const HOLD_OPEN_MS = 160;
const INNER_R = 72;
const OUTER_R = 148;
const LABEL_R = 112;

function polarToCartesian(r, angleRad) {
  return {
    x: Math.cos(angleRad) * r,
    y: Math.sin(angleRad) * r,
  };
}

function buildSlicePath(startAngle, endAngle, innerR = INNER_R, outerR = OUTER_R) {
  const gap = 0.025;
  const a0 = startAngle + gap;
  const a1 = endAngle - gap;
  if (a1 <= a0) return '';
  const largeArc = a1 - a0 > Math.PI ? 1 : 0;
  const p0 = polarToCartesian(outerR, a0);
  const p1 = polarToCartesian(outerR, a1);
  const p2 = polarToCartesian(innerR, a1);
  const p3 = polarToCartesian(innerR, a0);
  return [
    `M ${p0.x.toFixed(2)} ${p0.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `L ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export class WeaponWheel {
  constructor(ui, combatSystem, inputManager, opts = {}) {
    this.ui = ui || {};
    this.combat = combatSystem || null;
    this.input = inputManager || null;
    this.onTimeScaleChange = typeof opts.onTimeScaleChange === 'function' ? opts.onTimeScaleChange : null;
    this.canOpen = typeof opts.canOpen === 'function' ? opts.canOpen : () => true;

    this._open = false;
    this._keyHeld = false;
    this._holdMs = 0;
    this._openedByHold = false;
    this._slices = [];
    this._sliceEls = [];
    this._selectedIndex = 0;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
  }

  isOpen() {
    return this._open;
  }

  getSlices() {
    const ownedIds = this.combat && typeof this.combat.getOwnedWeaponIds === 'function'
      ? this.combat.getOwnedWeaponIds()
      : ['weapon.bare-hands'];
    const items = ownedIds.map((id) => {
      const def = getWeapon(id);
      let meta = def.type === 'melee' ? 'MELEE' : 'READY';
      if (def.type === 'ranged' && this.combat && typeof this.combat.getAmmoRecord === 'function') {
        const rec = this.combat.getAmmoRecord(id);
        if (rec) meta = `${rec.mag}/${rec.reserve}`;
      }
      return {
        kind: 'weapon',
        id: def.id,
        category: def.type === 'melee' ? 'CLOSE QUARTERS' : 'FIREARM',
        label: def.name.toUpperCase(),
        sub: meta,
      };
    });
    items.push({
      kind: 'heal',
      id: 'consumable.colada-stim',
      category: 'STIMULANT',
      label: 'COLADA STIM',
      sub: '+35 HP',
    });
    return items;
  }

  _buildDomSlices() {
    this._slices = this.getSlices();
    const svg = this.ui.weaponWheelSvg;
    if (!svg || typeof document === 'undefined' || typeof document.createElementNS !== 'function') {
      this._sliceEls = [];
      return;
    }
    svg.innerHTML = '';
    this._sliceEls = [];

    const count = Math.max(1, this._slices.length);
    const step = (Math.PI * 2) / count;
    const baseOffset = -Math.PI / 2 - step / 2;

    for (let i = 0; i < count; i++) {
      const item = this._slices[i];
      const start = baseOffset + i * step;
      const end = start + step;
      const mid = (start + end) * 0.5;

      const g = document.createElementNS(SVG_NS, 'g');
      const path = document.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', buildSlicePath(start, end));
      path.setAttribute('class', `wheel-slice${item.kind === 'heal' ? ' heal' : ''}`);
      path.dataset.index = String(i);

      const labelPos = polarToCartesian(LABEL_R, mid);
      const text = document.createElementNS(SVG_NS, 'text');
      text.setAttribute('x', labelPos.x.toFixed(1));
      text.setAttribute('y', (labelPos.y - 3).toFixed(1));
      text.setAttribute('class', 'wheel-slice-label');
      text.textContent = item.label.length > 13 ? `${item.label.slice(0, 12)}.` : item.label;

      const sub = document.createElementNS(SVG_NS, 'text');
      sub.setAttribute('x', labelPos.x.toFixed(1));
      sub.setAttribute('y', (labelPos.y + 9).toFixed(1));
      sub.setAttribute('class', 'wheel-slice-sub');
      sub.textContent = item.sub;

      path.addEventListener('mouseenter', () => this.selectIndex(i));
      path.addEventListener('mousedown', (ev) => {
        ev.stopPropagation();
        this.selectIndex(i);
        this.close(true);
      });

      g.appendChild(path);
      g.appendChild(text);
      g.appendChild(sub);
      svg.appendChild(g);
      this._sliceEls.push(path);
    }

    const currentId = this.combat?.getWeaponId?.() || 'weapon.bare-hands';
    const currentIdx = this._slices.findIndex((s) => s.kind === 'weapon' && s.id === currentId);
    this.selectIndex(currentIdx >= 0 ? currentIdx : 0);
  }

  selectIndex(idx) {
    if (!this._slices.length) return;
    const n = ((idx % this._slices.length) + this._slices.length) % this._slices.length;
    this._selectedIndex = n;
    for (let i = 0; i < this._sliceEls.length; i++) {
      this._sliceEls[i].classList.toggle('active', i === n);
    }
    const item = this._slices[n];
    if (this.ui.wheelCategory) this.ui.wheelCategory.textContent = item.category;
    if (this.ui.wheelName) this.ui.wheelName.textContent = item.label;
    if (this.ui.wheelMeta) this.ui.wheelMeta.textContent = item.sub;
  }

  highlightByVector(vx, vy) {
    if (!this._slices.length) return;
    if (Math.hypot(vx, vy) < 0.2) return;
    const count = this._slices.length;
    const step = (Math.PI * 2) / count;
    const angle = Math.atan2(vy, vx);
    const shifted = ((angle + Math.PI / 2 + step / 2) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const idx = Math.floor(shifted / step) % count;
    this.selectIndex(idx);
  }

  open() {
    if (this._open) return true;
    if (!this.canOpen()) return false;
    this._open = true;
    this._openedByHold = true;
    this._buildDomSlices();
    if (typeof document !== 'undefined' && document.pointerLockElement && typeof document.exitPointerLock === 'function') {
      try { document.exitPointerLock(); } catch {}
    }
    if (this.ui.weaponWheel) {
      this.ui.weaponWheel.classList.remove('hidden');
    }
    if (this.onTimeScaleChange) this.onTimeScaleChange(0.35);
    return true;
  }

  close(applySelection = true) {
    if (!this._open) return false;
    this._open = false;
    this._keyHeld = false;
    this._holdMs = 0;
    this._openedByHold = false;
    if (this.ui.weaponWheel) {
      this.ui.weaponWheel.classList.add('hidden');
    }
    if (this.onTimeScaleChange) this.onTimeScaleChange(1.0);
    if (applySelection && this._slices.length > 0 && this.combat) {
      const picked = this._slices[this._selectedIndex];
      if (picked) {
        if (picked.kind === 'heal' && typeof this.combat.healPlayerConsumable === 'function') {
          this.combat.healPlayerConsumable(35, 30);
        } else if (picked.kind === 'weapon' && typeof this.combat.setWeapon === 'function') {
          if (picked.id !== this.combat.getWeaponId()) {
            this.combat.setWeapon(picked.id);
          }
        }
      }
    }
    return true;
  }

  update(dt, gp = null) {
    if (this._keyHeld && !this._open) {
      this._holdMs += Math.max(0, dt || 0) * 1000;
      if (this._holdMs >= HOLD_OPEN_MS) {
        this.open();
      }
    }
    if (this._open && gp) {
      const lx = Math.abs(gp.lookX || 0) > 0.2 ? gp.lookX : (gp.moveX || 0);
      const ly = Math.abs(gp.lookY || 0) > 0.2 ? gp.lookY : (gp.moveY || 0);
      if (Math.hypot(lx, ly) > 0.25) {
        this.highlightByVector(lx, ly);
      }
    }
  }

  _matchesSwap(code) {
    if (!code) return false;
    if (this.input?.matchesAction) return this.input.matchesAction('weapon_swap', code);
    return code === 'KeyQ';
  }

  _onKeyDown(e) {
    if (this._matchesSwap(e.code)) {
      if (e.repeat) return;
      if (!this.canOpen()) return;
      this._keyHeld = true;
      this._holdMs = 0;
      this._openedByHold = false;
      return;
    }
    if (!this._open) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      this.close(false);
      return;
    }
    if (e.code && e.code.startsWith('Digit')) {
      const num = parseInt(e.code.slice(5), 10);
      if (num >= 1 && num <= this._slices.length) {
        this.selectIndex(num - 1);
        this.close(true);
      }
    }
  }

  _onKeyUp(e) {
    if (!this._matchesSwap(e.code)) return;
    if (!this._keyHeld) return;
    const wasOpen = this._open;
    const elapsed = this._holdMs;
    this._keyHeld = false;
    this._holdMs = 0;
    if (wasOpen) {
      this.close(true);
    } else if (elapsed < HOLD_OPEN_MS && this.canOpen() && this.combat?.cycleWeapon) {
      this.combat.cycleWeapon();
    }
  }

  _onPointerMove(e) {
    if (!this._open || typeof window === 'undefined') return;
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.5;
    const dx = e.clientX - cx;
    const dy = e.clientY - cy;
    if (Math.hypot(dx, dy) > 22) {
      this.highlightByVector(dx, dy);
    }
  }

  install() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('mousemove', this._onPointerMove);
    }
  }

  uninstall() {
    this.close(false);
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('mousemove', this._onPointerMove);
    }
  }
}
