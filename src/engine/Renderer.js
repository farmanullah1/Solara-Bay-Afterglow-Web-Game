import * as THREE from 'three';
import { PostProcessor } from './PostProcessor.js';
import { createEnvironmentMap, createSkyDome } from './ProceduralTextures.js';
import { CSM } from 'three/examples/jsm/csm/CSM.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.hemi = null;
    this.sun = null;
    this.adaptiveScale = Math.min(window.devicePixelRatio || 1, 1.5);
    this.csm = null;
    this._init();
  }

  _init() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch (error) {
      const loading = document.getElementById('loading-screen');
      if (loading) {
        loading.innerHTML = '<div class="loading-emblem">!</div><span>WEBGL 2 IS UNAVAILABLE</span><small style="letter-spacing:0;color:#b9c2cf;max-width:320px;text-align:center">Enable hardware acceleration and use a modern browser with WebGL 2 support, then reload.</small>';
      }
      throw error;
    }
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.adaptiveScale);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf5a789);
    this.scene.fog = new THREE.FogExp2(0x9d7180, 0.0028);

    this.envMapRT = createEnvironmentMap(this.renderer);
    this.scene.environment = this.envMapRT.texture;
    this.scene.environmentIntensity = 0.85;

    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome.mesh);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 460);
    this.camera.position.set(0, 7, 64);

    this.hemi = new THREE.HemisphereLight(0xffd9c0, 0x233247, 1.65);
    this.scene.add(this.hemi);

    this.sun = new THREE.DirectionalLight(0xffc59b, 3.1);
    this.sun.position.set(-75, 115, 55);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.camera.left = -115;
    this.sun.shadow.camera.right = 115;
    this.sun.shadow.camera.top = 115;
    this.sun.shadow.camera.bottom = -115;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 260;
    this.sun.shadow.bias = -0.00025;
    this.scene.add(this.sun);

    // Cascaded Shadow Maps (CSM) - 4 cascades for long-distance shadows
    this.csm = new CSM({
      camera: this.camera,
      parent: this.scene,
      cascades: 4,
      maxFar: 260,
      mode: 'practical',
      shadowMapSize: 2048,
      shadowBias: -0.00025,
      shadowNearCap: 0.1,
    });
    this.csm.setupMatrices();

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.tempObject = new THREE.Object3D();

    // Post-processing pipeline
    this.postProcessor = new PostProcessor(this.renderer, this.scene, this.camera);

    this._onContextLost = (e) => {
      e.preventDefault();
      if (this.onContextLost) this.onContextLost();
    };
    this._onContextRestored = () => {
      if (this.onContextRestored) this.onContextRestored();
    };
    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);
  }

  setPixelRatio(scale) {
    this.adaptiveScale = scale;
    this.renderer.setPixelRatio(scale);
    if (this.postProcessor) this.postProcessor.setPixelRatio(scale);
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.adaptiveScale = Math.min(this.adaptiveScale, Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.setPixelRatio(this.adaptiveScale);
    if (this.postProcessor) this.postProcessor.resize(w, h);
  }

  render(deltaTime) {
    if (this.postProcessor) {
      this.postProcessor.render(deltaTime);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  async compileAsync() {
    if (this.renderer.compileAsync) await this.renderer.compileAsync(this.scene, this.camera);
  }

  setAnimationLoop(callback) {
    this.renderer.setAnimationLoop(callback);
  }

  dispose() {
    if (this.canvas) {
      this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
      this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    }
    if (this.envMapRT) {
      this.envMapRT.dispose();
      this.envMapRT = null;
    }
    if (this.skyDome) {
      this.skyDome.mesh.geometry.dispose();
      this.skyDome.mesh.material.dispose();
      this.skyDome = null;
    }
    if (this.postProcessor) {
      this.postProcessor.dispose();
      this.postProcessor = null;
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }
  }
}
