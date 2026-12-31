import { getWeapon } from '../data/combat/equipment-catalog.js';
import { isTextEntryFocused } from '../app/InputManager.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
const HOLD_OPEN_MS = 160;
const INNER_R = 72;
const OUTER_R = 148;
const LABEL_R = 96;
const ICON_R = 124;

export const WHEEL_ICON_PATHS = Object.freeze({
  'weapon.bare-hands': 'M-6,4 L-6,-4 M-2,4 L-2,-6 M2,4 L2,-6 M6,4 L6,-4 M-7,4 L7,4 L6,8 L-6,8 Z',
  'weapon.crowbar': 'M-7,7 L4,-5 L8,-7 L7,-3 L5,-4',
  'weapon.baseball-bat': 'M-8,7 L6,-7 L8,-5 L-6,8 Z',
  'weapon.baton': 'M-8,6 L5,-7 M2,-4 L8,-8',
  'weapon.knife': 'M-7,6 L2,-3 L8,-7 L4,0 L-5,8 Z',
  'weapon.service-pistol': 'M-8,-2 L8,-2 L8,2 L1,2 L-2,8 L-6,8 L-3,2 L-8,2 Z',
  'weapon.compact-smg': 'M-9,-3 L9,-3 L9,1 L2,1 L1,8 L-2,8 L-1,1 L-6,1 L-7,6 L-9,6 Z',
  'weapon.shotgun': 'M-11,-2 L10,-2 L10,1 L-1,1 L-4,6 L-10,6 L-6,1 L-11,1 Z',
  'weapon.assault-rifle': 'M-11,-3 L10,-3 L10,0 L4,0 L2,7 L-1,7 L0,0 L-5,0 L-7,6 L-11,6 Z',
  'weapon.marksman-rifle': 'M-12,-2 L12,-2 L12,1 L3,1 L1,7 L-2,7 L-1,1 L-7,1 L-10,6 L-12,4 Z M-4,-5 L4,-5 L4,-2 L-4,-2 Z',
  'weapon.launcher': 'M-12,-3 L8,-3 L13,0 L8,3 L-12,3 L-10,0 Z M-4,3 L-4,7 M2,3 L2,7',
  'weapon.sawed-off': 'M-10,-2 L9,-2 L9,2 L-2,2 L-8,7 L-10,5 Z',
  'consumable.colada-stim': 'M-2,-7 L2,-7 L2,-2 L7,-2 L7,2 L2,2 L2,7 L-2,7 L-2,2 L-7,2 L-7,-2 L-2,-2 Z',
  'consumable.armor-plate': 'M-7,-6 L0,-8 L7,-6 L6,3 L0,8 L-6,3 Z',
});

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
    this._holdStartPerf = 0;
    this._openedByHold = false;
    this._slices = [];
    this._sliceEls = [];
    this._selectedIndex = 0;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);
    this._onTouchCancel = this._onTouchCancel.bind(this);
    this._touchDragging = false;
    this._dragPointerId = null;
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
    items.push({
      kind: 'armor',
      id: 'consumable.armor-plate',
      category: 'ARMOR',
      label: 'ARMOR PLATE',
      sub: '+35 ARM · $120',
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
      const kindCls = item.kind === 'heal' ? ' heal' : (item.kind === 'armor' ? ' armor' : '');
      path.setAttribute('class', `wheel-slice${kindCls}`);
      path.dataset.index = String(i);

      const iconPos = polarToCartesian(ICON_R, mid);
      const iconD = WHEEL_ICON_PATHS[item.id] || WHEEL_ICON_PATHS['weapon.bare-hands'];
      const iconPath = document.createElementNS(SVG_NS, 'path');
      iconPath.setAttribute('d', iconD);
      iconPath.setAttribute('transform', `translate(${iconPos.x.toFixed(1)}, ${iconPos.y.toFixed(1)})`);
      iconPath.setAttribute('class', 'wheel-slice-icon');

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
      g.appendChild(iconPath);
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

  /** Cycle the highlighted slice by an offset (used for mouse wheel scrolling). */
  highlightOffset(offset) {
    if (!this._slices.length) return;
    const next = ((this._selectedIndex + offset) % this._slices.length + this._slices.length) % this._slices.length;
    this.selectIndex(next);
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
    this._holdStartPerf = 0;
    this._openedByHold = false;
    this._touchDragging = false;
    this._dragPointerId = null;
    if (this.ui.weaponWheel) {
      this.ui.weaponWheel.classList.add('hidden');
    }
    if (this.onTimeScaleChange) this.onTimeScaleChange(1.0);
    if (applySelection && this._slices.length > 0 && this.combat) {
      const picked = this._slices[this._selectedIndex];
      if (picked) {
        if (picked.kind === 'heal' && typeof this.combat.healPlayerConsumable === 'function') {
          this.combat.healPlayerConsumable(35, 30);
        } else if (picked.kind === 'armor' && typeof this.combat.applyArmorPlate === 'function') {
          this.combat.applyArmorPlate(35, 120);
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
      const wallElapsed = this._holdStartPerf > 0 && typeof performance !== 'undefined'
        ? Math.max(0, performance.now() - this._holdStartPerf)
        : 0;
      if (Math.max(this._holdMs, wallElapsed) >= HOLD_OPEN_MS) {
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
    if (isTextEntryFocused(e?.target)) return;
    if (this._matchesSwap(e.code)) {
      if (e.repeat) return;
      if (!this.canOpen()) return;
      this._keyHeld = true;
      this._holdMs = 0;
      this._holdStartPerf = typeof performance !== 'undefined' ? performance.now() : 0;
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
    const wallElapsed = this._holdStartPerf > 0 && typeof performance !== 'undefined'
      ? Math.max(0, performance.now() - this._holdStartPerf)
      : 0;
    const elapsed = Math.max(this._holdMs, wallElapsed);
    this._keyHeld = false;
    this._holdMs = 0;
    this._holdStartPerf = 0;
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

  /** Open wheel and track a touch pointer dragged straight from the WPN button onto a radial wedge. */
  handleTouchDragStart(clientX, clientY, pointerId = null) {
    if (!this.open()) return false;
    this._touchDragging = true;
    this._dragPointerId = pointerId;
    if (Number.isFinite(clientX) && Number.isFinite(clientY)) {
      this.handleTouchDragMove(clientX, clientY, pointerId);
    }
    return true;
  }

  handleTouchDragMove(clientX, clientY, pointerId = null) {
    if (!this._open) return false;
    if (this._dragPointerId !== null && pointerId !== null && pointerId !== this._dragPointerId) return false;
    const w = typeof window !== 'undefined' ? window.innerWidth : 390;
    const h = typeof window !== 'undefined' ? window.innerHeight : 844;
    const dx = clientX - w * 0.5;
    const dy = clientY - h * 0.5;
    if (Math.hypot(dx, dy) > 18) {
      this._touchDragging = true;
      this.highlightByVector(dx, dy);
      return true;
    }
    return false;
  }

  handleTouchDragEnd(pointerId = null, applySelection = true) {
    if (!this._open) return false;
    if (this._dragPointerId !== null && pointerId !== null && pointerId !== this._dragPointerId) return false;
    this._touchDragging = false;
    this._dragPointerId = null;
    return this.close(Boolean(applySelection));
  }

  _onTouchMove(e) {
    if (!this._open || typeof window === 'undefined') return;
    const touch = e.touches?.[0];
    if (!touch) return;
    const cx = window.innerWidth * 0.5;
    const cy = window.innerHeight * 0.5;
    const dx = touch.clientX - cx;
    const dy = touch.clientY - cy;
    if (Math.hypot(dx, dy) > 18) {
      this._touchDragging = true;
      if (typeof e.preventDefault === 'function') e.preventDefault();
      this.highlightByVector(dx, dy);
    }
  }

  _onTouchEnd() {
    if (!this._open || !this._touchDragging) return;
    this._touchDragging = false;
    this._dragPointerId = null;
    this.close(true);
  }

  _onTouchCancel() {
    if (!this._open) return;
    this._touchDragging = false;
    this._dragPointerId = null;
    this.close(false);
  }

  install() {
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('keydown', this._onKeyDown);
      window.addEventListener('keyup', this._onKeyUp);
      window.addEventListener('mousemove', this._onPointerMove);
      window.addEventListener('touchstart', this._onTouchMove, { passive: true });
      window.addEventListener('touchmove', this._onTouchMove, { passive: false });
      window.addEventListener('touchend', this._onTouchEnd);
      window.addEventListener('touchcancel', this._onTouchCancel);
    }
  }

  uninstall() {
    this.close(false);
    this._touchDragging = false;
    this._dragPointerId = null;
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
      window.removeEventListener('mousemove', this._onPointerMove);
      window.removeEventListener('touchstart', this._onTouchMove);
      window.removeEventListener('touchmove', this._onTouchMove);
      window.removeEventListener('touchend', this._onTouchEnd);
      window.removeEventListener('touchcancel', this._onTouchCancel);
    }
  }
}
