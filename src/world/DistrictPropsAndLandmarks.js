import * as THREE from 'three';
import {
  CORAL_KEY_ISLANDS,
  INTERIOR_ENTRANCES,
  MANSION_COMPOUND,
  PALM_MALL_POS,
  SALS_BAR_POS,
} from './DistrictRegistry.js';
import { sampleUnifiedWind } from '../engine/CinematicShaders.js';

const WORLD_MIN_X = -245;
const WORLD_MAX_X = 126;
const WORLD_MIN_Z = -126;
const WORLD_MAX_Z = 126;

const _tmpObj = new THREE.Object3D();
const _tmpCol = new THREE.Color();
const _windScratch = { x: 0.86, z: 0.5, strength: 1.0, gust: 1.0 };

function chunkIndexFor(x, z) {
  const cx = Math.floor((x + 126) / 64);
  const cz = Math.floor((z + 126) / 64);
  return Math.max(0, Math.min(3, cz)) * 4 + Math.max(0, Math.min(3, cx));
}

function makeProp(id, district, kind, x, z, rotY = 0, extra = {}) {
  return {
    id,
    district,
    kind,
    x,
    z,
    rotY,
    y: extra.y ?? 0,
    scale: extra.scale ?? 1,
    color: extra.color ?? 0xffffff,
    accent: extra.accent ?? null,
    breakable: Boolean(extra.breakable),
    movable: Boolean(extra.movable ?? extra.breakable),
    mass: extra.mass ?? (extra.breakable ? 18 : 0),
    hx: extra.hx ?? 0.45,
    hz: extra.hz ?? 0.45,
    h: extra.h ?? 1.0,
    vehiclePassThrough: Boolean(extra.breakable),
    collides: Boolean(extra.collides),
  };
}

/**
 * Authored district-authentic prop catalog spanning all 7 Palm Mirage zones.
 * Every breakable small prop carries explicit physics metadata for vehicle smash/scatter.
 */
