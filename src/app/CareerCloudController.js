import {
  CHARACTER_SHADES_OPTIONS,
  CHARACTER_HAT_OPTIONS,
  CHARACTER_HAIR_OPTIONS,
  CHARACTER_HAIR_COLOR_OPTIONS,
  BOAT_HULL_COLOR_OPTIONS,
  BOAT_STRIPE_STYLE_OPTIONS,
  BOAT_STRIPE_COLOR_OPTIONS,
  sanitizeTransomText,
  sanitizeCharacterStyle,
  sanitizeBoatStyle,
} from '../data/economy/customization-catalog.js';
import {
  SAFEHOUSE_NEON_OPTIONS,
  SAFEHOUSE_LOUNGE_OPTIONS,
  SAFEHOUSE_SPOTLIGHT_OPTIONS,
  sanitizeSafehouseDecor,
} from '../data/economy/safehouse-decor-catalog.js';
import { getVehicleDef, vehicleCatalog } from '../data/vehicles/vehicle-catalog.js';
import { applyCharacterStyle } from '../actors/CharacterModel.js';
import { applyBoatStyle } from '../actors/BoatController.js';
import { evaluateCareerMedals, sanitizeCareerStats } from '../gameplay/CareerSystem.js';
import { LEADERBOARD_BOARDS, CloudSyncService } from '../persistence/CloudSyncService.js';
import { signInWithGoogle, signOutCloud, subscribeAuthState } from '../persistence/FirebaseClient.js';
import { formatSpeed } from '../data/hud-config.js';
import { eventBus } from './EventBus.ts';

function el(tag, className = '', text = '') {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== '') node.textContent = text;
  return node;
}

const VALID_TABS = ['career', 'style', 'safehouse', 'cloud'];

/**
 * Manages the Career, Style (Avatar & Boat with live 3D turntable preview),
 * Safehouse & Garage Showcase, and optional Firebase Cloud/Leaderboard modal.
 * Uses safe DOM construction (textContent only).
 */
export class CareerCloudController {
  constructor(app) {
    this.app = app;
    this.cloud = new CloudSyncService();
    this.activeTab = 'career';
    this.previewSubject = 'wardrobe'; // 'wardrobe' | 'boat' | 'vehicle'
    this.activeBoardId = LEADERBOARD_BOARDS[0].id;
    this.authUser = null;
    this.cloudStatus = 'Offline or signed out · Local saves active';
    this.cloudBusy = false;
    this.boardRows = [];
    this.boardLoaded = false;
    this.ghostBoardId = 'dyno-quarter-mile';
    this.ghostRows = [];
    this.ghostStatus = 'Load challengers to race a cloud pace car.';
    this.hasUnreadBadge = false;
    this._unsubAuth = null;
    this._bound = false;
    this._dragActive = false;
    this._lastDragX = 0;
  }

  bindUI() {
    if (this._bound || typeof document === 'undefined') return;
    const { ui } = this.app;
    if (!ui?.careerScreen) return;
    this._bound = true;

    ui.careerHeaderButton?.addEventListener('click', () => {
      if (this.isOpen()) this.close();
      else this.open('career');
    });
    ui.careerTabCareer?.addEventListener('click', () => this.setTab('career'));
    ui.careerTabStyle?.addEventListener('click', () => this.setTab('style'));
    ui.careerTabSafehouse?.addEventListener('click', () => this.setTab('safehouse'));
    ui.careerTabCloud?.addEventListener('click', () => this.setTab('cloud'));
    ui.careerCloseButton?.addEventListener('click', () => this.close());

    // Live 3D turntable drag-to-orbit on the open canvas while previewing Style
    const canvas = this.app.canvas;
    if (canvas && typeof canvas.addEventListener === 'function') {
      this._onPointerDown = (e) => {
        if (!this.isOpen() || this.activeTab !== 'style') return;
        this._dragActive = true;
        this._lastDragX = e.clientX || 0;
        this.app._shopOrbitDrag = true;
      };
      this._onPointerMove = (e) => {
        if (!this._dragActive) return;
        const dx = (e.clientX || 0) - this._lastDragX;
        this._lastDragX = e.clientX || 0;
        this.app._shopOrbitAngle = (this.app._shopOrbitAngle || 0) - dx * 0.012;
      };
      this._onPointerUp = () => {
        if (!this._dragActive) return;
        this._dragActive = false;
        this.app._shopOrbitDrag = false;
        this.app._shopOrbitGraceTimer = 2.0;
      };
      canvas.addEventListener('pointerdown', this._onPointerDown);
      window.addEventListener('pointermove', this._onPointerMove);
      window.addEventListener('pointerup', this._onPointerUp);
    }

    subscribeAuthState((user) => {
      this.authUser = user || null;
      this.cloudStatus = this.authUser
        ? `Signed in as ${this.authUser.displayName || this.authUser.email || 'Player'}`
        : 'Signed out · Local saves active';
      if (this.isOpen() && this.activeTab === 'cloud') this.render();
    }).then((unsub) => {
      if (typeof unsub === 'function') this._unsubAuth = unsub;
    }).catch(() => {});
  }

  setBadge(show) {
    this.hasUnreadBadge = Boolean(show);
    this.app.ui?.careerHeaderButton?.classList?.toggle?.('has-badge', this.hasUnreadBadge);
  }

