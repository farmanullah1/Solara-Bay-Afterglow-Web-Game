import * as THREE from 'three';
import { clamp, lerp } from './Time.js';

const WEATHER_STATES = ['clear', 'overcast', 'rain'];

export class WeatherSystem {
  constructor(scene, worldBuilder, renderer) {
    this.scene = scene;
    this.worldBuilder = worldBuilder;
    this.renderer = renderer;
    this.current = 'clear';
    this.target = 'clear';
    this.wetness = 0; // 0 = dry, 1 = soaked
    this.overcast = 0; // 0 = clear, 1 = storm
    this.cycleTimer = 90; // seconds before next automatic weather shift
    this.rainParticles = null;
    this.rainPositions = null;
    this.rainCount = 900;
    this._initRain();
  }

  _initRain() {
    const geo = new THREE.BufferGeometry();
    const positions = new Float32Array(this.rainCount * 3);
    for (let i = 0; i < this.rainCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 70;
      positions[i * 3 + 1] = Math.random() * 28;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 70;
    }
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xaad4ff,
      size: 0.16,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.rainParticles = new THREE.Points(geo, mat);
    this.rainParticles.frustumCulled = false;
    this.rainPositions = positions;
    this.scene.add(this.rainParticles);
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

  update(dt, focusPos) {
    this.cycleTimer -= dt;
    if (this.cycleTimer <= 0) {
      this.cycleTimer = 75 + Math.random() * 60;
      const next = WEATHER_STATES[Math.floor(Math.random() * WEATHER_STATES.length)];
      this.setWeather(next);
    }

    const targetOvercast = this.target === 'rain' ? 1.0 : this.target === 'overcast' ? 0.6 : 0.0;
    const targetWetness = this.target === 'rain' ? 1.0 : 0.0;

    this.overcast = lerp(this.overcast, targetOvercast, clamp(dt * 0.35, 0, 1));
    this.wetness = lerp(this.wetness, targetWetness, clamp(dt * (targetWetness > this.wetness ? 0.25 : 0.08), 0, 1));

    // Wet-road reflections: lower roughness & boost metalness when wet
    const roadMat = this.worldBuilder.getRoadMaterial ? this.worldBuilder.getRoadMaterial() : null;
    if (roadMat) {
      roadMat.roughness = lerp(0.68, 0.15, this.wetness);
      roadMat.metalness = lerp(0.10, 0.38, this.wetness);
    }

    // Update sky dome storminess if supported
    if (this.renderer && this.renderer.skyDome && this.renderer.skyDome.uniforms.uOvercast) {
      this.renderer.skyDome.uniforms.uOvercast.value = this.overcast;
    }

    // Update rain particles around focus position
    if (this.rainParticles && focusPos) {
      const rainOpacity = this.target === 'rain' ? 0.55 : 0;
      this.rainParticles.material.opacity = lerp(this.rainParticles.material.opacity, rainOpacity, clamp(dt * 2.5, 0, 1));
      this.rainParticles.visible = this.rainParticles.material.opacity > 0.02;

      if (this.rainParticles.visible) {
        this.rainParticles.position.set(focusPos.x, 0, focusPos.z);
        const pos = this.rainPositions;
        for (let i = 0; i < this.rainCount; i++) {
          const idx = i * 3;
          pos[idx + 1] -= 26 * dt;
          pos[idx] -= 2.2 * dt; // slight tropical wind slant
          if (pos[idx + 1] < 0) {
            pos[idx] = (Math.random() - 0.5) * 70;
            pos[idx + 1] = 24 + Math.random() * 6;
            pos[idx + 2] = (Math.random() - 0.5) * 70;
          }
        }
        this.rainParticles.geometry.attributes.position.needsUpdate = true;
      }
    }
  }

  getWeather() { return this.target; }
  getOvercast() { return this.overcast; }
  getWetness() { return this.wetness; }

  dispose() {
    if (this.rainParticles) {
      this.scene.remove(this.rainParticles);
      this.rainParticles.geometry.dispose();
      this.rainParticles.material.dispose();
      this.rainParticles = null;
    }
  }
}