export const DISTRICT_PROP_SPECS = Object.freeze([
  // ── 1. OCEAN MIRAGE STRIP (Marina Crescent) ──────────────────────────────
  makeProp('mc.umb.1', 'MARINA CRESCENT', 'beach_umbrella', -121.5, -52, 0.2, { color: 0xff7fa8, accent: 0xfff5e4 }),
  makeProp('mc.umb.2', 'MARINA CRESCENT', 'beach_umbrella', -122.0, -40, 0.8, { color: 0x5eead4, accent: 0xffffff }),
  makeProp('mc.umb.3', 'MARINA CRESCENT', 'beach_umbrella', -121.2, -16, 1.3, { color: 0xffbd91, accent: 0xfff8ee }),
  makeProp('mc.umb.4', 'MARINA CRESCENT', 'beach_umbrella', -122.4, 8, 2.1, { color: 0xa88bc9, accent: 0xfef3c7 }),
  makeProp('mc.umb.5', 'MARINA CRESCENT', 'beach_umbrella', -121.8, 34, 0.5, { color: 0x38bdf8, accent: 0xffffff }),
  makeProp('mc.umb.6', 'MARINA CRESCENT', 'beach_umbrella', -122.1, 66, 1.7, { color: 0xff6b8b, accent: 0xffe8d6 }),
  makeProp('mc.umb.7', 'MARINA CRESCENT', 'beach_umbrella', -121.5, 86, 2.6, { color: 0xfde047, accent: 0xffffff }),

  makeProp('mc.tower.1', 'MARINA CRESCENT', 'lifeguard_tower', -123.5, -36, Math.PI / 2, { color: 0xffb7c5, accent: 0x5eead4, collides: true, hx: 1.1, hz: 1.1, h: 3.6 }),
  makeProp('mc.tower.2', 'MARINA CRESCENT', 'lifeguard_tower', -123.5, 42, Math.PI / 2, { color: 0x99f6e4, accent: 0xff7fa8, collides: true, hx: 1.1, hz: 1.1, h: 3.6 }),

  makeProp('mc.surf.1', 'MARINA CRESCENT', 'surfboard', -120.8, -50, 0.15, { color: 0x00f0ff }),
  makeProp('mc.surf.2', 'MARINA CRESCENT', 'surfboard', -120.6, -33, -0.25, { color: 0xff5fd2 }),
  makeProp('mc.surf.3', 'MARINA CRESCENT', 'surfboard', -121.0, 10, 0.35, { color: 0xfde047 }),
  makeProp('mc.surf.4', 'MARINA CRESCENT', 'surfboard', -120.9, 44, -0.18, { color: 0x4ade80 }),
  makeProp('mc.surf.5', 'MARINA CRESCENT', 'surfboard', -121.1, 68, 0.28, { color: 0xff9f68 }),

  makeProp('mc.lounge.1', 'MARINA CRESCENT', 'lounger', -120.5, -54, Math.PI / 2, { color: 0xffd1dc, breakable: true, mass: 12 }),
  makeProp('mc.lounge.2', 'MARINA CRESCENT', 'lounger', -120.5, -42, Math.PI / 2, { color: 0xbae6fd, breakable: true, mass: 12 }),
  makeProp('mc.lounge.3', 'MARINA CRESCENT', 'lounger', -120.5, -14, Math.PI / 2, { color: 0xfef08a, breakable: true, mass: 12 }),
  makeProp('mc.lounge.4', 'MARINA CRESCENT', 'lounger', -120.5, 36, Math.PI / 2, { color: 0xa7f3d0, breakable: true, mass: 12 }),
  makeProp('mc.lounge.5', 'MARINA CRESCENT', 'lounger', -120.5, 64, Math.PI / 2, { color: 0xffbd91, breakable: true, mass: 12 }),

  makeProp('mc.cafe.1', 'MARINA CRESCENT', 'cafe_table', -105.5, -38, 0, { color: 0xff7fa8, breakable: true, mass: 20 }),
  makeProp('mc.cafe.2', 'MARINA CRESCENT', 'cafe_table', -105.5, -24, 0, { color: 0x5eead4, breakable: true, mass: 20 }),
  makeProp('mc.cafe.3', 'MARINA CRESCENT', 'cafe_table', -105.5, 16, 0, { color: 0xffbd91, breakable: true, mass: 20 }),
  makeProp('mc.cafe.4', 'MARINA CRESCENT', 'cafe_table', -105.5, 50, 0, { color: 0xb7a0ff, breakable: true, mass: 20 }),
  makeProp('mc.chair.1', 'MARINA CRESCENT', 'chair', -104.4, -38, 0.3, { color: 0xfef3c7, breakable: true, mass: 8 }),
  makeProp('mc.chair.2', 'MARINA CRESCENT', 'chair', -104.4, -24, -0.2, { color: 0xfef3c7, breakable: true, mass: 8 }),
  makeProp('mc.chair.3', 'MARINA CRESCENT', 'chair', -104.4, 16, 0.4, { color: 0xfef3c7, breakable: true, mass: 8 }),
  makeProp('mc.chair.4', 'MARINA CRESCENT', 'chair', -104.4, 50, -0.3, { color: 0xfef3c7, breakable: true, mass: 8 }),

  makeProp('mc.news.1', 'MARINA CRESCENT', 'newspaper_stand', -99.5, -35, Math.PI / 2, { color: 0x2563eb, breakable: true, mass: 22 }),
  makeProp('mc.news.2', 'MARINA CRESCENT', 'newspaper_stand', -99.5, 33, Math.PI / 2, { color: 0xd946ef, breakable: true, mass: 22 }),
  makeProp('mc.news.3', 'MARINA CRESCENT', 'newspaper_stand', -78.5, -18, 0, { color: 0x0ea5e9, breakable: true, mass: 22 }),
  makeProp('mc.brass.1', 'MARINA CRESCENT', 'brass_bollard', -101, -46, 0, { color: 0xe6b85c }),
  makeProp('mc.brass.2', 'MARINA CRESCENT', 'brass_bollard', -101, -42, 0, { color: 0xe6b85c }),
  makeProp('mc.brass.3', 'MARINA CRESCENT', 'brass_bollard', -101, 20, 0, { color: 0xe6b85c }),
  makeProp('mc.brass.4', 'MARINA CRESCENT', 'brass_bollard', -101, 24, 0, { color: 0xe6b85c }),
  makeProp('mc.planter.1', 'MARINA CRESCENT', 'palm_planter', -97.5, 48, 0, { color: 0xe8a484 }),
  makeProp('mc.planter.2', 'MARINA CRESCENT', 'palm_planter', -97.5, 38, 0, { color: 0xe8a484 }),
  makeProp('mc.sailboat.1', 'MARINA CRESCENT', 'moored_yacht', -138, -68, 0.14, { color: 0xf8fafc, accent: 0x38bdf8 }),
  makeProp('mc.sailboat.2', 'MARINA CRESCENT', 'moored_yacht', -140, 62, -0.1, { color: 0xfff7ed, accent: 0xff7fa8 }),

  // ── 2. HAVANA QUARTER (Old Lantern) ──────────────────────────────────────
  makeProp('ol.awning.1', 'OLD LANTERN', 'iron_awning', -19.5, -52, Math.PI / 2, { color: 0xc2410c }),
  makeProp('ol.awning.2', 'OLD LANTERN', 'iron_awning', -19.5, -38, Math.PI / 2, { color: 0x9a3412 }),
  makeProp('ol.awning.3', 'OLD LANTERN', 'iron_awning', 19.5, -48, -Math.PI / 2, { color: 0xb91c1c }),
  makeProp('ol.domino.1', 'OLD LANTERN', 'domino_table', -12, -46, 0.2, { color: 0x7c4a2d, breakable: true, mass: 18 }),
  makeProp('ol.domino.2', 'OLD LANTERN', 'domino_table', -8, -46, 0.6, { color: 0x8b5a3c, breakable: true, mass: 18 }),
  makeProp('ol.domino.3', 'OLD LANTERN', 'domino_table', 12, -52, 0.1, { color: 0x7c4a2d, breakable: true, mass: 18 }),
  makeProp('ol.lantern.1', 'OLD LANTERN', 'string_lantern', -15, -48, 0, { color: 0xffb86c, y: 4.1 }),
  makeProp('ol.lantern.2', 'OLD LANTERN', 'string_lantern', -15, -42, 0, { color: 0xff9f68, y: 4.1 }),
  makeProp('ol.lantern.3', 'OLD LANTERN', 'string_lantern', -15, -36, 0, { color: 0xffd185, y: 4.1 }),
  makeProp('ol.lantern.4', 'OLD LANTERN', 'string_lantern', -10, -75, Math.PI / 2, { color: 0xffb86c, y: 4.2 }),
  makeProp('ol.lantern.5', 'OLD LANTERN', 'string_lantern', 0, -75, Math.PI / 2, { color: 0xff7fa8, y: 4.2 }),
  makeProp('ol.lantern.6', 'OLD LANTERN', 'string_lantern', 10, -75, Math.PI / 2, { color: 0xffd185, y: 4.2 }),
  makeProp('ol.stall.1', 'OLD LANTERN', 'vendor_stall', -16, -66, 0, { color: 0x16a34a, accent: 0xfacc15, collides: true, hx: 1.2, hz: 0.7, h: 2.3 }),
  makeProp('ol.stall.2', 'OLD LANTERN', 'vendor_stall', 8, -44, Math.PI, { color: 0xea580c, accent: 0xfde047, collides: true, hx: 1.2, hz: 0.7, h: 2.3 }),
  makeProp('ol.stall.3', 'OLD LANTERN', 'vendor_stall', 22, -64, -Math.PI / 2, { color: 0xdc2626, accent: 0xfef3c7, collides: true, hx: 1.2, hz: 0.7, h: 2.3 }),
  makeProp('ol.lamp.1', 'OLD LANTERN', 'wrought_lamp', -22, -54, 0, { color: 0x1f2937 }),
  makeProp('ol.lamp.2', 'OLD LANTERN', 'wrought_lamp', -8, -54, 0, { color: 0x1f2937 }),
  makeProp('ol.lamp.3', 'OLD LANTERN', 'wrought_lamp', 18, -54, 0, { color: 0x1f2937 }),
  makeProp('ol.lamp.4', 'OLD LANTERN', 'wrought_lamp', -10, -70, 0, { color: 0x1f2937 }),
  makeProp('ol.fountain.1', 'OLD LANTERN', 'tiled_fountain', 4, -56, 0, { color: 0x0ea5e9, accent: 0xd97706, collides: true, hx: 1.8, hz: 1.8, h: 1.5 }),
  makeProp('ol.boug.1', 'OLD LANTERN', 'bougainvillea', -21, -40, 0, { color: 0xe11d74 }),
  makeProp('ol.boug.2', 'OLD LANTERN', 'bougainvillea', -11, -38, 0.5, { color: 0xdb2777 }),
  makeProp('ol.boug.3', 'OLD LANTERN', 'bougainvillea', 14, -42, 1.1, { color: 0xf43f5e }),
  makeProp('ol.boug.4', 'OLD LANTERN', 'bougainvillea', 22, -50, 2.0, { color: 0xe11d74 }),

  // ── 3. MIRAGE DOWNTOWN (Glassline) ───────────────────────────────────────
  makeProp('gl.kiosk.1', 'GLASSLINE', 'plaza_kiosk', 68, -28, 0, { color: 0x1e3a5f, accent: 0x5eead4, collides: true, hx: 1.3, hz: 1.3, h: 2.9 }),
  makeProp('gl.kiosk.2', 'GLASSLINE', 'plaza_kiosk', 96, -34, Math.PI, { color: 0x1e293b, accent: 0xff5fd2, collides: true, hx: 1.3, hz: 1.3, h: 2.9 }),
  makeProp('gl.hydrant.1', 'GLASSLINE', 'fire_hydrant', 52, -16, 0, { color: 0xef4444, breakable: true, mass: 26 }),
  makeProp('gl.hydrant.2', 'GLASSLINE', 'fire_hydrant', 82, -8, 0, { color: 0xef4444, breakable: true, mass: 26 }),
  makeProp('gl.hydrant.3', 'GLASSLINE', 'fire_hydrant', 102, -16, 0, { color: 0xef4444, breakable: true, mass: 26 }),
  makeProp('gl.hydrant.4', 'GLASSLINE', 'fire_hydrant', -82, 8, 0, { color: 0xef4444, breakable: true, mass: 26 }),
  makeProp('gl.hydrant.5', 'GLASSLINE', 'fire_hydrant', -20, -24, 0, { color: 0xef4444, breakable: true, mass: 26 }),
  makeProp('gl.trash.1', 'GLASSLINE', 'trash_can', 54, -22, 0, { color: 0x64748b, breakable: true, mass: 14 }),
  makeProp('gl.trash.2', 'GLASSLINE', 'trash_can', 66, -10, 0, { color: 0x64748b, breakable: true, mass: 14 }),
  makeProp('gl.trash.3', 'GLASSLINE', 'trash_can', 88, -14, 0, { color: 0x64748b, breakable: true, mass: 14 }),
  makeProp('gl.trash.4', 'GLASSLINE', 'trash_can', 106, -24, 0, { color: 0x64748b, breakable: true, mass: 14 }),
  makeProp('gl.trash.5', 'GLASSLINE', 'trash_can', -102, 8, 0, { color: 0x475569, breakable: true, mass: 14 }),
  makeProp('gl.meter.1', 'GLASSLINE', 'parking_meter', 54, -12, 0, { color: 0x94a3b8, breakable: true, mass: 10 }),
  makeProp('gl.meter.2', 'GLASSLINE', 'parking_meter', 58, -12, 0, { color: 0x94a3b8, breakable: true, mass: 10 }),
  makeProp('gl.meter.3', 'GLASSLINE', 'parking_meter', 62, -12, 0, { color: 0x94a3b8, breakable: true, mass: 10 }),
  makeProp('gl.meter.4', 'GLASSLINE', 'parking_meter', 92, -12, 0, { color: 0x94a3b8, breakable: true, mass: 10 }),
  makeProp('gl.meter.5', 'GLASSLINE', 'parking_meter', 96, -12, 0, { color: 0x94a3b8, breakable: true, mass: 10 }),
  makeProp('gl.cab.1', 'GLASSLINE', 'traffic_cabinet', 51, -38, 0, { color: 0x94a3b8, collides: true, hx: 0.45, hz: 0.35, h: 1.4 }),
  makeProp('gl.cab.2', 'GLASSLINE', 'traffic_cabinet', 81, -40, 0, { color: 0x94a3b8, collides: true, hx: 0.45, hz: 0.35, h: 1.4 }),
  makeProp('gl.median.1', 'GLASSLINE', 'median_planter', 75, 0, 0, { color: 0x64748b }),
  makeProp('gl.median.2', 'GLASSLINE', 'median_planter', 105, 0, 0, { color: 0x64748b }),
  makeProp('gl.billboard.1', 'GLASSLINE', 'time_temp_billboard', 70, -52, 0, { color: 0x0f172a, accent: 0x00f0ff }),
  makeProp('gl.billboard.2', 'GLASSLINE', 'time_temp_billboard', 104, -50, -Math.PI / 4, { color: 0x0f172a, accent: 0xff5fd2 }),
  makeProp('gl.stack.1', 'GLASSLINE', 'newspaper_stand', 64, -18, 0, { color: 0xf8fafc, breakable: true, mass: 10 }),
  makeProp('gl.stack.2', 'GLASSLINE', 'newspaper_stand', 92, -32, 0, { color: 0xfef3c7, breakable: true, mass: 10 }),
  makeProp('gl.atm.1', 'GLASSLINE', 'atm_facade', 62, -26, 0, { color: 0x1e293b, accent: 0x38bdf8 }),
  makeProp('gl.atm.2', 'GLASSLINE', 'atm_facade', 86, -24, Math.PI, { color: 0x1e293b, accent: 0x4ade80 }),
  makeProp('gl.mail.1', 'GLASSLINE', 'mailbox', 72, -16, 0, { color: 0x1d4ed8, breakable: true, mass: 16 }),
  makeProp('gl.mail.2', 'PALMETTO HEIGHTS', 'mailbox', -18, 42, 0, { color: 0x1d4ed8, breakable: true, mass: 16 }),

  // ── 4. ESTATE HEIGHTS / SALAZAR'S MANSION (Palmetto Heights) ─────────────
  makeProp('ph.fence.1', 'PALMETTO HEIGHTS', 'iron_fence', 2, 79.8, 0, { color: 0x111827, breakable: true, mass: 28 }),
  makeProp('ph.fence.2', 'PALMETTO HEIGHTS', 'iron_fence', 8, 79.8, 0, { color: 0x111827, breakable: true, mass: 28 }),
  makeProp('ph.fence.3', 'PALMETTO HEIGHTS', 'iron_fence', 28, 79.8, 0, { color: 0x111827, breakable: true, mass: 28 }),
  makeProp('ph.fence.4', 'PALMETTO HEIGHTS', 'iron_fence', 34, 79.8, 0, { color: 0x111827, breakable: true, mass: 28 }),
  makeProp('ph.topiary.1', 'PALMETTO HEIGHTS', 'topiary_hedge', 12, 84, 0, { color: 0x166534 }),
  makeProp('ph.topiary.2', 'PALMETTO HEIGHTS', 'topiary_hedge', 24, 84, 0, { color: 0x166534 }),
  makeProp('ph.topiary.3', 'PALMETTO HEIGHTS', 'topiary_hedge', 6, 92, 0, { color: 0x15803d }),
  makeProp('ph.topiary.4', 'PALMETTO HEIGHTS', 'topiary_hedge', 30, 92, 0, { color: 0x15803d }),
  makeProp('ph.topiary.5', 'PALMETTO HEIGHTS', 'topiary_hedge', 12, 76, 0, { color: 0x166534 }),
  makeProp('ph.topiary.6', 'PALMETTO HEIGHTS', 'topiary_hedge', 24, 76, 0, { color: 0x166534 }),
  makeProp('ph.statue.1', 'PALMETTO HEIGHTS', 'garden_statue', 10, 89, 0, { color: 0xf1f5f9, collides: true, hx: 0.65, hz: 0.65, h: 2.2 }),
  makeProp('ph.statue.2', 'PALMETTO HEIGHTS', 'garden_statue', 26, 89, 0, { color: 0xf1f5f9, collides: true, hx: 0.65, hz: 0.65, h: 2.2 }),
  makeProp('ph.lounger.1', 'PALMETTO HEIGHTS', 'lounger', 14.5, 85.4, 0, { color: 0xffffff, breakable: true, mass: 12 }),
  makeProp('ph.lounger.2', 'PALMETTO HEIGHTS', 'lounger', 18.0, 85.4, 0, { color: 0xffffff, breakable: true, mass: 12 }),
  makeProp('ph.lounger.3', 'PALMETTO HEIGHTS', 'lounger', 21.5, 85.4, 0, { color: 0xffffff, breakable: true, mass: 12 }),
  makeProp('ph.tennis.1', 'PALMETTO HEIGHTS', 'tennis_court', -12, 92, 0, { color: 0x15803d, accent: 0xf8fafc }),
  makeProp('ph.valet.1', 'PALMETTO HEIGHTS', 'valet_podium', 15, 79, 0, { color: 0x7f1d1d, accent: 0xfacc15, breakable: true, mass: 16 }),
  makeProp('ph.lamp.1', 'PALMETTO HEIGHTS', 'driveway_lamp', 13, 74, 0, { color: 0xffe4b5 }),
  makeProp('ph.lamp.2', 'PALMETTO HEIGHTS', 'driveway_lamp', 23, 74, 0, { color: 0xffe4b5 }),
  makeProp('ph.lamp.3', 'PALMETTO HEIGHTS', 'driveway_lamp', 13, 82, 0, { color: 0xffe4b5 }),
  makeProp('ph.lamp.4', 'PALMETTO HEIGHTS', 'driveway_lamp', 23, 82, 0, { color: 0xffe4b5 }),
  makeProp('ph.cam.1', 'PALMETTO HEIGHTS', 'security_camera', 11.5, 81, 0, { color: 0xe2e8f0, y: 3.3 }),
  makeProp('ph.cam.2', 'PALMETTO HEIGHTS', 'security_camera', 24.5, 81, Math.PI, { color: 0xe2e8f0, y: 3.3 }),

  // ── 5. BREAKWATER DOCKS (Breakwater Works) ───────────────────────────────
  makeProp('bw.cont.1', 'BREAKWATER WORKS', 'shipping_container', -58, -108, 0, { color: 0x1e40af, collides: true, hx: 3.1, hz: 1.25, h: 2.6 }),
  makeProp('bw.cont.2', 'BREAKWATER WORKS', 'shipping_container', -58, -112, 0, { color: 0xb91c1c, collides: true, hx: 3.1, hz: 1.25, h: 2.6 }),
  makeProp('bw.cont.3', 'BREAKWATER WORKS', 'shipping_container', -46, -108, Math.PI / 2, { color: 0x0f766e, collides: true, hx: 1.25, hz: 3.1, h: 2.6 }),
  makeProp('bw.pallet.1', 'BREAKWATER WORKS', 'cargo_pallet', -82, -102, 0.2, { color: 0xb48450, breakable: true, mass: 16 }),
  makeProp('bw.pallet.2', 'BREAKWATER WORKS', 'cargo_pallet', -79, -104, -0.3, { color: 0xa47440, breakable: true, mass: 16 }),
  makeProp('bw.pallet.3', 'BREAKWATER WORKS', 'cargo_pallet', -66, -102, 0.5, { color: 0xb48450, breakable: true, mass: 16 }),
  makeProp('bw.barrel.1', 'BREAKWATER WORKS', 'oil_drum', -84, -98, 0, { color: 0xdc2626, breakable: true, mass: 24 }),
  makeProp('bw.barrel.2', 'BREAKWATER WORKS', 'oil_drum', -83.1, -98.4, 0, { color: 0xfacc15, breakable: true, mass: 24 }),
  makeProp('bw.barrel.3', 'BREAKWATER WORKS', 'oil_drum', -68, -98, 0, { color: 0x2563eb, breakable: true, mass: 24 }),
  makeProp('bw.barrel.4', 'BREAKWATER WORKS', 'oil_drum', -67.1, -97.6, 0, { color: 0xdc2626, breakable: true, mass: 24 }),
  makeProp('bw.forklift.1', 'BREAKWATER WORKS', 'forklift', -76, -98, 0.6, { color: 0xf59e0b, collides: true, hx: 0.9, hz: 1.4, h: 2.1 }),
  makeProp('bw.forklift.2', 'BREAKWATER WORKS', 'forklift', -54, -99, -0.9, { color: 0xeab308, collides: true, hx: 0.9, hz: 1.4, h: 2.1 }),
  makeProp('bw.rope.1', 'BREAKWATER WORKS', 'mooring_rope', -114, -98, 0, { color: 0xd4b483 }),
  makeProp('bw.rope.2', 'BREAKWATER WORKS', 'mooring_rope', -114, -108, 0.7, { color: 0xc2a06f }),
  makeProp('bw.cleat.1', 'BREAKWATER WORKS', 'dock_cleat', -118, -96, 0, { color: 0x475569 }),
  makeProp('bw.cleat.2', 'BREAKWATER WORKS', 'dock_cleat', -118, -106, 0, { color: 0x475569 }),
  makeProp('bw.chain.1', 'BREAKWATER WORKS', 'chain_fence', -94, -90, 0, { color: 0x94a3b8, breakable: true, mass: 20 }),
  makeProp('bw.chain.2', 'BREAKWATER WORKS', 'chain_fence', -86, -90, 0, { color: 0x94a3b8, breakable: true, mass: 20 }),
  makeProp('bw.ybol.1', 'BREAKWATER WORKS', 'safety_bollard', -96, -94, 0, { color: 0xfacc15 }),
  makeProp('bw.ybol.2', 'BREAKWATER WORKS', 'safety_bollard', -74, -94, 0, { color: 0xfacc15 }),
  makeProp('bw.ybol.3', 'BREAKWATER WORKS', 'safety_bollard', -62, -94, 0, { color: 0xfacc15 }),
  makeProp('bw.ybol.4', 'BREAKWATER WORKS', 'safety_bollard', -48, -94, 0, { color: 0xfacc15 }),
  makeProp('bw.crane.1', 'BREAKWATER WORKS', 'gantry_crane', -106, -112, 0, { color: 0xea580c, accent: 0xfacc15, collides: true, hx: 3.5, hz: 2.2, h: 16 }),
  makeProp('bw.crane.2', 'BREAKWATER WORKS', 'gantry_crane', -66, -114, 0, { color: 0x0284c7, accent: 0xfef08a, collides: true, hx: 3.5, hz: 2.2, h: 16 }),
  makeProp('bw.tug.1', 'BREAKWATER WORKS', 'cargo_hull', -144, -104, 0.08, { color: 0x475569, accent: 0x991b1b }),

  // ── 6. GATOR MIST BAYOU & SUNFIELD AIRSTRIP ──────────────────────────────
  makeProp('sf.rail.1', 'SUNFIELD', 'boardwalk_rail', 86, 40.3, 0, { color: 0x6b4e38, breakable: true, mass: 16 }),
  makeProp('sf.rail.2', 'SUNFIELD', 'boardwalk_rail', 94, 40.3, 0, { color: 0x6b4e38, breakable: true, mass: 16 }),
  makeProp('sf.rail.3', 'SUNFIELD', 'boardwalk_rail', 103.6, 28, Math.PI / 2, { color: 0x6b4e38, breakable: true, mass: 16 }),
  makeProp('sf.airboat.1', 'SUNFIELD', 'airboat_mooring', 83, 46, 0.4, { color: 0x4b5563, accent: 0xf59e0b }),
  makeProp('sf.airboat.2', 'SUNFIELD', 'airboat_mooring', 106, 48, -0.6, { color: 0x374151, accent: 0x84cc16 }),
  makeProp('sf.trap.1', 'SUNFIELD', 'crawfish_trap', 86, 48, 0.2, { color: 0x92400e, breakable: true, mass: 8 }),
  makeProp('sf.trap.2', 'SUNFIELD', 'crawfish_trap', 98, 36, -0.4, { color: 0x78350f, breakable: true, mass: 8 }),
  makeProp('sf.trap.3', 'SUNFIELD', 'crawfish_trap', 110, 52, 0.9, { color: 0x92400e, breakable: true, mass: 8 }),
  makeProp('sf.drum.1', 'SUNFIELD', 'oil_drum', 82, 34, 0, { color: 0x7f1d1d, breakable: true, mass: 22 }),
  makeProp('sf.drum.2', 'SUNFIELD', 'oil_drum', 78, 86, 0, { color: 0x0f766e, breakable: true, mass: 22 }),
  makeProp('sf.drum.3', 'SUNFIELD', 'oil_drum', 79.2, 86.5, 0, { color: 0xb91c1c, breakable: true, mass: 22 }),
  makeProp('sf.lantern.1', 'SUNFIELD', 'swamp_lantern', 82, 42, 0, { color: 0xffb347 }),
  makeProp('sf.lantern.2', 'SUNFIELD', 'swamp_lantern', 98, 42, 0, { color: 0xffb347 }),
  makeProp('sf.lantern.3', 'SUNFIELD', 'swamp_lantern', 102, 24, 0, { color: 0xffb347 }),
  makeProp('sf.lantern.4', 'SUNFIELD', 'swamp_lantern', 114, 50, 0, { color: 0xffb347 }),
  makeProp('sf.piling.1', 'SUNFIELD', 'rotting_piling', 84, 54, 0.1, { color: 0x3b2f26 }),
  makeProp('sf.piling.2', 'SUNFIELD', 'rotting_piling', 96, 58, -0.15, { color: 0x3b2f26 }),
  makeProp('sf.piling.3', 'SUNFIELD', 'rotting_piling', 112, 36, 0.08, { color: 0x3b2f26 }),
  makeProp('sf.cattail.1', 'SUNFIELD', 'cattail_cluster', 80, 32, 0, { color: 0x3f6212 }),
  makeProp('sf.cattail.2', 'SUNFIELD', 'cattail_cluster', 88, 60, 0.7, { color: 0x365314 }),
  makeProp('sf.cattail.3', 'SUNFIELD', 'cattail_cluster', 98, 22, 1.4, { color: 0x3f6212 }),
  makeProp('sf.cattail.4', 'SUNFIELD', 'cattail_cluster', 114, 42, 2.2, { color: 0x365314 }),
  makeProp('sf.cattail.5', 'SUNFIELD', 'cattail_cluster', 104, 62, 0.3, { color: 0x3f6212 }),
  makeProp('sf.windsock.1', 'SUNFIELD', 'windsock', 66, 82, 0, { color: 0xff6229, accent: 0xffffff }),
  makeProp('sf.fuel.1', 'SUNFIELD', 'fuel_tank', 74, 108, 0, { color: 0xe2e8f0, accent: 0xef4444, collides: true, hx: 1.8, hz: 1.8, h: 3.4 }),
  makeProp('sf.fuel.2', 'SUNFIELD', 'fuel_tank', 78.5, 108, 0, { color: 0xe2e8f0, accent: 0xf59e0b, collides: true, hx: 1.8, hz: 1.8, h: 3.4 }),
  makeProp('sf.rcone.1', 'SUNFIELD', 'cone', 64, 86, 0, { color: 0xff6229, breakable: true, mass: 6 }),
  makeProp('sf.rcone.2', 'SUNFIELD', 'cone', 64, 94, 0, { color: 0xff6229, breakable: true, mass: 6 }),
  makeProp('sf.rcone.3', 'SUNFIELD', 'cone', 64, 102, 0, { color: 0xff6229, breakable: true, mass: 6 }),
  makeProp('sf.rcone.4', 'SUNFIELD', 'cone', 118, 86, 0, { color: 0xff6229, breakable: true, mass: 6 }),
  makeProp('sf.rcone.5', 'SUNFIELD', 'cone', 118, 102, 0, { color: 0xff6229, breakable: true, mass: 6 }),
  makeProp('sf.radar.1', 'SUNFIELD', 'radar_dish', 102, 109, 0, { color: 0xcbd5e1, accent: 0x5eead4 }),
  makeProp('sf.crate.1', 'SUNFIELD', 'wooden_crate', 80, 104, 0.2, { color: 0xb48450, breakable: true, mass: 20 }),
  makeProp('sf.crate.2', 'SUNFIELD', 'wooden_crate', 82, 105, -0.1, { color: 0x9c6e44, breakable: true, mass: 20 }),
  makeProp('sf.crate.3', 'SUNFIELD', 'wooden_crate', 92, 106, 0.4, { color: 0xb48450, breakable: true, mass: 20 }),

  // ── 7. CORAL CAYS (Coral Keys) ───────────────────────────────────────────
  makeProp('ck.tiki.1', 'CORAL KEYS', 'tiki_torch', -184, -52, 0, { color: 0xff9f43, y: 1.0 }),
  makeProp('ck.tiki.2', 'CORAL KEYS', 'tiki_torch', -192, 30, 0, { color: 0xff9f43, y: 1.4 }),
  makeProp('ck.tiki.3', 'CORAL KEYS', 'tiki_torch', -190, 42, 0, { color: 0xff9f43, y: 1.4 }),
  makeProp('ck.tiki.4', 'CORAL KEYS', 'tiki_torch', -174, 90, 0, { color: 0xff9f43, y: 0.9 }),
  makeProp('ck.hammock.1', 'CORAL KEYS', 'hammock_post', -191, -59, 0.5, { color: 0xe6cca0, y: 1.0 }),
  makeProp('ck.hammock.2', 'CORAL KEYS', 'hammock_post', -182, 96, -0.4, { color: 0xe6cca0, y: 0.9 }),
  makeProp('ck.rod.1', 'CORAL KEYS', 'fishing_rod', -171, 35, 0.3, { color: 0xd97706, y: 0.4 }),
  makeProp('ck.rod.2', 'CORAL KEYS', 'fishing_rod', -179, -51, -0.5, { color: 0x92400e, y: 0.5 }),
  makeProp('ck.cooler.1', 'CORAL KEYS', 'cooler', -186, -54, 0.3, { color: 0x38bdf8, y: 1.0, breakable: true, mass: 10 }),
  makeProp('ck.cooler.2', 'CORAL KEYS', 'cooler', -193, 38, -0.2, { color: 0xef4444, y: 1.3, breakable: true, mass: 10 }),
  makeProp('ck.cooler.3', 'CORAL KEYS', 'cooler', -176, 92, 0.6, { color: 0x38bdf8, y: 0.9, breakable: true, mass: 10 }),
  makeProp('ck.fire.1', 'CORAL KEYS', 'campfire', -187, -55, 0, { color: 0xff7b29, y: 1.05 }),
  makeProp('ck.fire.2', 'CORAL KEYS', 'campfire', -195, 41, 0, { color: 0xff7b29, y: 1.35 }),
  makeProp('ck.fire.3', 'CORAL KEYS', 'campfire', -178, 92, 0, { color: 0xff7b29, y: 0.95 }),
  makeProp('ck.cleat.1', 'CORAL KEYS', 'dock_cleat', -172, 37.2, 0, { color: 0x6b4e38, y: 0.45 }),
  makeProp('ck.cleat.2', 'CORAL KEYS', 'dock_cleat', -178, 34.8, 0, { color: 0x6b4e38, y: 0.45 }),
  makeProp('ck.coral.1', 'CORAL KEYS', 'coral_rock', -179, -62, 0.4, { color: 0xfb7185, y: 0.3 }),
  makeProp('ck.coral.2', 'CORAL KEYS', 'coral_rock', -208, 32, 1.1, { color: 0xfda4af, y: 0.4 }),
  makeProp('ck.coral.3', 'CORAL KEYS', 'coral_rock', -172, 102, 2.0, { color: 0xfb7185, y: 0.25 }),
  makeProp('ck.buoy.1', 'CORAL KEYS', 'tide_buoy', -160, -40, 0, { color: 0xef4444 }),
  makeProp('ck.buoy.2', 'CORAL KEYS', 'tide_buoy', -162, 74, 0, { color: 0x22c55e }),
  makeProp('ck.pavilion.1', 'CORAL KEYS', 'thatch_pavilion', -194, -54, 0.2, { color: 0xd6b370, y: 1.0, collides: true, hx: 1.9, hz: 1.9, h: 2.8 }),
  makeProp('ck.pavilion.2', 'CORAL KEYS', 'thatch_pavilion', -182, 97, -0.3, { color: 0xd6b370, y: 0.85, collides: true, hx: 1.9, hz: 1.9, h: 2.8 }),
]);

