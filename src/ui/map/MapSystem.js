import { CITY_LAYOUT } from '../../world/RoadNetwork.js';
import { EMPIRE_FRONTS } from '../../gameplay/economy/EmpireSystem.js';
import { getPayphoneBooths } from '../../data/activities/activity-catalog.js';
import { CONTRABAND_LOCATIONS } from '../../gameplay/CollectiblesSystem.js';
import { PAY_N_SPRAY_BAYS, SPEED_RADAR_TRAPS } from '../../gameplay/CityServicesSystem.js';
import { SIDE_GIG_HUBS } from '../../gameplay/SideGigSystem.js';
import { STREET_RACE_CIRCUITS } from '../../gameplay/StreetRaceSystem.js';
import { VAULT_HEIST_ANCHOR } from '../../gameplay/VaultHeistSystem.js';
import { AIR_SEA_RACE_DEFS } from '../../gameplay/AirSeaRaceSystem.js';
import { NITRO_BOOST_PADS, JUICE_KIOSKS, CAR_WASH_BAYS } from '../../gameplay/WorldInteractables.js';

const MAP_HALF = CITY_LAYOUT.halfSize;

const DISTRICT_COLORS = {
  'MARINA CRESCENT': 'rgba(0, 229, 255, 0.08)',
  'OLD LANTERN': 'rgba(255, 145, 90, 0.08)',
  'GLASSLINE': 'rgba(130, 165, 255, 0.09)',
  'PALMETTO HEIGHTS': 'rgba(74, 222, 128, 0.07)',
  'BREAKWATER WORKS': 'rgba(245, 158, 11, 0.08)',
  'SUNFIELD': 'rgba(250, 204, 21, 0.07)',
  'CORAL KEYS': 'rgba(45, 212, 191, 0.08)',
};

const ROAD_NODES = [-90, -60, -30, 0, 30, 60, 90];

function snapToRoadCoord(val) {
  let best = ROAD_NODES[0];
  let bestD = Math.abs(val - best);
  for (let i = 1; i < ROAD_NODES.length; i++) {
    const d = Math.abs(val - ROAD_NODES[i]);
    if (d < bestD) {
      bestD = d;
      best = ROAD_NODES[i];
    }
  }
  return best;
}

/**
 * Pure A* shortest-path router across Palm Mirage's 30m street grid.
 * Returns connected world-space polyline points [{ x, z }, ...].
 */
export function computeStreetRoute(startX, startZ, endX, endZ) {
  const sx = Number(startX) || 0;
  const sz = Number(startZ) || 0;
  const ex = Number(endX) || 0;
  const ez = Number(endZ) || 0;

  if (Math.hypot(ex - sx, ez - sz) < 22) {
    return [{ x: sx, z: sz }, { x: ex, z: ez }];
  }

  const sGx = snapToRoadCoord(sx);
  const sGz = snapToRoadCoord(sz);
  const eGx = snapToRoadCoord(ex);
  const eGz = snapToRoadCoord(ez);

  const key = (x, z) => `${x},${z}`;
  const startKey = key(sGx, sGz);
  const goalKey = key(eGx, eGz);
  const step = CITY_LAYOUT.roadGap || 30;
  const minC = ROAD_NODES[0];
  const maxC = ROAD_NODES[ROAD_NODES.length - 1];

  const open = [startKey];
  const cameFrom = new Map();
  const gScore = new Map([[startKey, 0]]);
  const fScore = new Map([[startKey, Math.abs(eGx - sGx) + Math.abs(eGz - sGz)]]);
  const closed = new Set();

  const dirs = [
    [step, 0],
    [-step, 0],
    [0, step],
    [0, -step],
  ];

  let found = false;
  let guard = 0;
  while (open.length > 0 && guard++ < 256) {
    let bestIdx = 0;
    let bestF = fScore.get(open[0]) ?? Infinity;
    for (let i = 1; i < open.length; i++) {
      const f = fScore.get(open[i]) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestIdx = i;
      }
    }
    const current = open.splice(bestIdx, 1)[0];
    if (current === goalKey) {
      found = true;
      break;
    }
    closed.add(current);
    const [cxStr, czStr] = current.split(',');
    const cx = Number(cxStr);
    const cz = Number(czStr);
    const curG = gScore.get(current) ?? Infinity;

    for (let i = 0; i < dirs.length; i++) {
      const nx = cx + dirs[i][0];
      const nz = cz + dirs[i][1];
      if (nx < minC || nx > maxC || nz < minC || nz > maxC) continue;
      const nKey = key(nx, nz);
      if (closed.has(nKey)) continue;
      const tentativeG = curG + step;
      if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
        cameFrom.set(nKey, current);
        gScore.set(nKey, tentativeG);
        fScore.set(nKey, tentativeG + Math.abs(eGx - nx) + Math.abs(eGz - nz));
        if (!open.includes(nKey)) open.push(nKey);
      }
    }
  }

  const gridPts = [];
  if (found) {
    let cur = goalKey;
    while (cur) {
      const [pxStr, pzStr] = cur.split(',');
      gridPts.push({ x: Number(pxStr), z: Number(pzStr) });
      cur = cameFrom.get(cur);
    }
    gridPts.reverse();
  } else {
    gridPts.push({ x: sGx, z: sGz }, { x: eGx, z: sGz }, { x: eGx, z: eGz });
  }

  const result = [{ x: sx, z: sz }];
  for (let i = 0; i < gridPts.length; i++) {
    const pt = gridPts[i];
    const prev = result[result.length - 1];
    if (Math.hypot(pt.x - prev.x, pt.z - prev.z) > 1.5) result.push(pt);
  }
  const last = result[result.length - 1];
  if (Math.hypot(ex - last.x, ez - last.z) > 1.5) {
    result.push({ x: ex, z: ez });
  }
  return result;
}

export const DISTRICT_ART_CARDS = [
  { id: 'MARINA CRESCENT', title: 'Marina Crescent & Harbor Pier', img: './assets/images/marina_bay_card_1797420111667.jpg' },
  { id: 'OLD LANTERN', title: 'Old Lantern & Breakwater Docks', img: './assets/images/lantern_harbor_card_1797420114478.jpg' },
  { id: 'GLASSLINE', title: 'Glassline & Downtown Core', img: './assets/images/glassline_skyline_card_1797420113041.jpg' },
  { id: 'PALMETTO HEIGHTS', title: 'Palmetto Heights & Estate Villas', img: './assets/images/palmetto_heights_card.jpg' },
  { id: 'BREAKWATER WORKS', title: 'Breakwater Docks & Container Yard', img: './assets/images/breakwater_docks_card.jpg' },
  { id: 'SUNFIELD', title: 'Sunfield Airstrip & Gator Mist Bayou', img: './assets/images/sunfield_bayou_card.jpg' },
  { id: 'CORAL KEYS', title: 'Coral Keys & Headland Lighthouse', img: './assets/images/coral_lighthouse_card.jpg' },
  { id: 'MIRAGE PIER', title: 'Mirage Pier & Sunset Wheel', img: './assets/images/mirage_pier_wheel_card.jpg' },
  { id: 'PLAZA FOUNTAIN', title: 'Mirage Fountain Plaza', img: './assets/images/mirage_fountain_plaza_card.jpg' },
  { id: 'BOARDWALK CAFE', title: 'Cafe Mirage Boardwalk', img: './assets/images/boardwalk_cafe_card.jpg' },
  { id: 'MIRAGE ARCADE', title: 'Mirage Pier Arcade 85', img: './assets/images/mirage_pier_arcade_card.jpg' },
];

