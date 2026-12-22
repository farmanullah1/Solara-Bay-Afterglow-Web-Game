import { eventBus } from './EventBus.js';
import { getMission, getMissionIds, isMissionUnlocked } from '../data/missions/index.js';
import { getVehicleDef } from '../data/vehicles/vehicle-catalog.js';
import { RADIO_STATION_LIST, RADIO_STATION_LABELS } from '../data/audio/audio-catalog.js';
import { getEmpireMissionId } from '../gameplay/economy/EmpireSystem.js';
import { MINIGAME_DEFS } from '../gameplay/MiniGameSystem.js';
import { REMOTE_IMPOUND_TOW_FEE } from '../gameplay/economy/EconomySystem.js';
import { wantedSystem } from '../gameplay/WantedSystem.js';
import { audio } from '../audio/AudioSystem.js';

export const BRIBE_COOLDOWN_MS = 90000;

export function computeBribeCost(wantedLevel) {
  const lvl = Math.max(0, Math.floor(Number(wantedLevel) || 0));
  if (lvl <= 0) return 0;
  return lvl <= 3 ? 600 : 1200;
}

export function evaluateBribeAvailability({
  wantedLevel = 0,
  cash = 0,
  missionActive = false,
  nowMs = 0,
  cooldownUntil = 0,
} = {}) {
  const cost = computeBribeCost(wantedLevel);
  if (missionActive) {
    return { allowed: false, reason: 'mission_locked', cost, remainingCooldownMs: 0 };
  }
  if (wantedLevel <= 0) {
    return { allowed: false, reason: 'no_heat', cost: 0, remainingCooldownMs: 0 };
  }
  const rem = Math.max(0, (Number(cooldownUntil) || 0) - (Number(nowMs) || 0));
  if (rem > 0) {
    return { allowed: false, reason: 'cooldown', cost, remainingCooldownMs: rem };
  }
  if ((Number(cash) || 0) < cost) {
    return { allowed: false, reason: 'insufficient_funds', cost, remainingCooldownMs: 0 };
  }
  return { allowed: true, reason: 'ready', cost, remainingCooldownMs: 0 };
}

export function formatCooldownSec(ms) {
  return `${Math.max(1, Math.ceil((Number(ms) || 0) / 1000))}S`;
}

export function computeDistrictSignalBars(districtName = '') {
  const upper = String(districtName || '').toUpperCase();
  if (upper.includes('MIRAGE DOWNTOWN') || upper.includes('GLASSLINE') || upper.includes('OCEAN MIRAGE')) return 5;
  if (upper.includes('CORAL') || upper.includes('BAYOU')) return 3;
  return 4;
}

export class PhoneController {
  constructor(app) {
    this.app = app;
  }