export const BREAKABLE_PROP_SPECS = Object.freeze(DISTRICT_PROP_SPECS.filter((p) => p.breakable));

/**
 * Sensible parked fleet placed along curb bays, Palm Mall lot, Sal's Auto Works apron,
 * Salazar's Mansion driveway, Havana Quarter side bays, Bayou clearings, and Sunfield airstrip.
 */
export const PARKED_FLEET_SPECS = Object.freeze([
  // Palm Mall lot
  { id: 'park.mall.1', district: 'GLASSLINE', kind: 'coupe', x: PALM_MALL_POS.x - 10, z: PALM_MALL_POS.z + 10, rotY: 0, color: 0xff7fa8 },
  { id: 'park.mall.2', district: 'GLASSLINE', kind: 'sedan', x: PALM_MALL_POS.x - 5, z: PALM_MALL_POS.z + 10, rotY: 0, color: 0x38bdf8 },
  { id: 'park.mall.3', district: 'GLASSLINE', kind: 'van', x: PALM_MALL_POS.x + 8, z: PALM_MALL_POS.z + 10, rotY: Math.PI, color: 0xfef3c7 },
  // Sal's Auto Works apron
  { id: 'park.sals.1', district: 'MARINA CRESCENT', kind: 'muscle', x: -53, z: 7.5, rotY: 0.15, color: 0xff6229 },
  { id: 'park.sals.2', district: 'MARINA CRESCENT', kind: 'coupe', x: -37, z: 7.5, rotY: -0.1, color: 0x5eead4 },
  // Salazar's Mansion driveway
  { id: 'park.mansion.1', district: 'PALMETTO HEIGHTS', kind: 'luxury', x: MANSION_COMPOUND.x - 6, z: 76.5, rotY: Math.PI / 2, color: 0xf8fafc },
  { id: 'park.mansion.2', district: 'PALMETTO HEIGHTS', kind: 'luxury', x: MANSION_COMPOUND.x + 6, z: 76.5, rotY: -Math.PI / 2, color: 0x1e293b },
  // Havana Quarter retro compacts
  { id: 'park.havana.1', district: 'OLD LANTERN', kind: 'compact', x: -24, z: -50, rotY: 0, color: 0xf472b6 },
  { id: 'park.havana.2', district: 'OLD LANTERN', kind: 'compact', x: -24, z: -56, rotY: 0, color: 0x67e8f9 },
  { id: 'park.havana.3', district: 'OLD LANTERN', kind: 'compact', x: 22, z: -48, rotY: Math.PI, color: 0xfde047 },
  // Marina Crescent curb bays (clear of entrances)
  { id: 'park.strip.1', district: 'MARINA CRESCENT', kind: 'coupe', x: -99.5, z: -48, rotY: 0, color: 0x00e5ff },
  { id: 'park.strip.2', district: 'MARINA CRESCENT', kind: 'coupe', x: -99.5, z: 60, rotY: 0, color: 0xff8a7a },
  // Bayou shack clearings & Sunfield service trucks
  { id: 'park.bayou.1', district: 'SUNFIELD', kind: 'truck', x: 78, z: 24, rotY: 0.4, color: 0x4d7c0f },
  { id: 'park.bayou.2', district: 'SUNFIELD', kind: 'truck', x: 78, z: 64, rotY: -0.35, color: 0x92400e },
  { id: 'park.airstrip.1', district: 'SUNFIELD', kind: 'service_truck', x: 70, z: 109, rotY: Math.PI / 2, color: 0xfacc15 },
  { id: 'park.airstrip.2', district: 'SUNFIELD', kind: 'service_truck', x: 96, z: 112, rotY: -Math.PI / 2, color: 0xf8fafc },
  // Sal's Edge Bar lot
  { id: 'park.bar.1', district: 'PALMETTO HEIGHTS', kind: 'sedan', x: SALS_BAR_POS.x + 8, z: SALS_BAR_POS.z - 8, rotY: 0.25, color: 0xa855f7 },
]);

