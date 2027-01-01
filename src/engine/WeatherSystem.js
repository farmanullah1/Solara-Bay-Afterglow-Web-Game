import * as THREE from 'three';
import { clamp, lerp } from './Time.js';
import { audio } from '../audio/AudioSystem.js';

const WEATHER_STATES = ['clear', 'overcast', 'rain'];
const ZERO_MATRIX = new THREE.Matrix4().makeScale(0, 0, 0);
const _rippleObj = new THREE.Object3D();
const _rippleColor = new THREE.Color();

/**
 * Weather system managing day/night transitions, slanted rain streaks,
 * pooled wet-road puddle ripple rings, and distant storm lightning flashes.
 */
export class WeatherSystem {
  constructor(scene, worldBuilder, renderer) {
    this.scene = scene;
    this.worldBuilder = worldBuilder;
    this.renderer = renderer;
    this.current = 'clear';
    this.target = 'clear';
    this.wetness = 0;
    this.overcast = 0;
    this.tractionModifier = { lateral: 1.0, longitudinal: 1.0 };
    this.cycleTimer = 90;

    this.qualityTier = 'medium';
    this.rainCount = 900;
    this.activeRainCount = 560;
    this.rainParticles = null;
    this.rainPositions = null;

    this.rippleCount = 48;
    this.activeRippleCount = 32;
    this.rippleMesh = null;
    this._ripples = [];

    this.lightningFlash = 0;
    this._lightningAge = -1;
    this._lightningCooldown = 7 + Math.random() * 9;
    this._budgetScale = 1.0;

    this._initRain();
    this._initPuddleRipples();
  }

  setBudgetScale(scale = 1.0) {
    const next = Math.max(0.45, Math.min(1.0, Number(scale) || 1.0));
    this._budgetScale = next;
    const isUltra = this.qualityTier === 'ultra';
    const baseRain = this.qualityTier === 'low' ? 320 : ((this.qualityTier === 'high' || isUltra) ? 900 : 560);
    this.activeRainCount = Math.max(120, Math.round(baseRain * next));
    if (this.rainParticles?.geometry) {
      this.rainParticles.geometry.setDrawRange(0, this.activeRainCount * 2);
    }
    const baseRipples = this.qualityTier === 'low' ? 16 : ((this.qualityTier === 'high' || isUltra) ? 48 : 32);
    this.activeRippleCount = Math.max(8, Math.round(baseRipples * next));
    return this.activeRainCount;
  }

