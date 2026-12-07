import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { FilmPass } from 'three/examples/jsm/postprocessing/FilmPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

const ChromaticAberrationShader = {
  uniforms: {
    tDiffuse: { value: null },
    uOffset: { value: 0.0011 },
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
    uniform float uOffset;
    varying vec2 vUv;
    void main() {
      vec2 dir = vUv - vec2(0.5);
      vec2 off = dir * uOffset;
      float r = texture2D(tDiffuse, vUv + off).r;
      float g = texture2D(tDiffuse, vUv).g;
      float b = texture2D(tDiffuse, vUv - off).b;
      float a = texture2D(tDiffuse, vUv).a;
      gl_FragColor = vec4(r, g, b, a);
    }
  `,
};

export class PostProcessor {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.composer = null;
    this.bloomPass = null;
    this.ssaoPass = null;
    this.fxaaPass = null;
    this.filmPass = null;
    this.chromaPass = null;
    this.outputPass = null;
    this.enabled = true;
    this.quality = 'medium'; // 'low' | 'medium' | 'high'
    this._init();
  }

  _init() {
    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(this.renderer.getPixelRatio());

    // Render pass: renders the scene to the composer
    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    // SSAO pass: ambient occlusion for depth/contact shading (medium+ only)
    this.ssaoPass = new SSAOPass(this.scene, this.camera, window.innerWidth, window.innerHeight);
    this.ssaoPass.enabled = false;
    this.ssaoPass.radius = 8;
    this.ssaoPass.bias = 0.025;
    this.ssaoPass.samples = 4;
    this.ssaoPass.distance = 0.1;
    this.composer.addPass(this.ssaoPass);

    // Bloom pass: neon/light glow (medium+ only) - tuned for vibrant neon nights
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.7,  // strength - slightly stronger for neon pop
      0.35,  // radius - tighter for crisper light blooms
      0.75  // threshold - lower to capture more emissive detail
    );
    this.bloomPass.enabled = false;
    this.composer.addPass(this.bloomPass);

    // FXAA pass: anti-aliasing (high only)
    this.fxaaPass = new FXAAPass();
    this.fxaaPass.enabled = false;
    this.composer.addPass(this.fxaaPass);

    // Film grain pass: subtle film grain texture (high only)
    this.filmPass = new FilmPass(0.22, 0.015, 648, false);
    this.filmPass.enabled = false;
    this.composer.addPass(this.filmPass);

    // Chromatic aberration pass: subtle radial edge fringing (high only)
    this.chromaPass = new ShaderPass(ChromaticAberrationShader);
    this.chromaPass.enabled = false;
    this.composer.addPass(this.chromaPass);

    // Output pass: final tone mapping output
    this.outputPass = new OutputPass();
    this.composer.addPass(this.outputPass);

    // Apply initial quality
    this.setQuality(this.quality);
  }

  setQuality(quality) {
    this.quality = quality;
    switch (quality) {
      case 'low':
        // No post-processing passes beyond render + output
        this.ssaoPass.enabled = false;
        this.bloomPass.enabled = false;
        this.filmPass.enabled = false;
        this.fxaaPass.enabled = false;
        if (this.chromaPass) this.chromaPass.enabled = false;
        break;
      case 'medium':
        this.ssaoPass.enabled = true;
        this.bloomPass.enabled = true;
        this.filmPass.enabled = false;
        this.fxaaPass.enabled = false;
        if (this.chromaPass) this.chromaPass.enabled = false;
        break;
      case 'high':
        this.ssaoPass.enabled = true;
        this.bloomPass.enabled = true;
        this.filmPass.enabled = true;
        this.fxaaPass.enabled = true;
        if (this.chromaPass) this.chromaPass.enabled = true;
        break;
    }
  }

  setBloom(strength, radius, threshold) {
    if (this.bloomPass) {
      this.bloomPass.strength = strength !== undefined ? strength : this.bloomPass.strength;
      this.bloomPass.radius = radius !== undefined ? radius : this.bloomPass.radius;
      this.bloomPass.threshold = threshold !== undefined ? threshold : this.bloomPass.threshold;
    }
  }

  setSSAO(radius, bias, samples) {
    if (this.ssaoPass) {
      this.ssaoPass.radius = radius !== undefined ? radius : this.ssaoPass.radius;
      this.ssaoPass.bias = bias !== undefined ? bias : this.ssaoPass.bias;
      this.ssaoPass.samples = samples !== undefined ? samples : this.ssaoPass.samples;
    }
  }

  setFilmGrain(noiseIntensity) {
    if (this.filmPass) {
      this.filmPass.uniforms['noiseIntensity'].value = noiseIntensity !== undefined ? noiseIntensity : this.filmPass.uniforms['noiseIntensity'].value;
    }
  }

  resize(width, height) {
    if (this.composer) {
      this.composer.setSize(width, height);
    }
    if (this.ssaoPass) {
      this.ssaoPass.setSize(width, height);
    }
    if (this.bloomPass) {
      this.bloomPass.setSize(width, height);
    }
    if (this.filmPass) {
      this.filmPass.setSize(width, height);
    }
  }

  setPixelRatio(pixelRatio) {
    if (this.composer) {
      this.composer.setPixelRatio(pixelRatio);
    }
  }

  render(deltaTime) {
    if (!this.enabled || !this.composer) {
      this.renderer.render(this.scene, this.camera);
      return;
    }
    this.composer.render(deltaTime);
  }

  dispose() {
    if (this.composer) {
      this.composer.dispose();
      this.composer = null;
    }
  }
}