export function validateWorldPropBounds(specs = DISTRICT_PROP_SPECS) {
  const issues = [];
  const roadCenters = [-90, -60, -30, 0, 30, 60, 90];
  for (const p of specs) {
    if (p.x < WORLD_MIN_X || p.x > WORLD_MAX_X || p.z < WORLD_MIN_Z || p.z > WORLD_MAX_Z) {
      issues.push(`out_of_bounds:${p.id}`);
    }
    for (const ent of INTERIOR_ENTRANCES) {
      const dx = p.x - ent.pos[0];
      const dz = p.z - ent.pos[2];
      if (p.collides && Math.hypot(dx, dz) < 3.2) {
        issues.push(`blocks_door:${p.id}`);
      }
    }
    // Check parked cars aren't dropped inside building center road lanes
    if (p.kind === 'service_truck' || p.kind === 'coupe' || p.kind === 'sedan') {
      for (const rc of roadCenters) {
        if (Math.abs(p.x - rc) < 3.0 && Math.abs(p.z - rc) < 3.0) {
          issues.push(`inside_intersection:${p.id}`);
        }
      }
    }
  }
  return issues;
}

/**
 * Instanced, chunk-owned district prop kit covering all 7 zones + parked fleet +
 * dynamic windsock, rotating radar dish, Coral Keys campfire embers, string lanterns & pelicans.
 */
