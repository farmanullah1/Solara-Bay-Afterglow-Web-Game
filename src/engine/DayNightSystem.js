import * as THREE from 'three';
import { clamp } from './Time.js';

const COLOR_SCRATCH_A = new THREE.Color();
const COLOR_SCRATCH_B = new THREE.Color();
const COLOR_SCRATCH_C = new THREE.Color();
const VEC_SCRATCH_SUN = new THREE.Vector3();
const VEC_SCRATCH_FWD = new THREE.Vector3();

// Time-of-day keyframe palette (hours 0..24)
const KEYFRAMES = [
  { h: 0,  horizon: 0x161b33, mid: 0x0d142b, zenith: 0x050916, sun: 0x6b88c9, sunInt: 0.25, moonInt: 0.72, hemiSky: 0x3b4d78, hemiGnd: 0x101824, hemiInt: 0.62, exp: 1.18 },
  { h: 5,  horizon: 0x392b4f, mid: 0x1e2040, zenith: 0x091024, sun: 0xff8d6e, sunInt: 0.45, moonInt: 0.42, hemiSky: 0x5c4f7a, hemiGnd: 0x161d2b, hemiInt: 0.78, exp: 1.15 },
  { h: 7,  horizon: 0xff9f7a, mid: 0x9b6b8d, zenith: 0x264882, sun: 0xffb384, sunInt: 2.10, moonInt: 0.08, hemiSky: 0xffcdb2, hemiGnd: 0x253244, hemiInt: 1.25, exp: 1.12 },
  { h: 12, horizon: 0x9cd2ec, mid: 0x599ad4, zenith: 0x1d5aa8, sun: 0xfff3de, sunInt: 3.35, moonInt: 0.00, hemiSky: 0xcbe8ff, hemiGnd: 0x384654, hemiInt: 1.65, exp: 1.06 },
  { h: 17, horizon: 0xf9a97c, mid: 0x775c9d, zenith: 0x1a3873, sun: 0xffbf86, sunInt: 3.05, moonInt: 0.02, hemiSky: 0xffd2b3, hemiGnd: 0x1e3044, hemiInt: 1.48, exp: 1.12 },
  { h: 19.7, horizon: 0xf78c72, mid: 0x6b3d80, zenith: 0x10234d, sun: 0xff9b68, sunInt: 2.15, moonInt: 0.22, hemiSky: 0xffc0a1, hemiGnd: 0x17283d, hemiInt: 1.15, exp: 1.13 },
  { h: 21.5, horizon: 0x241c44, mid: 0x14193a, zenith: 0x060d20, sun: 0x8d63a8, sunInt: 0.42, moonInt: 0.68, hemiSky: 0x42568a, hemiGnd: 0x0f1a2b, hemiInt: 0.72, exp: 1.18 },
  { h: 24, horizon: 0x161b33, mid: 0x0d142b, zenith: 0x050916, sun: 0x6b88c9, sunInt: 0.25, moonInt: 0.72, hemiSky: 0x3b4d78, hemiGnd: 0x101824, hemiInt: 0.62, exp: 1.18 },
];

const DISTRICT_FOG_TUNING = {
  'MARINA CRESCENT': 0.0029,
  'OCEAN MIRAGE STRIP': 0.0029,
  'OLD LANTERN': 0.0031,
  'HAVANA QUARTER': 0.0031,
  'GLASSLINE': 0.0025,
  'MIRAGE DOWNTOWN': 0.0025,
  'PALMETTO HEIGHTS': 0.0026,
  'ESTATE HEIGHTS': 0.0026,
  "SALAZAR'S MANSION": 0.0027,
  'BREAKWATER WORKS': 0.0034,
  'BREAKWATER DOCKS': 0.0034,
  'SUNFIELD': 0.0024,
  'GATOR MIST & AIRSTRIP': 0.0028,
  'GATOR MIST BAYOU': 0.0068,
  'CORAL KEYS': 0.0028,
  'CORAL CAYS': 0.0028,
  default: 0.0027,
};

export const VISUAL_MOOD_IDS = Object.freeze(['postcard', 'neon', 'crisp']);

