import { clamp } from '../engine/Time.js';
import {
  getHudTheme,
  sanitizeCrosshairStyle,
  sanitizeSpeedUnit,
  formatSpeed,
  formatDistance,
  projectWorldToScreen,
} from '../data/hud-config.js';
import * as THREE from 'three';
import { promptActionForLabel, resolvePromptKey } from './prompt-key.js';

const escapeHtml = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

export class HUD {
  constructor(ui) {
    this.ui = ui;
    this.input = null;
    this._cache = Object.create(null);
    this._damagePool = [];
    this._damageCursor = 0;
    this._cashPopupPool = [];
    this._cashPopupCursor = 0;
    this._hitmarkerTimer = null;
    this._stereoTimer = null;
    this._arcTimers = [null, null, null, null, null, null];
    this.hudTheme = 'sunset';
    this.crosshairStyle = 'cross';
    this.speedUnit = 'kmh';
    this.waypoints3dEnabled = true;
    this._wpTempVec = new THREE.Vector3();
    this._wpPool = [];
  }

  setInput(input) {
    this.input = input || null;
    this._cache.promptSig = '';
    return this.input;
  }

  applyHudTheme(themeId = 'sunset') {
    const theme = getHudTheme(themeId);
    this.hudTheme = theme.id;
    if (typeof document !== 'undefined' && document.documentElement?.style?.setProperty) {
      document.documentElement.style.setProperty('--accent', theme.accent);
      document.documentElement.style.setProperty('--accent-alt', theme.accentAlt);
      document.documentElement.style.setProperty('--accent-soft', theme.accentSoft);
      document.documentElement.dataset.hudTheme = theme.id;
    }
    return theme;
  }

  setCrosshairStyle(styleId = 'cross') {
    const clean = sanitizeCrosshairStyle(styleId);
    this.crosshairStyle = clean;
    const el = this.ui?.crosshair || (typeof document !== 'undefined' ? document.getElementById('crosshair') : null);
    if (el && el.dataset) {
      el.dataset.style = clean;
    }
    return clean;
  }

  setSpeedUnit(unit = 'kmh') {
    const clean = sanitizeSpeedUnit(unit);
    this.speedUnit = clean;
    const unitEl = this.ui?.speedUnit || (typeof document !== 'undefined' ? document.querySelector('.speed-unit') : null);
    if (unitEl) unitEl.textContent = clean === 'mph' ? 'MPH' : 'KM/H';
    return clean;
  }

  setWaypoints3dEnabled(enabled = true) {
    this.waypoints3dEnabled = Boolean(enabled);
    if (!this.waypoints3dEnabled) {
      for (const el of this._wpPool) el.classList.add('hidden');
    }
  }

  updateWaypoints3D(waypoints = [], camera = null, focusPos = null, width = 1280, height = 720) {
    if (typeof document === 'undefined') return;
    if (!this._wpLayerEl) this._wpLayerEl = document.getElementById('waypoints-3d-layer');
    const layer = this._wpLayerEl;
    if (!layer) return;
    if (!this.waypoints3dEnabled || !camera || !Array.isArray(waypoints) || waypoints.length === 0) {
      for (const el of this._wpPool) {
        if (!el._wpHidden) { el.classList.add('hidden'); el._wpHidden = true; }
      }
      return;
    }
    const maxCount = Math.min(4, waypoints.length);
    while (this._wpPool.length < maxCount) {
      const node = document.createElement('div');
      node.className = 'wp-beacon hidden';
      node.innerHTML = '<span class="wp-diamond">◆</span><span class="wp-label"></span><span class="wp-dist tabular-nums"></span>';
      node._wpHidden = true;
      node._wpDm = node.querySelector('.wp-diamond');
      node._wpLb = node.querySelector('.wp-label');
      node._wpDt = node.querySelector('.wp-dist');
      node._wpLastHex = '';
      node._wpLastLabel = '';
      node._wpLastDist = '';
      node._wpLastTransform = '';
      layer.appendChild(node);
      this._wpPool.push(node);
    }
    for (let i = 0; i < this._wpPool.length; i++) {
      const el = this._wpPool[i];
      if (i >= maxCount) {
        if (!el._wpHidden) { el.classList.add('hidden'); el._wpHidden = true; }
        continue;
      }
      const wp = waypoints[i];
      const proj = projectWorldToScreen(wp.position, camera, width, height, this._wpTempVec);
      if (!proj.visible) {
        if (!el._wpHidden) { el.classList.add('hidden'); el._wpHidden = true; }
        continue;
      }
      const dist = focusPos
        ? Math.hypot((wp.position.x || 0) - (focusPos.x || 0), (wp.position.z || 0) - (focusPos.z || 0))
        : 0;
      if (el._wpHidden) { el.classList.remove('hidden'); el._wpHidden = false; }
      const clampedStr = proj.clamped ? 'true' : 'false';
      if (el.dataset.clamped !== clampedStr) el.dataset.clamped = clampedStr;
      const tf = `translate3d(${Math.round(proj.x)}px, ${Math.round(proj.y)}px, 0) translate(-50%, -50%)`;
      if (el._wpLastTransform !== tf) { el.style.transform = tf; el._wpLastTransform = tf; }
      const hex = wp.color !== undefined ? `#${Number(wp.color).toString(16).padStart(6, '0')}` : 'var(--accent)';
      if (el._wpDm && el._wpLastHex !== hex) { el._wpDm.style.color = hex; el._wpLastHex = hex; }
      const labelText = String(wp.label || '').toUpperCase().slice(0, 18);
      if (el._wpLb && el._wpLastLabel !== labelText) { el._wpLb.textContent = labelText; el._wpLastLabel = labelText; }
      const distText = formatDistance(dist, this.speedUnit);
      if (el._wpDt && el._wpLastDist !== distText) { el._wpDt.textContent = distText; el._wpLastDist = distText; }
    }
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

    const speedMps = mounted ? Math.abs(carState?.velocity || 0) : Math.hypot(playerState.velocity.x, playerState.velocity.z);
    const fmt = formatSpeed(speedMps, this.speedUnit);
    this._setText('spd', ui.speed, String(fmt.value).padStart(2, '0'));
    if (ui.speedUnit) this._setText('spdUnit', ui.speedUnit, fmt.unitLabel);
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
    if (typeof document !== 'undefined') {
      const eq = this._radioEqEl || document.getElementById('radio-eq');
      if (eq) {
        this._radioEqEl = eq;
        eq.classList.toggle('hidden', !show);
      }
    }
  }

