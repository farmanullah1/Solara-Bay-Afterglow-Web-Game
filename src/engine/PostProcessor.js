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
      filmGrain: true,
      chromaticAberration: false,
      motionBlur: false,
      dof: false,
    };

    this._ssrSelects = [];
    this._neonBloomScale = 1.0;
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

    // 4. Restrained Bloom (neon trim & vehicle lights without blinding road lanes)
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(w, h),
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
        filmGrain: true,
        chromaticAberration: false,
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
        this.ssaoPass.kernelRadius = 10;
        this.ssaoPass.maxDistance = 0.11;
      }
    }

    if (this.bloomPass) {
      this.bloomPass.enabled = Boolean(c.bloom);
      this.bloomPass.strength = Math.min(0.58, 0.46 * (this._neonBloomScale ?? 1.0));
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
    if (this.filmPass) {
      this.filmPass.enabled = Boolean(c.filmGrain && !reducedMotion);
      this.filmPass.uniforms.intensity.value = 0.065;
    }
    if (this.chromaticPass) {
      this.chromaticPass.enabled = Boolean(c.chromaticAberration && !reducedMotion);
      this.chromaticPass.uniforms.amount.value = 0.0012;
    }
  }

  getConfig() {
    return { ...this.config };
  }

  setNeonBloomScale(scale = 1.0) {
    this._neonBloomScale = Math.max(0, Math.min(1.5, scale));
    if (this.bloomPass) {
      this.bloomPass.strength = Math.min(0.58, 0.46 * this._neonBloomScale);
    }
  }

  setBloom(strength, radius, threshold) {
    if (this.bloomPass) {
      if (strength !== undefined) this.bloomPass.strength = Math.min(0.58, strength);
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
      this.ssaoPass.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(w, h);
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
    if (this.filmPass && this.filmPass.dispose) this.filmPass.dispose();
    if (this.chromaticPass && this.chromaticPass.dispose) this.chromaticPass.dispose();
    if (this.outputPass && this.outputPass.dispose) this.outputPass.dispose();
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }
}
