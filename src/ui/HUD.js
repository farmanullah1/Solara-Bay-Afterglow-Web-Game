import { clamp } from '../engine/Time.js';

export class HUD {
  constructor(ui) {
    this.ui = ui;
    this._cache = Object.create(null);
    this._damagePool = [];
    this._damageCursor = 0;
  }

  _setText(key, el, text) {
    if (!el) return;
    if (this._cache[key] === text) return;
    this._cache[key] = text;
    el.textContent = text;
  }

  _setWidth(key, el, widthStr) {
    if (!el) return;
    if (this._cache[key] === widthStr) return;
    this._cache[key] = widthStr;
    el.style.width = widthStr;
  }

  _setBg(key, el, bgStr) {
    if (!el) return;
    if (this._cache[key] === bgStr) return;
    this._cache[key] = bgStr;
    el.style.background = bgStr;
  }

  update(playerState, carState, missionState, district, weaponDisplay = null, activityHud = null) {
    const { ui } = this;
    this._setText('cash', ui.cash, `$${Math.round(playerState.cash).toLocaleString('en-US')}`);
    if (ui.weaponValue && weaponDisplay) {
      this._setText('weapon', ui.weaponValue, String(weaponDisplay).toUpperCase());
    }
    const mounted = Boolean(playerState.inVehicle || playerState.inBoat || playerState.inPlane);
    if (mounted) {
      const pct = clamp(carState.health ?? 100, 0, 100);
      this._setWidth('hpW', ui.health, `${pct.toFixed(1)}%`);
      this._setText('hpT', ui.healthValue, `${Math.round(pct)}%`);
      this._setBg('hpBg', ui.health, pct < 40 ? 'linear-gradient(90deg,#ff6b6b,#ff4d4d)' : 'linear-gradient(90deg,#ffb48a,#be9cff)');
    } else {
      const pct = clamp(playerState.health ?? 100, 0, 100);
      this._setWidth('hpW', ui.health, `${pct.toFixed(1)}%`);
      this._setText('hpT', ui.healthValue, `${Math.round(pct)}%`);
      this._setBg('hpBg', ui.health, pct < 30 ? 'linear-gradient(90deg,#ff6b6b,#ff4d4d)' : 'linear-gradient(90deg,#9dd9c8,#d4e5ae)');
    }

    const armor = clamp(playerState.armor ?? 0, 0, 100);
    this._setWidth('arW', ui.armor, `${armor.toFixed(1)}%`);
    this._setText('arT', ui.armorValue, `${Math.round(armor)}%`);

    const speed = mounted ? Math.abs(carState.velocity) * 3.6 : Math.hypot(playerState.velocity.x, playerState.velocity.z) * 3.6;
    this._setText('spd', ui.speed, String(Math.round(speed)).padStart(2, '0'));
    const vState = mounted
      ? (carState.defName || 'COUPE / SPORT')
      : (playerState.swimming ? 'SWIMMING' : 'ON FOOT');
    this._setText('vState', ui.vehicleState, vState);

    if (ui.boostFill) {
      const boostPct = playerState.inVehicle && typeof carState.boost === 'number' ? clamp(carState.boost, 0, 100) : 0;
      this._setWidth('boostW', ui.boostFill, `${Math.round(boostPct)}%`);
      const boosting = Boolean(playerState.inVehicle && carState.boosting);
      if (this._cache.boosting !== boosting) {
        this._cache.boosting = boosting;
        ui.boostFill.classList.toggle('boosting', boosting);
      }
    }
    if (ui.gearValue) {
      let gearText = '-';
      if (mounted) {
        if (playerState.inPlane) {
          gearText = `ALT ${Math.round(carState.altitude || 0)}M`;
        } else if (carState.velocity < -0.5) {
          gearText = 'GR';
        } else {
          const kmh = Math.abs(carState.velocity) * 3.6;
          gearText = kmh < 2 ? 'GN' : `G${carState.gear || Math.min(5, Math.max(1, Math.ceil(kmh / 32)))}`;
        }
      }
      this._setText('gear', ui.gearValue, gearText);
    }
    this._setText('district', ui.district, district);
    this._setText('mapDistrict', ui.mapDistrict, district);
    if (missionState.active) {
      this._setText('mCount', ui.missionCount, `ACTIVE JOB · ${Math.ceil(missionState.getTimeLeft())} SEC LEFT`);
    } else {
      this.updateMission(missionState, activityHud);
    }
  }