export const VISUAL_MOODS = Object.freeze({
  postcard: {
    id: 'postcard',
    label: 'Coastal Postcard',
    horizonTint: 0xffb899,
    horizonMix: 0.14,
    fogMult: 1.0,
    exposureOffset: 0.03,
    neonMult: 1.05,
    bloomMult: 1.0,
    cloudCoverage: 0.5,
    godRayIntensity: 0.48,
    lampConeOpacity: 0.14,
    cinemaGrade: {
      shadowTint: 0x14253b,
      highlightTint: 0xffd1a1,
      gradeStrength: 0.42,
      contrast: 1.07,
      saturation: 1.12,
      vignette: 0.24,
      flareIntensity: 0.55,
    },
  },
  neon: {
    id: 'neon',
    label: 'Miami Neon',
    horizonTint: 0x4b2b7a,
    horizonMix: 0.24,
    fogMult: 1.16,
    exposureOffset: 0.06,
    neonMult: 1.38,
    bloomMult: 1.3,
    cloudCoverage: 0.42,
    godRayIntensity: 0.34,
    lampConeOpacity: 0.22,
    cinemaGrade: {
      shadowTint: 0x13163b,
      highlightTint: 0xff98d4,
      gradeStrength: 0.46,
      contrast: 1.12,
      saturation: 1.18,
      vignette: 0.3,
      flareIntensity: 0.4,
    },
  },
  crisp: {
    id: 'crisp',
    label: 'Balanced Crisp',
    horizonTint: 0xb7d9f2,
    horizonMix: 0.1,
    fogMult: 0.86,
    exposureOffset: -0.02,
    neonMult: 0.88,
    bloomMult: 0.82,
    cloudCoverage: 0.36,
    godRayIntensity: 0.26,
    lampConeOpacity: 0.1,
    cinemaGrade: {
      shadowTint: 0x1f3045,
      highlightTint: 0xfff4e6,
      gradeStrength: 0.18,
      contrast: 1.04,
      saturation: 1.04,
      vignette: 0.14,
      flareIntensity: 0.32,
    },
  },
});

/**
 * Unified atmosphere state controller driving sun/moon orbits, skybox gradients,
 * star field intensity, directional/CSM lights, horizon-matched FogExp2,
 * tone-mapping exposure, visual moods, and quantized PMREM environment map updates.
 */
export class DayNightSystem {
  constructor() {
    this.hour = 19.7;
    this.dayFactor = 0.5;
    this.overcast = 0;
    this.wetness = 0;

    this.sunDir = new THREE.Vector3(-0.7, 0.35, 0.45).normalize();
    this.moonDir = new THREE.Vector3(0.7, -0.35, -0.45).normalize();
    this.sunColor = new THREE.Color(0xffc59b);
    this.moonColor = new THREE.Color(0x9bbcff);
    this.sunIntensity = 2.6;
    this.moonIntensity = 0.25;

    this.hemiSkyColor = new THREE.Color(0xffd9c0);
    this.hemiGroundColor = new THREE.Color(0x233247);
    this.hemiIntensity = 1.4;

    this.skyHorizon = new THREE.Color(0xf5a789);
    this.skyMid = new THREE.Color(0x734785);
    this.skyZenith = new THREE.Color(0x142957);
    this.fogColor = new THREE.Color(0xf5a789);
    this.fogDensity = 0.0027;
    this.starIntensity = 0.2;
    this.exposure = 1.12;
    this.neonIntensity = 1.6;
    this.windowEmissiveIntensity = 0.7;
    this.neonScale = 1.0;
    this.visualMood = 'postcard';

    // Quantized PMREM update tracking (never rebuilds every frame)
    this._lastPmremDay = -999;
    this._lastPmremOvercast = -999;
    this._lastPmremUpdateTime = -999;
    this._pmremCooldown = 3.5; // seconds minimum between PMREM regenerations
  }

  setVisualMood(moodId) {
    this.visualMood = VISUAL_MOOD_IDS.includes(moodId) ? moodId : 'postcard';
    // Force a fresh PMREM refresh on the next frame
    this._lastPmremDay = -999;
    return this.visualMood;
  }

  getVisualMood() {
    return this.visualMood;
  }

  getVisualMoodConfig() {
    return VISUAL_MOODS[this.visualMood] || VISUAL_MOODS.postcard;
  }

  _sampleKeyframes(hour) {
    const h = ((hour % 24) + 24) % 24;
    let k0 = KEYFRAMES[0];
    let k1 = KEYFRAMES[KEYFRAMES.length - 1];
    for (let i = 0; i < KEYFRAMES.length - 1; i++) {
      if (h >= KEYFRAMES[i].h && h <= KEYFRAMES[i + 1].h) {
        k0 = KEYFRAMES[i];
        k1 = KEYFRAMES[i + 1];
        break;
      }
    }
    const span = Math.max(0.0001, k1.h - k0.h);
    const t = clamp((h - k0.h) / span, 0, 1);
    const s = t * t * (3 - 2 * t);
    return { k0, k1, s };
  }

