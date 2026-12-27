import * as THREE from 'three';
import { clamp, lerp } from '../engine/Time.js';
import { CORAL_KEY_ISLANDS } from '../world/DistrictRegistry.js';

export function makeBoat(color = 0xf2f4f8, accentColor = 0xff4f79) {
  const group = new THREE.Group();

  const hullMat = new THREE.MeshPhysicalMaterial({
    color,
    roughness: 0.24,
    metalness: 0.15,
    clearcoat: 0.85,
    clearcoatRoughness: 0.15,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    roughness: 0.35,
    metalness: 0.25,
  });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x263240, roughness: 0.72, metalness: 0.1 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x62a8b8,
    roughness: 0.12,
    metalness: 0.1,
    transparent: true,
    opacity: 0.75,
  });

  // Main hull
  const hull = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.72, 5.4), hullMat);
  hull.position.set(0, 0.28, 0);
  hull.castShadow = true;
  group.add(hull);

  // Tapered bow
  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.18, 1.8, 4), hullMat);
  bow.rotation.x = Math.PI / 2;
  bow.rotation.y = Math.PI / 4;
  bow.scale.set(1.35, 1.0, 0.45);
  bow.position.set(0, 0.32, 3.55);
  bow.castShadow = true;
  group.add(bow);

  // Racing stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.14, 4.8), accentMat);
  stripe.position.set(0, 0.48, 0.1);
  group.add(stripe);

  // Cockpit deck & windshield
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.22, 3.1), deckMat);
  deck.position.set(0, 0.68, -0.35);
  group.add(deck);

  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.46, 0.12), glassMat);
  windshield.position.set(0, 0.98, 1.05);
  windshield.rotation.x = -0.45;
  group.add(windshield);

  // Outboard engine + wake glow
  const engine = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.68, 0.55), new THREE.MeshStandardMaterial({ color: 0x161b22, roughness: 0.4, metalness: 0.6 }));
  engine.position.set(0, 0.52, -2.85);
  group.add(engine);

  const navLight = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 8, 6),
    new THREE.MeshStandardMaterial({ color: 0x00f0ff, emissive: 0x00f0ff, emissiveIntensity: 2.0 })
  );
  navLight.position.set(0, 1.18, 1.05);
  group.add(navLight);

  // Twin & chevron racing stripe overlays (toggled by applyBoatStyle)
  const twinGroup = new THREE.Group();
  twinGroup.name = 'boat_stripe_twin';
  for (const offset of [-0.09, 0.09]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.06, 4.9), accentMat);
    s.position.set(0, 0.48 + offset, 0.1);
    twinGroup.add(s);
  }
  twinGroup.visible = false;
  group.add(twinGroup);

  const chevronGroup = new THREE.Group();
  chevronGroup.name = 'boat_stripe_chevron';
  const chLeft = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.18, 1.9), accentMat);
  chLeft.position.set(0, 0.46, 0.85);
  chLeft.rotation.x = 0.22;
  const chRight = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.12, 1.3), accentMat);
  chRight.position.set(0, 0.34, -0.7);
  chRight.rotation.x = -0.18;
  chevronGroup.add(chLeft, chRight);
  chevronGroup.visible = false;
  group.add(chevronGroup);

  // Custom transom name decal (rear face)
  const transomMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.96 });
  const transomPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.32), transomMat);
  transomPlane.name = 'boat_transom_decal';
  transomPlane.position.set(0, 0.42, -2.72);
  transomPlane.rotation.y = Math.PI;
  group.add(transomPlane);

  group.userData = {
    ...(group.userData || {}),
    hullMat,
    accentMat,
    singleStripe: stripe,
    twinStripe: twinGroup,
    chevronStripe: chevronGroup,
    transomPlane,
    boatStyle: { hullColorId: 'ivory', stripeStyleId: 'single', stripeColorId: 'rose', transomText: 'SUN RUNNER' },
  };
  updateBoatTransomDecal(transomPlane, 'SUN RUNNER', accentColor);

  return group;
}

const _transomTexCache = new Map();