  _initRain() {
    const geo = new THREE.BufferGeometry();
    // 2 vertices per wind-slanted rain streak segment
    const positions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const rx = (Math.random() - 0.5) * 72;
      const ry = Math.random() * 28;
      const rz = (Math.random() - 0.5) * 72;
      const idx = i * 6;
      positions[idx] = rx;
      positions[idx + 1] = ry;
      positions[idx + 2] = rz;
      positions[idx + 3] = rx + 0.14;
      positions[idx + 4] = ry + 1.45;
      positions[idx + 5] = rz + 0.08;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setDrawRange(0, this.activeRainCount * 2);
    const mat = new THREE.LineBasicMaterial({
      color: 0xbce0ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rainParticles = new THREE.LineSegments(geo, mat);
    this.rainParticles.frustumCulled = false;
    this.rainParticles.visible = false;
    this.rainPositions = positions;
    if (this.scene) this.scene.add(this.rainParticles);
  }

  _initPuddleRipples() {
    const geo = new THREE.RingGeometry(0.68, 0.96, 18);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0xd4ecff,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.rippleMesh = new THREE.InstancedMesh(geo, mat, this.rippleCount);
    this.rippleMesh.frustumCulled = false;
    this.rippleMesh.visible = false;
    this.rippleMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    const baseCol = new THREE.Color(0xd4ecff);
    for (let i = 0; i < this.rippleCount; i++) {
      this._ripples.push({
        age: Math.random() * 0.9,
        maxAge: 0.65 + Math.random() * 0.35,
        x: (Math.random() - 0.5) * 44,
        z: (Math.random() - 0.5) * 44,
        maxScale: 0.45 + Math.random() * 0.55,
      });
      this.rippleMesh.setMatrixAt(i, ZERO_MATRIX);
      this.rippleMesh.setColorAt(i, baseCol);
    }
    this.rippleMesh.instanceMatrix.needsUpdate = true;
    if (this.rippleMesh.instanceColor) this.rippleMesh.instanceColor.needsUpdate = true;
    if (this.rippleMesh.computeBoundingSphere) this.rippleMesh.computeBoundingSphere();
    if (this.scene) this.scene.add(this.rippleMesh);
  }

  setQuality(tier = 'medium') {
    const t = tier === 'low' || tier === 'high' || tier === 'ultra' ? tier : 'medium';
    this.qualityTier = t;
    if (t === 'low') {
      this.activeRainCount = 220;
      this.activeRippleCount = 0;
    } else if (t === 'high' || t === 'ultra') {
      this.activeRainCount = this.rainCount;
      this.activeRippleCount = this.rippleCount;
    } else {
      this.activeRainCount = 560;
      this.activeRippleCount = 32;
    }
    if (this.rainParticles?.geometry?.setDrawRange) {
      this.rainParticles.geometry.setDrawRange(0, this.activeRainCount * 2);
    }
    if (this.rippleMesh && this.activeRippleCount === 0) {
      this.rippleMesh.visible = false;
    }
  }

  setWeather(state) {
    if (!WEATHER_STATES.includes(state)) return;
    this.target = state;
    this.current = state;
  }

  cycleWeather() {
    const idx = WEATHER_STATES.indexOf(this.target);
    const next = WEATHER_STATES[(idx + 1) % WEATHER_STATES.length];
    this.setWeather(next);
    this.cycleTimer = 90;
    return next;
  }

  triggerLightning({ playSound = true } = {}) {
    this._lightningAge = 0;
    this._lightningCooldown = 8 + Math.random() * 14;
    if (playSound && typeof audio?.playThunder === 'function') {
      audio.playThunder();
    }
  }

  getLightningFlash() {
    const reducedMotion = typeof document !== 'undefined' && document.body?.classList?.contains?.('reduced-motion');
    return reducedMotion ? this.lightningFlash * 0.35 : this.lightningFlash;
  }

  update(dt, focusPos) {
    const safeDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
    this.cycleTimer -= safeDt;
    if (this.cycleTimer <= 0) {
      this.cycleTimer = 75 + Math.random() * 60;
      const next = WEATHER_STATES[Math.floor(Math.random() * WEATHER_STATES.length)];
      this.setWeather(next);
    }

    const targetOvercast = this.target === 'rain' ? 1.0 : this.target === 'overcast' ? 0.6 : 0.0;
    const targetWetness = this.target === 'rain' ? 1.0 : 0.0;

    this.overcast = lerp(this.overcast, targetOvercast, clamp(safeDt * 0.35, 0, 1));
    this.wetness = lerp(this.wetness, targetWetness, clamp(safeDt * (targetWetness > this.wetness ? 0.25 : 0.08), 0, 1));

    // Traction modifier: rain reduces grip, overcast/fog slight reduction, clear = 1.0 (zero per-frame alloc)
    const isRain = this.target === 'rain' || this.wetness > 0.3;
    const isOvercast = this.target === 'overcast';
    const isFog = this.target === 'fog';
    if (isRain) {
      this.tractionModifier.lateral = 0.62;
      this.tractionModifier.longitudinal = 0.85;
    } else if (isOvercast) {
      this.tractionModifier.lateral = 0.9;
      this.tractionModifier.longitudinal = 0.97;
    } else if (isFog) {
      this.tractionModifier.lateral = 0.95;
      this.tractionModifier.longitudinal = 0.98;
    } else {
      this.tractionModifier.lateral = 1.0;
      this.tractionModifier.longitudinal = 1.0;
    }

    // Wet-road reflections: lower roughness & boost clearcoat puddle film when wet
    const roadMat = this.worldBuilder?.getRoadMaterial ? this.worldBuilder.getRoadMaterial() : null;
    if (roadMat) {
      roadMat.roughness = lerp(0.68, 0.15, this.wetness);
      roadMat.metalness = lerp(0.10, 0.36, this.wetness);
      if ('clearcoat' in roadMat) {
        roadMat.clearcoat = lerp(0.0, 0.84, this.wetness);
        roadMat.clearcoatRoughness = lerp(0.42, 0.08, this.wetness);
      }
    }

    // Distant storm lightning double-pulse envelope
    if (this.target === 'rain' && this.overcast > 0.6) {
      this._lightningCooldown -= safeDt;
      if (this._lightningCooldown <= 0 && this._lightningAge < 0) {
        this.triggerLightning({ playSound: true });
      }
    }
    if (this._lightningAge >= 0) {
      this._lightningAge += safeDt;
      const a = this._lightningAge;
      if (a < 0.09) {
        this.lightningFlash = a / 0.09;
      } else if (a < 0.2) {
        this.lightningFlash = lerp(1.0, 0.18, (a - 0.09) / 0.11);
      } else if (a < 0.3) {
        this.lightningFlash = lerp(0.18, 0.82, (a - 0.2) / 0.1);
      } else if (a < 0.95) {
        this.lightningFlash = Math.max(0, 0.82 * (1 - (a - 0.3) / 0.65));
      } else {
        this.lightningFlash = 0;
        this._lightningAge = -1;
      }
    } else {
      this.lightningFlash = 0;
    }

    // Update slanted rain streak segments around focus position
    if (this.rainParticles && focusPos) {
      const rainOpacity = this.target === 'rain' ? 0.52 : 0;
      this.rainParticles.material.opacity = lerp(this.rainParticles.material.opacity, rainOpacity, clamp(safeDt * 2.5, 0, 1));
      this.rainParticles.visible = this.rainParticles.material.opacity > 0.02;

      if (this.rainParticles.visible) {
        this.rainParticles.position.set(focusPos.x, 0, focusPos.z);
        const pos = this.rainPositions;
        const n = this.activeRainCount;
        for (let i = 0; i < n; i++) {
          const idx = i * 6;
          pos[idx + 1] -= 31 * safeDt;
          pos[idx] -= 3.0 * safeDt; // tropical wind slant
          pos[idx + 2] -= 1.4 * safeDt;
          if (pos[idx + 1] < 0) {
            pos[idx] = (Math.random() - 0.5) * 72;
            pos[idx + 1] = 24 + Math.random() * 6;
            pos[idx + 2] = (Math.random() - 0.5) * 72;
          }
          pos[idx + 3] = pos[idx] + 0.16;
          pos[idx + 4] = pos[idx + 1] + 1.55;
          pos[idx + 5] = pos[idx + 2] + 0.08;
        }
        this.rainParticles.geometry.attributes.position.needsUpdate = true;
      }
    }

    // Update pooled concentric puddle ripple rings on wet ground near player
    if (this.rippleMesh && focusPos) {
      const showRipples = this.activeRippleCount > 0 && this.wetness > 0.25 && this.target === 'rain';
      this.rippleMesh.visible = showRipples;
      if (showRipples) {
        const wetStrength = clamp((this.wetness - 0.25) / 0.75, 0, 1);
        for (let i = 0; i < this.rippleCount; i++) {
          if (i >= this.activeRippleCount) {
            this.rippleMesh.setMatrixAt(i, ZERO_MATRIX);
            continue;
          }
          const r = this._ripples[i];
          r.age += safeDt;
          if (r.age >= r.maxAge) {
            r.age = 0;
            r.maxAge = 0.62 + Math.random() * 0.36;
            r.x = focusPos.x + (Math.random() - 0.5) * 44;
            r.z = focusPos.z + (Math.random() - 0.5) * 44;
            r.maxScale = 0.42 + Math.random() * 0.58;
          }
          const groundY = (this.worldBuilder && typeof this.worldBuilder.groundHeightAt === 'function')
            ? this.worldBuilder.groundHeightAt(r.x, r.z)
            : 0;
          const p = r.age / r.maxAge;
          const s = Math.max(0.05, r.maxScale * p);
          _rippleObj.position.set(r.x, groundY + 0.04, r.z);
          _rippleObj.scale.set(s, 1, s);
          _rippleObj.updateMatrix();
          this.rippleMesh.setMatrixAt(i, _rippleObj.matrix);
          if (this.rippleMesh.instanceColor) {
            const fade = Math.max(0, (1 - p) * wetStrength);
            _rippleColor.setRGB(0.83 * fade, 0.93 * fade, 1.0 * fade);
            this.rippleMesh.setColorAt(i, _rippleColor);
          }
        }
        this.rippleMesh.instanceMatrix.needsUpdate = true;
        if (this.rippleMesh.instanceColor) this.rippleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  getWeather() { return this.target; }
  getOvercast() { return this.overcast; }
  getWetness() { return this.wetness; }

  dispose() {
    if (this.rainParticles) {
      if (this.scene) this.scene.remove(this.rainParticles);
      this.rainParticles.geometry.dispose();
      this.rainParticles.material.dispose();
      this.rainParticles = null;
    }
    if (this.rippleMesh) {
      if (this.scene) this.scene.remove(this.rippleMesh);
      this.rippleMesh.geometry.dispose();
      this.rippleMesh.material.dispose();
      this.rippleMesh = null;
    }
  }
}
