import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { SSRPass } from 'three/examples/jsm/postprocessing/SSRPass.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { BokehPass } from 'three/examples/jsm/postprocessing/BokehPass.js';
import { AfterimagePass } from 'three/examples/jsm/postprocessing/AfterimagePass.js';
import { SMAAPass } from 'three/examples/jsm/postprocessing/SMAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { FilmPass } from 'three/examples/jsm/postprocessing/FilmPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

const ChromaticAberrationShader = {
  name: 'ChromaticAberrationShader',
  uniforms: {
    tDiffuse: { value: null },
    amount: { value: 0.0012 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float amount;
    varying vec2 vUv;
    void main() {
      vec2 dir = vUv - 0.5;
      float dist = dot(dir, dir);
      vec2 offset = dir * amount * dist * 2.0;
      float r = texture2D(tDiffuse, vUv - offset).r;
      vec4 center = texture2D(tDiffuse, vUv);
      float b = texture2D(tDiffuse, vUv + offset).b;
      gl_FragColor = vec4(r, center.g, b, center.a);
    }
  `,
};

export const KodakGradeShader = {
  name: 'KodakGradeShader',
  uniforms: {
    tDiffuse: { value: null },
    uShadowTint: { value: new THREE.Color(0x11243a) },
    uHighlightTint: { value: new THREE.Color(0xffc994) },
    uGradeStrength: { value: 0.44 },
    uContrast: { value: 1.06 },
    uSaturation: { value: 1.11 },
    uVignette: { value: 0.22 },
    uSunScreenPos: { value: new THREE.Vector2(0.5, 0.65) },
    uSunVisibility: { value: 0.0 },
    uFlareIntensity: { value: 0.52 },
    uSunColor: { value: new THREE.Color(0xffbe86) },
    uLightningFlash: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform vec3 uShadowTint;
    uniform vec3 uHighlightTint;
    uniform float uGradeStrength;
    uniform float uContrast;
    uniform float uSaturation;
    uniform float uVignette;
    uniform vec2 uSunScreenPos;
    uniform float uSunVisibility;
    uniform float uFlareIntensity;
    uniform vec3 uSunColor;
    uniform float uLightningFlash;
    varying vec2 vUv;

    void main() {
      vec4 texel = texture2D(tDiffuse, vUv);
      vec3 col = texel.rgb;

      // Subtle Kodak-85 split-toning (warm amber highlights, cool teal-indigo shadows)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float shadowMask = smoothstep(0.62, 0.04, luma);
      float highlightMask = smoothstep(0.28, 0.94, luma);
      vec3 graded = col;
      graded = mix(graded, mix(graded, uShadowTint * 1.45, 0.42), shadowMask * uGradeStrength);
      graded = mix(graded, mix(graded, graded * uHighlightTint * 1.24, 0.55), highlightMask * uGradeStrength);

      // Gentle contrast & saturation curve
      graded = (graded - 0.5) * uContrast + 0.5;
      float gLuma = dot(graded, vec3(0.2126, 0.7152, 0.0722));
      graded = mix(vec3(gLuma), graded, uSaturation);

      // Subtle 1985 film halation lift around ultra-bright neon & sunset highlights
      float halation = smoothstep(0.78, 1.0, gLuma);
      graded += vec3(1.0, 0.56, 0.42) * halation * 0.08 * uGradeStrength;

      // Analytical screen-space sun glow, anamorphic streak & subtle bokeh ghosts
      float flareVis = clamp(uSunVisibility * uFlareIntensity, 0.0, 1.25);
      if (flareVis > 0.004) {
        vec2 toSun = vUv - uSunScreenPos;
        float sunDist = length(toSun);
        float halo = exp(-sunDist * 4.8) * 0.34;
        float streak = exp(-abs(toSun.y) * 34.0) * exp(-abs(toSun.x) * 3.1) * 0.24;

        vec2 axis = vec2(0.5) - uSunScreenPos;
        vec2 g1Pos = uSunScreenPos + axis * 0.72;
        vec2 g2Pos = uSunScreenPos + axis * 1.28;
        float g1 = smoothstep(0.11, 0.02, length(vUv - g1Pos)) * 0.09;
        float g2 = smoothstep(0.065, 0.015, length(vUv - g2Pos)) * 0.07;

        graded += uSunColor * (halo + streak) * flareVis;
        graded += mix(uSunColor, vec3(0.45, 0.85, 1.0), 0.45) * (g1 + g2) * flareVis;
      }

      // Cool storm lightning exposure lift
      if (uLightningFlash > 0.002) {
        graded = mix(graded, graded * 1.38 + vec3(0.14, 0.19, 0.28), clamp(uLightningFlash, 0.0, 0.85));
      }

      // Soft warm corner vignette
      vec2 vDist = (vUv - 0.5) * vec2(1.05, 1.0);
      float vig = smoothstep(0.92, 0.32, dot(vDist, vDist) * 1.32);
      graded *= mix(1.0 - uVignette, 1.0, vig);

      gl_FragColor = vec4(clamp(graded, 0.0, 1.0), texel.a);
    }
  `,
};

export class PostProcessor {
  constructor(renderer, scene, camera, telemetry = null) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.telemetry = telemetry;
    this.composer = null;

    this.renderPass = null;
    this.ssrPass = null;
    this.ssaoPass = null;
    this.bloomPass = null;
    this.bokehPass = null;
    this.motionBlurPass = null;
    this.smaaPass = null;
    this.outputPass = null;
    this.fxaaPass = null;
    this.cinemaPass = null;
    this.filmPass = null;
    this.chromaticPass = null;

    this.enabled = true;
    this.quality = 'medium';
    this.config = {
      preset: 'medium',
      antiAliasing: 'fxaa', // 'off' | 'fxaa' | 'smaa'
      aoQuality: 'near',    // 'off' | 'baked' | 'near' | 'full'
      reflectionQuality: 'pmrem', // 'off' | 'pmrem' | 'planar' | 'ssr'
      bloom: true,
      ssao: true,
      ssr: false,
      cinemaGrade: true,
      filmGrain: true,
      chromaticAberration: false,
      motionBlur: false,
      dof: false,
    };

    this._ssrSelects = [];
    this._neonBloomScale = 1.0;
    this._flareBaseIntensity = 0.55;
    this._init();
  }

  _wrapPassTiming(pass, metricKey) {
    if (!pass || !this.telemetry) return;
    const origRender = pass.render.bind(pass);
    pass.render = (...args) => {
      const t0 = performance.now();
      origRender(...args);
      this.telemetry.recordPassCost(metricKey, performance.now() - t0);
    };
  }

  _init() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);

    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());
    this.composer.setSize(w, h);

    // 1. Base scene render (skipped automatically when SSRPass renders beauty+SSR)
    this.renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(this.renderPass);

    // 2. Screen-Space Reflections (High / Custom toggle)
    try {
      this.ssrPass = new SSRPass({
        renderer: this.renderer,
        scene: this.scene,
        camera: this.camera,
        width: w,
        height: h,
        selects: this._ssrSelects,
      });
      this.ssrPass.enabled = false;
      this.ssrPass.maxDistance = 42;
      this.ssrPass.thickness = 0.018;
      this.ssrPass.opacity = 0.42;
      this.ssrPass.blur = true;
      this._wrapPassTiming(this.ssrPass, 'ssrMs');
      this.composer.addPass(this.ssrPass);
    } catch (err) {
      console.warn('SSRPass unavailable, using PMREM/planar fallback:', err);
      this.ssrPass = null;
    }

    // 3. SSAO (near-field hero geometry & character contact shading)
    this.ssaoPass = new SSAOPass(this.scene, this.camera, w, h);
    this.ssaoPass.enabled = false;
    this.ssaoPass.kernelRadius = 6;
    this.ssaoPass.minDistance = 0.004;
    this.ssaoPass.maxDistance = 0.075;
    this._wrapPassTiming(this.ssaoPass, 'ssaoMs');
    this.composer.addPass(this.ssaoPass);

    // 4. Restrained half-res Bloom (75% less fill-rate cost, softer cinematic neon glow)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5))),
      0.46, // restrained strength for driving readability
      0.32, // tight radius
      0.84  // high threshold so only true emissives/highlights bloom
    );
    this.bloomPass.enabled = false;
    this._wrapPassTiming(this.bloomPass, 'bloomMs');
    this.composer.addPass(this.bloomPass);

    // Optional Depth of Field (toggled off by default for driving clarity)
    this.bokehPass = new BokehPass(this.scene, this.camera, {
      focus: 18.0,
      aperture: 0.00018,
      maxblur: 0.006,
    });
    this.bokehPass.enabled = false;
    this.composer.addPass(this.bokehPass);

    // Optional Motion Blur via subtle temporal accumulation (off by default)
    this.motionBlurPass = new AfterimagePass(0.68);
    this.motionBlurPass.enabled = false;
    this.composer.addPass(this.motionBlurPass);

    // 5a. SMAA (linear-sRGB AA before OutputPass)
    this.smaaPass = new SMAAPass();
    this.smaaPass.enabled = false;
    this.composer.addPass(this.smaaPass);

    // Output pass: ACES Filmic tone mapping + sRGB conversion
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // 5a-2. Fused Kodak-85 Color Grading, Soft Vignette & Sun Lens Flare pass
    this.cinemaPass = new ShaderPass(KodakGradeShader);
    this.cinemaPass.enabled = false;
    this.composer.addPass(this.cinemaPass);

    // 5b. FXAA (sRGB AA after OutputPass)
    this.fxaaPass = new FXAAPass();
    this.fxaaPass.enabled = false;
    this.composer.addPass(this.fxaaPass);

    // 6. Slight film grain (restrained intensity = 0.065)
    this.filmPass = new FilmPass(0.065, false);
    this.filmPass.enabled = false;
    this.composer.addPass(this.filmPass);

    // 7. Subtle chromatic aberration (restrained peripheral offset = 0.0012)
    this.chromaticPass = new ShaderPass(ChromaticAberrationShader);
    this.chromaticPass.enabled = false;
    this.composer.addPass(this.chromaticPass);

    this.setQuality(this.quality);
  }

  setSSRSelects(meshes) {
    this._ssrSelects = Array.isArray(meshes) ? meshes.filter(Boolean) : [];
    if (this.ssrPass) {
      this.ssrPass.selects = this._ssrSelects.length ? this._ssrSelects : null;
    }
  }

  setQuality(quality) {
    this.quality = quality;
    if (quality === 'low') {
      this.applyConfig({
        preset: 'low',
        antiAliasing: 'off',
        aoQuality: 'baked',
        reflectionQuality: 'pmrem',
        bloom: false,
        ssao: false,
        ssr: false,
        cinemaGrade: false,
        filmGrain: false,
        chromaticAberration: false,
        motionBlur: false,
        dof: false,
      });
    } else if (quality === 'medium') {
      this.applyConfig({
        preset: 'medium',
        antiAliasing: 'fxaa',
        aoQuality: 'near',
        reflectionQuality: 'planar',
        bloom: true,
        ssao: true,
        ssr: false,
        cinemaGrade: true,
        filmGrain: true,
        chromaticAberration: false,
        motionBlur: false,
        dof: false,
      });
    } else if (quality === 'ultra') {
      this.applyConfig({
        preset: 'ultra',
        antiAliasing: 'smaa',
        aoQuality: 'full',
        reflectionQuality: 'ssr',
        bloom: true,
        ssao: true,
        ssr: true,
        cinemaGrade: true,
        filmGrain: true,
        chromaticAberration: true,
        motionBlur: false,
        dof: false,
      });
    } else {
      this.applyConfig({
        preset: 'high',
        antiAliasing: 'smaa',
        aoQuality: 'full',
        reflectionQuality: 'ssr',
        bloom: true,
        ssao: true,
        ssr: true,
        cinemaGrade: true,
        filmGrain: true,
        chromaticAberration: true,
        motionBlur: false,
        dof: false,
      });
    }
  }

  applyConfig(next = {}) {
    this.config = { ...this.config, ...next };
    const c = this.config;
    const reducedMotion = typeof document !== 'undefined' && document.body.classList.contains('reduced-motion');

    const ssrActive = Boolean(this.ssrPass && c.ssr && c.reflectionQuality === 'ssr');
    if (this.ssrPass) this.ssrPass.enabled = ssrActive;
    if (this.renderPass) this.renderPass.enabled = !ssrActive;

    const ssaoActive = Boolean(c.ssao && (c.aoQuality === 'near' || c.aoQuality === 'full'));
    if (this.ssaoPass) {
      this.ssaoPass.enabled = ssaoActive;
      if (c.aoQuality === 'near') {
        this.ssaoPass.kernelRadius = 5;
        this.ssaoPass.maxDistance = 0.055; // Near-field hero geometry & characters
      } else {
        this.ssaoPass.kernelRadius = c.preset === 'ultra' ? 12 : 10;
        this.ssaoPass.maxDistance = c.preset === 'ultra' ? 0.13 : 0.11;
      }
    }

    if (this.bloomPass) {
      this.bloomPass.enabled = Boolean(c.bloom);
      const baseBloom = c.preset === 'ultra' ? 0.56 : 0.46;
      const cap = c.preset === 'ultra' ? 0.68 : 0.58;
      this.bloomPass.strength = Math.min(cap, baseBloom * (this._neonBloomScale ?? 1.0));
    }
    if (this.bokehPass) {
      this.bokehPass.enabled = Boolean(c.dof);
    }
    if (this.motionBlurPass) {
      this.motionBlurPass.enabled = Boolean(c.motionBlur && !reducedMotion);
    }
    if (this.smaaPass) {
      this.smaaPass.enabled = c.antiAliasing === 'smaa';
    }
    if (this.fxaaPass) {
      this.fxaaPass.enabled = c.antiAliasing === 'fxaa';
    }
    if (this.cinemaPass) {
      this.cinemaPass.enabled = Boolean(c.cinemaGrade !== false);
      if (reducedMotion) {
        this.cinemaPass.uniforms.uFlareIntensity.value = Math.min(0.28, this._flareBaseIntensity);
      } else {
        this.cinemaPass.uniforms.uFlareIntensity.value = this._flareBaseIntensity;
      }
    }
    if (this.filmPass) {
      this.filmPass.enabled = Boolean(c.filmGrain && !reducedMotion);
      this.filmPass.uniforms.intensity.value = 0.065;
    }
    if (this.chromaticPass) {
      this.chromaticPass.enabled = Boolean(c.chromaticAberration && !reducedMotion);
      this.chromaticPass.uniforms.amount.value = 0.0012;
    }
  }

  setCinemaGrade({
    shadowTint,
    highlightTint,
    gradeStrength,
    contrast,
    saturation,
    vignette,
    flareIntensity,
  } = {}) {
    if (!this.cinemaPass) return;
    const u = this.cinemaPass.uniforms;
    if (shadowTint !== undefined) u.uShadowTint.value.setHex(shadowTint);
    if (highlightTint !== undefined) u.uHighlightTint.value.setHex(highlightTint);
    if (gradeStrength !== undefined) u.uGradeStrength.value = Math.max(0, Math.min(1, gradeStrength));
    if (contrast !== undefined) u.uContrast.value = Math.max(0.85, Math.min(1.3, contrast));
    if (saturation !== undefined) u.uSaturation.value = Math.max(0.5, Math.min(1.5, saturation));
    if (vignette !== undefined) u.uVignette.value = Math.max(0, Math.min(0.65, vignette));
    if (flareIntensity !== undefined) {
      this._flareBaseIntensity = Math.max(0, Math.min(1.2, flareIntensity));
      const reducedMotion = typeof document !== 'undefined' && document.body.classList.contains('reduced-motion');
      u.uFlareIntensity.value = reducedMotion ? Math.min(0.28, this._flareBaseIntensity) : this._flareBaseIntensity;
    }
  }

  setSunFlare({ x = 0.5, y = 0.65, visibility = 0, color = null } = {}) {
    if (!this.cinemaPass) return;
    const u = this.cinemaPass.uniforms;
    u.uSunScreenPos.value.set(x, y);
    u.uSunVisibility.value = Math.max(0, Math.min(1, visibility));
    if (color) u.uSunColor.value.copy(color);
  }

  setLightningFlash(amount = 0) {
    if (!this.cinemaPass) return;
    const reducedMotion = typeof document !== 'undefined' && document.body.classList.contains('reduced-motion');
    const clamped = Math.max(0, Math.min(1, Number(amount) || 0));
    this.cinemaPass.uniforms.uLightningFlash.value = reducedMotion ? clamped * 0.35 : clamped;
  }

  getConfig() {
    return { ...this.config };
  }

  setNeonBloomScale(scale = 1.0) {
    this._neonBloomScale = Math.max(0, Math.min(1.5, scale));
    if (this.bloomPass) {
      const baseBloom = this.config.preset === 'ultra' ? 0.56 : 0.46;
      const cap = this.config.preset === 'ultra' ? 0.68 : 0.58;
      this.bloomPass.strength = Math.min(cap, baseBloom * this._neonBloomScale);
    }
  }

  setBloom(strength, radius, threshold) {
    if (this.bloomPass) {
      const cap = this.config.preset === 'ultra' ? 0.68 : 0.58;
      if (strength !== undefined) this.bloomPass.strength = Math.min(cap, strength);
      if (radius !== undefined) this.bloomPass.radius = radius;
      if (threshold !== undefined) this.bloomPass.threshold = threshold;
    }
  }

  setSSAO(radius, bias, samples) {
    if (this.ssaoPass) {
      if (radius !== undefined) this.ssaoPass.kernelRadius = radius;
      if (bias !== undefined) this.ssaoPass.minDistance = bias;
      if (samples !== undefined && this.ssaoPass.kernelSize !== undefined) {
        this.ssaoPass.kernelSize = samples;
      }
    }
  }

  resize(width, height) {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    const dpr = this.renderer ? this.renderer.getPixelRatio() : 1;
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.ssrPass) {
      this.ssrPass.setSize(w, h);
    }
    if (this.ssaoPass) {
      const aoScale = this.config.aoQuality === 'near' ? 0.65 : 1.0;
      this.ssaoPass.setSize(Math.max(1, Math.floor(w * aoScale)), Math.max(1, Math.floor(h * aoScale)));
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
    }
    if (this.smaaPass) {
      this.smaaPass.setSize(w * dpr, h * dpr);
    }
    if (this.fxaaPass && this.fxaaPass.material && this.fxaaPass.material.uniforms.resolution) {
      this.fxaaPass.material.uniforms.resolution.value.set(1 / (w * dpr), 1 / (h * dpr));
    }
    if (this.bokehPass && this.bokehPass.setSize) {
      this.bokehPass.setSize(w, h);
    }
  }

  setPixelRatio(pixelRatio) {
    if (this.composer) {
      this.composer.setPixelRatio(pixelRatio);
    }
    this.resize(window.innerWidth, window.innerHeight);
  }

  render(deltaTime) {
    if (!this.enabled || !this.composer) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.composer.render(deltaTime);
  }

  dispose() {
    if (this.ssrPass && this.ssrPass.dispose) this.ssrPass.dispose();
    if (this.ssaoPass && this.ssaoPass.dispose) this.ssaoPass.dispose();
    if (this.bloomPass && this.bloomPass.dispose) this.bloomPass.dispose();
    if (this.bokehPass && this.bokehPass.dispose) this.bokehPass.dispose();
    if (this.motionBlurPass && this.motionBlurPass.dispose) this.motionBlurPass.dispose();
    if (this.smaaPass && this.smaaPass.dispose) this.smaaPass.dispose();
    if (this.fxaaPass && this.fxaaPass.dispose) this.fxaaPass.dispose();
    if (this.cinemaPass && this.cinemaPass.dispose) this.cinemaPass.dispose();
    if (this.filmPass && this.filmPass.dispose) this.filmPass.dispose();
    if (this.chromaticPass && this.chromaticPass.dispose) this.chromaticPass.dispose();
    if (this.outputPass && this.outputPass.dispose) this.outputPass.dispose();
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }
}