  /**
   * Update the corner live drift combo gauge. Safe no-op in headless environments.
   * @param {{active:boolean,mult?:number,dist?:number,holdRatio?:number}|null} state
   */
  updateShiftLights(speedMps = 0, maxSpeedMps = 42, boosting = false, visible = false) {
    if (typeof document === 'undefined') return;
    const bar = this._shiftLightBar || document.getElementById('shift-light-bar');
    if (!bar) return;
    this._shiftLightBar = bar;
    bar.classList.toggle('hidden', !visible);
    if (!visible) return;
    const ratio = Math.max(0, Math.min(1, (Number(speedMps) || 0) / Math.max(8, Number(maxSpeedMps) || 42)));
    const lit = boosting ? 8 : Math.round(ratio * 8);
    bar.classList.toggle('boosting', Boolean(boosting));
    bar.classList.toggle('redline', !boosting && ratio >= 0.88);
    const segs = bar.querySelectorAll('i');
    for (let i = 0; i < segs.length; i += 1) {
      segs[i].classList.toggle('on', i < lit);
    }
  }

  updateConvoyBar(convoyWp, dist = Infinity) {
    if (typeof document === 'undefined') return;
    const bar = this._convoyBar || document.getElementById('convoy-hud-bar');
    if (!bar) return;
    this._convoyBar = bar;
    const show = Boolean(convoyWp && Number.isFinite(dist) && dist <= 70);
    bar.classList.toggle('hidden', !show);
    if (!show) return;
    const fill = this._convoyFill || document.getElementById('convoy-hud-fill');
    const txt = this._convoyText || document.getElementById('convoy-hud-text');
    this._convoyFill = fill;
    this._convoyText = txt;
    const pct = Math.round(Math.max(0, Math.min(1, convoyWp.hpRatio ?? 1)) * 100);
    bar.dataset.low = pct <= 35 ? 'true' : 'false';
    if (fill) fill.style.width = `${pct}%`;
    if (txt) txt.textContent = `GOLD CONVOY · ${pct}% · ${Math.round(dist)}M`;
  }

  formatHeadingCardinal(yawRad = 0) {
    const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    const deg = (((Number(yawRad) || 0) * 180) / Math.PI % 360 + 360) % 360;
    return dirs[Math.round(deg / 45) % 8];
  }

  updateHeadingCompass(yawRad = 0) {
    if (typeof document === 'undefined') return this.formatHeadingCardinal(yawRad);
    const el = this._headingEl || document.getElementById('hud-heading-cardinal');
    const dir = this.formatHeadingCardinal(yawRad);
    if (el) {
      this._headingEl = el;
      this._setText('headingDir', el, dir);
    }
    return dir;
  }

