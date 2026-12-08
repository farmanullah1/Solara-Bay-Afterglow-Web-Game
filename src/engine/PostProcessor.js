import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { SSAOPass } from 'three/examples/jsm/postprocessing/SSAOPass.js';
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SSRPass } from 'three/examples/jsm/postprocessing/SSRPass.js';

export class PostProcessor {
  constructor(renderer, scene, camera) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.composer = null;
    this.bloomPass = null;
    this.ssaoPass = null;
    this.fxaaPass = null;
    this.outputPass = null;
    this.ssrPass = null;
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

    // Bloom pass: neon/light glow (medium+ only) - tuned for vibrant Vice City nights
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(window.innerWidth, window.innerHeight),
      0.7,  // strength - slightly stronger for neon pop
      0.35,  // radius - tighter for crisper light blooms
      0.75  // threshold - lower to capture more emissive detail
    );
    this.bloomPass.enabled = false;
    this.composer.addPass(this.bloomPass);

    // FXAA pass: anti-aliasing (high only, or as lightweight AA)
    this.fxaaPass = new FXAAPass();
    this.fxaaPass.enabled = false;
    this.composer.addPass(this.fxaaPass);

    // Screen-space reflections: wet streets and car paint reflections (high quality only)
    this.ssrPass = new SSRPass();
    this.ssrPass.enabled = false;
    this.composer.addPass(this.ssrPass);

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
        this.fxaaPass.enabled = false;
        break;
      case 'medium':
        this.ssaoPass.enabled = true;
        this.bloomPass.enabled = true;
        this.fxaaPass.enabled = false;
        break;
      case 'high':
        this.ssaoPass.enabled = true;
        this.bloomPass.enabled = true;
        this.fxaaPass.enabled = true;
        if (this.ssrPass) this.ssrPass.enabled = true;
        break;
    }
    this.bloomPass.enabled = quality !== 'low';
    this.ssaoPass.enabled = quality !== 'low';
    this.fxaaPass.enabled = quality === 'high';
    if (this.ssrPass) {
      this.ssrPass.enabled = quality === 'high';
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
    if (this.ssrPass) {
      this.ssrPass.setSize(width, height);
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