export const DISCOVERABLE_LOCATIONS = [
  { id: 'safehouse.marina-loft', name: 'Ocean Mirage Loft', kind: 'safehouse', district: 'MARINA CRESCENT', reward: 0, x: -110, z: 30 },
  { id: 'safehouse.town-apartment', name: 'Town Apartment', kind: 'safehouse', district: 'GLASSLINE', reward: 150, x: 60, z: -80 },
  { id: 'safehouse.heights-penthouse', name: 'Heights Penthouse', kind: 'safehouse', district: 'PALMETTO HEIGHTS', reward: 150, x: 110, z: 60 },
  { id: 'safehouse.coral-villa', name: 'Coral Keys Stilt Villa', kind: 'safehouse', district: 'CORAL KEYS', reward: 200, x: -174, z: 36 },
  { id: 'garage.main', name: "Sal's Auto Works", kind: 'garage', district: 'MARINA CRESCENT', reward: 0, x: -45, z: 2 },
  { id: 'airstrip.sunfield', name: 'Sunfield Airstrip', kind: 'airstrip', district: 'SUNFIELD', reward: 150, x: 90, z: 94 },
  { id: 'landmark.marina-pier', name: 'Marina Pier', kind: 'landmark', district: 'MARINA CRESCENT', reward: 150, x: -128, z: -20 },
  { id: 'landmark.pier-arch', name: 'Mirage Pier Archway', kind: 'landmark', district: 'MARINA CRESCENT', reward: 125, x: -112, z: -24 },
  { id: 'landmark.pier-wheel', name: 'Mirage Pier Wheel', kind: 'landmark', district: 'MARINA CRESCENT', reward: 175, x: -133, z: -24 },
  { id: 'landmark.plaza-fountain', name: 'Mirage Fountain Plaza', kind: 'landmark', district: 'PLAZA FOUNTAIN', reward: 150, x: -15, z: -15 },
  { id: 'landmark.boardwalk-cafe', name: 'Cafe Mirage Boardwalk', kind: 'landmark', district: 'BOARDWALK CAFE', reward: 125, x: -118, z: 4 },
  { id: 'landmark.harbor-crane', name: 'Breakwater Gantry Crane', kind: 'landmark', district: 'BREAKWATER WORKS', reward: 150, x: -108, z: -96 },
  { id: 'landmark.pier-arcade', name: 'Mirage Pier Arcade', kind: 'landmark', district: 'MIRAGE ARCADE', reward: 125, x: -112, z: -28 },
  { id: 'landmark.syndicate-dock', name: 'Syndicate Dock Yard', kind: 'landmark', district: 'BREAKWATER WORKS', reward: 175, x: -118, z: -92 },
  { id: 'landmark.sunset-club', name: 'Sunset Strip Club', kind: 'landmark', district: 'OLD LANTERN', reward: 150, x: -30, z: -60 },
  { id: 'landmark.tech-hub', name: 'Mirage Tech Hub', kind: 'landmark', district: 'GLASSLINE', reward: 150, x: 92, z: -76 },
  { id: 'landmark.pelican-sandbar', name: 'Pelican Sandbar Beacon', kind: 'landmark', district: 'CORAL KEYS', reward: 200, x: -196, z: 36 },
  { id: 'landmark.coral-diner', name: 'Coral Star 1985 Diner', kind: 'landmark', district: 'OLD LANTERN', reward: 125, x: -22, z: -34 },
  { id: 'landmark.mirage-helipad', name: 'Mirage Tower Helipad', kind: 'landmark', district: 'GLASSLINE', reward: 175, x: 42, z: -14 },
];

export class MapSystem {
  constructor(canvasEl, gameApp) {
    this.canvas = canvasEl;
    this.screen = canvasEl.closest('#map-screen') || (typeof document !== 'undefined' ? document.getElementById('map-screen') : null) || canvasEl.parentElement;
    this.ctx = canvasEl.getContext('2d');
    this.app = gameApp;
    this.scale = 1;
    this.offsetX = 0;
    this.offsetY = 0;
    this.targetOffsetX = 0;
    this.targetOffsetY = 0;
    this.isDragging = false;
    this.dragMoved = false;
    this.dragStart = { x: 0, y: 0 };
    this.zoom = 1;
    this.targetZoom = 1;
    this.minZoom = 0.5;
    this.maxZoom = 2.5;
    this._animRaf = null;
    this.tooltipEl = typeof document !== 'undefined' ? document.getElementById('map-tooltip') : null;
    this.hoveredPin = null;
    this.discoveredLocations = new Set([
      'safehouse.marina-loft',
      'garage.main',
    ]);
    this.gpsRoute = null; // { x, z, label }
    this.legendOpen = false;
    this._boundLegendToggle = () => this.toggleLegend();
    this.cursor = { x: 0, z: 0 };
    this.layerFilters = {
      safehouses: true,
      empire: true,
      ramps: true,
      payphones: true,
      contraband: true,
      services: true,
    };
    this.quickPins = {
      tapes: true,
      convoy: true,
      landmarks: true,
    };

    this._boundWheel = this._onWheel.bind(this);
    this._boundMouseDown = this._onMouseDown.bind(this);
    this._boundMouseMove = this._onMouseMove.bind(this);
    this._boundMouseUp = this._onMouseUp.bind(this);
    this._boundKeyDown = this._onKeyDown.bind(this);
    this._install();
  }

  getLayerFilters() {
    return { ...this.layerFilters };
  }

  setLayerVisible(layer, visible) {
    if (!Object.prototype.hasOwnProperty.call(this.layerFilters, layer)) return false;
    this.layerFilters[layer] = Boolean(visible);
    this.syncFilterButtons();
    if (this.isVisible()) this.draw();
    return this.layerFilters[layer];
  }

  toggleLayer(layer) {
    if (!Object.prototype.hasOwnProperty.call(this.layerFilters, layer)) return false;
    return this.setLayerVisible(layer, !this.layerFilters[layer]);
  }

  toggleQuickPin(key) {
    if (!Object.prototype.hasOwnProperty.call(this.quickPins, key)) return false;
    this.quickPins[key] = !this.quickPins[key];
    this.syncFilterButtons();
    if (this.isVisible()) this.draw();
    return this.quickPins[key];
  }