  _lerpHex(target, hexA, hexB, t) {
    COLOR_SCRATCH_A.setHex(hexA);
    COLOR_SCRATCH_B.setHex(hexB);
    target.copy(COLOR_SCRATCH_A).lerp(COLOR_SCRATCH_B, t);
  }

  setNeonScale(scale = 1.0) {
    this.neonScale = clamp(scale, 0, 1.5);
  }

  /**
   * Advance and compute all coherent atmospheric parameters for this frame.
   */
  update({ gameSeconds, totalTime, overcast = 0, wetness = 0, lightningFlash = 0, district = 'default', rendererWrapper = null, waterUniforms = null, worldBuilder = null }) {
    this.hour = ((gameSeconds / 3600) % 24 + 24) % 24;
    this.overcast = clamp(overcast, 0, 1);
    this.wetness = clamp(wetness, 0, 1);
    const flash = clamp(Number(lightningFlash) || 0, 0, 1);

    // Sun angle: rises at 06:00 (0 rad), peaks at 12:00 (+PI/2), sets at 18:00 (PI)
    const theta = ((this.hour - 6) / 24) * Math.PI * 2;
    const sunElev = Math.sin(theta);
    const sunAzim = Math.cos(theta);
    this.sunDir.set(sunAzim * 0.85, sunElev, 0.36).normalize();
    this.moonDir.copy(this.sunDir).negate();

    // Smooth day factor [0=midnight .. 1=noon]
    this.dayFactor = clamp((sunElev + 0.18) / 1.18, 0, 1);

    const { k0, k1, s } = this._sampleKeyframes(this.hour);
    this._lerpHex(this.skyHorizon, k0.horizon, k1.horizon, s);
    this._lerpHex(this.skyMid, k0.mid, k1.mid, s);
    this._lerpHex(this.skyZenith, k0.zenith, k1.zenith, s);
    this._lerpHex(this.sunColor, k0.sun, k1.sun, s);
    this._lerpHex(this.hemiSkyColor, k0.hemiSky, k1.hemiSky, s);
    this._lerpHex(this.hemiGroundColor, k0.hemiGnd, k1.hemiGnd, s);

    const rawSunInt = k0.sunInt + (k1.sunInt - k0.sunInt) * s;
    const rawMoonInt = k0.moonInt + (k1.moonInt - k0.moonInt) * s;
    const rawHemiInt = k0.hemiInt + (k1.hemiInt - k0.hemiInt) * s;
    const rawExp = k0.exp + (k1.exp - k0.exp) * s;

    // Apply overcast attenuation coherently across sky, sun, fog, and hemi (zero GC allocations)
    const stormHorizon = COLOR_SCRATCH_A.setHex(0x283140).lerp(COLOR_SCRATCH_B.setHex(0x637185), this.dayFactor);
    this.skyHorizon.lerp(stormHorizon, this.overcast * 0.72);
    COLOR_SCRATCH_C.copy(stormHorizon).multiplyScalar(0.75);
    this.skyMid.lerp(COLOR_SCRATCH_C, this.overcast * 0.76);
    COLOR_SCRATCH_C.copy(stormHorizon).multiplyScalar(0.55);
    this.skyZenith.lerp(COLOR_SCRATCH_C, this.overcast * 0.8);

    const moodCfg = this.getVisualMoodConfig();
    COLOR_SCRATCH_A.setHex(moodCfg.horizonTint);
    this.skyHorizon.lerp(COLOR_SCRATCH_A, moodCfg.horizonMix * (1 - this.overcast * 0.45));

    // Match fog color strictly to skybox horizon color for seamless blending
    this.fogColor.copy(this.skyHorizon);
    if (district === 'GATOR MIST BAYOU') {
      COLOR_SCRATCH_A.setHex(0x284d42).lerp(COLOR_SCRATCH_B.setHex(0x6c8c78), this.dayFactor);
      this.fogColor.lerp(COLOR_SCRATCH_A, 0.52);
    }

    const baseDistrictDensity = DISTRICT_FOG_TUNING[district] ?? DISTRICT_FOG_TUNING.default;
    const nightMist = (1 - this.dayFactor) * 0.00035;
    this.fogDensity = (baseDistrictDensity + nightMist + this.overcast * 0.0024) * moodCfg.fogMult;

    this.sunIntensity = rawSunInt * (1 - this.overcast * 0.65);
    this.moonIntensity = rawMoonInt * (1 - this.overcast * 0.7);
    this.hemiIntensity = rawHemiInt * (1 - this.overcast * 0.25) + flash * 1.15;
    this.starIntensity = clamp((0.48 - this.dayFactor) / 0.42, 0, 1);
    this.exposure = clamp(rawExp + moodCfg.exposureOffset - this.overcast * 0.04 + flash * 0.22, 0.85, 1.55);

    // Coherent neon signage & building window curve from the same day/night state
    const nightWeight = clamp(1.0 - this.dayFactor * 0.9, 0.2, 1.0);
    const duskBoost = clamp(1.0 - Math.abs(this.dayFactor - 0.35) * 2.1, 0, 0.45);
    this.neonIntensity = (0.65 + nightWeight * 1.45 + duskBoost) * clamp(this.neonScale * moodCfg.neonMult, 0, 1.9);
    this.windowEmissiveIntensity = (0.18 + nightWeight * 0.72) * clamp(this.neonScale * moodCfg.neonMult, 0.2, 1.5);

    if (worldBuilder && worldBuilder.updateTimeOfDayMaterials) {
      worldBuilder.updateTimeOfDayMaterials(this.neonIntensity, this.windowEmissiveIntensity);
    }
    if (worldBuilder && worldBuilder.updateAtmosphereVisuals) {
      worldBuilder.updateAtmosphereVisuals(totalTime, this.dayFactor, this.wetness, this.overcast, moodCfg);
    }
    const cineDetails = worldBuilder?.getCinematicPassDetails?.();
    if (cineDetails) {
      if (cineDetails._skylineMat) cineDetails._skylineMat.color.copy(this.fogColor).multiplyScalar(0.62);
      if (cineDetails._oceanSkirtMat) cineDetails._oceanSkirtMat.color.copy(this.fogColor).multiplyScalar(0.45);
      for (let i = 0; i < cineDetails._fogMats.length; i++) {
        cineDetails._fogMats[i].mat.uniforms.uSunColor.value.copy(this.sunColor);
      }
    }

    if (rendererWrapper) {
      const { scene, renderer, hemi, sun, moon, skyDome, csm, camera, postProcessor } = rendererWrapper;
      if (scene) {
        if (scene.background && scene.background.isColor) {
          scene.background.copy(this.skyHorizon);
        }
        if (scene.fog) {
          scene.fog.color.copy(this.fogColor);
          scene.fog.density = this.fogDensity;
        }
        scene.environmentIntensity = 0.72 + this.dayFactor * 0.22 - this.overcast * 0.12;
      }
      if (renderer) {
        renderer.toneMappingExposure = this.exposure;
      }
      if (hemi) {
        hemi.color.copy(this.hemiSkyColor);
        if (flash > 0.01) {
          COLOR_SCRATCH_A.setHex(0xcfe6ff);
          hemi.color.lerp(COLOR_SCRATCH_A, flash * 0.7);
        }
        hemi.groundColor.copy(this.hemiGroundColor);
        hemi.intensity = this.hemiIntensity;
      }
      if (postProcessor) {
        if (postProcessor.setCinemaGrade && moodCfg.cinemaGrade) {
          postProcessor.setCinemaGrade(moodCfg.cinemaGrade);
        }
        if (postProcessor.setLightningFlash) {
          postProcessor.setLightningFlash(flash);
        }
        if (postProcessor.setSunFlare && camera && typeof camera.getWorldDirection === 'function') {
          camera.getWorldDirection(VEC_SCRATCH_FWD);
          const facingSun = VEC_SCRATCH_FWD.dot(this.sunDir);
          const aboveHorizon = clamp((this.sunDir.y + 0.05) / 0.28, 0, 1);
          const clearWeather = 1.0 - this.overcast * 0.85;
          let sx = 0.5;
          let sy = 0.65;
          let vis = 0;
          if (facingSun > 0.12 && aboveHorizon > 0.01 && clearWeather > 0.05) {
            VEC_SCRATCH_SUN.copy(camera.position).addScaledVector(this.sunDir, 220);
            VEC_SCRATCH_SUN.project(camera);
            sx = VEC_SCRATCH_SUN.x * 0.5 + 0.5;
            sy = VEC_SCRATCH_SUN.y * 0.5 + 0.5;
            const inFrame = clamp(1.2 - Math.max(Math.abs(VEC_SCRATCH_SUN.x), Math.abs(VEC_SCRATCH_SUN.y)), 0, 1);
            const goldenBoost = 1.0 + clamp(1.0 - Math.abs(this.sunDir.y - 0.22) * 3.0, 0, 0.55);
            vis = clamp(facingSun * aboveHorizon * clearWeather * inFrame * goldenBoost, 0, 1);
          }
          postProcessor.setSunFlare({ x: sx, y: sy, visibility: vis, color: this.sunColor });
        }
      }

      // Active shadow-casting directional light follows sun by day, moon by night
      const useMoonAsKey = this.sunDir.y < 0.06 && this.moonIntensity > this.sunIntensity * 0.4;
      const activeDir = useMoonAsKey ? this.moonDir : this.sunDir;
      const activeColor = useMoonAsKey ? this.moonColor : this.sunColor;
      const activeInt = useMoonAsKey ? Math.max(0.55, this.moonIntensity * 1.15) : Math.max(0.35, this.sunIntensity);

      if (sun) {
        sun.position.copy(activeDir).multiplyScalar(140);
        sun.position.y = Math.max(24, sun.position.y);
        sun.color.copy(activeColor);
        sun.intensity = csm ? 0 : activeInt; // CSM drives directional illumination when active
      }
      if (moon) {
        moon.position.copy(this.moonDir).multiplyScalar(130);
        moon.intensity = useMoonAsKey ? 0 : this.moonIntensity * 0.35;
      }
      if (csm) {
        csm.lightDirection.copy(activeDir).negate();
        if (csm.lightDirection.y > -0.18) {
          csm.lightDirection.y = -0.18;
          csm.lightDirection.normalize();
        }
        for (const light of csm.lights) {
          light.color.copy(activeColor);
          light.intensity = activeInt / Math.max(1, csm.lights.length * 0.52);
        }
      }

      if (skyDome && skyDome.uniforms) {
        const su = skyDome.uniforms;
        su.uDay.value = this.dayFactor;
        su.uTime.value = totalTime;
        su.uOvercast.value = this.overcast;
        su.uSunDir.value.copy(this.sunDir);
        su.uMoonDir.value.copy(this.moonDir);
        su.uHorizonColor.value.copy(this.skyHorizon);
        su.uMidColor.value.copy(this.skyMid);
        su.uZenithColor.value.copy(this.skyZenith);
        su.uSunColor.value.copy(this.sunColor);
        su.uMoonColor.value.copy(this.moonColor);
        su.uStarIntensity.value = this.starIntensity;
        if (su.uCloudCoverage) su.uCloudCoverage.value = moodCfg.cloudCoverage;
        if (su.uGodRayIntensity) su.uGodRayIntensity.value = moodCfg.godRayIntensity;
      }

      // Quantized PMREM update ONLY when time-of-day or weather shifts significantly
      const dayDelta = Math.abs(this.dayFactor - this._lastPmremDay);
      const overcastDelta = Math.abs(this.overcast - this._lastPmremOvercast);
      const sinceLast = totalTime - this._lastPmremUpdateTime;
      if ((dayDelta >= 0.08 || overcastDelta >= 0.15) && (this._lastPmremUpdateTime < 0 || sinceLast >= this._pmremCooldown)) {
        if (rendererWrapper.updateEnvironmentMap) {
          rendererWrapper.updateEnvironmentMap({
            skyHorizon: this.skyHorizon,
            skyMid: this.skyMid,
            skyZenith: this.skyZenith,
            sunDir: this.sunDir,
            sunColor: this.sunColor,
            dayFactor: this.dayFactor,
            overcast: this.overcast,
          });
          this._lastPmremDay = this.dayFactor;
          this._lastPmremOvercast = this.overcast;
          this._lastPmremUpdateTime = totalTime;
        }
      }
    }

    if (waterUniforms) {
      waterUniforms.uTime.value = totalTime;
      waterUniforms.uDay.value = this.dayFactor;
      waterUniforms.uSunDir.value.copy(this.sunDir.y > 0.05 ? this.sunDir : this.moonDir);
      if (waterUniforms.uHorizonColor) waterUniforms.uHorizonColor.value.copy(this.skyHorizon);
      if (waterUniforms.uSunColor) waterUniforms.uSunColor.value.copy(this.sunDir.y > 0.05 ? this.sunColor : this.moonColor);
      if (waterUniforms.uFogColor) waterUniforms.uFogColor.value.copy(this.fogColor);
      if (waterUniforms.uFogDensity) waterUniforms.uFogDensity.value = this.fogDensity;
    }
  }
}