function updateBoatTransomDecal(plane, text = 'SUN RUNNER', accentHex = 0xff4f79) {
  if (!plane || !plane.material || typeof document === 'undefined') return null;
  const cleanText = String(text || 'SUN RUNNER').toUpperCase().slice(0, 14) || 'SUN RUNNER';
  const cacheKey = `${cleanText}|${accentHex}`;
  if (_transomTexCache.has(cacheKey)) {
    plane.material.map = _transomTexCache.get(cacheKey);
    plane.material.needsUpdate = true;
    return plane.material.map;
  }
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 48;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.clearRect(0, 0, 256, 48);
  const accentStr = `#${Number(accentHex || 0xff4f79).toString(16).padStart(6, '0')}`;
  ctx.fillStyle = 'rgba(10, 16, 26, 0.72)';
  ctx.fillRect(4, 4, 248, 40);
  if (typeof ctx.strokeRect === 'function') {
    ctx.strokeStyle = accentStr;
    ctx.lineWidth = 2;
    ctx.strokeRect(5, 5, 246, 38);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 22px Arial';
  ctx.textAlign = 'center';
  if (typeof ctx.fillText === 'function') {
    ctx.fillText(cleanText, 128, 32);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (_transomTexCache.size > 24) {
    const firstKey = _transomTexCache.keys().next().value;
    const oldTex = _transomTexCache.get(firstKey);
    if (oldTex?.dispose) oldTex.dispose();
    _transomTexCache.delete(firstKey);
  }
  _transomTexCache.set(cacheKey, tex);
  plane.material.map = tex;
  plane.material.needsUpdate = true;
  return tex;
}

const BOAT_HULL_HEX = {
  ivory: 0xf2f4f8,
  ocean: 0x1d7ea8,
  coral: 0xf25c78,
  obsidian: 0x1a2230,
  gold: 0xd9a84e,
};

const BOAT_STRIPE_HEX = {
  rose: 0xff4f79,
  cyan: 0x00e0ff,
  gold: 0xffc857,
  emerald: 0x34d399,
};

export function applyBoatStyle(mesh, style = {}) {
  if (!mesh || !mesh.userData) return false;
  const ud = mesh.userData;
  const hullColorId = BOAT_HULL_HEX[style.hullColorId] !== undefined ? style.hullColorId : 'ivory';
  const stripeColorId = BOAT_STRIPE_HEX[style.stripeColorId] !== undefined ? style.stripeColorId : 'rose';
  const stripeStyleId = ['none', 'single', 'twin', 'chevron'].includes(style.stripeStyleId) ? style.stripeStyleId : 'single';
  const transomText = String(style.transomText || 'SUN RUNNER').toUpperCase().replace(/[^A-Z0-9 .'-]/g, '').trim().slice(0, 14) || 'SUN RUNNER';

  if (ud.hullMat?.color) ud.hullMat.color.setHex(BOAT_HULL_HEX[hullColorId]);
  if (ud.accentMat?.color) ud.accentMat.color.setHex(BOAT_STRIPE_HEX[stripeColorId]);
  if (ud.singleStripe) ud.singleStripe.visible = stripeStyleId === 'single';
  if (ud.twinStripe) ud.twinStripe.visible = stripeStyleId === 'twin';
  if (ud.chevronStripe) ud.chevronStripe.visible = stripeStyleId === 'chevron';
  if (ud.transomPlane) updateBoatTransomDecal(ud.transomPlane, transomText, BOAT_STRIPE_HEX[stripeColorId]);

  ud.boatStyle = { hullColorId, stripeStyleId, stripeColorId, transomText };
  return true;
}

export class BoatController {
  constructor(mesh, worldBuilder = null) {
    this.mesh = mesh;
    this.worldBuilder = worldBuilder;
    this.state = {
      velocity: 0,
      yaw: 0,
      steer: 0,
      maxSpeed: 32,
      active: false,
    };
    this.waterBounds = { minX: -242, maxX: -129, minZ: -124, maxZ: 124 };
  }

  update(dt, input, totalTime = 0) {
    const bob = Math.sin(totalTime * 2.1 + this.mesh.position.z * 0.2) * 0.08;
    if (!this.state.active) {
      this.state.velocity = lerp(this.state.velocity, 0, clamp(dt * 1.4, 0, 1));
      this.mesh.position.y = -0.22 + bob;
      this.mesh.rotation.z = lerp(this.mesh.rotation.z, Math.sin(totalTime * 1.3) * 0.025, clamp(dt * 3, 0, 1));
      this.mesh.rotation.x = lerp(this.mesh.rotation.x, 0, clamp(dt * 3, 0, 1));
      return;
    }

    const throttle = (input.throttleHeld() ? 1 : 0) - (input.reverseHeld() ? 0.55 : 0);
    const steerInput = input.steerInput();

    if (throttle !== 0) {
      this.state.velocity += throttle * 16.5 * dt;
    } else {
      // Water drag
      this.state.velocity = lerp(this.state.velocity, 0, clamp(dt * 0.95, 0, 1));
    }
    if (input.brakeHeld()) {
      this.state.velocity = lerp(this.state.velocity, 0, clamp(dt * 3.5, 0, 1));
    }

    this.state.velocity = clamp(this.state.velocity, -9, this.state.maxSpeed);

    const speedRatio = Math.min(1, Math.abs(this.state.velocity) / 14);
    const turnDir = this.state.velocity >= -0.2 ? 1 : -1;
    this.state.steer = lerp(this.state.steer, -steerInput * 0.85, clamp(dt * 5.0, 0, 1));
    this.state.yaw += this.state.steer * (0.65 + speedRatio * 1.35) * turnDir * dt;

    const forward = new THREE.Vector3(Math.sin(this.state.yaw), 0, Math.cos(this.state.yaw));
    const next = this.mesh.position.clone().addScaledVector(forward, this.state.velocity * dt);

    // Allow shallow entry at Marina Pier Slip & Crescent Beach Launch (-120), otherwise seawall (-129)
    const inLaunch = this.worldBuilder && this.worldBuilder.isBoatLaunchAt ? this.worldBuilder.isBoatLaunchAt(next.x, next.z) : null;
    const effectiveMaxX = inLaunch ? -120 : this.waterBounds.maxX;

    next.x = clamp(next.x, this.waterBounds.minX, effectiveMaxX);
    next.z = clamp(next.z, this.waterBounds.minZ, this.waterBounds.maxZ);
    if (next.x === effectiveMaxX || next.x === this.waterBounds.minX) {
      this.state.velocity *= 0.65;
    }

    // Gentle shore collision around Coral Keys islands
    for (const isl of CORAL_KEY_ISLANDS) {
      const rx = isl.rx + 2.0;
      const rz = isl.rz + 2.0;
      const dx = next.x - isl.x;
      const dz = next.z - isl.z;
      const d2 = (dx / rx) * (dx / rx) + (dz / rz) * (dz / rz);
      if (d2 < 1.0 && d2 > 0.0001) {
        const s = 1 / Math.sqrt(d2);
        next.x = isl.x + dx * s;
        next.z = isl.z + dz * s;
        this.state.velocity *= 0.5;
      }
    }

    this.mesh.position.x = next.x;
    this.mesh.position.z = next.z;
    this.mesh.position.y = -0.20 + bob + Math.abs(this.state.velocity) * 0.004;
    this.mesh.rotation.y = this.state.yaw;
    // Planing pitch & turn banking
    this.mesh.rotation.x = lerp(this.mesh.rotation.x, -Math.max(0, this.state.velocity) * 0.0045, clamp(dt * 4, 0, 1));
    this.mesh.rotation.z = lerp(this.mesh.rotation.z, -this.state.steer * speedRatio * 0.22, clamp(dt * 5, 0, 1));
  }
}

export function resolveBoatExitPosition(boatPos, worldBuilder = null) {
  const bx = Number(boatPos?.x) || -131;
  const bz = Number(boatPos?.z) || 0;

  // Coral Villa eastern timber boat slip (-174, 36)
  if (Math.abs(bx - (-174)) <= 13 && Math.abs(bz - 36) <= 13) {
    return { x: -175.5, y: 0.48, z: 36, zone: 'coral-villa-dock' };
  }

  // Disembark onto nearest offshore Coral Key island shoreline if nearby
  let bestIsland = null;
  let bestDist = Infinity;
  for (const isl of CORAL_KEY_ISLANDS) {
    const d = Math.hypot(bx - isl.x, bz - isl.z);
    if (d <= Math.max(isl.rx, isl.rz) + 12 && d < bestDist) {
      bestDist = d;
      bestIsland = isl;
    }
  }
  if (bestIsland) {
    const dx = bx - bestIsland.x;
    const dz = bz - bestIsland.z;
    const ang = Math.atan2(dz, dx);
    const lx = bestIsland.x + Math.cos(ang) * bestIsland.rx * 0.55;
    const lz = bestIsland.z + Math.sin(ang) * bestIsland.rz * 0.55;
    const ly = typeof worldBuilder?.groundHeightAt === 'function'
      ? Math.max(0.15, worldBuilder.groundHeightAt(lx, lz))
      : bestIsland.height * 0.6;
    return { x: lx, y: ly, z: lz, zone: bestIsland.id };
  }

  // Default mainland boardwalk promenade
  return {
    x: clamp(bx + 12, -118, -104),
    y: 0,
    z: clamp(bz, -110, 110),
    zone: 'mainland',
  };
}