  open(tab = null) {
    const { app } = this;
    const { ui } = app;
    if (!ui?.phoneScreen) return;
    if (typeof document !== 'undefined' && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (app.weaponWheel) app.weaponWheel.close(false);
    app.paused = true;
    app._clearHeldInputs();
    app.hud.hidePrompt();
    if (tab && ['contacts', 'empire', 'activities', 'stats'].includes(tab)) {
      app._phoneTab = tab;
    }
    ui.phoneScreen.classList.remove('hidden');
    this.render();
    if (app.focusManager) app.focusManager.activate(ui.phoneScreen);
  }

  close() {
    const { app } = this;
    const { ui } = app;
    if (ui?.phoneScreen) ui.phoneScreen.classList.add('hidden');
    if (app.focusManager && ui?.phoneScreen) app.focusManager.deactivate(ui.phoneScreen);
    app.paused = false;
  }

  updateHardwareHeader() {
    const { app } = this;
    const { ui } = app;
    if (!ui) return;
    const focus = app.getFocusPosition?.();
    const district = focus && app.districtFor ? app.districtFor(focus) : 'OCEAN MIRAGE STRIP';
    const bars = computeDistrictSignalBars(district);
    const totalVault = app.empireSystem?.getTotalVaultCash?.() || 0;
    const hour = Math.floor(((app.gameSeconds || 0) / 3600) % 24);
    const batteryPct = 68 + ((24 - hour) % 30);

    if (ui.phoneLcdSignal) ui.phoneLcdSignal.textContent = `SIG ${bars}/5`;
    if (ui.phoneLcdBattery) ui.phoneLcdBattery.textContent = `BAT ${batteryPct}%`;
    if (ui.phoneLcdDistrict) ui.phoneLcdDistrict.textContent = String(district).toUpperCase();
    if (ui.phoneLcdVault) {
      ui.phoneLcdVault.textContent = totalVault > 0
        ? `VAULT $${Math.round(totalVault).toLocaleString('en-US')}`
        : 'VAULT CLEAR';
    }
  }

  executeCorruptBribe() {
    const { app } = this;
    const wantedLevel = wantedSystem.getLevel();
    const nowMs = Date.now();
    const status = evaluateBribeAvailability({
      wantedLevel,
      cash: app.economy.getCash(),
      missionActive: Boolean(app.mission?.isActive?.()),
      nowMs,
      cooldownUntil: app.bribeCooldownUntil || 0,
    });
    if (!status.allowed) {
      if (status.reason === 'cooldown') {
        app.hud.toast(`DISPATCHER COOLING OFF · ${formatCooldownSec(status.remainingCooldownMs)}`);
      } else if (status.reason === 'insufficient_funds') {
        app.hud.toast(`NEED $${status.cost.toLocaleString('en-US')} TO CLEAR HEAT`);
      } else if (status.reason === 'mission_locked') {
        app.hud.toast('BRIBE LOCKED DURING STORY OR EMPIRE CONTRACT');
      } else {
        app.hud.toast('NO ACTIVE POLICE HEAT TO WIPE');
      }
      return { success: false, reason: status.reason };
    }

    if (!app.economy.spendCash(status.cost)) {
      return { success: false, reason: 'insufficient_funds' };
    }
    app.playerState.cash = app.economy.getCash();
    app.bribeCooldownUntil = nowMs + BRIBE_COOLDOWN_MS;
    wantedSystem.forceHeat(0, 'corrupt_bribe');
    app.playerState.wanted = 0;
    app.police?.deactivateAll?.();
    app.hud.setWanted(0);
    app.hud.setLawStatus(app.trafficLaw?.getHudLabel?.() || 'CLEAR');
    app._lastWantedLevel = 0;
    app._lastWantedActive = false;
    eventBus.emit('wanted:changed', { level: 0, active: false, reason: 'corrupt_bribe', heat: 0 });
    eventBus.emit('bribe:applied', {
      cost: status.cost,
      prevLevel: wantedLevel,
      cooldownUntil: app.bribeCooldownUntil,
      contact: 'Corrupt Precinct Contact',
    });
    audio.playBeep(680, 'triangle', 0.14);
    app.hud.toast(`PRECINCT RECORDS WIPED · -$${status.cost.toLocaleString('en-US')}`);
    app.updateHUD();
    app.saveGame();
    this.render();
    return { success: true, cost: status.cost, wantedCleared: wantedLevel };
  }

  executeRemoteImpoundTow(defId) {
    const { app } = this;
    const res = app.economy.remoteImpoundRelease(defId, REMOTE_IMPOUND_TOW_FEE);
    if (!res.success) {
      app.hud.toast(res.reason === 'insufficient_funds'
        ? `NEED $${REMOTE_IMPOUND_TOW_FEE} FOR IMPOUND TOW`
        : 'VEHICLE NOT IN IMPOUND');
      return res;
    }
    app.playerState.cash = app.economy.getCash();
    app._spawnOrRetrieveOwnedVehicle?.(defId);
    const def = getVehicleDef(defId);
    audio.playBeep(720, 'triangle', 0.12);
    app.hud.toast(`TOWED TO SAL'S GARAGE · ${def.name.toUpperCase()} (-$${res.cost})`);
    app.updateHUD();
    app.saveGame();
    this.render();
    return res;
  }

  async render() {
    const { app } = this;
    const { ui } = app;
    const container = ui?.phoneContent;
    if (!container || typeof document === 'undefined') return;
    const tab = ['contacts', 'empire', 'activities', 'stats'].includes(app._phoneTab) ? app._phoneTab : 'contacts';
    app._phoneTab = tab;
    if (ui.phoneTabContacts) ui.phoneTabContacts.classList.toggle('active', tab === 'contacts');
    if (ui.phoneTabEmpire) ui.phoneTabEmpire.classList.toggle('active', tab === 'empire');
    if (ui.phoneTabActivities) ui.phoneTabActivities.classList.toggle('active', tab === 'activities');
    if (ui.phoneTabStats) ui.phoneTabStats.classList.toggle('active', tab === 'stats');
    const cash = app.economy.getCash();
    if (ui.phoneCash) ui.phoneCash.textContent = `$${Math.round(cash).toLocaleString('en-US')}`;
    this.updateHardwareHeader();

    if (tab === 'contacts') {
      container.innerHTML = '<div class="shop-item-desc">DIALING PALM MIRAGE NETWORK...</div>';
      const ids = getMissionIds();
      const context = {
        storyFlags: app.economy.storyFlags,
        reputation: app.economy.reputation,
        unlockedDistricts: Array.from(app.economy.unlockedDistricts),
        ownedVehicles: app.economy.ownedVehicles,
        gameSeconds: app.gameSeconds,
      };
      const entries = await Promise.all(ids.map(async (id) => ({
        id,
        def: await getMission(id),
        unlocked: await isMissionUnlocked(id, app._completedMissions, context),
      })));
      if (app._phoneTab !== 'contacts') return;
      container.innerHTML = '';

      const favorHeader = document.createElement('div');
      favorHeader.className = 'group-title';
      favorHeader.textContent = 'Corrupt Contacts & Favors';
      container.appendChild(favorHeader);

      const wantedLevel = wantedSystem.getLevel();
      const bribeState = evaluateBribeAvailability({
        wantedLevel,
        cash,
        missionActive: Boolean(app.mission?.isActive?.()),
        nowMs: Date.now(),
        cooldownUntil: app.bribeCooldownUntil || 0,
      });
      const bribeRow = document.createElement('div');
      bribeRow.className = 'shop-item';
      const bribeDesc = bribeState.reason === 'mission_locked'
        ? 'Locked during active story or empire jobs'
        : (bribeState.reason === 'cooldown'
          ? `Dispatcher cooling off · ${formatCooldownSec(bribeState.remainingCooldownMs)} left`
          : (wantedLevel <= 0
            ? 'No active warrants · $600 (1–3★) / $1,200 (4–5★)'
            : `Clear ${wantedLevel}★ police heat immediately · 90s cooldown`));
      bribeRow.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">Corrupt Precinct Contact</span><span class="shop-item-desc">${bribeDesc}</span></div>`;
      const bribeBtn = document.createElement('button');
      bribeBtn.type = 'button';
      bribeBtn.className = 'shop-btn';
      bribeBtn.textContent = wantedLevel > 0 ? `WIPE HEAT $${bribeState.cost}` : 'NO HEAT';
      bribeBtn.disabled = !bribeState.allowed;
      bribeBtn.addEventListener('click', () => this.executeCorruptBribe());
      bribeRow.appendChild(bribeBtn);
      container.appendChild(bribeRow);

      const impoundedIds = Object.keys(app.economy.ownedVehicles || {}).filter((vid) => app.economy.isVehicleImpounded(vid));
      for (const vid of impoundedIds) {
        const def = getVehicleDef(vid);
        const towRow = document.createElement('div');
        towRow.className = 'shop-item';
        towRow.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">Marina Impound Tow · ${def.name}</span><span class="shop-item-desc">Remote release &amp; tow straight to Sal's Auto Works</span></div>`;
        const towBtn = document.createElement('button');
        towBtn.type = 'button';
        towBtn.className = 'shop-btn';
        towBtn.textContent = `TOW $${REMOTE_IMPOUND_TOW_FEE}`;
        towBtn.disabled = cash < REMOTE_IMPOUND_TOW_FEE;
        towBtn.addEventListener('click', () => this.executeRemoteImpoundTow(vid));
        towRow.appendChild(towBtn);
        container.appendChild(towRow);
      }

      const jobHeader = document.createElement('div');
      jobHeader.className = 'group-title';
      jobHeader.style.marginTop = '10px';
      jobHeader.textContent = 'Story Contracts';
      container.appendChild(jobHeader);

      for (const { id, def, unlocked } of entries) {
        if (!def) continue;
        const completed = app._completedMissions.includes(id);
        const speaker = app._resolveMissionSpeaker(def);
        const payout = Math.round((def.rewards?.cash ?? def.reward ?? 1000) * app.difficulty.rewardMultiplier);
        const row = document.createElement('div');
        row.className = 'shop-item';
        const info = document.createElement('div');
        info.className = 'shop-item-info';
        info.innerHTML = `<span class="shop-item-name">${speaker} · ${def.title}</span><span class="shop-item-desc">${completed ? 'Cleared' : (unlocked ? 'Contract open' : 'Locked by story')} · $${payout.toLocaleString('en-US')}</span>`;
        row.appendChild(info);

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shop-btn';
        btn.textContent = completed ? 'REPLAY' : (unlocked ? 'ACCEPT' : 'LOCKED');
        btn.disabled = !unlocked || app.mission.isActive();
        btn.addEventListener('click', async () => {
          this.close();
          await app.openMissionBrief(id, { exitInteriorOnAccept: Boolean(app.interiorManager?.isInside?.()) });
        });
        row.appendChild(btn);
        container.appendChild(row);
      }
      return;
    }

    if (tab === 'empire') {
      container.innerHTML = '';
      const totalDaily = app.empireSystem.getTotalDailyIncome();
      const totalVault = app.empireSystem.getTotalVaultCash();
      const summary = document.createElement('div');
      summary.className = 'phone-summary-bar';
      summary.innerHTML = `
        <div class="phone-stat-cell"><span>FRONTS OWNED</span><strong>${app.empireSystem.getOwnedCount()}/4</strong></div>
        <div class="phone-stat-cell"><span>DAILY INCOME</span><strong>$${totalDaily.toLocaleString('en-US')}/DAY</strong></div>
        <div class="phone-stat-cell"><span>SAFE VAULTS</span><strong>$${totalVault.toLocaleString('en-US')}</strong></div>
      `;
      container.appendChild(summary);

      if (totalVault > 0) {
        const colBtn = document.createElement('button');
        colBtn.type = 'button';
        colBtn.className = 'secondary-button';
        colBtn.style.marginBottom = '10px';
        colBtn.textContent = `COLLECT ALL VAULTS (+$${totalVault.toLocaleString('en-US')})`;
        colBtn.addEventListener('click', () => {
          const res = app.empireSystem.collectAllVaults();
          if (res.success) {
            app.playerState.cash = app.economy.getCash();
            app.hud.toast(`EMPIRE PROFITS COLLECTED · +$${res.amount.toLocaleString('en-US')}`);
            app.updateHUD();
            app.saveGame();
            this.render();
          }
        });
        container.appendChild(colBtn);
      }
      if (app.turfWarController) {
        const factions = app.turfWarController.getFactionSummary();
        const fWrap = document.createElement('div');
        fWrap.className = 'turf-faction-panel';
        for (const fac of factions) {
          const row = document.createElement('div');
          row.className = 'turf-faction-row';
          row.innerHTML = `
            <span class="turf-faction-name">${fac.label}</span>
            <span class="turf-faction-meta">${fac.tierLabel} · ${fac.reputation}/100${fac.discountPct > 0 ? ` · ${fac.discountPct}% Off` : ''}</span>
          `;
          fWrap.appendChild(row);
        }
        const canRaid = app.empireSystem.getOwnedCount() > 0 && !app.turfWarController.isRaidActive() && !app.mission?.isActive?.();
        const raidBtn = document.createElement('button');
        raidBtn.type = 'button';
        raidBtn.className = 'secondary-button turf-trigger-btn';
        raidBtn.disabled = !canRaid;
        raidBtn.textContent = app.turfWarController.isRaidActive()
          ? 'Raid Active — Defend Front'
          : (app.empireSystem.getOwnedCount() > 0 ? 'Trigger Turf Raid' : 'Buy a Front for Raids');
        raidBtn.addEventListener('click', () => {
          const res = app.turfWarController.triggerRaid();
          if (res?.started) {
            app.closePhone?.();
          }
        });
        fWrap.appendChild(raidBtn);
        container.appendChild(fWrap);
      }
      for (const front of app.empireSystem.getSummary()) {
        const row = document.createElement('div');
        row.className = 'shop-item';
        const info = document.createElement('div');
        info.className = 'shop-item-info';
        const statusDesc = front.owned
          ? `${front.suspended ? 'Suspended · ' : ''}Tier ${front.tier}/${front.maxTier} · $${front.dailyIncome}/day · Vault $${front.vaultCash}/${front.vaultCap}`
          : `${front.district} · $${front.baseIncome}/day base`;
        info.innerHTML = `<span class="shop-item-name">${front.name}</span><span class="shop-item-desc">${statusDesc}</span>`;
        row.appendChild(info);

        const actions = document.createElement('div');
        actions.className = 'shop-actions-col';
        if (!front.owned) {
          const buyBtn = document.createElement('button');
          buyBtn.type = 'button';
          buyBtn.className = 'shop-btn';
          buyBtn.textContent = `BUY $${front.cost.toLocaleString('en-US')}`;
          buyBtn.disabled = cash < front.cost;
          buyBtn.addEventListener('click', () => {
            const res = app.empireSystem.buyFront(front.id);
            if (res.success) {
              app.playerState.cash = app.economy.getCash();
              app.hud.toast(`EMPIRE ACQUIRED · ${front.name.toUpperCase()}`);
              app.updateHUD();
              app.saveGame();
              this.render();
            }
          });
          actions.appendChild(buyBtn);
        } else {
          if (front.vaultCash > 0) {
            const vBtn = document.createElement('button');
            vBtn.type = 'button';
            vBtn.className = 'shop-btn';
            vBtn.textContent = `COLLECT $${front.vaultCash}`;
            vBtn.addEventListener('click', () => {
              const res = app.empireSystem.collectVault(front.id);
              if (res.success) {
                app.playerState.cash = app.economy.getCash();
                app.hud.toast(`COLLECTED $${res.amount} · ${front.name.toUpperCase()}`);
                app.updateHUD();
                app.saveGame();
                this.render();
              }
            });
            actions.appendChild(vBtn);
          }
          if (front.nextAssetMission) {
            const takeBtn = document.createElement('button');
            takeBtn.type = 'button';
            takeBtn.className = 'shop-btn';
            takeBtn.textContent = `TAKEOVER T${front.nextAssetMission.tier} · FREE UPGRADE`;
            takeBtn.disabled = app.mission.isActive();
            takeBtn.title = front.nextAssetMission.description;
            takeBtn.addEventListener('click', async () => {
              const mId = getEmpireMissionId(front.id, front.nextAssetMission.tier);
              this.close();
              await app.openMissionBrief(mId, { exitInteriorOnAccept: Boolean(app.interiorManager?.isInside?.()) });
            });
            actions.appendChild(takeBtn);
          }
          if (front.nextUpgradeCost) {
            const upBtn = document.createElement('button');
            upBtn.type = 'button';
            upBtn.className = 'shop-btn';
            upBtn.textContent = `UPGRADE T${front.tier + 1} · $${front.nextUpgradeCost}`;
            upBtn.disabled = cash < front.nextUpgradeCost;
            upBtn.addEventListener('click', () => {
              const res = app.empireSystem.upgradeFront(front.id);
              if (res.success) {
                app.playerState.cash = app.economy.getCash();
                app.hud.toast(`${front.name.toUpperCase()} TIER ${res.tier} · $${res.dailyIncome}/DAY`);
                app.updateHUD();
                app.saveGame();
                this.render();
              }
            });
            actions.appendChild(upBtn);
          }
        }
        const gpsBtn = document.createElement('button');
        gpsBtn.type = 'button';
        gpsBtn.className = 'shop-btn';
        gpsBtn.textContent = 'SET GPS';
        gpsBtn.addEventListener('click', () => {
          app.mapSystem?.setGpsDestination?.(front.position[0], front.position[2], front.name);
          app.hud.toast(`GPS ROUTE · ${front.name.toUpperCase()}`);
          this.close();
        });
        actions.appendChild(gpsBtn);
        row.appendChild(actions);
        container.appendChild(row);
      }
      return;
    }

    if (tab === 'activities') {
      container.innerHTML = '';
      const mgTitle = document.createElement('div');
      mgTitle.className = 'group-title';
      mgTitle.textContent = '1985 Arcade & Range Challenges';
      container.appendChild(mgTitle);

      const recs = app.miniGameSystem?.getRecords?.() || {};
      for (const mg of Object.values(MINIGAME_DEFS)) {
        const row = document.createElement('div');
        row.className = 'shop-item';
        const bestStr = mg.id === 'arcade'
          ? `Best ${recs.arcadeHighScore || 0} pts`
          : (mg.id === 'shooting-range'
            ? `Best ${recs.rangeBestScore || 0} pts`
            : (mg.id === 'blackjack'
              ? `P/L ${(recs.blackjackProfit || 0) >= 0 ? '+' : ''}$${recs.blackjackProfit || 0}`
              : (recs.rcBestTime ? `Best ${recs.rcBestTime}s` : 'No record')));
        const descText = mg.id === 'blackjack'
          ? `Stakes $50–$300 · 3:2 Payout · ${bestStr}`
          : `Entry $${mg.cost} · Prize ~$${mg.baseReward} · ${bestStr}`;
        row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${mg.title}</span><span class="shop-item-desc">${descText}</span></div>`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'shop-btn';
        btn.textContent = mg.cost > 0 ? `PLAY $${mg.cost}` : 'PLAY TABLE';
        btn.disabled = cash < mg.cost;
        btn.addEventListener('click', () => {
          this.close();
          app.miniGameSystem?.start?.(mg.id);
        });
        row.appendChild(btn);
        container.appendChild(row);
      }

      if (app.activitySystem) {
        const actTitle = document.createElement('div');
        actTitle.className = 'group-title';
        actTitle.style.marginTop = '12px';
        actTitle.textContent = 'Street Races, Contracts & Smuggling';
        container.appendChild(actTitle);
        for (const act of app.activitySystem.getCatalog()) {
          const rec = app.activitySystem.getRecord(act.id);
          const bestText = rec.bestTime !== null ? `Best ${rec.bestTime}s (${rec.bestRank})` : 'No record';
          const row = document.createElement('div');
          row.className = 'shop-item';
          row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${act.title}</span><span class="shop-item-desc">${act.district} · $${act.rewardCash} · ${bestText}</span></div>`;
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'shop-btn';
          btn.textContent = 'START';
          btn.disabled = app.mission.isActive() || app.activitySystem.isActive();
          btn.addEventListener('click', () => {
            this.close();
            if (app.activitySystem.start(act.id)) {
              app.hud.toast(`${act.title.toUpperCase()} · FOLLOW TEAL CHECKPOINTS`);
              app.hud.updateMission(app.mission, app.activitySystem.getHudState());
            }
          });
          row.appendChild(btn);
          container.appendChild(row);
        }
      }
      return;
    }

    container.innerHTML = '';
    const mgRecs = app.miniGameSystem?.getRecords?.() || {};
    const activeVehId = app.playerCar?.userData?.defId || app.economy.getActiveVehicleId();
    const dynoRec = app.economy.getDynoRecord(activeVehId);
    const statsGrid = document.createElement('div');
    statsGrid.className = 'phone-summary-bar';
    statsGrid.innerHTML = `
      <div class="phone-stat-cell"><span>STORY MISSIONS</span><strong>${app._completedMissions.length}/5</strong></div>
      <div class="phone-stat-cell"><span>CONTRABAND</span><strong>${app.collectibles.getCount()}/${app.collectibles.getTotal()}</strong></div>
      <div class="phone-stat-cell"><span>STUNT JUMPS</span><strong>${app.completedStuntJumps.size}/${app.worldBuilder?.getStuntRamps?.().length || 7}</strong></div>
      <div class="phone-stat-cell"><span>EMPIRE FRONTS</span><strong>${app.empireSystem.getOwnedCount()}/4</strong></div>
      <div class="phone-stat-cell"><span>VIPER HIGH SCORE</span><strong>${mgRecs.arcadeHighScore || 0}</strong></div>
      <div class="phone-stat-cell"><span>1/4-MILE BEST</span><strong>${dynoRec ? `${dynoRec.bestQuarterMileSec.toFixed(2)}s` : '--'}</strong></div>
    `;
    container.appendChild(statsGrid);

    const radioTitle = document.createElement('div');
    radioTitle.className = 'group-title';
    radioTitle.style.marginTop = '12px';
    radioTitle.textContent = '1985 FM Radio Tuner';
    container.appendChild(radioTitle);
    for (const stId of RADIO_STATION_LIST) {
      const row = document.createElement('div');
      row.className = 'shop-item';
      const label = RADIO_STATION_LABELS[stId] || stId;
      row.innerHTML = `<div class="shop-item-info"><span class="shop-item-name">${label}</span><span class="shop-item-desc">${stId === 'none' ? 'Silence car & street radio' : '1985 synth, DJs & satirical commercials'}</span></div>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'shop-btn';
      btn.textContent = app.radioStation === stId ? 'TUNED' : 'TUNE';
      btn.disabled = app.radioStation === stId;
      btn.addEventListener('click', () => {
        app.radioStation = stId;
        if (stId === 'none') {
          app.audioManager?.stopRadio?.();
          eventBus.emit('radio:changed', { stationId: 'none', label: 'OFF', frequency: 'OFF', segmentTitle: 'RADIO OFF' });
        } else {
          app.audioManager?.setRadioStation?.(stId);
        }
        if (ui.selectRadioStation) ui.selectRadioStation.value = stId;
        app.hud.setRadioStation(label, stId !== 'none');
        this.render();
      });
      row.appendChild(btn);
      container.appendChild(row);
    }
  }
}
