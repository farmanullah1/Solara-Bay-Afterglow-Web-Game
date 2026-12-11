import { clamp } from '../engine/Time.js';

export class HUD {
  constructor(ui) {
    this.ui = ui;
  }

  update(playerState, carState, missionState, district, weaponDisplay = null) {
    const { ui } = this;
    ui.cash.textContent = `$${Math.round(playerState.cash).toLocaleString('en-US')}`;
    if (ui.weaponValue && weaponDisplay) {
      ui.weaponValue.textContent = String(weaponDisplay).toUpperCase();
    }
    const mounted = Boolean(playerState.inVehicle || playerState.inBoat || playerState.inPlane);
    if (mounted) {
      ui.health.style.width = `${carState.health}%`;
      ui.healthValue.textContent = `${Math.round(carState.health)}%`;
      ui.health.style.background = carState.health < 40 ? 'linear-gradient(90deg,#ff6b6b,#ff4d4d)' : 'linear-gradient(90deg,#ffb48a,#be9cff)';
    } else {
      ui.health.style.width = `${playerState.health}%`;
      ui.healthValue.textContent = `${Math.round(playerState.health)}%`;
      ui.health.style.background = playerState.health < 30 ? 'linear-gradient(90deg,#ff6b6b,#ff4d4d)' : 'linear-gradient(90deg,#9dd9c8,#d4e5ae)';
    }
    const speed = mounted ? Math.abs(carState.velocity) * 3.6 : Math.hypot(playerState.velocity.x, playerState.velocity.z) * 3.6;
    ui.speed.textContent = String(Math.round(speed)).padStart(2, '0');
    ui.vehicleState.textContent = mounted
      ? (carState.defName || 'COUPE / SPORT')
      : (playerState.swimming ? 'SWIMMING' : 'ON FOOT');
    if (ui.boostFill) {
      const boostPct = playerState.inVehicle && typeof carState.boost === 'number' ? clamp(carState.boost, 0, 100) : 0;
      ui.boostFill.style.width = `${Math.round(boostPct)}%`;
      ui.boostFill.classList.toggle('boosting', Boolean(playerState.inVehicle && carState.boosting));
    }
    if (ui.gearValue) {
      if (!mounted) {
        ui.gearValue.textContent = '-';
      } else if (playerState.inPlane) {
        ui.gearValue.textContent = `ALT ${Math.round(carState.altitude || 0)}M`;
      } else if (carState.velocity < -0.5) {
        ui.gearValue.textContent = 'GR';
      } else {
        const kmh = Math.abs(carState.velocity) * 3.6;
        ui.gearValue.textContent = kmh < 2 ? 'GN' : `G${carState.gear || Math.min(5, Math.max(1, Math.ceil(kmh / 32)))}`;
      }
    }
    ui.district.textContent = district;
    ui.mapDistrict.textContent = district;
    if (missionState.active) {
      ui.missionCount.textContent = `ACTIVE JOB · ${Math.ceil(missionState.getTimeLeft())} SEC LEFT`;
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
    el.textContent = label;
    el.classList.toggle('alert', isAlert);
    el.classList.toggle('hidden', !isActive);
  }

  setRadioStation(label = 'OFF', show = false) {
    const el = this.ui.radioBadge;
    if (!el) return;
    el.textContent = `RADIO · ${label || 'OFF'}`;
    el.classList.toggle('hidden', !show);
  }

  setWanted(level) {
    if (!this.ui.wanted) return;
    const clamped = Math.max(0, Math.min(5, Math.floor(level || 0)));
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
    el.classList.toggle('hidden', !visible);
    if (!visible) return;
    el.style.setProperty('--spread', `${Math.max(4, Math.min(34, spreadPx)).toFixed(1)}px`);
    el.classList.toggle('reloading', Boolean(reloading));
    el.classList.toggle('cover', Boolean(inCover));
    el.classList.toggle('peeking', Boolean(inCover && peeking));
    const fill = this.ui.crosshairReloadFill || (typeof document !== 'undefined' ? document.getElementById('crosshair-reload-fill') : null);
    if (fill) {
      fill.style.width = `${Math.round(Math.max(0, Math.min(1, reloadProgress)) * 100)}%`;
    }
  }

  updateMission(missionState) {
    const { ui } = this;
    const def = missionState.getDefinition();
    if (!missionState.isActive()) {
      ui.missionTitle.textContent = missionState.isCompleted() ? 'THE CITY IS STILL YOURS' : 'THE CITY IS YOURS';
      ui.missionCopy.textContent = missionState.isCompleted() ? 'Take another lap, explore the marina or save your progress.' : 'Explore the waterfront. Find the orange coupe or take a walk.';
      ui.missionProgress.style.width = missionState.isCompleted() ? '100%' : '0%';
      ui.missionCount.textContent = missionState.isCompleted() ? `${missionState.state.completed} JOB COMPLETE · FREE ROAM` : 'FREE ROAM · NO ACTIVE JOB';
    } else {
      ui.missionTitle.textContent = def ? def.title : 'MISSION';
      ui.missionCopy.textContent = `Reach checkpoint ${missionState.state.index + 1} of ${missionState.objectives.length}. Keep moving and watch the road.`;
      ui.missionProgress.style.width = `${missionState.getProgress() * 100}%`;
      ui.missionCount.textContent = `ACTIVE JOB · ${Math.ceil(missionState.getTimeLeft())} SEC LEFT`;
    }
  }

  showPrompt(label, key) {
    const { ui } = this;
    if (!label) { ui.prompt.classList.add('hidden'); return; }
    ui.prompt.innerHTML = `<kbd>${key}</kbd><span>${label}</span>`;
    ui.prompt.classList.remove('hidden');
  }

  hidePrompt() { this.ui.prompt.classList.add('hidden'); }

  toast(message) {
    const { ui } = this;
    ui.toast.textContent = message;
    ui.toast.classList.remove('hidden');
    window.clearTimeout(ui._toastTimer);
    ui._toastTimer = window.setTimeout(() => ui.toast.classList.add('hidden'), 2600);
  }

  showDamageNumber(amount, position, isPlayer = false) {
    const { ui } = this;
    const el = document.createElement('div');
    el.className = `damage-number ${isPlayer ? 'player' : 'target'}`;
    el.textContent = `-${Math.round(amount)}`;
    ui.damageNumbers.appendChild(el);
    const rect = ui.combatFeedback.getBoundingClientRect();
    // Project 3D world position to screen - approximate using canvas center + offset
    // We don't have camera projection here, so place at center with random offset
    const cx = window.innerWidth / 2;
    const cy = window.innerHeight / 2;
    const jx = (Math.random() - 0.5) * 60;
    const jy = (Math.random() - 0.5) * 60;
    el.style.left = `${cx + jx}px`;
    el.style.top = `${cy + jy}px`;
    window.setTimeout(() => el.remove(), 1200);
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
