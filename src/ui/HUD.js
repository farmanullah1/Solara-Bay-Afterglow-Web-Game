import { clamp } from '../engine/Time.js';

export class HUD {
  constructor(ui) {
    this.ui = ui;
  }

  update(playerState, carState, missionState, district) {
    const { ui } = this;
    ui.cash.textContent = `$${Math.round(playerState.cash).toLocaleString('en-US')}`;
    if (playerState.inVehicle) {
      ui.health.style.width = `${carState.health}%`;
      ui.healthValue.textContent = `${Math.round(carState.health)}%`;
      ui.health.style.background = carState.health < 40 ? 'linear-gradient(90deg,#ff6b6b,#ff4d4d)' : 'linear-gradient(90deg,#ffb48a,#be9cff)';
    } else {
      ui.health.style.width = `${playerState.health}%`;
      ui.healthValue.textContent = `${Math.round(playerState.health)}%`;
      ui.health.style.background = 'linear-gradient(90deg,#9dd9c8,#d4e5ae)';
    }
    const speed = playerState.inVehicle ? Math.abs(carState.velocity) * 3.6 : Math.hypot(playerState.velocity.x, playerState.velocity.z) * 3.6;
    ui.speed.textContent = String(Math.round(speed)).padStart(2, '0');
    ui.vehicleState.textContent = playerState.inVehicle ? (carState.defName || 'COUPE / SPORT') : 'ON FOOT';
    ui.district.textContent = district;
    ui.mapDistrict.textContent = district;
    if (missionState.active) {
      ui.missionCount.textContent = `ACTIVE JOB · ${Math.ceil(missionState.getTimeLeft())} SEC LEFT`;
    }
  }

  setWanted(level) {
    const stars = this.ui.wanted.querySelectorAll('.star');
    stars.forEach((star, i) => star.classList.toggle('active', i < level));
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
}