  isOpen() {
    return Boolean(this.app.ui?.careerScreen && !this.app.ui.careerScreen.classList.contains('hidden'));
  }

  toggle(tab = 'career') {
    if (this.isOpen()) this.close();
    else this.open(tab);
  }

  open(tab = 'career') {
    const { app } = this;
    if (!app.ui?.careerScreen) return;
    if (app.ui.pause && !app.ui.pause.classList.contains('hidden')) {
      app.ui.pause.classList.add('hidden');
      app.focusManager?.deactivate?.(app.ui.pause);
    }
    this.activeTab = VALID_TABS.includes(tab) ? tab : 'career';
    if (this.activeTab === 'career') this.setBadge(false);
    app.paused = true;
    app._clearHeldInputs?.();
    app.ui.careerScreen.classList.remove('hidden');
    app.focusManager?.activate?.(app.ui.careerScreen);
    this.syncTabs();
    this._syncPreviewMode();
    this.render();
    if (this.activeTab === 'cloud' && !this.boardLoaded) {
      this.refreshLeaderboard().catch(() => {});
    }
  }

  close() {
    const { app } = this;
    if (!app.ui?.careerScreen) return;
    app.ui.careerScreen.classList.add('hidden');
    app.ui.careerScreen.classList.remove('style-preview-active');
    app._shopPreviewMode = null;
    app._shopOrbitDrag = false;
    this._dragActive = false;
    app.focusManager?.deactivate?.(app.ui.careerScreen);
    app.paused = false;
  }

  setTab(tab) {
    this.activeTab = VALID_TABS.includes(tab) ? tab : 'career';
    if (this.activeTab === 'career') this.setBadge(false);
    this.syncTabs();
    this._syncPreviewMode();
    this.render();
    if (this.activeTab === 'cloud' && !this.boardLoaded) {
      this.refreshLeaderboard().catch(() => {});
    }
  }

  setPreviewSubject(subject) {
    this.previewSubject = ['wardrobe', 'boat', 'vehicle'].includes(subject) ? subject : 'wardrobe';
    this._syncPreviewMode();
    this.render();
  }

  _syncPreviewMode() {
    const { app } = this;
    if (!app.ui?.careerScreen) return;
    const previewActive = this.isOpen() && this.activeTab === 'style';
    app.ui.careerScreen.classList.toggle('style-preview-active', previewActive);
    if (previewActive) {
      app._shopPreviewMode = this.previewSubject;
      app._shopOrbitAngle = app._shopOrbitAngle || 0.55;
    } else if (!app.ui?.shopScreen || app.ui.shopScreen.classList.contains('hidden')) {
      app._shopPreviewMode = null;
    }
  }

  syncTabs() {
    const { ui } = this.app;
    const map = [
      ['career', ui?.careerTabCareer],
      ['style', ui?.careerTabStyle],
      ['safehouse', ui?.careerTabSafehouse],
      ['cloud', ui?.careerTabCloud],
    ];
    for (const [id, btn] of map) {
      if (!btn) continue;
      const active = this.activeTab === id;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    }
  }

  getDiscountPct() {
    return Math.max(0, Math.min(40, Number(this.app.turfWarController?.getBestShopDiscountPct?.() || 0)));
  }

  getDiscountedCost(baseCost) {
    const base = Math.max(0, Math.round(Number(baseCost) || 0));
    if (base <= 0) return 0;
    const pct = this.getDiscountPct();
    return Math.max(1, Math.round(base * (1 - pct / 100)));
  }

  render() {
    const { app } = this;
    const body = app.ui?.careerContent;
    if (!body) return;
    if (app.ui.careerCash) {
      app.ui.careerCash.textContent = `$${Math.round(app.economy?.getCash?.() || 0).toLocaleString('en-US')}`;
    }
    body.textContent = '';
    if (this.activeTab === 'career') this._renderCareerTab(body);
    else if (this.activeTab === 'style') this._renderStyleTab(body);
    else if (this.activeTab === 'safehouse') this._renderSafehouseTab(body);
    else this._renderCloudTab(body);
  }