  gpsNearestTape() {
    const pins = this.app?.cassetteHunt?.getRemainingPins?.() || [];
    if (!pins.length) {
      this.app?.hud?.toast?.('ALL 1985 TAPES COLLECTED!');
      return null;
    }
    const focus = this.app?.getFocusPosition?.() || { x: 0, z: 0 };
    let best = pins[0];
    let bestD = Infinity;
    for (const p of pins) {
      const d = Math.hypot(p.x - focus.x, p.z - focus.z);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    this.setGpsRoute(best.x, best.z, best.title);
    this.app?.hud?.toast?.(`NEAREST TAPE · ${best.title.toUpperCase()}`);
    return best;
  }

  syncFilterButtons() {
    if (typeof document === 'undefined') return;
    const container = this.app?.ui?.mapFilters || document.getElementById('map-filters');
    if (!container || typeof container.querySelectorAll !== 'function') return;
    for (const btn of container.querySelectorAll('[data-map-layer]')) {
      const layer = btn.dataset?.mapLayer;
      if (!layer || !Object.prototype.hasOwnProperty.call(this.layerFilters, layer)) continue;
      const active = Boolean(this.layerFilters[layer]);
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    const quickBar = document.getElementById('map-quick-filters');
    if (quickBar) {
      for (const btn of quickBar.querySelectorAll('[data-quick-pin]')) {
        const key = btn.dataset?.quickPin;
        if (!key || !Object.prototype.hasOwnProperty.call(this.quickPins, key)) continue;
        const active = Boolean(this.quickPins[key]);
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      }
    }
  }

  toggleLegend(force = null) {
    this.legendOpen = typeof force === 'boolean' ? force : !this.legendOpen;
    if (typeof document !== 'undefined') {
      const el = document.getElementById('map-legend');
      const btn = document.getElementById('map-legend-toggle');
      if (el) el.classList.toggle('hidden', !this.legendOpen);
      if (btn) {
        btn.classList.toggle('active', this.legendOpen);
        btn.setAttribute('aria-expanded', String(this.legendOpen));
      }
    }
    return this.legendOpen;
  }

  _install() {
    this.canvas.addEventListener('wheel', this._boundWheel, { passive: false });
    this.canvas.addEventListener('mousedown', this._boundMouseDown);
    this.canvas.addEventListener('mousemove', this._boundMouseMove);
    this.canvas.addEventListener('mouseup', this._boundMouseUp);
    this.canvas.addEventListener('mouseleave', this._boundMouseUp);
    window.addEventListener('keydown', this._boundKeyDown);
    if (typeof document !== 'undefined') {
      document.getElementById('map-legend-toggle')?.addEventListener('click', this._boundLegendToggle);
    }
  }

  uninstall() {
    this.canvas.removeEventListener('wheel', this._boundWheel);
    this.canvas.removeEventListener('mousedown', this._boundMouseDown);
    this.canvas.removeEventListener('mousemove', this._boundMouseMove);
    this.canvas.removeEventListener('mouseup', this._boundMouseUp);
    this.canvas.removeEventListener('mouseleave', this._boundMouseUp);
    window.removeEventListener('keydown', this._boundKeyDown);
    if (this._animRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._animRaf);
      this._animRaf = null;
    }
    this._hideTooltip();
    if (typeof document !== 'undefined') {
      document.getElementById('map-legend-toggle')?.removeEventListener('click', this._boundLegendToggle);
    }
  }

  discoverLocation(id) {
    if (!id) return false;
    const isNew = !this.discoveredLocations.has(id);
    this.discoveredLocations.add(id);
    return isNew;
  }

  checkDiscoveryNear(x, z, radius = 16) {
    const newlyDiscovered = [];
    for (const loc of DISCOVERABLE_LOCATIONS) {
      if (this.discoveredLocations.has(loc.id)) continue;
      if (Math.hypot(x - loc.x, z - loc.z) <= radius) {
        this.discoveredLocations.add(loc.id);
        newlyDiscovered.push(loc);
      }
    }
    return newlyDiscovered;
  }

  getDiscoverables() {
    return DISCOVERABLE_LOCATIONS.map((loc) => ({
      ...loc,
      discovered: this.discoveredLocations.has(loc.id),
    }));
  }

  getDistrictDiscoveryProgress() {
    const byDistrict = {};
    for (const loc of DISCOVERABLE_LOCATIONS) {
      const key = loc.district || 'MARINA CRESCENT';
      if (!byDistrict[key]) byDistrict[key] = { found: 0, total: 0 };
      byDistrict[key].total++;
      if (this.discoveredLocations.has(loc.id)) byDistrict[key].found++;
    }
    const foundTotal = DISCOVERABLE_LOCATIONS.filter((l) => this.discoveredLocations.has(l.id)).length;
    return { found: foundTotal, total: DISCOVERABLE_LOCATIONS.length, byDistrict };
  }

  toSaveData() {
    return {
      discoveredLocations: Array.from(this.discoveredLocations),
    };
  }

  fromSaveData(data) {
    const next = new Set(['safehouse.marina-loft', 'garage.main']);
    if (Array.isArray(data?.discoveredLocations)) {
      for (const id of data.discoveredLocations) {
        if (typeof id === 'string' && id) next.add(id);
      }
    }
    this.discoveredLocations = next;
  }

  toggleJournalPanel() {
    const panel = this.app?.ui?.mapJournalPanel || (typeof document !== 'undefined' ? document.getElementById('map-journal-panel') : null);
    if (!panel) return false;
    panel.classList.toggle('collapsed');
    if (!panel.classList.contains('collapsed')) {
      this.renderJournalPanel();
    }
    return !panel.classList.contains('collapsed');
  }

  renderJournalPanel() {
    const ui = this.app?.ui || {};
    const listEl = ui.mapJournalList || (typeof document !== 'undefined' ? document.getElementById('map-journal-list') : null);
    const summaryEl = ui.mapJournalSummary || (typeof document !== 'undefined' ? document.getElementById('map-journal-summary') : null);
    const bannerEl = ui.mapJournalBanner || (typeof document !== 'undefined' ? document.getElementById('map-journal-banner') : null);
    const prog = this.getDistrictDiscoveryProgress();
    if (summaryEl) summaryEl.textContent = `${prog.found}/${prog.total}`;
    if (bannerEl) {
      const focus = this.app?.getFocusPosition?.();
      const curDist = focus && this.app?.districtFor ? this.app.districtFor(focus) : 'MARINA CRESCENT';
      const card = DISTRICT_ART_CARDS.find((c) => curDist.includes(c.id.split(' ')[0])) || DISTRICT_ART_CARDS[0];
      if (card) bannerEl.src = card.img;
    }
    if (!listEl || typeof document === 'undefined') return;
    listEl.innerHTML = '';

    for (const card of DISTRICT_ART_CARDS) {
      const dProg = prog.byDistrict[card.id] || { found: 0, total: 0 };
      const cardEl = document.createElement('div');
      cardEl.className = 'journal-district-card';
      const img = document.createElement('img');
      img.className = 'journal-card-img';
      img.src = card.img;
      img.alt = card.title;
      img.referrerPolicy = 'no-referrer';
      const meta = document.createElement('div');
      meta.className = 'journal-card-meta';
      meta.innerHTML = `<span>${card.title.toUpperCase()}</span><span class="tabular-nums">${dProg.found}/${dProg.total}</span>`;
      cardEl.appendChild(img);
      cardEl.appendChild(meta);
      listEl.appendChild(cardEl);
    }

    for (const loc of DISCOVERABLE_LOCATIONS) {
      const owned = loc.kind === 'safehouse' && this.app?.economy?.ownsSafehouse?.(loc.id);
      const discovered = this.discoveredLocations.has(loc.id) || owned;
      const row = document.createElement('div');
      row.className = `journal-row${discovered ? ' discovered' : ''}`;
      const info = document.createElement('div');
      info.innerHTML = `<div class="journal-row-title">${discovered ? loc.name : 'Undiscovered Landmark'}</div><div class="journal-row-sub">${loc.district}${loc.reward ? ` · +$${loc.reward}` : ''}</div>`;
      row.appendChild(info);

      if (loc.kind === 'safehouse' && owned) {
        const ftBtn = document.createElement('button');
        ftBtn.type = 'button';
        ftBtn.className = 'shop-btn';
        ftBtn.textContent = 'TRAVEL';
        ftBtn.addEventListener('click', () => this.app?.fastTravelToSafehouse?.(loc.id));
        row.appendChild(ftBtn);
      } else {
        const gpsBtn = document.createElement('button');
        gpsBtn.type = 'button';
        gpsBtn.className = 'shop-btn';
        gpsBtn.textContent = 'PIN';
        gpsBtn.addEventListener('click', () => {
          this.setGpsDestination(loc.x, loc.z, discovered ? loc.name : 'Landmark');
          this.app?.hud?.toast?.(`GPS PIN · ${(discovered ? loc.name : 'UNKNOWN').toUpperCase()}`);
        });
        row.appendChild(gpsBtn);
      }
      listEl.appendChild(row);
    }
  }

  setGpsDestination(x, z, label = 'GPS Waypoint') {
    const clampedX = Math.max(-165, Math.min(165, x));
    const clampedZ = Math.max(-165, Math.min(165, z));
    this.gpsRoute = { x: clampedX, z: clampedZ, label };
    this.draw();
    return this.gpsRoute;
  }

  clearGpsDestination() {
    this.gpsRoute = null;
    this.draw();
  }

  getGpsRoute() {
    return this.gpsRoute;
  }

  getGpsWaypoints() {
    if (!this.gpsRoute) return null;
    const focus = this.app?.getFocusPosition?.() || { x: 0, z: 0 };
    return computeStreetRoute(focus.x, focus.z, this.gpsRoute.x, this.gpsRoute.z);
  }

  _scheduleAnim() {
    if (typeof requestAnimationFrame !== 'function') {
      this.zoom = this.targetZoom;
      this.offsetX = this.targetOffsetX;
      this.offsetY = this.targetOffsetY;
      return;
    }
    if (this._animRaf) return;
    const step = () => {
      this._animRaf = null;
      if (!this.isVisible()) return;
      const dz = this.targetZoom - this.zoom;
      const dx = this.targetOffsetX - this.offsetX;
      const dy = this.targetOffsetY - this.offsetY;
      this.zoom += dz * 0.24;
      this.offsetX += dx * 0.24;
      this.offsetY += dy * 0.24;
      const settled = Math.abs(dz) < 0.004 && Math.abs(dx) < 0.08 && Math.abs(dy) < 0.08;
      if (settled) {
        this.zoom = this.targetZoom;
        this.offsetX = this.targetOffsetX;
        this.offsetY = this.targetOffsetY;
      }
      this.draw();
      if (!settled) this._animRaf = requestAnimationFrame(step);
    };
    this._animRaf = requestAnimationFrame(step);
  }

  _updateTooltip(clientX, clientY, worldX, worldZ) {
    const el = this.tooltipEl || (typeof document !== 'undefined' ? document.getElementById('map-tooltip') : null);
    if (!el || !this.canvas) return;
    this.tooltipEl = el;
    const hit = this._findTooltipTarget(worldX, worldZ, 12 / Math.max(0.6, this.zoom));
    if (!hit) {
      this._hideTooltip();
      return;
    }
    const focus = this.app?.getFocusPosition?.() || { x: 0, z: 0 };
    const distM = Math.round(Math.hypot(hit.x - focus.x, hit.z - focus.z));
    const district = hit.district || this.app?.districtFor?.({ x: hit.x, z: hit.z }) || 'PALM MIRAGE';
    el.textContent = '';
    const titleEl = document.createElement('div');
    titleEl.className = 'map-tooltip-title';
    titleEl.textContent = hit.label;
    const metaEl = document.createElement('div');
    metaEl.className = 'map-tooltip-meta';
    metaEl.textContent = `${district} · ${distM}M`;
    el.appendChild(titleEl);
    el.appendChild(metaEl);
    if (hit.fastTravel) {
      const ftEl = document.createElement('div');
      ftEl.className = 'map-tooltip-action';
      ftEl.textContent = 'FAST TRAVEL AVAILABLE';
      el.appendChild(ftEl);
    }
    const rect = this.canvas.getBoundingClientRect();
    const lx = Math.max(8, Math.min(rect.width - 170, clientX - rect.left));
    const ly = Math.max(38, Math.min(rect.height - 8, clientY - rect.top));
    el.style.left = `${Math.round(lx)}px`;
    el.style.top = `${Math.round(ly)}px`;
    el.classList.remove('hidden');
  }

  _hideTooltip() {
    if (this.tooltipEl) this.tooltipEl.classList.add('hidden');
  }

  _findTooltipTarget(wx, wz, maxDist = 12) {
    const candidates = [];
    for (const loc of DISCOVERABLE_LOCATIONS) {
      if (loc.kind === 'safehouse' && !this.layerFilters.safehouses) continue;
      const owned = loc.kind === 'safehouse' && Boolean(this.app?.economy?.ownsSafehouse?.(loc.id));
      const discovered = this.discoveredLocations.has(loc.id) || owned;
      candidates.push({
        x: loc.x,
        z: loc.z,
        label: discovered ? loc.name : 'Undiscovered Landmark',
        district: loc.district,
        fastTravel: owned,
      });
    }
    if (this.layerFilters.empire) {
      for (const front of Object.values(EMPIRE_FRONTS)) {
        if (Array.isArray(front.position)) {
          candidates.push({ x: front.position[0], z: front.position[2], label: front.name, district: front.district });
        }
      }
    }
    if (this.layerFilters.services) {
      candidates.push({ x: VAULT_HEIST_ANCHOR.x, z: VAULT_HEIST_ANCHOR.z, label: VAULT_HEIST_ANCHOR.title });
      for (const b of PAY_N_SPRAY_BAYS) candidates.push({ x: b.x, z: b.z, label: b.name });
      for (const t of SPEED_RADAR_TRAPS) candidates.push({ x: t.x, z: t.z, label: t.name });
      for (const h of SIDE_GIG_HUBS) candidates.push({ x: h.x, z: h.z, label: h.label });
      for (const c of STREET_RACE_CIRCUITS) {
        if (c.waypoints[0]) candidates.push({ x: c.waypoints[0].x, z: c.waypoints[0].z, label: c.title });
      }
      if (this.quickPins.landmarks !== false) {
        candidates.push({ x: -158, z: -56, label: 'Coral Keys Lighthouse', district: 'CORAL KEYS' });
      }
    }
    let best = null;
    let bestD = maxDist;
    for (const c of candidates) {
      const d = Math.hypot(c.x - wx, c.z - wz);
      if (d <= bestD) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }

  _onKeyDown(e) {
    if (!this.isVisible()) return;
    const activeEl = typeof document !== 'undefined' ? document.activeElement : null;
    const onActionButton = activeEl?.tagName === 'BUTTON';
    const step = 18 / Math.max(0.5, this.zoom);
    if (e.key === 'ArrowLeft' && !onActionButton) {
      e.preventDefault();
      this.cursor.x = Math.max(-160, this.cursor.x - step);
      this.offsetX = this.cursor.x * 0.45;
      this.draw();
    } else if (e.key === 'ArrowRight' && !onActionButton) {
      e.preventDefault();
      this.cursor.x = Math.min(160, this.cursor.x + step);
      this.offsetX = this.cursor.x * 0.45;
      this.draw();
    } else if (e.key === 'ArrowUp' && !onActionButton) {
      e.preventDefault();
      this.cursor.z = Math.max(-160, this.cursor.z - step);
      this.offsetY = this.cursor.z * 0.45;
      this.draw();
    } else if (e.key === 'ArrowDown' && !onActionButton) {
      e.preventDefault();
      this.cursor.z = Math.min(160, this.cursor.z + step);
      this.offsetY = this.cursor.z * 0.45;
      this.draw();
    } else if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      this.zoom = Math.min(this.maxZoom, this.zoom + 0.25);
      this.draw();
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      this.zoom = Math.max(this.minZoom, this.zoom - 0.25);
      this.draw();
    } else if (e.code === 'KeyC') {
      e.preventDefault();
      this.centerOnPlayer();
    } else if (e.code === 'KeyJ') {
      e.preventDefault();
      this.toggleJournalPanel();
    } else if ((e.code === 'Space' || e.code === 'Enter') && !onActionButton) {
      e.preventDefault();
      if (this.gpsRoute && Math.hypot(this.gpsRoute.x - this.cursor.x, this.gpsRoute.z - this.cursor.z) < 12) {
        this.clearGpsDestination();
        if (this.app?.hud) this.app.hud.toast('GPS WAYPOINT CLEARED');
      } else {
        this.setGpsDestination(this.cursor.x, this.cursor.z);
        if (this.app?.hud) this.app.hud.toast('GPS ROUTE SET');
      }
    }
  }

  _onWheel(e) {
    e.preventDefault();
    const rect = this.canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left) * (this.canvas.width / Math.max(1, rect.width));
    const my = (e.clientY - rect.top) * (this.canvas.height / Math.max(1, rect.height));
    const beforeZoom = this.zoom;
    const delta = -e.deltaY * 0.0012;
    this.targetZoom = Math.min(this.maxZoom, Math.max(this.minZoom, this.targetZoom + delta));
    const worldBefore = this.screenToWorld(mx, my);
    const scale = this.targetZoom / beforeZoom;
    this.targetOffsetX = worldBefore.x - (worldBefore.x - this.offsetX) * scale;
    this.targetOffsetY = worldBefore.y - (worldBefore.y - this.offsetY) * scale;
    this._scheduleAnim();
  }

