import { clamp } from '../engine/Time.js';

export class HUD {
  constructor(ui) {
    this.ui = ui;
    this._cache = Object.create(null);
    this._damagePool = [];
    this._damageCursor = 0;
    this._hitmarkerTimer = null;
    this._stereoTimer = null;
    this._arcTimers = [null, null, null, null, null, null];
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
    let activePct = 100;
    if (mounted) {
      activePct = clamp(carState?.health ?? 100, 0, 100);
      this._setWidth('hpW', ui.health, `${activePct.toFixed(1)}%`);
      this._setWidth('hpGhostW', ui.healthGhost, `${activePct.toFixed(1)}%`);
      this._setText('hpT', ui.healthValue, `${Math.round(activePct)}%`);
      this._setBg('hpBg', ui.health, activePct < 40 ? 'linear-gradient(90deg,#ff6b6b,#ff4d4d)' : 'linear-gradient(90deg,#ffb48a,#be9cff)');
    } else {
      activePct = clamp(playerState.health ?? 100, 0, 100);
      this._setWidth('hpW', ui.health, `${activePct.toFixed(1)}%`);
      this._setWidth('hpGhostW', ui.healthGhost, `${activePct.toFixed(1)}%`);
      this._setText('hpT', ui.healthValue, `${Math.round(activePct)}%`);
      this._setBg('hpBg', ui.health, activePct < 30 ? 'linear-gradient(90deg,#ff6b6b,#ff4d4d)' : 'linear-gradient(90deg,#9dd9c8,#d4e5ae)');
    }

    const lowHp = !mounted && activePct > 0 && activePct < 30;
    const vig = ui.vignette || (typeof document !== 'undefined' ? document.getElementById('vignette') : null);
    if (vig && this._cache.lowHp !== lowHp) {
      this._cache.lowHp = lowHp;
      vig.dataset.lowHealth = lowHp ? 'true' : 'false';
    }

    const armor = clamp(playerState.armor ?? 0, 0, 100);
    this._setWidth('arW', ui.armor, `${armor.toFixed(1)}%`);
    this._setWidth('arGhostW', ui.armorGhost, `${armor.toFixed(1)}%`);
    this._setText('arT', ui.armorValue, `${Math.round(armor)}%`);

    if (ui.staminaBlock && ui.staminaFill) {
      const stam = clamp(playerState.stamina ?? 100, 0, 100);
      const showStam = !mounted && stam < 98;
      if (this._cache.stamVis !== showStam) {
        this._cache.stamVis = showStam;
        ui.staminaBlock.classList.toggle('hidden', !showStam);
      }
      if (showStam) {
        this._setWidth('stamW', ui.staminaFill, `${stam.toFixed(1)}%`);
      }
    }

    const speed = mounted ? Math.abs(carState?.velocity || 0) * 3.6 : Math.hypot(playerState.velocity.x, playerState.velocity.z) * 3.6;
    this._setText('spd', ui.speed, String(Math.round(speed)).padStart(2, '0'));
    const vState = mounted
      ? (carState?.defName || 'COUPE / SPORT')
      : (playerState.swimming ? 'SWIMMING' : 'ON FOOT');
    this._setText('vState', ui.vehicleState, vState);

    if (ui.boostFill) {
      const boostPct = playerState.inVehicle && typeof carState?.boost === 'number' ? clamp(carState.boost, 0, 100) : 0;
      this._setWidth('boostW', ui.boostFill, `${Math.round(boostPct)}%`);
      const boosting = Boolean(playerState.inVehicle && carState?.boosting);
      if (this._cache.boosting !== boosting) {
        this._cache.boosting = boosting;
        ui.boostFill.classList.toggle('boosting', boosting);
      }
    }
    if (ui.gearValue) {
      let gearText = '-';
      if (mounted) {
        if (playerState.inPlane) {
          gearText = `ALT ${Math.round(carState?.altitude || 0)}M`;
        } else if ((carState?.velocity || 0) < -0.5) {
          gearText = 'GR';
        } else {
          const kmh = Math.abs(carState?.velocity || 0) * 3.6;
          gearText = kmh < 2 ? 'GN' : `G${carState?.gear || Math.min(5, Math.max(1, Math.ceil(kmh / 32)))}`;
        }
      }
      this._setText('gear', ui.gearValue, gearText);
    }
    this._setText('district', ui.district, district);
    this._setText('mapDistrict', ui.mapDistrict, district);
    if (missionState?.active) {
      this._setText('mCount', ui.missionCount, `ACTIVE JOB · ${Math.ceil(missionState.getTimeLeft())} SEC LEFT`);
    } else if (missionState) {
      this.updateMission(missionState, activityHud);
    }
  }