  _renderCareerTab(body) {
    const stats = sanitizeCareerStats(this.app.careerStats);
    const { summary, unlockedCount } = evaluateCareerMedals(stats, this.app.medals);
    const speedUnit = this.app.hud?.speedUnit || 'kmh';
    const topFmt = formatSpeed(stats.topSpeedKmh / 3.6, speedUnit);
    const trapFmt = formatSpeed((stats.bestSpeedTrapKmh || 0) / 3.6, speedUnit);

    const grid = el('div', 'career-stat-grid');
    const items = [
      ['Medals Unlocked', `${unlockedCount} / ${summary.length}`],
      ['Street Events', String(stats.eventsCompleted)],
      ['Pursuits Escaped', String(stats.pursuitsEscaped)],
      ['Roadblocks Passed', String(stats.roadblocksPassed)],
      ['Spikes Dodged', String(stats.spikesDodged)],
      ['Speed Traps', `${stats.speedTrapsCleared} (${trapFmt.value} ${trapFmt.unitLabel})`],
      ['Drift Distance', `${Math.round(stats.totalDriftMeters).toLocaleString('en-US')} m`],
      ['Stunt Jumps', String(stats.stuntCount)],
      ['Top Speed', `${topFmt.value} ${topFmt.unitLabel}`],
      ['Pay \'n\' Sprays', String(stats.sprayCount || 0)],
      ['Lifetime Earnings', `$${Math.round(stats.totalEarnings).toLocaleString('en-US')}`],
      ['Best 1/4-Mile', stats.bestDynoSec ? `${stats.bestDynoSec.toFixed(2)} s` : '--'],
      ['Best Sky Rings', stats.bestSkyRingSec ? `${stats.bestSkyRingSec.toFixed(1)} s` : '--'],
      ['Best Regatta', stats.bestRegattaSec ? `${stats.bestRegattaSec.toFixed(1)} s` : '--'],
      ['Drift Combo PB', stats.bestDriftComboCash > 0 ? `$${stats.bestDriftComboCash.toLocaleString('en-US')}` : '--'],
      ['Boost Pads Hit', String(stats.boostPadsHit || 0)],
    ];
    for (const [label, val] of items) {
      const box = el('div', 'career-stat-box');
      box.appendChild(el('span', 'career-stat-label', label));
      box.appendChild(el('span', 'career-stat-val', val));
      grid.appendChild(box);
    }
    body.appendChild(grid);

    const list = el('div', 'medal-list');
    for (const m of summary) {
      const row = el('div', 'medal-row');
      const head = el('div', 'medal-head');
      head.appendChild(el('span', 'medal-title', m.title));
      const tierEl = el('span', 'medal-tier', m.tier === 'none' ? 'LOCKED' : m.tier.toUpperCase());
      tierEl.dataset.tier = m.tier;
      head.appendChild(tierEl);
      row.appendChild(head);
      row.appendChild(el('div', 'medal-desc', m.desc));

      const barRow = el('div', 'medal-bar-row');
      const track = el('div', 'medal-track');
      const fill = el('span', 'medal-fill');
      fill.style.width = `${Math.round(m.progress * 100)}%`;
      track.appendChild(fill);
      barRow.appendChild(track);
      const valText = m.unit === '$'
        ? `$${Math.round(m.value).toLocaleString('en-US')} / $${Math.round(m.nextTarget).toLocaleString('en-US')}`
        : `${Math.round(m.value).toLocaleString('en-US')} / ${Math.round(m.nextTarget).toLocaleString('en-US')} ${m.unit}`;
      barRow.appendChild(el('span', '', valText));
      row.appendChild(barRow);
      list.appendChild(row);
    }
    body.appendChild(list);
  }

  _renderStyleTab(body) {
    const app = this.app;
    app.characterStyle = sanitizeCharacterStyle(app.characterStyle);
    app.boatStyle = sanitizeBoatStyle(app.boatStyle);
    const disc = this.getDiscountPct();

    // Live 3D Turntable subject switch
    const previewRow = el('div', 'preview-toggle-row');
    const toggleBtns = el('div', 'style-grid');
    for (const [id, label] of [['wardrobe', 'AVATAR CAM'], ['boat', 'BOAT CAM'], ['vehicle', 'CAR CAM']]) {
      const b = el('button', `shop-btn${this.previewSubject === id ? ' active-part' : ''}`, label);
      b.type = 'button';
      b.addEventListener('click', () => this.setPreviewSubject(id));
      toggleBtns.appendChild(b);
    }
    previewRow.appendChild(toggleBtns);
    previewRow.appendChild(el('span', 'preview-hint', 'DRAG 3D VIEW TO ORBIT'));
    body.appendChild(previewRow);

    if (disc > 0) {
      body.appendChild(el('div', 'medal-desc', `Turf War Discount Active: ${disc}% off all style purchases.`));
    }

    const addOptionSection = (title, options, activeId, ownedList, onPick) => {
      const sec = el('div', 'style-section');
      sec.appendChild(el('div', 'style-section-title', title));
      const grid = el('div', 'style-grid');
      for (const opt of options) {
        const owned = !opt.cost || ownedList.includes(opt.id);
        const active = opt.id === activeId;
        const price = this.getDiscountedCost(opt.cost || 0);
        const btnText = active
          ? `${opt.label} · ON`
          : (owned ? opt.label : `${opt.label} · $${price}`);
        const btn = el('button', `shop-btn${active ? ' active-part' : (owned ? ' owned-part' : '')}`, btnText);
        btn.type = 'button';
        btn.addEventListener('click', () => onPick(opt, owned, price));
        grid.appendChild(btn);
      }
      sec.appendChild(grid);
      body.appendChild(sec);
    };

    const purchaseOrEquipChar = (key, opt, owned, price) => {
      if (!owned) {
        if (!app.economy.spendCash(price, `style:char:${opt.id}`)) {
          app.hud?.toast?.('NOT ENOUGH CASH');
          return;
        }
        app.playerState.cash = app.economy.getCash();
        app.characterStyle.ownedAccessories = Array.from(new Set([...app.characterStyle.ownedAccessories, opt.id]));
      }
      app.characterStyle[key] = opt.id;
      this.previewSubject = 'wardrobe';
      this._syncPreviewMode();
      applyCharacterStyle(app.player, app.characterStyle);
      eventBus.emit('character:styled', {
        shadesId: app.characterStyle.shadesId,
        hatId: app.characterStyle.hatId,
        hairId: app.characterStyle.hairId,
        hairColorId: app.characterStyle.hairColorId,
      });
      app.hud?.toast?.(`${opt.label.toUpperCase()} EQUIPPED`);
      app.saveGame?.();
      this.render();
    };

    addOptionSection('Avatar Shades', CHARACTER_SHADES_OPTIONS, app.characterStyle.shadesId, app.characterStyle.ownedAccessories, (o, own, p) => purchaseOrEquipChar('shadesId', o, own, p));
    addOptionSection('Avatar Hats', CHARACTER_HAT_OPTIONS, app.characterStyle.hatId, app.characterStyle.ownedAccessories, (o, own, p) => purchaseOrEquipChar('hatId', o, own, p));
    addOptionSection('Avatar Hairstyle', CHARACTER_HAIR_OPTIONS, app.characterStyle.hairId, app.characterStyle.ownedAccessories, (o, own, p) => purchaseOrEquipChar('hairId', o, own, p));

    const hairColorSec = el('div', 'style-section');
    hairColorSec.appendChild(el('div', 'style-section-title', 'Hair Color'));
    const hcGrid = el('div', 'style-grid');
    for (const opt of CHARACTER_HAIR_COLOR_OPTIONS) {
      const active = app.characterStyle.hairColorId === opt.id;
      const btn = el('button', `shop-btn${active ? ' active-part' : ''}`, opt.label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        app.characterStyle.hairColorId = opt.id;
        this.previewSubject = 'wardrobe';
        this._syncPreviewMode();
        applyCharacterStyle(app.player, app.characterStyle);
        eventBus.emit('character:styled', {
          shadesId: app.characterStyle.shadesId,
          hatId: app.characterStyle.hatId,
          hairId: app.characterStyle.hairId,
          hairColorId: app.characterStyle.hairColorId,
        });
        app.saveGame?.();
        this.render();
      });
      hcGrid.appendChild(btn);
    }
    hairColorSec.appendChild(hcGrid);
    body.appendChild(hairColorSec);