  setLawStatus(input = 'CLEAR') {
    const el = this.ui.lawBadge;
    if (!el) return;
    let label = 'CLEAR';
    let isAlert = false;
    let isActive = false;
    if (input && typeof input === 'object') {
      label = input.text || 'CLEAR';
      isAlert = Boolean(input.alert);
      isActive = Boolean(input.active ?? (label !== 'CLEAR'));
    } else {
      label = input || 'CLEAR';
      isAlert = Boolean(label && label !== 'CLEAR');
      isActive = isAlert;
    }
    this._setText('law', el, label);
    if (this._cache.lawAlert !== isAlert) {
      this._cache.lawAlert = isAlert;
      el.classList.toggle('alert', isAlert);
    }
    if (this._cache.lawActive !== isActive) {
      this._cache.lawActive = isActive;
      el.classList.toggle('hidden', !isActive);
    }
  }

  setRadioStation(label = 'OFF', show = false) {
    const el = this.ui.radioBadge;
    if (!el) return;
    this._setText('radio', el, `RADIO · ${label || 'OFF'}`);
    if (this._cache.radioShow !== Boolean(show)) {
      this._cache.radioShow = Boolean(show);
      el.classList.toggle('hidden', !show);
    }
  }

  setWanted(level) {
    if (!this.ui.wanted) return;
    const clamped = Math.max(0, Math.min(5, Math.floor(level || 0)));
    if (this._cache.wantedLevel === clamped) return;
    this._cache.wantedLevel = clamped;
    this.ui.wanted.dataset.wantedLevel = String(clamped);
    const stars = this.ui.wanted.querySelectorAll('.star');
    stars.forEach((star, i) => {
      const active = i < clamped;
      star.classList.toggle('active', active);
      star.textContent = active ? '★' : '☆';
    });
  }

  updateCrosshair({ visible = false, spreadPx = 8, reloading = false, reloadProgress = 0, inCover = false, peeking = false } = {}) {
    const el = this.ui.crosshair || (typeof document !== 'undefined' ? document.getElementById('crosshair') : null);
    if (!el) return;
    if (this._cache.chVis !== Boolean(visible)) {
      this._cache.chVis = Boolean(visible);
      el.classList.toggle('hidden', !visible);
    }
    if (!visible) return;
    const sp = `${Math.max(4, Math.min(34, spreadPx)).toFixed(1)}px`;
    if (this._cache.chSpread !== sp) {
      this._cache.chSpread = sp;
      el.style.setProperty('--spread', sp);
    }
    el.classList.toggle('reloading', Boolean(reloading));
    el.classList.toggle('cover', Boolean(inCover));
    el.classList.toggle('peeking', Boolean(inCover && peeking));
    const fill = this.ui.crosshairReloadFill || (typeof document !== 'undefined' ? document.getElementById('crosshair-reload-fill') : null);
    if (fill) {
      this._setWidth('chReload', fill, `${Math.round(Math.max(0, Math.min(1, reloadProgress)) * 100)}%`);
    }
  }