  setLawStatus(input = 'CLEAR') {
    const el = this.ui.lawBadge;
    if (!el) return;
    let label = 'CLEAR';
    let isAlert = false;
    let isActive = false;
    let searchProgress = 0;
    let searching = false;
    if (input && typeof input === 'object') {
      label = input.text || 'CLEAR';
      isAlert = Boolean(input.alert);
      isActive = Boolean(input.active ?? (label !== 'CLEAR'));
      searchProgress = Number(input.cooldownProgress ?? input.escapeProgress ?? 0);
      searching = Boolean(input.searching || (isActive && !isAlert && searchProgress > 0));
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
    this.updateWantedSearchProgress(searchProgress, searching);
  }

  updateWantedSearchProgress(progress = 0, visible = false) {
    const bar = this.ui.wantedSearchBar;
    const fill = this.ui.wantedSearchFill;
    if (!bar || !fill) return;
    const show = Boolean(visible && progress > 0);
    if (this._cache.wsVis !== show) {
      this._cache.wsVis = show;
      bar.classList.toggle('hidden', !show);
    }
    if (show) {
      this._setWidth('wsW', fill, `${Math.round(clamp(progress, 0, 1) * 100)}%`);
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

  showHitmarker(kind = 'body') {
    const el = this.ui.hitmarker || (typeof document !== 'undefined' ? document.getElementById('hitmarker') : null);
    if (!el) return;
    el.dataset.kind = kind;
    el.classList.remove('hidden');
    el.classList.add('active');
    if (typeof window !== 'undefined' && typeof window.clearTimeout === 'function' && typeof window.setTimeout === 'function') {
      window.clearTimeout(this._hitmarkerTimer);
      this._hitmarkerTimer = window.setTimeout(() => {
        el.classList.remove('active');
        el.classList.add('hidden');
      }, 160);
    }
  }

  showDirectionalDamage(sourcePos, cameraYaw = 0, playerPos = null) {
    const container = this.ui.directionalDamage || (typeof document !== 'undefined' ? document.getElementById('directional-damage') : null);
    if (!container || !sourcePos) return;
    let slot = 0;
    if (playerPos) {
      const dx = (sourcePos.x || 0) - (playerPos.x || 0);
      const dz = (sourcePos.z || 0) - (playerPos.z || 0);
      const rel = Math.atan2(dx, dz) - (cameraYaw || 0);
      const deg = ((rel * 180) / Math.PI + 360) % 360;
      slot = Math.round(deg / 60) % 6;
    } else {
      const deg = (((Math.atan2(sourcePos.x || 0, sourcePos.z || 0) - (cameraYaw || 0)) * 180) / Math.PI + 360) % 360;
      slot = Math.round(deg / 60) % 6;
    }
    const arc = container.querySelector(`.arc-${slot}`);
    if (!arc) return;
    arc.classList.add('active');
    if (typeof window !== 'undefined' && typeof window.clearTimeout === 'function' && typeof window.setTimeout === 'function') {
      window.clearTimeout(this._arcTimers[slot]);
      this._arcTimers[slot] = window.setTimeout(() => arc.classList.remove('active'), 620);
    }
  }

  updateObjectiveWaypoint({ distanceMeters = null, screenX = 50, screenY = 24, visible = false, offscreenDir = null } = {}) {
    const distEl = this.ui.objectiveDistance;
    if (distEl) {
      const showDist = Number.isFinite(distanceMeters) && distanceMeters >= 0;
      if (this._cache.objDistVis !== showDist) {
        this._cache.objDistVis = showDist;
        distEl.classList.toggle('hidden', !showDist);
      }
      if (showDist) {
        this._setText('objDist', distEl, `${Math.round(distanceMeters)} M`);
      }
    }

    const chev = this.ui.objectiveChevron;
    const chevDist = this.ui.objectiveChevronDist;
    if (!chev) return;
    if (this._cache.chevVis !== Boolean(visible)) {
      this._cache.chevVis = Boolean(visible);
      chev.classList.toggle('hidden', !visible);
    }
    if (!visible) return;
    const xPct = `${clamp(screenX, 8, 92).toFixed(1)}%`;
    const yPct = `${clamp(screenY, 12, 82).toFixed(1)}%`;
    if (this._cache.chevX !== xPct) {
      this._cache.chevX = xPct;
      chev.style.left = xPct;
    }
    if (this._cache.chevY !== yPct) {
      this._cache.chevY = yPct;
      chev.style.top = yPct;
    }
    if (chevDist && Number.isFinite(distanceMeters)) {
      const prefix = offscreenDir === 'left'
        ? '◂ '
        : (offscreenDir === 'right' ? '▸ ' : (offscreenDir === 'behind' ? '▼ ' : ''));
      this._setText('chevDist', chevDist, `${prefix}${Math.round(distanceMeters)} M`);
    }
  }

  updateEnemyTelegraph({ visible = false, text = '! INCOMING', finisher = false, stagger = 0, screenX = 50, screenY = 40 } = {}) {
    const el = this.ui.enemyTelegraph || (typeof document !== 'undefined' ? document.getElementById('enemy-telegraph') : null);
    if (!el) return;
    const show = Boolean(visible);
    if (this._cache.telVis !== show) {
      this._cache.telVis = show;
      el.classList.toggle('hidden', !show);
    }
    if (!show) return;
    const labelEl = this.ui.enemyTelegraphLabel || (typeof document !== 'undefined' ? document.getElementById('enemy-telegraph-label') : null);
    this._setText('telText', labelEl || el, String(text));
    const isFin = Boolean(finisher);
    if (this._cache.telFin !== isFin) {
      this._cache.telFin = isFin;
      el.classList.toggle('finisher', isFin);
    }
    const stagPct = clamp(Number(stagger) || 0, 0, 100);
    const highStag = stagPct >= 50;
    if (this._cache.telHighStag !== highStag) {
      this._cache.telHighStag = highStag;
      el.classList.toggle('high-stagger', highStag);
    }
    const stagFill = this.ui.enemyStaggerFill || (typeof document !== 'undefined' ? document.getElementById('enemy-stagger-fill') : null);
    if (stagFill) {
      this._setWidth('telStagW', stagFill, `${stagPct.toFixed(0)}%`);
    }
    const xPct = `${clamp(screenX, 12, 88).toFixed(1)}%`;
    const yPct = `${clamp(screenY, 16, 78).toFixed(1)}%`;
    if (this._cache.telX !== xPct) {
      this._cache.telX = xPct;
      el.style.left = xPct;
    }
    if (this._cache.telY !== yPct) {
      this._cache.telY = yPct;
      el.style.top = yPct;
    }
  }

  showCombatTip(message, durationMs = 4500) {
    const el = this.ui.combatTip || (typeof document !== 'undefined' ? document.getElementById('combat-tip') : null);
    if (!el || !message) return;
    el.textContent = String(message);
    el.classList.remove('hidden');
    if (typeof window !== 'undefined' && typeof window.clearTimeout === 'function' && typeof window.setTimeout === 'function') {
      window.clearTimeout(this._combatTipTimer);
      this._combatTipTimer = window.setTimeout(() => el.classList.add('hidden'), durationMs);
    }
  }

  hideCombatTip() {
    const el = this.ui.combatTip || (typeof document !== 'undefined' ? document.getElementById('combat-tip') : null);
    if (!el) return;
    if (typeof window !== 'undefined' && typeof window.clearTimeout === 'function') {
      window.clearTimeout(this._combatTipTimer);
    }
    el.classList.add('hidden');
  }

  syncKeybindingHints(inputManager) {
    if (!inputManager || typeof inputManager.getBindingLabel !== 'function') return;
    const sc = this.ui.startControls || (typeof document !== 'undefined' ? document.getElementById('start-controls') : null);
    if (sc) {
      const nodes = sc.querySelectorAll('kbd[data-bind]');
      nodes.forEach((kbd) => {
        const action = kbd.dataset.bind;
        if (action) kbd.textContent = inputManager.getBindingLabel(action);
      });
    }
    if (this.ui.pauseMapButton) {
      this._setText('pmBtn', this.ui.pauseMapButton, `CITY MAP (${inputManager.getBindingLabel('map')})`);
    }
    if (this.ui.pausePhoneButton) {
      this._setText('ppBtn', this.ui.pausePhoneButton, `BRICK PHONE (${inputManager.getBindingLabel('phone')})`);
    }
    if (this.ui.pauseSettingsButton) {
      this._setText('psBtn', this.ui.pauseSettingsButton, `SETTINGS (${inputManager.getBindingLabel('settings')})`);
    }
    if (this.ui.pauseHint) {
      this._setText('pHint', this.ui.pauseHint, `Press ${inputManager.getBindingLabel('pause')} to return to the streets.`);
    }
  }

  showStereoBanner({ stationId = 'none', label = 'OFF', frequency = 'OFF', segmentTitle = '' } = {}) {
    const banner = this.ui?.stereoBanner;
    if (!banner) return;
    if (typeof window !== 'undefined' && typeof window.clearTimeout === 'function') {
      window.clearTimeout(this._stereoTimer);
      this._stereoTimer = null;
    }
    if (!stationId || stationId === 'none') {
      banner.classList.add('hidden');
      return;
    }
    if (this.ui.stereoFreq) this.ui.stereoFreq.textContent = String(frequency || 'FM');
    if (this.ui.stereoStation) this.ui.stereoStation.textContent = String(label || stationId).toUpperCase();
    if (this.ui.stereoSegment) this.ui.stereoSegment.textContent = String(segmentTitle || '1985 STEREO').toUpperCase();
    banner.classList.remove('hidden');
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      this._stereoTimer = window.setTimeout(() => {
        banner.classList.add('hidden');
        this._stereoTimer = null;
      }, 3200);
    }
  }

  updateDynoTrialHud(state) {
    const el = this.ui?.dynoTrialHud;
    if (!el) return;
    const active = Boolean(state && state.active);
    if (this._cache.dynoVis !== active) {
      this._cache.dynoVis = active;
      el.classList.toggle('hidden', !active);
    }
    if (!active) return;
    const dist = Math.min(402.3, Number(state.distanceMeters) || 0).toFixed(1);
    const elapsed = (Number(state.elapsedSec) || 0).toFixed(2);
    const zs = Number.isFinite(state.zeroSixtySec) ? `${state.zeroSixtySec.toFixed(2)}S` : '--';
    const pb = Number.isFinite(state.bestSec) ? `${state.bestSec.toFixed(2)}S` : '--';
    this._setText('dynoTxt', el, `1/4-MILE · ${dist}/402.3M · ${elapsed}S · 0–60 ${zs} · PB ${pb}`);
  }

  showOnboardingHint(message) {
    const el = this.ui?.onboardingHint;
    if (!el || !message) return;
    this._setText('onboardTxt', el, String(message));
    if (this._cache.onboardVis !== true) {
      this._cache.onboardVis = true;
      el.classList.remove('hidden');
    }
  }

  hideOnboardingHint() {
    const el = this.ui?.onboardingHint;
    if (!el) return;
    if (this._cache.onboardVis !== false) {
      this._cache.onboardVis = false;
      el.classList.add('hidden');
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
        this._setText('mTitle', ui.missionTitle, missionState.isCompleted() ? 'PALM MIRAGE IS YOURS' : 'PALM MIRAGE · 1985');
        this._setText('mCopy', ui.missionCopy, missionState.isCompleted()
          ? 'Open your Brick Phone (N) to manage Empire fronts or replay jobs.'
          : 'Cruise Ocean Mirage Strip, answer Sal’s payphone, or open Brick Phone (N).');
        this._setWidth('mProg', ui.missionProgress, missionState.isCompleted() ? '100%' : '0%');
        this._setText('mCount', ui.missionCount, missionState.isCompleted() ? `${missionState.state.completed} JOB COMPLETE · FREE ROAM` : 'FREE ROAM · NO ACTIVE JOB');
      }
      this.updateMissionTarget('', 0, 0, false);
    } else {
      const curObj = typeof missionState.getCurrentObjective === 'function' ? missionState.getCurrentObjective() : null;
      this._setText('mTitle', ui.missionTitle, def ? def.title : 'MISSION');
      this._setText('mCopy', ui.missionCopy, curObj?.label || `Reach checkpoint ${missionState.state.index + 1} of ${missionState.objectives.length}. Keep moving and watch the road.`);
      this._setWidth('mProg', ui.missionProgress, `${(missionState.getProgress() * 100).toFixed(1)}%`);
      this._setText('mCount', ui.missionCount, `ACTIVE JOB · ${Math.ceil(missionState.getTimeLeft())} SEC LEFT`);
    }
  }

  updateMissionTarget(label = '', hp = 0, maxHp = 0, visible = false) {
    const { ui } = this;
    if (!ui?.missionTargetBar) return;
    const show = Boolean(visible && maxHp > 0);
    if (this._cache.targetBarVis !== show) {
      this._cache.targetBarVis = show;
      ui.missionTargetBar.classList.toggle('hidden', !show);
    }
    if (!show) return;
    const pct = `${Math.max(0, Math.min(100, (hp / Math.max(1, maxHp)) * 100)).toFixed(1)}%`;
    this._setText('targetLbl', ui.missionTargetLabel, `${String(label || 'TARGET').toUpperCase()} · ${Math.max(0, Math.round(hp))}/${Math.round(maxHp)}`);
    this._setWidth('targetFill', ui.missionTargetFill, pct);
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
    if (!ui?.toast) return;
    ui.toast.textContent = message;
    ui.toast.classList.remove('hidden');
    if (typeof window !== 'undefined' && typeof window.clearTimeout === 'function' && typeof window.setTimeout === 'function') {
      window.clearTimeout(ui._toastTimer);
      ui._toastTimer = window.setTimeout(() => ui.toast.classList.add('hidden'), 2600);
    }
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
    // Legacy compatibility hook: route confirmed hits into clean 4-tick reticle hitmarker instead of noisy HIT/MISS popups
    if (hit) {
      this.showHitmarker('body');
    }
    if (this.ui?.combatFeedback) {
      this.ui.combatFeedback.classList.add('hidden');
    }
  }

  setTurfRaidStatus(status) {
    if (typeof document === 'undefined') return;
    const banner = document.getElementById('turf-raid-banner');
    if (!banner) return;
    if (!status) {
      banner.classList.add('hidden');
      banner.textContent = '';
      return;
    }
    banner.classList.remove('hidden');
    const zoneTag = status.inPerimeter ? 'DEFEND PERIMETER' : 'RESPOND TO FRONT';
    banner.innerHTML = `
      <span class="turf-raid-title">${status.frontName}</span>
      <span aria-hidden="true">·</span>
      <span class="turf-raid-meta">Wave ${status.wave}/${status.totalWaves}</span>
      <span aria-hidden="true">·</span>
      <span class="turf-raid-meta">${status.enemiesAlive} left</span>
      <span aria-hidden="true">·</span>
      <span class="turf-raid-timer">${status.timeRemainingSec}s</span>
      <span aria-hidden="true">·</span>
      <span class="turf-raid-zone">${zoneTag}</span>
    `;
  }
}