    const purchaseOrEquipBoat = (key, opt, owned, price) => {
      if (!owned) {
        if (!app.economy.spendCash(price, `style:boat:${opt.id}`)) {
          app.hud?.toast?.('NOT ENOUGH CASH');
          return;
        }
        app.playerState.cash = app.economy.getCash();
        app.boatStyle.ownedBoatStyles = Array.from(new Set([...app.boatStyle.ownedBoatStyles, opt.id]));
      }
      app.boatStyle[key] = opt.id;
      this.previewSubject = 'boat';
      this._syncPreviewMode();
      applyBoatStyle(app.boatMesh, app.boatStyle);
      eventBus.emit('boat:styled', {
        hullColorId: app.boatStyle.hullColorId,
        stripeStyleId: app.boatStyle.stripeStyleId,
        stripeColorId: app.boatStyle.stripeColorId,
        transomText: app.boatStyle.transomText,
      });
      app.hud?.toast?.(`BOAT · ${opt.label.toUpperCase()}`);
      app.saveGame?.();
      this.render();
    };

    addOptionSection('Speedboat Hull Color', BOAT_HULL_COLOR_OPTIONS, app.boatStyle.hullColorId, app.boatStyle.ownedBoatStyles, (o, own, p) => purchaseOrEquipBoat('hullColorId', o, own, p));
    addOptionSection('Speedboat Racing Stripes', BOAT_STRIPE_STYLE_OPTIONS, app.boatStyle.stripeStyleId, app.boatStyle.ownedBoatStyles, (o, own, p) => purchaseOrEquipBoat('stripeStyleId', o, own, p));