  updateMission(missionState, activityHud = null) {
    const { ui } = this;
    const def = missionState.getDefinition();
    if (!missionState.isActive()) {
      if (activityHud) {
        this._setText('mTitle', ui.missionTitle, activityHud.title);
        this._setText('mCopy', ui.missionCopy, `Checkpoint ${activityHud.index + 1} of ${activityHud.total}. Follow the teal beacon.`);
        this._setWidth('mProg', ui.missionProgress, `${(activityHud.progress * 100).toFixed(1)}%`);
        this._setText('mCount', ui.missionCount, `SIDE ACTIVITY · ${Math.ceil(activityHud.timeLeft)} SEC LEFT`);
      } else {
        this._setText('mTitle', ui.missionTitle, missionState.isCompleted() ? 'THE CITY IS STILL YOURS' : 'THE CITY IS YOURS');
        this._setText('mCopy', ui.missionCopy, missionState.isCompleted()
          ? 'Take another lap, explore the marina or save your progress.'
          : 'Explore the waterfront. Find the orange coupe or take a walk.');
        this._setWidth('mProg', ui.missionProgress, missionState.isCompleted() ? '100%' : '0%');
        this._setText('mCount', ui.missionCount, missionState.isCompleted() ? `${missionState.state.completed} JOB COMPLETE · FREE ROAM` : 'FREE ROAM · NO ACTIVE JOB');
      }
    } else {
      const curObj = typeof missionState.getCurrentObjective === 'function' ? missionState.getCurrentObjective() : null;
      this._setText('mTitle', ui.missionTitle, def ? def.title : 'MISSION');
      this._setText('mCopy', ui.missionCopy, curObj?.label || `Reach checkpoint ${missionState.state.index + 1} of ${missionState.objectives.length}. Keep moving and watch the road.`);
      this._setWidth('mProg', ui.missionProgress, `${(missionState.getProgress() * 100).toFixed(1)}%`);
      this._setText('mCount', ui.missionCount, `ACTIVE JOB · ${Math.ceil(missionState.getTimeLeft())} SEC LEFT`);
    }
  }

  showPrompt(label, key) {
    const { ui } = this;
    if (!label) {
      this.hidePrompt();
      return;
    }
    const signature = `${key}:${label}`;
    if (this._cache.promptSig !== signature) {
      this._cache.promptSig = signature;
      ui.prompt.innerHTML = `<kbd>${key}</kbd><span>${label}</span>`;
    }
    if (this._cache.promptVis !== true) {
      this._cache.promptVis = true;
      ui.prompt.classList.remove('hidden');
    }
  }

  hidePrompt() {
    if (this._cache.promptVis === false) return;
    this._cache.promptVis = false;
    this._cache.promptSig = '';
    this.ui.prompt.classList.add('hidden');
  }

  toast(message) {
    const { ui } = this;
    ui.toast.textContent = message;
    ui.toast.classList.remove('hidden');
    window.clearTimeout(ui._toastTimer);
    ui._toastTimer = window.setTimeout(() => ui.toast.classList.add('hidden'), 2600);
  }

  showDamageNumber(amount, _position, isPlayer = false) {
    const { ui } = this;
    const container = ui && ui.damageNumbers;
    if (!container || typeof document === 'undefined') return;
    if (this._damagePool.length === 0) {
      for (let i = 0; i < 12; i++) {
        const node = document.createElement('div');
        node.style.display = 'none';
        container.appendChild(node);
        this._damagePool.push({ el: node, timer: null });
      }
    }
    const slot = this._damagePool[this._damageCursor];
    this._damageCursor = (this._damageCursor + 1) % this._damagePool.length;
    if (slot.timer) window.clearTimeout(slot.timer);
    const el = slot.el;
    el.className = `damage-number ${isPlayer ? 'player' : 'target'}`;
    el.textContent = `-${Math.round(amount)}`;
    const cx = (typeof window !== 'undefined' ? window.innerWidth : 1280) * 0.5;
    const cy = (typeof window !== 'undefined' ? window.innerHeight : 720) * 0.5;
    const jx = (Math.random() - 0.5) * 60;
    const jy = (Math.random() - 0.5) * 60;
    el.style.left = `${cx + jx}px`;
    el.style.top = `${cy + jy}px`;
    el.style.display = 'block';
    slot.timer = window.setTimeout(() => {
      el.style.display = 'none';
      slot.timer = null;
    }, 1200);
  }

  showCombatHit(hit) {
    const { ui } = this;
    ui.combatFeedback.textContent = hit ? 'HIT' : 'MISS';
    ui.combatFeedback.className = `combat-feedback ${hit ? 'hit' : 'miss'}`;
    ui.combatFeedback.classList.remove('hidden');
    window.clearTimeout(ui._combatTimer);
    ui._combatTimer = window.setTimeout(() => ui.combatFeedback.classList.add('hidden'), 400);
  }
}