  _onMouseDown(e) {
    this.isDragging = true;
    this.dragMoved = false;
    this.dragStart = { x: e.clientX, y: e.clientY, ox: this.offsetX, oy: this.offsetY };
    this._hideTooltip();
  }

  _onMouseMove(e) {
    const rect = this.canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) * (this.canvas.width / Math.max(1, rect.width));
    const sy = (e.clientY - rect.top) * (this.canvas.height / Math.max(1, rect.height));
    if (!this.isDragging) {
      const wpt = this.screenToWorld(sx, sy);
      this._updateTooltip(e.clientX, e.clientY, wpt.x, wpt.y);
      return;
    }
    const dx = e.clientX - this.dragStart.x;
    const dy = e.clientY - this.dragStart.y;
    if (Math.hypot(dx, dy) > 4) this.dragMoved = true;
    const scale = this._getScale();
    this.offsetX = this.dragStart.ox - dx / scale;
    this.offsetY = this.dragStart.oy - dy / scale;
    this.targetOffsetX = this.offsetX;
    this.targetOffsetY = this.offsetY;
    this.draw();
  }

  _findNearestPin(wx, wz, maxDist = 11) {
    const candidates = [
      { x: VAULT_HEIST_ANCHOR.x, z: VAULT_HEIST_ANCHOR.z, label: VAULT_HEIST_ANCHOR.title },
      ...PAY_N_SPRAY_BAYS.map((b) => ({ x: b.x, z: b.z, label: b.name })),
      ...SPEED_RADAR_TRAPS.map((t) => ({ x: t.x, z: t.z, label: t.name })),
      ...SIDE_GIG_HUBS.map((h) => ({ x: h.x, z: h.z, label: h.label })),
      ...STREET_RACE_CIRCUITS.map((c) => ({ x: c.waypoints[0].x, z: c.waypoints[0].z, label: c.title })),
      ...AIR_SEA_RACE_DEFS.map((r) => ({ x: r.kind === 'air' ? 96 : -148, z: r.kind === 'air' ? 92 : 22, label: r.title })),
      ...NITRO_BOOST_PADS.map((p) => ({ x: p.x, z: p.z, label: `${p.label} Boost Pad` })),
      ...JUICE_KIOSKS.map((k) => ({ x: k.x, z: k.z, label: k.label })),
      ...CAR_WASH_BAYS.map((w) => ({ x: w.x, z: w.z, label: w.label })),
      { x: -158, z: -56, label: 'Coral Keys Lighthouse' },
    ];
    let best = null;
    let bestD = maxDist;
    for (const c of candidates) {
      const d = Math.hypot(c.x - wx, c.z - wz);
      if (d <= bestD) {
        best = c;
        bestD = d;
      }
    }
    return best;
  }

  _onMouseUp(e) {
    if (this.isDragging && !this.dragMoved && e && e.type === 'mouseup') {
      const rect = this.canvas.getBoundingClientRect();
      const sx = (e.clientX - rect.left) * (this.canvas.width / Math.max(1, rect.width));
      const sy = (e.clientY - rect.top) * (this.canvas.height / Math.max(1, rect.height));
      const world = this.screenToWorld(sx, sy);
      this.cursor.x = world.x;
      this.cursor.z = world.y;
      if (this.gpsRoute && Math.hypot(this.gpsRoute.x - world.x, this.gpsRoute.z - world.y) < 10) {
        this.clearGpsDestination();
        if (this.app?.hud) this.app.hud.toast('GPS WAYPOINT CLEARED');
      } else {
        const snapped = this.layerFilters.services ? this._findNearestPin(world.x, world.y, 11) : null;
        if (snapped) {
          this.setGpsDestination(snapped.x, snapped.z, snapped.label);
          if (this.app?.hud) this.app.hud.toast(`GPS ROUTE · ${snapped.label.toUpperCase()}`);
        } else {
          this.setGpsDestination(world.x, world.y);
          if (this.app?.hud) this.app.hud.toast('GPS ROUTE SET');
        }
      }
    }
    if (e && e.type === 'mouseleave') this._hideTooltip();
    this.isDragging = false;
  }

  _getScale() {
    const w = this.canvas?.width || 760;
    const h = this.canvas?.height || 540;
    return Math.min(w / 370, h / 270) * this.zoom;
  }

  screenToWorld(sx, sy) {
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    const scale = this._getScale();
    return {
      x: this.offsetX + (sx - cx) / scale,
      y: this.offsetY + (sy - cy) / scale,
    };
  }

  worldToScreen(wx, wz) {
    const cx = this.canvas.width / 2;
    const cy = this.canvas.height / 2;
    const scale = this._getScale();
    return {
      x: cx + (wx - this.offsetX) * scale,
      y: cy + (wz - this.offsetY) * scale,
    };
  }

  show() {
    if (this.app?.ui?.pause && !this.app.ui.pause.classList.contains('hidden')) {
      this.app.resumeGame();
    }
    if (this.app && this.app.settings && this.app.settings.isVisible()) {
      this.app.settings.hide();
    }
    if (this.app && this.app.ui && this.app.ui.shopScreen && !this.app.ui.shopScreen.classList.contains('hidden')) {
      this.app.closeShop();
    }
    if (this.screen) this.screen.classList.remove('hidden');
    if (this.app && typeof this.app.getFocusPosition === 'function') {
      const p = this.app.getFocusPosition();
      this.cursor.x = p.x;
      this.cursor.z = p.z;
    }
    this._fitToBounds();
    this.syncFilterButtons();
    this.draw();
    this.renderJournalPanel();
    if (this.app && this.app.focusManager && this.screen) {
      this.app.focusManager.activate(this.screen);
    }
  }

  hide() {
    if (this._animRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._animRaf);
      this._animRaf = null;
    }
    this._hideTooltip();
    if (this.screen) this.screen.classList.add('hidden');
    if (this.app && this.app.focusManager && this.screen) {
      this.app.focusManager.deactivate(this.screen);
    }
  }

  isVisible() {
    return this.screen ? !this.screen.classList.contains('hidden') : false;
  }

  _fitToBounds() {
    this.zoom = 1;
    this.targetZoom = 1;
    this.offsetX = -18;
    this.offsetY = 2;
    this.targetOffsetX = -18;
    this.targetOffsetY = 2;
    this.draw();
  }

  draw() {
    if (typeof this.canvas.getBoundingClientRect === 'function') {
      const rect = this.canvas.getBoundingClientRect();
      if (rect.width >= 120 && rect.height >= 120) {
        const tw = Math.round(rect.width);
        const th = Math.round(rect.height);
        if (this.canvas.width !== tw || this.canvas.height !== th) {
          this.canvas.width = tw;
          this.canvas.height = th;
        }
      }
    }
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#0f2030';
    ctx.fillRect(0, 0, w, h);

    const scale = this._getScale();
    const ox = this.offsetX;
    const oy = this.offsetY;
    const declutter = this.zoom < 0.78;
    const declutterLabels = this.zoom < 1.15;

    const toScreenX = (x) => w / 2 + (x - ox) * scale;
    const toScreenY = (z) => h / 2 + (z - oy) * scale;
    const setDash = (arr) => {
      if (typeof ctx.setLineDash === 'function') ctx.setLineDash(arr);
    };

    // Deep coastal ocean + bathymetric contour bands
    const waterRight = toScreenX(CITY_LAYOUT.waterEdgeX);
    if (waterRight > 0) {
      if (typeof ctx.createLinearGradient === 'function') {
        const og = ctx.createLinearGradient(0, 0, waterRight, 0);
        og.addColorStop(0, '#041422');
        og.addColorStop(0.68, '#083246');
        og.addColorStop(1, '#0e5b6e');
        ctx.fillStyle = og;
      } else {
        ctx.fillStyle = '#082c3f';
      }
      ctx.fillRect(0, 0, Math.max(0, waterRight), h);

      ctx.strokeStyle = 'rgba(94,234,212,0.18)';
      ctx.lineWidth = 1;
      for (const offsetM of [16, 36, 62]) {
        const bx = toScreenX(CITY_LAYOUT.waterEdgeX - offsetM);
        if (bx > 0) {
          ctx.beginPath();
          ctx.moveTo(bx, 0);
          ctx.lineTo(bx, h);
          ctx.stroke();
        }
      }
    }

    // Subtle cartographic lat/lon grid
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let g = -150; g <= 150; g += 30) {
      const gx = toScreenX(g);
      const gy = toScreenY(g);
      ctx.beginPath(); ctx.moveTo(gx, 0); ctx.lineTo(gx, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(w, gy); ctx.stroke();
    }

    // District soft color tints
    for (const d of Object.values(CITY_LAYOUT.districts)) {
      const x1 = toScreenX(d.bounds.minX);
      const y1 = toScreenY(d.bounds.minZ);
      const x2 = toScreenX(d.bounds.maxX);
      const y2 = toScreenY(d.bounds.maxZ);
      ctx.fillStyle = DISTRICT_COLORS[d.name] || 'rgba(255,255,255,0.03)';
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    }

    // Gator Mist Bayou marshland + subtle reed hatching
    const byX1 = toScreenX(74);
    const byY1 = toScreenY(14);
    const byW = 50 * scale;
    const byH = 60 * scale;
    ctx.fillStyle = 'rgba(32, 96, 74, 0.36)';
    ctx.fillRect(byX1, byY1, byW, byH);
    ctx.strokeStyle = 'rgba(94, 234, 180, 0.22)';
    ctx.lineWidth = 1;
    for (let row = 6; row < byH; row += 9) {
      ctx.beginPath();
      ctx.moveTo(byX1 + 4, byY1 + row);
      ctx.lineTo(byX1 + byW - 4, byY1 + row - 3);
      ctx.stroke();
    }

    // Sunfield Airstrip runway strip + markings
    const rwX = toScreenX(63);
    const rwY = toScreenY(85);
    const rwW = 58 * scale;
    const rwH = 16 * scale;
    ctx.fillStyle = '#2d3540';
    ctx.fillRect(rwX, rwY, rwW, rwH);
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.2 * scale;
    ctx.strokeRect(rwX + 1, rwY + 1, rwW - 2, rwH - 2);
    setDash([5 * scale, 4 * scale]);
    ctx.beginPath();
    ctx.moveTo(rwX + 5 * scale, rwY + rwH * 0.5);
    ctx.lineTo(rwX + rwW - 5 * scale, rwY + rwH * 0.5);
    ctx.stroke();
    setDash([]);

    // Coral Keys shallow turquoise reefs & islands
    for (const isl of CITY_LAYOUT.islands) {
      const ix = toScreenX(isl.x);
      const iy = toScreenY(isl.z);
      const irx = isl.rx * scale;
      const irz = isl.rz * scale;
      if (typeof ctx.createRadialGradient === 'function') {
        const rg = ctx.createRadialGradient(ix, iy, Math.max(1, irx * 0.5), ix, iy, Math.max(2, irx * 1.7));
        rg.addColorStop(0, 'rgba(45, 212, 191, 0.48)');
        rg.addColorStop(1, 'rgba(14, 91, 110, 0)');
        ctx.fillStyle = rg;
      } else {
        ctx.fillStyle = 'rgba(45, 212, 191, 0.25)';
      }
      ctx.beginPath();
      ctx.ellipse(ix, iy, irx * 1.7, irz * 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#d1b894';
      ctx.beginPath();
      ctx.ellipse(ix, iy, irx, irz, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 245, 224, 0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Coast promenade / seawall
    ctx.strokeStyle = 'rgba(255,205,158,.48)';
    ctx.lineWidth = 3.2 * scale;
    ctx.beginPath();
    ctx.moveTo(waterRight, 0);
    ctx.lineTo(waterRight, h);
    ctx.stroke();

    // Road casing + asphalt hierarchy
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(15,23,36,.75)';
    ctx.lineWidth = 12 * scale;
    for (let i = -3; i <= 3; i++) {
      const r = i * CITY_LAYOUT.roadGap;
      ctx.beginPath(); ctx.moveTo(toScreenX(-MAP_HALF), toScreenY(r)); ctx.lineTo(toScreenX(MAP_HALF), toScreenY(r)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(toScreenX(r), toScreenY(-MAP_HALF)); ctx.lineTo(toScreenX(r), toScreenY(MAP_HALF)); ctx.stroke();
    }

    ctx.strokeStyle = '#3a4654';
    ctx.lineWidth = 9.5 * scale;
    for (let i = -3; i <= 3; i++) {
      const r = i * CITY_LAYOUT.roadGap;
      ctx.beginPath(); ctx.moveTo(toScreenX(-MAP_HALF), toScreenY(r)); ctx.lineTo(toScreenX(MAP_HALF), toScreenY(r)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(toScreenX(r), toScreenY(-MAP_HALF)); ctx.lineTo(toScreenX(r), toScreenY(MAP_HALF)); ctx.stroke();
    }

    // Pedestrian cut-through alleys
    ctx.strokeStyle = 'rgba(255,189,145,.58)';
    ctx.lineWidth = 3.2 * scale;
    for (const a of CITY_LAYOUT.alleys) {
      const x1 = a.axis === 'x' ? a.min : a.fixed;
      const z1 = a.axis === 'x' ? a.fixed : a.min;
      const x2 = a.axis === 'x' ? a.max : a.fixed;
      const z2 = a.axis === 'x' ? a.fixed : a.max;
      ctx.beginPath(); ctx.moveTo(toScreenX(x1), toScreenY(z1)); ctx.lineTo(toScreenX(x2), toScreenY(z2)); ctx.stroke();
    }

    // Avenue dashed yellow centerlines
    ctx.strokeStyle = 'rgba(245, 200, 108, 0.55)';
    ctx.lineWidth = 1.4 * scale;
    setDash([8 * scale, 7 * scale]);
    for (let i = -3; i <= 3; i++) {
      const r = i * CITY_LAYOUT.roadGap;
      ctx.beginPath(); ctx.moveTo(toScreenX(-MAP_HALF), toScreenY(r)); ctx.lineTo(toScreenX(MAP_HALF), toScreenY(r)); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(toScreenX(r), toScreenY(-MAP_HALF)); ctx.lineTo(toScreenX(r), toScreenY(MAP_HALF)); ctx.stroke();
    }
    setDash([]);

    // Building collision footprints
    const collisions = this.app && this.app.worldBuilder ? this.app.worldBuilder.getBuildingCollision() : [];
    ctx.fillStyle = 'rgba(220,196,178,.24)';
    ctx.strokeStyle = 'rgba(255,220,195,.18)';
    ctx.lineWidth = 0.6;
    for (const b of collisions) {
      if (b.vehicleOnly) continue;
      const sx = toScreenX(b.x);
      const sy = toScreenY(b.z);
      const sw = b.hx * 2 * scale;
      const sh = b.hz * 2 * scale;
      ctx.fillRect(sx - sw / 2, sy - sh / 2, sw, sh);
      if (!declutter) ctx.strokeRect(sx - sw / 2, sy - sh / 2, sw, sh);
    }

    // Boat launch slips
    ctx.fillStyle = '#5eead4';
    for (const lz of CITY_LAYOUT.boatLaunches) {
      ctx.fillRect(toScreenX(lz.x) - 5 * scale, toScreenY(lz.z) - 4 * scale, 10 * scale, 8 * scale);
    }

    // District boundaries & crisp tracked labels
    for (const d of Object.values(CITY_LAYOUT.districts)) {
      const x1 = toScreenX(d.bounds.minX);
      const y1 = toScreenY(d.bounds.minZ);
      const x2 = toScreenX(d.bounds.maxX);
      const y2 = toScreenY(d.bounds.maxZ);
      ctx.strokeStyle = 'rgba(255,205,158,.24)';
      ctx.lineWidth = 1;
      setDash([5, 5]);
      ctx.strokeRect(x1, y1, x2 - x1, y2 - y1);
      setDash([]);

      if (typeof ctx.strokeText === 'function') {
        ctx.strokeStyle = 'rgba(6, 14, 24, 0.85)';
        ctx.lineWidth = 3.2;
        ctx.font = `700 ${Math.max(8, Math.round(9.5 * scale))}px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.strokeText(d.name, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
      }
      ctx.fillStyle = 'rgba(255,238,218,.9)';
      ctx.font = `700 ${Math.max(8, Math.round(9.5 * scale))}px 'DM Mono',monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(d.name, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
    }

    // Discoverable locations, safehouses, garage & airstrip
    for (const loc of DISCOVERABLE_LOCATIONS) {
      if (loc.kind === 'safehouse' && !this.layerFilters.safehouses) continue;
      const discovered = this.discoveredLocations.has(loc.id)
        || (loc.kind === 'safehouse' && this.app.economy && this.app.economy.ownsSafehouse(loc.id));
      const sx = toScreenX(loc.x);
      const sy = toScreenY(loc.z);
      ctx.fillStyle = loc.kind === 'safehouse'
        ? (discovered ? '#4ade80' : 'rgba(255,189,145,.55)')
        : loc.kind === 'garage'
          ? '#ffd2a4'
          : loc.kind === 'airstrip'
            ? '#7dd3fc'
            : (discovered ? '#ffe0c6' : 'rgba(255,255,255,.35)');
      ctx.beginPath();
      ctx.arc(sx, sy, (discovered ? 5.5 : 4) * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1 * scale;
      ctx.stroke();
      // Only label discovered major POIs (avoid 'Undiscovered' text clutter over the atlas)
      if (discovered && (!declutterLabels || loc.kind === 'safehouse' || loc.kind === 'garage')) {
        if (typeof ctx.strokeText === 'function') {
          ctx.strokeStyle = 'rgba(6, 14, 24, 0.85)';
          ctx.lineWidth = 2.6;
          ctx.font = `700 9px 'DM Mono',monospace`;
          ctx.textAlign = 'center';
          ctx.strokeText(loc.name, sx, sy - 9 * scale);
        }
        ctx.fillStyle = '#fff';
        ctx.font = `700 9px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(loc.name, sx, sy - 9 * scale);
      }
    }

    // Empire Fronts (Square pins)
    if (this.layerFilters.empire) {
      for (const front of Object.values(EMPIRE_FRONTS)) {
        if (!Array.isArray(front.position)) continue;
        const owned = Boolean(this.app?.empireSystem?.ownsFront?.(front.id));
        const sx = toScreenX(front.position[0]);
        const sy = toScreenY(front.position[2]);
        const half = 4.8 * scale;
        ctx.fillStyle = owned ? '#ffb347' : 'rgba(255,179,71,0.45)';
        ctx.fillRect(sx - half, sy - half, half * 2, half * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1 * scale;
        ctx.strokeRect(sx - half, sy - half, half * 2, half * 2);
        ctx.fillStyle = owned ? '#ffd9a0' : 'rgba(255,217,160,0.7)';
        ctx.font = `9px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(front.name.split(' ').slice(0, 2).join(' '), sx, sy - 9 * scale);
      }
    }

    // Stunt Ramps (Triangle pins)
    if (this.layerFilters.ramps) {
      const ramps = this.app?.worldBuilder?.getStuntRamps?.() || [];
      const doneSet = this.app?.completedStuntJumps;
      for (const r of ramps) {
        const cleared = Boolean(doneSet && typeof doneSet.has === 'function' && doneSet.has(r.id));
        const sx = toScreenX(r.x);
        const sy = toScreenY(r.z);
        const rad = 5 * scale;
        ctx.fillStyle = cleared ? '#00f0ff' : 'rgba(0,240,255,0.52)';
        ctx.beginPath();
        ctx.moveTo(sx, sy - rad);
        ctx.lineTo(sx + rad, sy + rad * 0.85);
        ctx.lineTo(sx - rad, sy + rad * 0.85);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1 * scale;
        ctx.stroke();
      }
    }

    // Street Payphones (Diamond pins)
    if (this.layerFilters.payphones) {
      for (const booth of getPayphoneBooths()) {
        if (!Array.isArray(booth.position)) continue;
        const sx = toScreenX(booth.position[0]);
        const sy = toScreenY(booth.position[2]);
        const rad = 5 * scale;
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.moveTo(sx, sy - rad);
        ctx.lineTo(sx + rad, sy);
        ctx.lineTo(sx, sy + rad);
        ctx.lineTo(sx - rad, sy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1 * scale;
        ctx.stroke();
      }
    }

    // Uncollected Contraband Stashes (4-point star/cross pins)
    if (this.layerFilters.contraband) {
      const collected = this.app?.collectibles?.collected;
      for (const item of CONTRABAND_LOCATIONS) {
        if (collected && typeof collected.has === 'function' && collected.has(item.id)) continue;
        const sx = toScreenX(item.x);
        const sy = toScreenY(item.z);
        const arm = 4.5 * scale;
        ctx.strokeStyle = '#ff3fa4';
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.moveTo(sx - arm, sy); ctx.lineTo(sx + arm, sy);
        ctx.moveTo(sx, sy - arm); ctx.lineTo(sx, sy + arm);
        ctx.stroke();
      }
    }

    // Pay 'n' Spray bays, Speed Radar Traps, Side Gigs, Street Races, and Vault Heist
    if (this.layerFilters.services) {
      for (const bay of PAY_N_SPRAY_BAYS) {
        const sx = toScreenX(bay.x);
        const sy = toScreenY(bay.z);
        const sz = 5.5 * scale;
        ctx.fillStyle = '#00d8f0';
        ctx.fillRect(sx - sz, sy - sz, sz * 2, sz * 2);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2 * scale;
        ctx.strokeRect(sx - sz, sy - sz, sz * 2, sz * 2);
        ctx.fillStyle = '#a5f3fc';
        ctx.font = `9px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('SPRAY', sx, sy - 9 * scale);
      }

      for (const trap of SPEED_RADAR_TRAPS) {
        const sx = toScreenX(trap.x);
        const sy = toScreenY(trap.z);
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2 * scale;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5 * scale, 0, Math.PI * 2);
        ctx.stroke();
      }

      for (const hub of SIDE_GIG_HUBS) {
        const sx = toScreenX(hub.x);
        const sy = toScreenY(hub.z);
        ctx.fillStyle = hub.color;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.5 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1 * scale;
        ctx.stroke();
      }

      for (const circuit of STREET_RACE_CIRCUITS) {
        const start = circuit.waypoints[0];
        if (!start) continue;
        const sx = toScreenX(start.x);
        const sy = toScreenY(start.z);
        const rad = 5.5 * scale;
        ctx.fillStyle = `#${circuit.color.toString(16).padStart(6, '0')}`;
        ctx.beginPath();
        ctx.moveTo(sx, sy - rad);
        ctx.lineTo(sx + rad, sy);
        ctx.lineTo(sx, sy + rad);
        ctx.lineTo(sx - rad, sy);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1 * scale;
        ctx.stroke();
      }

      // Ocean Mirage Vault Heist anchor
      {
        const hx = toScreenX(VAULT_HEIST_ANCHOR.x);
        const hy = toScreenY(VAULT_HEIST_ANCHOR.z);
        ctx.fillStyle = '#ff3fa4';
        ctx.beginPath();
        ctx.arc(hx, hy, 6.5 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2 * scale;
        ctx.stroke();
        ctx.fillStyle = '#fbcfe8';
        ctx.font = `10px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('HEIST', hx, hy - 10 * scale);
      }

      // Air & Sea Race challenge start triangles
      for (const r of AIR_SEA_RACE_DEFS) {
        const ax = toScreenX(r.kind === 'air' ? 96 : -148);
        const ay = toScreenY(r.kind === 'air' ? 92 : 22);
        const rad = 5.8 * scale;
        ctx.fillStyle = r.kind === 'air' ? '#00d8f0' : '#2dd4bf';
        ctx.beginPath();
        ctx.moveTo(ax, ay - rad);
        ctx.lineTo(ax + rad, ay + rad * 0.8);
        ctx.lineTo(ax - rad, ay + rad * 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1 * scale;
        ctx.stroke();
      }

      // Nitro Boost Pads (cyan diamonds — decluttered at wide zoom)
      if (!declutter) {
        for (const p of NITRO_BOOST_PADS) {
          const px = toScreenX(p.x);
          const py = toScreenY(p.z);
          const rad = 4.0 * scale;
          ctx.fillStyle = '#00f0ff';
          ctx.beginPath();
          ctx.moveTo(px, py - rad);
          ctx.lineTo(px + rad, py);
          ctx.lineTo(px, py + rad);
          ctx.lineTo(px - rad, py);
          ctx.closePath();
          ctx.fill();
        }

        // Beach Juice Kiosks (emerald dots)
        for (const k of JUICE_KIOSKS) {
          const kx = toScreenX(k.x);
          const ky = toScreenY(k.z);
          ctx.fillStyle = '#34d399';
          ctx.beginPath();
          ctx.arc(kx, ky, 4.0 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Sunset Car Wash & Coral Keys Lighthouse (gated by quickPins.landmarks)
      if (this.quickPins.landmarks !== false) {
        for (const w of CAR_WASH_BAYS) {
          const wx = toScreenX(w.x);
          const wy = toScreenY(w.z);
          const s = 4.6 * scale;
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(wx - s, wy - s, s * 2, s * 2);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.1 * scale;
          ctx.strokeRect(wx - s, wy - s, s * 2, s * 2);
        }

        const lx = toScreenX(-158);
        const ly = toScreenY(-56);
        const r = 6.0 * scale;
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(lx, ly - r);
        ctx.lineTo(lx + r, ly);
        ctx.lineTo(lx, ly + r);
        ctx.lineTo(lx - r, ly);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.2 * scale;
        ctx.stroke();
      }

      // Uncollected 1985 Cassette Tapes (neon pink pips — hidden when wide-zoom decluttered)
      if (this.quickPins.tapes !== false && !declutter) {
        const tapes = this.app?.cassetteHunt?.getRemainingPins?.() || [];
        for (const t of tapes) {
          const tx = toScreenX(t.x);
          const ty = toScreenY(t.z);
          ctx.fillStyle = '#ff4fa3';
          ctx.fillRect(tx - 3.2 * scale, ty - 2.2 * scale, 6.4 * scale, 4.4 * scale);
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 0.8 * scale;
          ctx.strokeRect(tx - 3.2 * scale, ty - 2.2 * scale, 6.4 * scale, 4.4 * scale);
        }
      }

      // Roaming Gold Bounty Convoy
      if (this.quickPins.convoy !== false) {
        const convoyWp = this.app?.bountyConvoy?.getWaypoint?.();
        if (convoyWp) {
          const bx = toScreenX(convoyWp.x);
          const by = toScreenY(convoyWp.z);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 2.0 * scale;
          ctx.beginPath();
          ctx.arc(bx, by, 7.2 * scale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(bx, by, 3.6 * scale, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Live dynamic street event pin
      const evWp = this.app?.streetEventSystem?.getWaypoint?.();
      if (evWp?.position) {
        const ex = toScreenX(evWp.position.x);
        const ey = toScreenY(evWp.position.z);
        ctx.fillStyle = '#ffc857';
        ctx.beginPath();
        ctx.arc(ex, ey, 6 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5 * scale;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = `10px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('EVENT', ex, ey - 10 * scale);
      }

      // Live Pink-Slip Duel gate pin
      const duelWp = this.app?.pinkSlipSystem?.getWaypoint?.();
      if (duelWp) {
        const dx = toScreenX(duelWp.x);
        const dy = toScreenY(duelWp.z);
        ctx.fillStyle = '#ff3fa4';
        ctx.beginPath();
        ctx.arc(dx, dy, 6.2 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5 * scale;
        ctx.stroke();
        ctx.fillStyle = '#ff85c2';
        ctx.font = `10px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('DUEL', dx, dy - 10 * scale);
      }

      // Live Coast Guard Rescue flare / helipad drop pin
      const rescueWp = this.app?.coastGuardSystem?.getWaypoint?.();
      if (rescueWp?.position) {
        const rx = toScreenX(rescueWp.position.x);
        const ry = toScreenY(rescueWp.position.z);
        ctx.fillStyle = rescueWp.id === 'helipad.mirage-tower' ? '#fde047' : '#f97316';
        ctx.beginPath();
        ctx.arc(rx, ry, 6.4 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5 * scale;
        ctx.stroke();
        ctx.fillStyle = '#fef08a';
        ctx.font = `10px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText(rescueWp.id === 'helipad.mirage-tower' ? 'HELIPAD' : 'RESCUE', rx, ry - 10 * scale);
      }
    }

    // Mission contact
    const contact = this.app.mission.getContactPosition();
    if (contact && !this.app.mission.isActive()) {
      const [cx, cy] = [toScreenX(contact[0]), toScreenY(contact[1])];
      ctx.fillStyle = '#ffbd91';
      ctx.beginPath(); ctx.arc(cx, cy, 6 * scale, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 1 * scale; ctx.stroke();
      ctx.fillStyle = '#fff';
      ctx.font = `10px 'DM Mono',monospace`;
      ctx.textAlign = 'center';
      ctx.fillText('Contact', cx, cy - 10 * scale);
    }

    const focus = this.app.getFocusPosition();
    const [fx, fy] = [toScreenX(focus.x), toScreenY(focus.z)];

    // User-selected GPS route via A* street grid router + glowing chevron arrows
    if (this.gpsRoute) {
      const routePts = computeStreetRoute(focus.x, focus.z, this.gpsRoute.x, this.gpsRoute.z);
      const [gx, gy] = [toScreenX(this.gpsRoute.x), toScreenY(this.gpsRoute.z)];
      // Soft cyan outer glow
      ctx.strokeStyle = 'rgba(0, 229, 255, 0.28)';
      ctx.lineWidth = 6.5 * scale;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(toScreenX(routePts[0].x), toScreenY(routePts[0].z));
      for (let i = 1; i < routePts.length; i++) {
        ctx.lineTo(toScreenX(routePts[i].x), toScreenY(routePts[i].z));
      }
      ctx.stroke();

      // Core route dashed line
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 2.6 * scale;
      setDash([8 * scale, 5 * scale]);
      ctx.stroke();
      setDash([]);

      // Directional chevrons along segments
      ctx.strokeStyle = '#e0fffa';
      ctx.lineWidth = 1.6 * scale;
      for (let i = 0; i < routePts.length - 1; i++) {
        const ax = toScreenX(routePts[i].x);
        const ay = toScreenY(routePts[i].z);
        const bx = toScreenX(routePts[i + 1].x);
        const by = toScreenY(routePts[i + 1].z);
        const segLen = Math.hypot(bx - ax, by - ay);
        if (segLen < 28) continue;
        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5;
        const ang = Math.atan2(by - ay, bx - ax);
        const ch = 4.2 * scale;
        ctx.beginPath();
        ctx.moveTo(mx - Math.cos(ang - 0.65) * ch, my - Math.sin(ang - 0.65) * ch);
        ctx.lineTo(mx, my);
        ctx.lineTo(mx - Math.cos(ang + 0.65) * ch, my - Math.sin(ang + 0.65) * ch);
        ctx.stroke();
      }

      ctx.fillStyle = '#5eead4';
      ctx.beginPath();
      ctx.arc(gx, gy, 6 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 1.5 * scale;
      ctx.stroke();
      ctx.fillStyle = '#5eead4';
      ctx.font = `700 10px 'DM Mono',monospace`;
      ctx.textAlign = 'center';
      ctx.fillText(this.gpsRoute.label && this.gpsRoute.label !== 'GPS Waypoint' ? this.gpsRoute.label.toUpperCase() : 'GPS', gx, gy - 10 * scale);
    }

    // Active mission objective line + marker
    if (this.app.mission.isActive()) {
      const obj = this.app.mission.getCurrentObjective();
      if (obj) {
        const [ox2, oy2] = [toScreenX(obj.position.x), toScreenY(obj.position.z)];
        ctx.strokeStyle = 'rgba(183,160,255,.55)';
        ctx.lineWidth = 2 * scale;
        setDash([10 * scale, 8 * scale]);
        ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(ox2, oy2); ctx.stroke();
        setDash([]);
        ctx.fillStyle = '#b7a0ff';
        ctx.beginPath(); ctx.arc(ox2, oy2, 7 * scale, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * scale; ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = `10px 'DM Mono',monospace`;
        ctx.textAlign = 'center';
        ctx.fillText('OBJ', ox2, oy2 - 12 * scale);
      }
    }

    // Keyboard navigation reticle
    const [curX, curY] = [toScreenX(this.cursor.x), toScreenY(this.cursor.z)];
    ctx.strokeStyle = 'rgba(255,224,198,.75)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(curX - 7, curY); ctx.lineTo(curX + 7, curY);
    ctx.moveTo(curX, curY - 7); ctx.lineTo(curX, curY + 7);
    ctx.stroke();

    // Player chevron
    const yaw = this.app.playerState.inVehicle ? this.app.carState.yaw : this.app.playerState.yaw;
    ctx.fillStyle = '#ffe0c6';
    ctx.beginPath();
    ctx.moveTo(fx - 4 * scale, fy + 4 * scale);
    ctx.lineTo(fx + 4 * scale, fy + 4 * scale);
    ctx.lineTo(fx, fy - 6 * scale);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5 * scale; ctx.stroke();
    const dirLen = 14 * scale;
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx + Math.sin(yaw) * dirLen, fy - Math.cos(yaw) * dirLen);
    ctx.strokeStyle = '#ffe0c6'; ctx.lineWidth = 2 * scale; ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,.25)';
    ctx.lineWidth = 2;
    ctx.strokeRect(0, 0, w, h);
  }

  centerOnPlayer() {
    const focus = this.app.getFocusPosition();
    this.offsetX = focus.x;
    this.offsetY = focus.z;
    this.targetOffsetX = focus.x;
    this.targetOffsetY = focus.z;
    this.cursor.x = focus.x;
    this.cursor.z = focus.z;
    this.draw();
  }
}