    const boatDetailSec = el('div', 'style-section');
    boatDetailSec.appendChild(el('div', 'style-section-title', 'Stripe Accent & Transom Name'));
    const scGrid = el('div', 'style-grid');
    for (const opt of BOAT_STRIPE_COLOR_OPTIONS) {
      const active = app.boatStyle.stripeColorId === opt.id;
      const btn = el('button', `shop-btn${active ? ' active-part' : ''}`, opt.label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        app.boatStyle.stripeColorId = opt.id;
        this.previewSubject = 'boat';
        this._syncPreviewMode();
        applyBoatStyle(app.boatMesh, app.boatStyle);
        app.saveGame?.();
        this.render();
      });
      scGrid.appendChild(btn);
    }
    boatDetailSec.appendChild(scGrid);

    const row = el('div', 'style-swatch-row');
    const input = document.createElement('input');
    input.type = 'text';
    input.maxLength = 14;
    input.className = 'style-text-input';
    input.value = app.boatStyle.transomText || 'SUN RUNNER';
    input.placeholder = 'BOAT NAME (MAX 14)';
    input.setAttribute('aria-label', 'Boat transom name');
    const applyBtn = el('button', 'shop-btn', 'APPLY NAME');
    applyBtn.type = 'button';
    applyBtn.addEventListener('click', () => {
      app.boatStyle.transomText = sanitizeTransomText(input.value, 'SUN RUNNER');
      input.value = app.boatStyle.transomText;
      this.previewSubject = 'boat';
      this._syncPreviewMode();
      applyBoatStyle(app.boatMesh, app.boatStyle);
      eventBus.emit('boat:styled', {
        hullColorId: app.boatStyle.hullColorId,
        stripeStyleId: app.boatStyle.stripeStyleId,
        stripeColorId: app.boatStyle.stripeColorId,
        transomText: app.boatStyle.transomText,
      });
      app.hud?.toast?.(`TRANSOM · ${app.boatStyle.transomText}`);
      app.saveGame?.();
    });
    row.appendChild(input);
    row.appendChild(applyBtn);
    boatDetailSec.appendChild(row);
    body.appendChild(boatDetailSec);
  }

  _renderSafehouseTab(body) {
    const app = this.app;
    app.safehouseDecor = sanitizeSafehouseDecor(app.safehouseDecor);
    const disc = this.getDiscountPct();
    const { summary, unlockedCount } = evaluateCareerMedals(app.careerStats, app.medals);

    const intro = el('div', 'medal-desc', `Ocean Mirage Loft · ${unlockedCount}/${summary.length} Trophy Wall medals lit${disc > 0 ? ` · ${disc}% Turf discount active` : ''}`);
    intro.style.marginBottom = '12px';
    body.appendChild(intro);

    const addDecorSection = (title, options, activeId, ownedList, onPick) => {
      const sec = el('div', 'style-section');
      sec.appendChild(el('div', 'style-section-title', title));
      const grid = el('div', 'style-grid');
      for (const opt of options) {
        const owned = !opt.cost || ownedList.includes(opt.id);
        const active = opt.id === activeId;
        const price = this.getDiscountedCost(opt.cost || 0);
        const txt = active ? `${opt.label} · ACTIVE` : (owned ? opt.label : `${opt.label} · $${price}`);
        const btn = el('button', `shop-btn${active ? ' active-part' : (owned ? ' owned-part' : '')}`, txt);
        btn.type = 'button';
        btn.addEventListener('click', () => onPick(opt, owned, price));
        grid.appendChild(btn);
      }
      sec.appendChild(grid);
      body.appendChild(sec);
    };

    const applyDecor = (label) => {
      app.interiorManager?.applySafehouseDecor?.(app.safehouseDecor, app.medals);
      eventBus.emit('safehouse:decorated', {
        neonId: app.safehouseDecor.neonId,
        loungeId: app.safehouseDecor.loungeId,
        showcaseVehicleId: app.safehouseDecor.showcaseVehicleId,
      });
      app.hud?.toast?.(label);
      app.saveGame?.();
      this.render();
    };

    addDecorSection('Loft Neon Wall Sign', SAFEHOUSE_NEON_OPTIONS, app.safehouseDecor.neonId, app.safehouseDecor.ownedNeon, (o, own, p) => {
      if (!own) {
        if (!app.economy.spendCash(p, `safehouse:neon:${o.id}`)) {
          app.hud?.toast?.('NOT ENOUGH CASH');
          return;
        }
        app.playerState.cash = app.economy.getCash();
        app.safehouseDecor.ownedNeon = Array.from(new Set([...app.safehouseDecor.ownedNeon, o.id]));
      }
      app.safehouseDecor.neonId = o.id;
      applyDecor(`LOFT NEON · ${o.label.toUpperCase()}`);
    });

    addDecorSection('Lounge Rug & Accent Palette', SAFEHOUSE_LOUNGE_OPTIONS, app.safehouseDecor.loungeId, app.safehouseDecor.ownedLounge, (o, own, p) => {
      if (!own) {
        if (!app.economy.spendCash(p, `safehouse:lounge:${o.id}`)) {
          app.hud?.toast?.('NOT ENOUGH CASH');
          return;
        }
        app.playerState.cash = app.economy.getCash();
        app.safehouseDecor.ownedLounge = Array.from(new Set([...app.safehouseDecor.ownedLounge, o.id]));
      }
      app.safehouseDecor.loungeId = o.id;
      applyDecor(`LOFT DECOR · ${o.label.toUpperCase()}`);
    });

    addDecorSection('Turntable Neon Spotlight', SAFEHOUSE_SPOTLIGHT_OPTIONS, app.safehouseDecor.spotlightId, app.safehouseDecor.ownedSpotlights || ['white-studio'], (o, own, p) => {
      if (!own) {
        if (!app.economy.spendCash(p, `safehouse:spotlight:${o.id}`)) {
          app.hud?.toast?.('NOT ENOUGH CASH');
          return;
        }
        app.playerState.cash = app.economy.getCash();
        app.safehouseDecor.ownedSpotlights = Array.from(new Set([...(app.safehouseDecor.ownedSpotlights || ['white-studio']), o.id]));
      }
      app.safehouseDecor.spotlightId = o.id;
      applyDecor(`SPOTLIGHT · ${o.label.toUpperCase()}`);
    });

    const spinSec = el('div', 'style-section');
    spinSec.appendChild(el('div', 'style-section-title', 'Turntable Spin Speed'));
    const spinGrid = el('div', 'style-grid');
    for (const sp of [{ id: 'paused', label: 'Paused' }, { id: 'slow', label: 'Slow Cruise' }, { id: 'showroom', label: 'Showroom Spin' }]) {
      const active = (app.safehouseDecor.turntableSpeed || 'showroom') === sp.id;
      const btn = el('button', `shop-btn${active ? ' active-part' : ' owned-part'}`, sp.label);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        app.safehouseDecor.turntableSpeed = sp.id;
        applyDecor(`TURNTABLE · ${sp.label.toUpperCase()}`);
      });
      spinGrid.appendChild(btn);
    }
    spinSec.appendChild(spinGrid);
    body.appendChild(spinSec);

    // Garage Showcase Slot
    const showSec = el('div', 'style-section');
    showSec.appendChild(el('div', 'style-section-title', 'Garage Showcase Ride'));
    const ownedIds = (typeof vehicleCatalog === 'function' ? vehicleCatalog() : Object.keys(vehicleCatalog || {}))
      .filter((id) => app.economy?.ownsVehicle?.(id) || id === 'vehicle.coupe');
    const uniqueOwned = Array.from(new Set(ownedIds.length ? ownedIds : ['vehicle.coupe']));
    const sg = el('div', 'style-grid');
    for (const vid of uniqueOwned) {
      const def = getVehicleDef(vid);
      const active = app.safehouseDecor.showcaseVehicleId === vid;
      const btn = el('button', `shop-btn${active ? ' active-part' : ' owned-part'}`, `${def?.name || vid}${active ? ' · SHOWCASED' : ''}`);
      btn.type = 'button';
      btn.addEventListener('click', () => {
        app.safehouseDecor.showcaseVehicleId = vid;
        app.shopController?.spawnOrRetrieveOwnedVehicle?.(vid);
        applyDecor(`SHOWCASE · ${(def?.name || vid).toUpperCase()}`);
      });
      sg.appendChild(btn);
    }
    showSec.appendChild(sg);
    body.appendChild(showSec);

    // Trophy Wall mini-overview
    const twSec = el('div', 'style-section');
    twSec.appendChild(el('div', 'style-section-title', '3D Loft Trophy Wall'));
    const twGrid = el('div', 'career-stat-grid');
    for (const m of summary) {
      const box = el('div', 'career-stat-box');
      box.appendChild(el('span', 'career-stat-label', m.title));
      const t = el('span', 'medal-tier', m.tier === 'none' ? 'EMPTY' : m.tier.toUpperCase());
      t.dataset.tier = m.tier;
      box.appendChild(t);
      twGrid.appendChild(box);
    }
    twSec.appendChild(twGrid);
    body.appendChild(twSec);
  }

  _renderCloudTab(body) {
    const statusBar = el('div', 'cloud-status-bar');
    statusBar.appendChild(el('span', '', this.cloudStatus));
    const authBtn = el('button', 'shop-btn', this.authUser ? 'SIGN OUT' : 'GOOGLE SIGN-IN');
    authBtn.type = 'button';
    authBtn.disabled = this.cloudBusy;
    authBtn.addEventListener('click', async () => {
      this.cloudBusy = true;
      this.render();
      try {
        if (this.authUser) {
          await signOutCloud();
          this.cloudStatus = 'Signed out · Local saves active';
        } else {
          await signInWithGoogle();
          this.cloudStatus = 'Signed in · Cloud backup ready';
        }
      } catch (err) {
        this.cloudStatus = String(err?.message || 'Sign-in unavailable right now.');
      } finally {
        this.cloudBusy = false;
        this.render();
      }
    });
    statusBar.appendChild(authBtn);
    body.appendChild(statusBar);

    const actions = el('div', 'cloud-actions-row');
    const uploadBtn = el('button', 'shop-btn', 'BACKUP ACTIVE SLOT');
    uploadBtn.type = 'button';
    uploadBtn.disabled = this.cloudBusy || !this.authUser;
    uploadBtn.addEventListener('click', () => this.backupActiveSlot());

    const restoreBtn = el('button', 'shop-btn', 'RESTORE ACTIVE SLOT');
    restoreBtn.type = 'button';
    restoreBtn.disabled = this.cloudBusy || !this.authUser;
    restoreBtn.addEventListener('click', () => this.restoreActiveSlot());

    const submitBtn = el('button', 'shop-btn', 'POST BEST SCORE');
    submitBtn.type = 'button';
    submitBtn.disabled = this.cloudBusy || !this.authUser;
    submitBtn.addEventListener('click', () => this.submitBestForActiveBoard());

    actions.append(uploadBtn, restoreBtn, submitBtn);
    body.appendChild(actions);

    const boardTabs = el('div', 'style-grid');
    boardTabs.style.marginBottom = '10px';
    for (const b of LEADERBOARD_BOARDS) {
      const btn = el('button', `shop-btn${this.activeBoardId === b.id ? ' active-part' : ''}`, b.label.toUpperCase());
      btn.type = 'button';
      btn.addEventListener('click', () => {
        this.activeBoardId = b.id;
        this.refreshLeaderboard().catch(() => {});
      });
      boardTabs.appendChild(btn);
    }
    const refreshBtn = el('button', 'shop-btn', 'REFRESH');
    refreshBtn.type = 'button';
    refreshBtn.disabled = this.cloudBusy;
    refreshBtn.addEventListener('click', () => this.refreshLeaderboard().catch(() => {}));
    boardTabs.appendChild(refreshBtn);
    body.appendChild(boardTabs);

    const boardDef = LEADERBOARD_BOARDS.find((b) => b.id === this.activeBoardId) || LEADERBOARD_BOARDS[0];
    if (!this.boardRows.length) {
      body.appendChild(el('div', 'medal-desc', this.boardLoaded ? 'No cloud entries posted for this board yet.' : 'Select Refresh to load global top 25.'));
      return;
    }
    const table = document.createElement('table');
    table.className = 'lb-table';
    const thead = document.createElement('thead');
    const hr = document.createElement('tr');
    hr.append(el('th', '', '#'), el('th', '', 'DRIVER'), el('th', '', 'RIDE'), el('th', 'num', boardDef.unit.toUpperCase()));
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement('tbody');
    this.boardRows.forEach((row, idx) => {
      const tr = document.createElement('tr');
      const scoreVal = boardDef.unit === '$'
        ? `$${Math.round(Number(row.score) || 0).toLocaleString('en-US')}`
        : (boardDef.id === 'dyno-quarter-mile' ? Number(row.score || 0).toFixed(2) : Math.round(Number(row.score) || 0).toLocaleString('en-US'));
      tr.append(
        el('td', '', String(idx + 1)),
        el('td', '', String(row.displayName || 'MAKO')),
        el('td', '', String(row.vehicleOrStyle || 'GT COUPE')),
        el('td', 'num', scoreVal),
      );
      tbody.appendChild(tr);
    });
    table.appendChild(tbody);
    body.appendChild(table);

    // Live Ghost Challenger Picker
    const ghostSec = el('div', 'style-section ghost-challenger-section');
    ghostSec.appendChild(el('div', 'style-section-title', 'Ghost Replay Challengers'));
    ghostSec.appendChild(el('div', 'medal-desc', this.ghostStatus));

    const ghostBar = el('div', 'style-grid');
    ghostBar.style.margin = '8px 0';
    for (const [gid, glabel] of [['dyno-quarter-mile', '1/4-MILE DYNO'], ['street-races', 'STREET CIRCUIT']]) {
      const gb = el('button', `shop-btn${this.ghostBoardId === gid ? ' active-part' : ''}`, glabel);
      gb.type = 'button';
      gb.addEventListener('click', () => {
        this.ghostBoardId = gid;
        this.refreshGhostBoard().catch(() => {});
      });
      ghostBar.appendChild(gb);
    }
    const loadGhostsBtn = el('button', 'shop-btn', 'LOAD CHALLENGERS');
    loadGhostsBtn.type = 'button';
    loadGhostsBtn.disabled = this.cloudBusy;
    loadGhostsBtn.addEventListener('click', () => this.refreshGhostBoard().catch(() => {}));
    const sharePbBtn = el('button', 'shop-btn', 'SHARE PB');
    sharePbBtn.type = 'button';
    sharePbBtn.disabled = this.cloudBusy || !this.authUser;
    sharePbBtn.addEventListener('click', () => this.shareLocalGhostPB().catch(() => {}));
    ghostBar.append(loadGhostsBtn, sharePbBtn);
    ghostSec.appendChild(ghostBar);

    if (this.ghostRows.length > 0) {
      const list = el('div', 'medal-list');
      for (const row of this.ghostRows) {
        const gRow = el('div', 'cloud-status-bar');
        const info = el('span', '', `${row.displayName || 'RIVAL'} · ${row.vehicleLabel || 'GT COUPE'} · ${Number(row.totalSec || 0).toFixed(2)}s`);
        const raceBtn = el('button', 'shop-btn', 'RACE GHOST');
        raceBtn.type = 'button';
        raceBtn.disabled = this.cloudBusy;
        raceBtn.addEventListener('click', () => this.raceGhostChallenger(row));
        gRow.append(info, raceBtn);
        list.appendChild(gRow);
      }
      ghostSec.appendChild(list);
    }
    body.appendChild(ghostSec);
  }

  async refreshGhostBoard() {
    this.cloudBusy = true;
    this.ghostStatus = 'Fetching ghost challengers...';
    this.render();
    try {
      this.ghostRows = await this.cloud.listGhostBoard(this.ghostBoardId, 10);
      this.ghostStatus = this.ghostRows.length
        ? `${this.ghostRows.length} ghost challenger${this.ghostRows.length === 1 ? '' : 's'} ready.`
        : 'No cloud ghosts uploaded for this board yet.';
    } catch (err) {
      this.ghostRows = [];
      this.ghostStatus = `Ghost board unavailable: ${String(err?.message || 'Offline')}`;
    } finally {
      this.cloudBusy = false;
      this.render();
    }
  }

  async raceGhostChallenger(row) {
    if (!row) return;
    this.cloudBusy = true;
    this.render();
    try {
      const full = row.encodedPath
        ? row
        : await this.cloud.fetchGhostReplay(this.ghostBoardId, row.userId);
      const ok = this.app.ghostSystem?.setChallengerGhost?.(this.ghostBoardId, full);
      if (ok) {
        this.ghostStatus = `Armed challenger: ${full.displayName || 'RIVAL'} (${Number(full.totalSec || 0).toFixed(2)}s)`;
        this.app.hud?.toast?.(`GHOST ARMED · ${String(full.displayName || 'RIVAL').toUpperCase()}`);
        this.app.hotContracts?.recordEvent?.('ghost', 0);
      } else {
        this.ghostStatus = 'Ghost replay data invalid or empty.';
      }
    } catch (err) {
      this.ghostStatus = `Could not load ghost: ${String(err?.message || 'Offline')}`;
    } finally {
      this.cloudBusy = false;
      this.render();
    }
  }

  async shareLocalGhostPB() {
    const local = this.app.ghostSystem?.getLocalGhost?.(this.ghostBoardId);
    if (!local) {
      this.ghostStatus = 'Set a local Personal Best run before sharing.';
      this.render();
      return;
    }
    this.cloudBusy = true;
    this.render();
    try {
      await this.cloud.uploadGhostReplay(this.ghostBoardId, {
        displayName: this.authUser?.displayName || local.displayName || 'MAKO',
        vehicleLabel: local.vehicleLabel || this.app.carState?.defName || 'GT COUPE',
        totalSec: local.totalSec,
        sampleRateHz: local.sampleRateHz,
        encodedPath: local.encodedPath,
      });
      this.ghostStatus = `Shared PB (${Number(local.totalSec).toFixed(2)}s) to cloud board!`;
      this.app.hud?.toast?.('GHOST PB SHARED');
      await this.refreshGhostBoard();
    } catch (err) {
      this.ghostStatus = `Share failed: ${String(err?.message || 'Try again')}`;
      this.cloudBusy = false;
      this.render();
    }
  }

  async backupActiveSlot() {
    this.cloudBusy = true;
    this.cloudStatus = 'Syncing save to cloud...';
    this.render();
    try {
      const slot = this.app.saveManager?.getActiveSlot?.() || 'autosave';
      const payload = this.app.buildSavePayload();
      const { unlockedCount } = evaluateCareerMedals(this.app.careerStats, this.app.medals);
      const district = this.app.districtFor?.(this.app.getFocusPosition?.()) || 'PALM MIRAGE';
      await this.cloud.uploadSaveSlot(slot, payload, { summaryDistrict: district, summaryMedals: unlockedCount });
      this.cloudStatus = `Synced ${slot.toUpperCase()} to cloud`;
      this.app.hud?.toast?.(`CLOUD BACKUP SAVED · ${slot.toUpperCase()}`);
    } catch (err) {
      this.cloudStatus = `Backup failed: ${String(err?.message || 'Try again')}`;
    } finally {
      this.cloudBusy = false;
      this.render();
    }
  }

  async restoreActiveSlot() {
    this.cloudBusy = true;
    this.cloudStatus = 'Downloading cloud save...';
    this.render();
    try {
      const slot = this.app.saveManager?.getActiveSlot?.() || 'autosave';
      const doc = await this.cloud.downloadSaveSlot(slot);
      if (!doc || !doc.payload) {
        this.cloudStatus = `No cloud save found for ${slot.toUpperCase()}`;
        return;
      }
      const merged = { ...(this.app.buildSavePayload() || {}), ...doc.payload };
      await this.app.saveManager?.saveSlotAsync?.(slot, merged, { force: true });
      this.app.loadGame?.(slot);
      this.cloudStatus = `Restored ${slot.toUpperCase()} from cloud`;
      this.app.hud?.toast?.(`CLOUD SAVE RESTORED · ${slot.toUpperCase()}`);
    } catch (err) {
      this.cloudStatus = `Restore failed: ${String(err?.message || 'Try again')}`;
    } finally {
      this.cloudBusy = false;
      this.render();
    }
  }

  async refreshLeaderboard() {
    this.cloudBusy = true;
    this.render();
    try {
      this.boardRows = await this.cloud.fetchLeaderboard(this.activeBoardId, 25);
      this.boardLoaded = true;
    } catch (err) {
      this.boardRows = [];
      this.boardLoaded = true;
      this.cloudStatus = `Board unavailable: ${String(err?.message || 'Offline')}`;
    } finally {
      this.cloudBusy = false;
      this.render();
    }
  }

  async submitBestForActiveBoard() {
    const stats = sanitizeCareerStats(this.app.careerStats);
    let score = null;
    if (this.activeBoardId === 'dyno-quarter-mile') score = stats.bestDynoSec;
    else if (this.activeBoardId === 'career-earnings') score = stats.totalEarnings || this.app.economy?.getCash?.() || 0;
    else if (this.activeBoardId === 'stunt-master') score = stats.stuntCount || this.app.completedStuntJumps?.size || 0;
    else if (this.activeBoardId === 'drift-king') score = stats.totalDriftMeters;
    else if (this.activeBoardId === 'speed-traps') score = stats.bestSpeedTrapKmh;
    else if (this.activeBoardId === 'street-races') score = stats.bestRaceSec;
    else if (this.activeBoardId === 'vault-heist') score = stats.bestHeistSec;

    if (!Number.isFinite(score) || score === null || score <= 0) {
      this.cloudStatus = 'Record a score in this category first.';
      this.render();
      return;
    }

    this.cloudBusy = true;
    this.render();
    try {
      const carLabel = this.app.carState?.defName || 'GT COUPE';
      const name = this.authUser?.displayName || 'MAKO';
      const res = await this.cloud.submitLeaderboardScore(this.activeBoardId, score, {
        displayName: name,
        vehicleOrStyle: carLabel,
      });
      this.cloudStatus = res.improved ? 'New personal best posted!' : `Existing best retained (${res.score})`;
      this.app.hud?.toast?.(res.improved ? 'LEADERBOARD BEST POSTED' : 'BEST SCORE UNCHANGED');
      await this.refreshLeaderboard();
    } catch (err) {
      this.cloudStatus = `Post failed: ${String(err?.message || 'Try again')}`;
      this.cloudBusy = false;
      this.render();
    }
  }

  dispose() {
    if (this._onPointerDown && this.app.canvas?.removeEventListener) {
      this.app.canvas.removeEventListener('pointerdown', this._onPointerDown);
    }
    if (this._onPointerMove && typeof window !== 'undefined') {
      window.removeEventListener('pointermove', this._onPointerMove);
    }
    if (this._onPointerUp && typeof window !== 'undefined') {
      window.removeEventListener('pointerup', this._onPointerUp);
    }
    if (this._unsubAuth) {
      this._unsubAuth();
      this._unsubAuth = null;
    }
  }
}