  updateDriftCombo(state) {
    if (typeof document === 'undefined') return;
    const box = this._driftBox || document.getElementById('drift-combo-gauge');
    if (!box) return;
    this._driftBox = box;
    if (!state || !state.active || (state.dist || 0) < 4) {
      if (this._cache.driftVis !== false) {
        this._cache.driftVis = false;
        box.classList.add('hidden');
      }
      return;
    }
    if (this._cache.driftVis !== true) {
      this._cache.driftVis = true;
      box.classList.remove('hidden');
    }
    const multEl = this._driftMult || document.getElementById('drift-combo-mult');
    const distEl = this._driftDist || document.getElementById('drift-combo-dist');
    const fillEl = this._driftFill || document.getElementById('drift-combo-fill');
    this._driftMult = multEl;
    this._driftDist = distEl;
    this._driftFill = fillEl;
    this._setText('driftMult', multEl, `×${Number(state.mult || 1).toFixed(1)}`);
    this._setText('driftDist', distEl, `${Math.round(state.dist || 0)}M`);
    this._setWidth('driftFill', fillEl, `${Math.round(clamp(state.holdRatio ?? 1, 0, 1) * 100)}%`);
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
    const pcr = typeof document !== 'undefined' ? document.querySelector('.pause-controls-ref') : null;
    if (pcr) {
      const nodes = pcr.querySelectorAll('kbd[data-bind]');
      nodes.forEach((kbd) => {
        const action = kbd.dataset.bind;
        if (!action) return;
        if (action === 'move_forward') {
          const w = inputManager.getBindingLabel('move_forward');
          const a = inputManager.getBindingLabel('move_left');
          const s = inputManager.getBindingLabel('move_backward');
          const d = inputManager.getBindingLabel('move_right');
          kbd.textContent = `${w}/${a}/${s}/${d}`;
        } else {
          kbd.textContent = inputManager.getBindingLabel(action);
        }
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
    if (typeof document !== 'undefined') {
      const radioBadge = document.getElementById('radio-badge');
      if (radioBadge) {
        radioBadge.title = `Click to switch FM station (${inputManager.getBindingLabel('radio')})`;
      }
      const pcrCareer = document.getElementById('pause-career-button');
      if (pcrCareer) pcrCareer.textContent = 'CAREER (F2)';
      const pcrReplay = document.getElementById('pause-replay-button');
      if (pcrReplay) pcrReplay.textContent = 'REPLAY (SHIFT+H)';
      const adsSelect = document.getElementById('select-ads-mode');
      if (adsSelect && adsSelect.options?.length >= 2) {
        const aimLbl = inputManager.getBindingLabel('aim_guard');
        adsSelect.options[0].textContent = `Hold RMB / ${aimLbl}`;
        adsSelect.options[1].textContent = `Toggle RMB / ${aimLbl}`;
      }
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
        this._setText('mCopy', ui.missionCopy, activityHud.subtitle || `Checkpoint ${(activityHud.index || 0) + 1} of ${activityHud.total || 1}. Follow the teal beacon.`);
        const pct = Math.max(0, Math.min(100, (Number(activityHud.progress) || 0) * 100));
        this._setWidth('mProg', ui.missionProgress, `${pct.toFixed(1)}%`);
        this._setText('mCount', ui.missionCount, activityHud.countLabel || `SIDE ACTIVITY · ${Math.ceil(activityHud.timeLeft ?? activityHud.timerSec ?? 0)} SEC LEFT`);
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

  showPrompt(label, key, options = {}) {
    const { ui } = this;
    if (!label) {
      this.hidePrompt();
      return;
    }
    if (options.blocked) {
      this.hidePrompt();
      return;
    }
    const inputMode = options.inputMode || this.input?.lastInputSource || 'keyboard';
    const action = options.action || promptActionForLabel(label);
    const keyLabel = options.keyLabel || resolvePromptKey(this.input, action, inputMode, key);
    const signature = `${inputMode}:${keyLabel}:${label}`;
    if (this._cache.promptSig !== signature) {
      this._cache.promptSig = signature;
      ui.prompt.innerHTML = `<kbd data-input-mode="${escapeHtml(inputMode)}">${escapeHtml(keyLabel)}</kbd><span>${escapeHtml(label)}</span>`;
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

  /**
   * Show a floating popup above center screen for cash gains, drift combos, boosts, or heals.
   * Safe no-op when running headless without document.
   * @param {string} text
   * @param {'cash'|'combo'|'boost'|'heal'} [variant]
   */
  showCashPopup(text, variant = 'cash') {
    if (typeof document === 'undefined' || !text) return;
    const container = this.ui?.cashPopupLayer || document.getElementById('cash-popup-layer');
    if (!container) return;
    if (this._cashPopupPool.length === 0) {
      for (let i = 0; i < 8; i += 1) {
        const node = document.createElement('div');
        node.style.display = 'none';
        container.appendChild(node);
        this._cashPopupPool.push({ el: node, timer: null });
      }
    }
    const slot = this._cashPopupPool[this._cashPopupCursor];
    this._cashPopupCursor = (this._cashPopupCursor + 1) % this._cashPopupPool.length;
    if (slot.timer && typeof window !== 'undefined') window.clearTimeout(slot.timer);
    const el = slot.el;
    const safeVariant = ['cash', 'combo', 'boost', 'heal'].includes(variant) ? variant : 'cash';
    el.className = `cash-popup ${safeVariant}`;
    el.textContent = String(text);
    const jx = Math.round((Math.random() - 0.5) * 90);
    el.style.left = `calc(50% + ${jx}px)`;
    el.style.top = '40%';
    el.style.display = 'block';
    void el.offsetWidth;
    if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
      slot.timer = window.setTimeout(() => {
        el.style.display = 'none';
        slot.timer = null;
      }, 1380);
    }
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