export class DistrictPropsAndLandmarks {
  constructor(worldGroup) {
    this.worldGroup = worldGroup;
    this._geos = [];
    this._mats = [];
    this._meshes = [];
    this._windsockPivot = null;
    this._radarPivot = null;
    this._emberMesh = null;
    this._emberSeeds = [];
    this._lanternMat = null;
    this._flameMat = null;
    this._pelicanMesh = null;
    this._pelicanOrbits = [];
    this._tier = 'medium';
    this.breakableCount = 0;
    this.propCount = 0;
    this.parkedCount = 0;
  }

  _trackGeo(g) { this._geos.push(g); return g; }
  _trackMat(m) { this._mats.push(m); return m; }
  _trackMesh(m) { this._meshes.push(m); return m; }

  _targetGroupFor(ci, layer = 'detail') {
    const ud = this.worldGroup?.userData;
    const arr = layer === 'mid' ? ud?.chunkMidGroups : ud?.chunkDetailGroups;
    if (Array.isArray(arr) && arr[ci]) return arr[ci];
    return this.worldGroup;
  }

  build(collisionList = [], neonCollector = []) {
    const ud = this.worldGroup.userData || (this.worldGroup.userData = {});
    ud.breakableProps = ud.breakableProps || [];
    ud.parkedFleet = PARKED_FLEET_SPECS;

    // Group specs by chunk index so every InstancedMesh lives inside its owning 64×64m chunk
    const byChunkAndKind = new Map();
    for (const p of DISTRICT_PROP_SPECS) {
      const ci = chunkIndexFor(p.x, p.z);
      const key = `${ci}:${p.kind}`;
      let list = byChunkAndKind.get(key);
      if (!list) {
        list = { ci, kind: p.kind, items: [] };
        byChunkAndKind.set(key, list);
      }
      list.items.push(p);

      // Register collision/breakable metadata cleanly without blocking vehicles on small props
      if (p.breakable) {
        const rec = {
          id: p.id,
          propKind: p.kind,
          district: p.district,
          x: p.x,
          z: p.z,
          hx: p.hx,
          hz: p.hz,
          h: p.h,
          mass: p.mass,
          breakable: true,
          movable: true,
          vehiclePassThrough: true,
          chunkIdx: ci,
        };
        ud.breakableProps.push(rec);
        collisionList.push(rec);
        this.breakableCount++;
      } else if (p.collides) {
        collisionList.push({
          id: p.id,
          x: p.x,
          z: p.z,
          hx: p.hx,
          hz: p.hz,
          h: p.h,
          chunkIdx: ci,
        });
      }
      this.propCount++;
    }

    // Shared reusable geometries & materials for crisp instancing
    const boxGeo = this._trackGeo(new THREE.BoxGeometry(1, 1, 1));
    const cylGeo = this._trackGeo(new THREE.CylinderGeometry(0.5, 0.5, 1, 8));
    const coneGeo = this._trackGeo(new THREE.ConeGeometry(0.5, 1, 7));
    const sphereGeo = this._trackGeo(new THREE.SphereGeometry(0.5, 8, 6));

    const matteMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78, metalness: 0.08 }));
    const metalMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.36, metalness: 0.65 }));
    const woodMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.90, metalness: 0.02 }));
    this._lanternMat = this._trackMat(new THREE.MeshStandardMaterial({
      color: 0xffd185,
      emissive: 0xff9f43,
      emissiveIntensity: 1.5,
      roughness: 0.25,
    }));
    this._lanternMat.userData = { baseEmissiveIntensity: 1.5 };
    neonCollector.push(this._lanternMat);

    this._flameMat = this._trackMat(new THREE.MeshBasicMaterial({
      color: 0xff8c2b,
      transparent: true,
      opacity: 0.9,
    }));

    const addInst = (group, geo, mat, items, transformFn, colorFn = null) => {
      if (!items.length) return null;
      const im = new THREE.InstancedMesh(geo, mat, items.length);
      im.castShadow = false;
      im.receiveShadow = false;
      for (let i = 0; i < items.length; i++) {
        const it = items[i];
        transformFn(it, _tmpObj, i);
        _tmpObj.updateMatrix();
        im.setMatrixAt(i, _tmpObj.matrix);
        if (colorFn) {
          colorFn(it, _tmpCol, i);
          im.setColorAt(i, _tmpCol);
        }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      group.add(im);
      this._trackMesh(im);
      return im;
    };

    for (const { ci, kind, items } of byChunkAndKind.values()) {
      const grp = this._targetGroupFor(ci, 'detail');
      const midGrp = this._targetGroupFor(ci, 'mid');
      switch (kind) {
        case 'beach_umbrella':
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 1.05, p.z); o.rotation.set(0, 0, 0.08); o.scale.set(0.08, 2.1, 0.08); }, (_, c) => c.setHex(0xe2e8f0));
          addInst(grp, coneGeo, matteMat, items, (p, o) => { o.position.set(p.x, 2.05, p.z); o.rotation.set(0, p.rotY, 0.08); o.scale.set(2.8, 0.72, 2.8); }, (p, c) => c.setHex(p.color));
          break;
        case 'lifeguard_tower':
          addInst(midGrp, boxGeo, woodMat, items, (p, o) => { o.position.set(p.x, 1.0, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(1.7, 2.0, 1.7); }, (_, c) => c.setHex(0xf8fafc));
          addInst(midGrp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, 2.75, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(2.0, 1.6, 2.0); }, (p, c) => c.setHex(p.color));
          addInst(midGrp, coneGeo, matteMat, items, (p, o) => { o.position.set(p.x, 3.85, p.z); o.rotation.set(0, p.rotY + Math.PI / 4, 0); o.scale.set(2.8, 0.85, 2.8); }, (p, c) => c.setHex(p.accent || 0x5eead4));
          break;
        case 'surfboard':
          addInst(grp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.9, p.z); o.rotation.set(0.08, p.rotY, 0.16); o.scale.set(0.52, 1.9, 0.09); }, (p, c) => c.setHex(p.color));
          break;
        case 'lounger':
          addInst(grp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.32, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(0.76, 0.14, 1.9); }, (p, c) => c.setHex(p.color));
          addInst(grp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x - Math.sin(p.rotY) * 0.65, 0.56, p.z - Math.cos(p.rotY) * 0.65); o.rotation.set(0.55, p.rotY, 0); o.scale.set(0.74, 0.12, 0.72); }, (p, c) => c.setHex(p.color));
          break;
        case 'cafe_table':
        case 'domino_table':
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.38, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.12, 0.76, 0.12); }, (_, c) => c.setHex(0x334155));
          addInst(grp, cylGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.78, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(1.05, 0.09, 1.05); }, (p, c) => c.setHex(p.color));
          break;
        case 'chair':
          addInst(grp, boxGeo, woodMat, items, (p, o) => { o.position.set(p.x, 0.42, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(0.46, 0.08, 0.46); }, (p, c) => c.setHex(p.color));
          addInst(grp, boxGeo, woodMat, items, (p, o) => { o.position.set(p.x - Math.sin(p.rotY) * 0.2, 0.72, p.z - Math.cos(p.rotY) * 0.2); o.rotation.set(0, p.rotY, 0); o.scale.set(0.46, 0.52, 0.08); }, (p, c) => c.setHex(p.color));
          break;
        case 'newspaper_stand':
        case 'mailbox':
          addInst(grp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.58, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(0.56, 1.16, 0.48); }, (p, c) => c.setHex(p.color));
          break;
        case 'brass_bollard':
        case 'safety_bollard':
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.45, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.22, 0.9, 0.22); }, (p, c) => c.setHex(p.color));
          break;
        case 'palm_planter':
        case 'median_planter':
          addInst(grp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.36, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(kind === 'median_planter' ? 4.2 : 1.15, 0.72, 1.15); }, (p, c) => c.setHex(p.color));
          addInst(grp, sphereGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.92, p.z); o.rotation.set(0, 0, 0); o.scale.set(kind === 'median_planter' ? 3.2 : 0.95, 0.75, 0.95); }, (_, c) => c.setHex(0x16a34a));
          break;
        case 'moored_yacht':
        case 'cargo_hull':
          addInst(midGrp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.3, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(kind === 'cargo_hull' ? 5.2 : 3.2, kind === 'cargo_hull' ? 2.1 : 1.1, kind === 'cargo_hull' ? 16.5 : 9.8); }, (p, c) => c.setHex(p.color));
          addInst(midGrp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, kind === 'cargo_hull' ? 2.2 : 1.35, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(kind === 'cargo_hull' ? 3.6 : 2.1, kind === 'cargo_hull' ? 2.0 : 1.15, kind === 'cargo_hull' ? 4.6 : 4.2); }, (p, c) => c.setHex(p.accent || 0x1e293b));
          break;
        case 'iron_awning':
          addInst(grp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, 3.05, p.z); o.rotation.set(0.26, p.rotY, 0); o.scale.set(4.2, 0.14, 1.9); }, (p, c) => c.setHex(p.color));
          break;
        case 'string_lantern':
          addInst(grp, sphereGeo, this._lanternMat, items, (p, o) => { o.position.set(p.x, p.y || 4.1, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(0.32); }, (p, c) => c.setHex(p.color));
          break;
        case 'vendor_stall':
        case 'plaza_kiosk':
          addInst(midGrp, boxGeo, woodMat, items, (p, o) => { o.position.set(p.x, 0.65, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(2.2, 1.3, 1.2); }, (p, c) => c.setHex(p.color));
          addInst(midGrp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, 2.35, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(2.5, 0.24, 1.6); }, (p, c) => c.setHex(p.accent || 0x5eead4));
          break;
        case 'wrought_lamp':
        case 'driveway_lamp':
        case 'swamp_lantern':
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, kind === 'swamp_lantern' ? 1.15 : 1.75, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.11, kind === 'swamp_lantern' ? 2.3 : 3.5, 0.11); }, (_, c) => c.setHex(0x1f2937));
          addInst(grp, sphereGeo, this._lanternMat, items, (p, o) => { o.position.set(p.x, kind === 'swamp_lantern' ? 2.38 : 3.65, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(kind === 'swamp_lantern' ? 0.34 : 0.42); }, (p, c) => c.setHex(p.color));
          break;
        case 'tiled_fountain':
          addInst(midGrp, cylGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.42, p.z); o.rotation.set(0, 0, 0); o.scale.set(3.2, 0.84, 3.2); }, (p, c) => c.setHex(p.accent || 0xd97706));
          addInst(midGrp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.88, p.z); o.rotation.set(0, 0, 0); o.scale.set(2.7, 0.12, 2.7); }, (p, c) => c.setHex(p.color));
          addInst(midGrp, sphereGeo, metalMat, items, (p, o) => { o.position.set(p.x, 1.38, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(0.55); }, (_, c) => c.setHex(0x7dd3fc));
          break;
        case 'bougainvillea':
          addInst(grp, cylGeo, woodMat, items, (p, o) => { o.position.set(p.x, 0.35, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.62, 0.7, 0.62); }, (_, c) => c.setHex(0xb45309));
          addInst(grp, sphereGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.96, p.z); o.rotation.set(0, 0, 0); o.scale.set(1.05, 0.82, 1.05); }, (p, c) => c.setHex(p.color));
          break;
        case 'fire_hydrant':
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.42, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.28, 0.84, 0.28); }, (p, c) => c.setHex(p.color));
          break;
        case 'trash_can':
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.44, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.46, 0.88, 0.46); }, (p, c) => c.setHex(p.color));
          break;
        case 'parking_meter':
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.68, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.08, 1.36, 0.08); }, (p, c) => c.setHex(p.color));
          addInst(grp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, 1.38, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(0.2, 0.28, 0.14); }, (_, c) => c.setHex(0x64748b));
          break;
        case 'traffic_cabinet':
          addInst(grp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.72, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(0.84, 1.44, 0.62); }, (p, c) => c.setHex(p.color));
          break;
        case 'time_temp_billboard':
        case 'atm_facade':
          addInst(midGrp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, kind === 'atm_facade' ? 1.4 : 4.2, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(kind === 'atm_facade' ? 1.6 : 4.8, kind === 'atm_facade' ? 2.2 : 1.7, 0.4); }, (p, c) => c.setHex(p.color));
          addInst(midGrp, boxGeo, this._lanternMat, items, (p, o) => { o.position.set(p.x + Math.sin(p.rotY) * 0.22, kind === 'atm_facade' ? 1.5 : 4.2, p.z + Math.cos(p.rotY) * 0.22); o.rotation.set(0, p.rotY, 0); o.scale.set(kind === 'atm_facade' ? 0.9 : 4.1, kind === 'atm_facade' ? 0.65 : 1.1, 0.08); }, (p, c) => c.setHex(p.accent || 0x00f0ff));
          break;
        case 'iron_fence':
        case 'chain_fence':
        case 'boardwalk_rail':
          addInst(grp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, kind === 'boardwalk_rail' ? 0.62 : 1.0, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(kind === 'boardwalk_rail' ? 6.0 : 5.2, kind === 'boardwalk_rail' ? 0.9 : 1.9, 0.14); }, (p, c) => c.setHex(p.color));
          break;
        case 'topiary_hedge':
          addInst(grp, cylGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.65, p.z); o.rotation.set(0, 0, 0); o.scale.set(1.2, 1.3, 1.2); }, (p, c) => c.setHex(p.color));
          addInst(grp, sphereGeo, matteMat, items, (p, o) => { o.position.set(p.x, 1.55, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(1.05); }, (p, c) => c.setHex(0x22c55e));
          break;
        case 'garden_statue':
          addInst(grp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.5, p.z); o.rotation.set(0, 0, 0); o.scale.set(1.1, 1.0, 1.1); }, (_, c) => c.setHex(0xe2e8f0));
          addInst(grp, cylGeo, matteMat, items, (p, o) => { o.position.set(p.x, 1.55, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.45, 1.2, 0.45); }, (p, c) => c.setHex(p.color));
          break;
        case 'tennis_court':
          addInst(midGrp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.02, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(12, 0.05, 22); }, (p, c) => c.setHex(p.color));
          addInst(midGrp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.55, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(12.2, 0.9, 0.1); }, (p, c) => c.setHex(p.accent || 0xffffff));
          break;
        case 'valet_podium':
          addInst(grp, boxGeo, woodMat, items, (p, o) => { o.position.set(p.x, 0.58, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(0.75, 1.16, 0.55); }, (p, c) => c.setHex(p.color));
          break;
        case 'security_camera':
          addInst(grp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, p.y || 3.2, p.z); o.rotation.set(0.28, p.rotY, 0); o.scale.set(0.26, 0.2, 0.45); }, (p, c) => c.setHex(p.color));
          break;
        case 'shipping_container':
          addInst(midGrp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, 1.3, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(6.0, 2.6, 2.45); }, (p, c) => c.setHex(p.color));
          break;
        case 'cargo_pallet':
        case 'wooden_crate':
        case 'crawfish_trap':
          addInst(grp, boxGeo, woodMat, items, (p, o) => { o.position.set(p.x, kind === 'cargo_pallet' ? 0.18 : 0.45, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(kind === 'cargo_pallet' ? 1.5 : 0.92, kind === 'cargo_pallet' ? 0.28 : 0.9, kind === 'cargo_pallet' ? 1.2 : 0.92); }, (p, c) => c.setHex(p.color));
          break;
        case 'oil_drum':
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.46, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.58, 0.92, 0.58); }, (p, c) => c.setHex(p.color));
          break;
        case 'forklift':
          addInst(midGrp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.72, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(1.25, 0.95, 2.0); }, (p, c) => c.setHex(p.color));
          addInst(midGrp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x + Math.sin(p.rotY) * 0.95, 1.05, p.z + Math.cos(p.rotY) * 0.95); o.rotation.set(0, p.rotY, 0); o.scale.set(1.1, 2.1, 0.16); }, (_, c) => c.setHex(0x1f2937));
          break;
        case 'mooring_rope':
          addInst(grp, cylGeo, woodMat, items, (p, o) => { o.position.set(p.x, 0.14, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(0.9, 0.26, 0.9); }, (p, c) => c.setHex(p.color));
          break;
        case 'dock_cleat':
          addInst(grp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, p.y || 0.22, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(0.65, 0.2, 0.2); }, (p, c) => c.setHex(p.color));
          break;
        case 'gantry_crane':
          addInst(midGrp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, 8.0, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(2.2, 16.0, 2.2); }, (p, c) => c.setHex(p.color));
          addInst(midGrp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x - 4.0, 14.8, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(18.0, 1.4, 2.0); }, (p, c) => c.setHex(p.accent || 0xfacc15));
          break;
        case 'airboat_mooring':
          addInst(grp, boxGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.22, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(1.85, 0.42, 3.8); }, (p, c) => c.setHex(p.color));
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x - Math.sin(p.rotY) * 1.4, 1.1, p.z - Math.cos(p.rotY) * 1.4); o.rotation.set(Math.PI / 2, p.rotY, 0); o.scale.set(1.3, 0.22, 1.3); }, (p, c) => c.setHex(p.accent || 0xf59e0b));
          break;
        case 'rotting_piling':
          addInst(grp, cylGeo, woodMat, items, (p, o) => { o.position.set(p.x, 0.55, p.z); o.rotation.set(p.rotY, 0, p.rotY * 0.6); o.scale.set(0.32, 1.3, 0.32); }, (p, c) => c.setHex(p.color));
          break;
        case 'cattail_cluster':
          addInst(grp, cylGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.62, p.z); o.rotation.set(0, p.rotY, 0.08); o.scale.set(0.14, 1.25, 0.14); }, (p, c) => c.setHex(p.color));
          addInst(grp, cylGeo, woodMat, items, (p, o) => { o.position.set(p.x + 0.1, 1.18, p.z); o.rotation.set(0, p.rotY, 0.08); o.scale.set(0.1, 0.32, 0.1); }, (_, c) => c.setHex(0x5c3a21));
          break;
        case 'fuel_tank':
          addInst(midGrp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 1.7, p.z); o.rotation.set(0, 0, 0); o.scale.set(3.4, 3.4, 3.4); }, (p, c) => c.setHex(p.color));
          addInst(midGrp, cylGeo, matteMat, items, (p, o) => { o.position.set(p.x, 1.75, p.z); o.rotation.set(0, 0, 0); o.scale.set(3.46, 0.45, 3.46); }, (p, c) => c.setHex(p.accent || 0xef4444));
          break;
        case 'cone':
          addInst(grp, coneGeo, matteMat, items, (p, o) => { o.position.set(p.x, 0.34, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.46, 0.68, 0.46); }, (p, c) => c.setHex(p.color));
          break;
        case 'tiki_torch':
          addInst(grp, cylGeo, woodMat, items, (p, o) => { o.position.set(p.x, (p.y || 0.8) + 0.75, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.09, 1.5, 0.09); }, (_, c) => c.setHex(0x6b4423));
          addInst(grp, coneGeo, this._flameMat, items, (p, o) => { o.position.set(p.x, (p.y || 0.8) + 1.68, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.28, 0.44, 0.28); }, (p, c) => c.setHex(p.color));
          break;
        case 'hammock_post':
          addInst(grp, cylGeo, woodMat, items, (p, o) => { o.position.set(p.x - 1.2, (p.y || 0.8) + 0.75, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.14, 1.5, 0.14); }, (_, c) => c.setHex(0x5c3a21));
          addInst(grp, cylGeo, woodMat, items, (p, o) => { o.position.set(p.x + 1.2, (p.y || 0.8) + 0.75, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.14, 1.5, 0.14); }, (_, c) => c.setHex(0x5c3a21));
          addInst(grp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, (p.y || 0.8) + 0.78, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(2.3, 0.08, 0.9); }, (p, c) => c.setHex(p.color));
          break;
        case 'fishing_rod':
          addInst(grp, cylGeo, woodMat, items, (p, o) => { o.position.set(p.x, (p.y || 0.3) + 0.9, p.z); o.rotation.set(0.35, p.rotY, 0.25); o.scale.set(0.04, 2.2, 0.04); }, (p, c) => c.setHex(p.color));
          break;
        case 'cooler':
          addInst(grp, boxGeo, matteMat, items, (p, o) => { o.position.set(p.x, (p.y || 0.8) + 0.26, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(0.76, 0.5, 0.48); }, (p, c) => c.setHex(p.color));
          break;
        case 'campfire':
          addInst(grp, cylGeo, woodMat, items, (p, o) => { o.position.set(p.x, (p.y || 0.9) + 0.14, p.z); o.rotation.set(0, p.rotY, Math.PI / 2); o.scale.set(0.24, 1.1, 0.24); }, (_, c) => c.setHex(0x4b2e1f));
          addInst(grp, coneGeo, this._flameMat, items, (p, o) => { o.position.set(p.x, (p.y || 0.9) + 0.62, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.68, 0.95, 0.68); }, (p, c) => c.setHex(p.color));
          break;
        case 'coral_rock':
          addInst(grp, sphereGeo, matteMat, items, (p, o) => { o.position.set(p.x, p.y || 0.3, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(1.5, 0.85, 1.3); }, (p, c) => c.setHex(p.color));
          break;
        case 'tide_buoy':
          addInst(grp, cylGeo, metalMat, items, (p, o) => { o.position.set(p.x, 0.35, p.z); o.rotation.set(0, 0, 0); o.scale.set(0.72, 1.1, 0.72); }, (p, c) => c.setHex(p.color));
          break;
        case 'thatch_pavilion':
          addInst(midGrp, boxGeo, woodMat, items, (p, o) => { o.position.set(p.x, (p.y || 0.8) + 1.1, p.z); o.rotation.set(0, p.rotY, 0); o.scale.set(3.2, 0.22, 3.2); }, (_, c) => c.setHex(0x8c6239));
          addInst(midGrp, coneGeo, matteMat, items, (p, o) => { o.position.set(p.x, (p.y || 0.8) + 2.45, p.z); o.rotation.set(0, p.rotY + Math.PI / 4, 0); o.scale.set(4.6, 1.45, 4.6); }, (p, c) => c.setHex(p.color));
          break;
        case 'windsock':
          this._buildWindsock(items[0], midGrp, cylGeo, coneGeo, metalMat, matteMat);
          break;
        case 'radar_dish':
          this._buildRadarDish(items[0], midGrp, cylGeo, sphereGeo, metalMat);
          break;
        default:
          break;
      }
    }

    this._buildParkedFleet(boxGeo, cylGeo, collisionList);
    this._buildCampfireEmbers();
    this._buildCoastalPelicans();
    return this;
  }

  _buildWindsock(spec, parent, cylGeo, coneGeo, metalMat, matteMat) {
    if (!spec) return;
    const pole = new THREE.Mesh(cylGeo, metalMat);
    pole.position.set(spec.x, 2.2, spec.z);
    pole.scale.set(0.12, 4.4, 0.12);
    const pivot = new THREE.Group();
    pivot.position.set(spec.x, 4.35, spec.z);
    const sock = new THREE.Mesh(coneGeo, matteMat);
    sock.rotation.z = -Math.PI / 2;
    sock.position.set(0.95, 0, 0);
    sock.scale.set(0.62, 1.85, 0.62);
    pivot.add(sock);
    parent.add(pole, pivot);
    this._windsockPivot = pivot;
    this._trackMesh(pole);
    this._trackMesh(pivot);
  }

  _buildRadarDish(spec, parent, cylGeo, sphereGeo, metalMat) {
    if (!spec) return;
    const tower = new THREE.Mesh(cylGeo, metalMat);
    tower.position.set(spec.x, 2.4, spec.z);
    tower.scale.set(0.85, 4.8, 0.85);
    const pivot = new THREE.Group();
    pivot.position.set(spec.x, 4.95, spec.z);
    const dish = new THREE.Mesh(sphereGeo, metalMat);
    dish.scale.set(2.4, 1.15, 0.65);
    dish.rotation.x = -0.35;
    pivot.add(dish);
    parent.add(tower, pivot);
    this._radarPivot = pivot;
    this._trackMesh(tower);
    this._trackMesh(pivot);
  }

  _buildParkedFleet(boxGeo, cylGeo, collisionList = null) {
    const bodyMat = this._trackMat(new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.24, metalness: 0.35, clearcoat: 0.82 }));
    const cabinMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x243448, roughness: 0.2, metalness: 0.3 }));
    const wheelMat = this._trackMat(new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 }));

    const byChunk = new Map();
    for (const v of PARKED_FLEET_SPECS) {
      const ci = chunkIndexFor(v.x, v.z);
      if (!byChunk.has(ci)) byChunk.set(ci, []);
      byChunk.get(ci).push(v);
      if (Array.isArray(collisionList)) {
        const isBig = v.kind === 'van' || v.kind === 'truck' || v.kind === 'service_truck';
        const rotX = Math.abs(Math.sin(v.rotY)) > 0.5;
        const len = isBig ? 4.8 : (v.kind === 'compact' ? 3.4 : 4.2);
        const wid = isBig ? 2.1 : 1.85;
        collisionList.push({
          id: v.id,
          x: v.x,
          z: v.z,
          hx: (rotX ? len : wid) * 0.5,
          hz: (rotX ? wid : len) * 0.5,
          h: isBig ? 1.8 : 1.45,
          chunkIdx: ci,
        });
      }
      this.parkedCount++;
    }

    for (const [ci, list] of byChunk.entries()) {
      const grp = this._targetGroupFor(ci, 'mid');
      const bodies = new THREE.InstancedMesh(boxGeo, bodyMat, list.length);
      const cabins = new THREE.InstancedMesh(boxGeo, cabinMat, list.length);
      const wheels = new THREE.InstancedMesh(cylGeo, wheelMat, list.length * 4);
      let wi = 0;
      for (let i = 0; i < list.length; i++) {
        const v = list[i];
        const isBig = v.kind === 'van' || v.kind === 'truck' || v.kind === 'service_truck';
        const len = isBig ? 4.8 : (v.kind === 'compact' ? 3.4 : 4.2);
        const wid = isBig ? 2.1 : 1.85;
        _tmpObj.position.set(v.x, 0.52, v.z);
        _tmpObj.rotation.set(0, v.rotY, 0);
        _tmpObj.scale.set(wid, isBig ? 0.82 : 0.62, len);
        _tmpObj.updateMatrix();
        bodies.setMatrixAt(i, _tmpObj.matrix);
        bodies.setColorAt(i, _tmpCol.setHex(v.color));

        _tmpObj.position.set(v.x, isBig ? 1.24 : 1.04, v.z);
        _tmpObj.scale.set(wid * 0.84, isBig ? 0.82 : 0.58, len * (v.kind === 'van' ? 0.72 : 0.48));
        _tmpObj.updateMatrix();
        cabins.setMatrixAt(i, _tmpObj.matrix);

        const sinY = Math.sin(v.rotY);
        const cosY = Math.cos(v.rotY);
        for (const sx of [-wid * 0.48, wid * 0.48]) {
          for (const sz of [-len * 0.31, len * 0.31]) {
            _tmpObj.position.set(v.x + sx * cosY + sz * sinY, 0.28, v.z - sx * sinY + sz * cosY);
            _tmpObj.rotation.set(0, v.rotY, Math.PI / 2);
            _tmpObj.scale.set(0.54, 0.22, 0.54);
            _tmpObj.updateMatrix();
            wheels.setMatrixAt(wi++, _tmpObj.matrix);
          }
        }
      }
      bodies.instanceMatrix.needsUpdate = true;
      if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
      bodies.computeBoundingSphere();
      cabins.instanceMatrix.needsUpdate = true;
      cabins.computeBoundingSphere();
      wheels.instanceMatrix.needsUpdate = true;
      wheels.computeBoundingSphere();
      grp.add(bodies, cabins, wheels);
      this._trackMesh(bodies);
      this._trackMesh(cabins);
      this._trackMesh(wheels);
    }
  }

  _buildCampfireEmbers() {
    const campfires = DISTRICT_PROP_SPECS.filter((p) => p.kind === 'campfire');
    const count = campfires.length * 10;
    const geo = this._trackGeo(new THREE.BoxGeometry(0.09, 0.09, 0.09));
    const mat = this._trackMat(new THREE.MeshBasicMaterial({
      color: 0xffa64d,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }));
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'coral_campfire_embers';
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < count; i++) {
      const f = campfires[i % campfires.length];
      this._emberSeeds.push({
        x: f.x + ((i * 7) % 10 - 5) * 0.06,
        y: (f.y || 0.95) + 0.35,
        z: f.z + ((i * 13) % 10 - 5) * 0.06,
        phase: (i * 0.73) % 1.0,
        speed: 0.35 + (i % 5) * 0.08,
      });
    }
    mesh.computeBoundingSphere();
    this.worldGroup.add(mesh);
    this._emberMesh = mesh;
    this._trackMesh(mesh);
  }

  _buildCoastalPelicans() {
    const shape = new Float32Array([
      0.0, 0.0, 0.22, -1.45, 0.22, -0.24, 0.0, 0.0, -0.32,
      0.0, 0.0, 0.22, 0.0, 0.0, -0.32, 1.45, 0.22, -0.24,
    ]);
    const geo = this._trackGeo(new THREE.BufferGeometry());
    geo.setAttribute('position', new THREE.BufferAttribute(shape, 3));
    geo.computeVertexNormals();
    const mat = this._trackMat(new THREE.MeshBasicMaterial({ color: 0xfef3c7, side: THREE.DoubleSide }));
    const count = 10;
    const mesh = new THREE.InstancedMesh(geo, mat, count);
    mesh.name = 'coastal_pelicans';
    mesh.frustumCulled = false;
    for (let i = 0; i < count; i++) {
      const isl = CORAL_KEY_ISLANDS[i % CORAL_KEY_ISLANDS.length];
      this._pelicanOrbits.push({
        cx: i < 6 ? isl.x : -122,
        cz: i < 6 ? isl.z : -92 + (i - 6) * 18,
        r: 10 + (i % 4) * 4.5,
        y: 8 + (i % 3) * 3.5,
        speed: (0.28 + (i % 4) * 0.06) * (i % 2 === 0 ? 1 : -1),
        phase: i * 1.15,
        scale: 0.9 + (i % 3) * 0.22,
      });
    }
    mesh.computeBoundingSphere();
    this.worldGroup.add(mesh);
    this._pelicanMesh = mesh;
    this._trackMesh(mesh);
  }

  setQuality(tier = 'medium') {
    this._tier = tier === 'low' || tier === 'high' ? tier : 'medium';
    if (this._pelicanMesh) this._pelicanMesh.visible = this._tier !== 'low';
    if (this._emberMesh) this._emberMesh.visible = this._tier !== 'low';
  }

  update(timeSec = 0, dayFactor = 0.5, overcast = 0, wetness = 0) {
    const t = Number(timeSec) || 0;
    const duskWeight = Math.max(0, Math.min(1, (0.62 - dayFactor) / 0.42));
    const wind = sampleUnifiedWind(t, overcast, wetness, _windScratch);

    if (this._windsockPivot) {
      this._windsockPivot.rotation.y = Math.atan2(-wind.z, wind.x);
      this._windsockPivot.rotation.z = -0.35 + Math.min(0.32, wind.strength * 0.28);
    }
    if (this._radarPivot) {
      this._radarPivot.rotation.y = t * 0.95;
    }
    if (this._lanternMat) {
      this._lanternMat.emissiveIntensity = 0.35 + duskWeight * 1.65;
    }
    if (this._emberMesh && this._tier !== 'low') {
      const show = duskWeight > 0.06;
      this._emberMesh.visible = show;
      if (show) {
        for (let i = 0; i < this._emberSeeds.length; i++) {
          const s = this._emberSeeds[i];
          const life = (t * s.speed + s.phase) % 1.0;
          _tmpObj.position.set(
            s.x + Math.sin(t * 2.1 + i) * 0.24 * life + wind.x * life * 0.35,
            s.y + life * 2.2,
            s.z + Math.cos(t * 1.8 + i) * 0.24 * life + wind.z * life * 0.35,
          );
          _tmpObj.rotation.set(0, 0, 0);
          _tmpObj.scale.setScalar((1 - life) * 1.15);
          _tmpObj.updateMatrix();
          this._emberMesh.setMatrixAt(i, _tmpObj.matrix);
        }
        this._emberMesh.instanceMatrix.needsUpdate = true;
      }
    }
    if (this._pelicanMesh && this._pelicanMesh.visible) {
      for (let i = 0; i < this._pelicanOrbits.length; i++) {
        const o = this._pelicanOrbits[i];
        const a = t * o.speed + o.phase;
        const yaw = a + (o.speed >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5);
        _tmpObj.position.set(o.cx + Math.cos(a) * o.r, o.y + Math.sin(t * 1.1 + o.phase) * 1.2, o.cz + Math.sin(a) * o.r);
        _tmpObj.rotation.set(0, -yaw, o.speed >= 0 ? -0.18 : 0.18);
        _tmpObj.scale.set(o.scale, o.scale * (0.75 + Math.abs(Math.sin(t * 3.8 + o.phase)) * 0.45), o.scale);
        _tmpObj.updateMatrix();
        this._pelicanMesh.setMatrixAt(i, _tmpObj.matrix);
      }
      this._pelicanMesh.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    for (const m of this._meshes) {
      if (m && m.parent) m.parent.remove(m);
    }
    for (const g of this._geos) g?.dispose?.();
    for (const m of this._mats) m?.dispose?.();
    this._geos.length = 0;
    this._mats.length = 0;
    this._meshes.length = 0;
    this._windsockPivot = null;
    this._radarPivot = null;
    this._emberMesh = null;
    this._pelicanMesh = null;
  }
}
