import * as THREE from 'three';
import { CSM } from 'three/examples/jsm/csm/CSM.js';
import { PostProcessor } from './PostProcessor.js';
import { createEnvironmentMap, createSkyDome, setManagedTextureAnisotropy } from './ProceduralTextures.js';
import { PerformanceTelemetry } from './PerformanceTelemetry.js';

function probeGpuCapabilities() {
  let gpuRenderer = 'WebGL 2 GPU';
  let isSoftwareGl = false;
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) {
      return { gpuRenderer: 'Unavailable', isSoftwareGl: true };
    }
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    gpuRenderer = String(gl.getParameter(param) || 'WebGL 2 GPU');
    isSoftwareGl = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpuRenderer);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    // Ignore probe errors
  }
  return { gpuRenderer, isSoftwareGl };
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.hemi = null;
    this.sun = null;
    this.moon = null;
    this.csm = null;
    this.csmEnabled = true;
    this.csmCascades = 3;
    this.shadowMapSize = 1024;
    this.shadowDistance = 165;
    this.shadowsEnabled = true;
    this.shadowThrottleFrames = 1;
    this._shadowFrameCounter = 0;

    const probe = probeGpuCapabilities();
    this.isSoftwareGl = probe.isSoftwareGl;
    this.gpuRenderer = probe.gpuRenderer;

    this.telemetry = new PerformanceTelemetry(240);
    this.telemetry.setGpuInfo(this.gpuRenderer, this.isSoftwareGl);

    this.cappedDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.renderScale = 1.0; // User / Auto internal resolution scale (0.5 - 1.0)
    this.adaptiveScale = this.cappedDpr * this.renderScale;

    this.contextLost = false;
    this._contextRecoveryTimer = null;
    this.onContextLost = null;
    this.onContextRestored = null;
    this.onContextRestoreFailed = null;

    this._init();
  }

  _init() {
    try {
      this.renderer = new THREE.WebGLRenderer({
        canvas: this.canvas,
        antialias: !this.isSoftwareGl,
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
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setPixelRatio(this.adaptiveScale);
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    const maxAniso = !this.isSoftwareGl && this.renderer.capabilities?.getMaxAnisotropy
      ? Math.min(8, this.renderer.capabilities.getMaxAnisotropy())
      : 1;
    this.maxAnisotropy = maxAniso;
    setManagedTextureAnisotropy(maxAniso);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xf5a789);
    this.scene.fog = new THREE.FogExp2(0xf5a789, 0.0027);

    this.envMapRT = createEnvironmentMap(this.renderer);
    this.scene.environment = this.envMapRT.texture;
    this.scene.environmentIntensity = 0.85;

    this.skyDome = createSkyDome();
    this.scene.add(this.skyDome.mesh);

    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.25, 480);
    this.camera.position.set(0, 7, 64);

    this.hemi = new THREE.HemisphereLight(0xffd9c0, 0x233247, 1.45);
    this.scene.add(this.hemi);

    // Fallback single directional sun (active when CSM is disabled)
    this.sun = new THREE.DirectionalLight(0xffc59b, 0);
    this.sun.position.set(-75, 115, 55);
    this.sun.castShadow = !this.isSoftwareGl;
    this.sun.shadow.mapSize.set(this.shadowMapSize, this.shadowMapSize);
    this.sun.shadow.camera.left = -85;
    this.sun.shadow.camera.right = 85;
    this.sun.shadow.camera.top = 85;
    this.sun.shadow.camera.bottom = -85;
    this.sun.shadow.camera.near = 1;
    this.sun.shadow.camera.far = 240;
    this.sun.shadow.bias = -0.00028;
    this.sun.shadow.normalBias = 0.025;
    this.scene.add(this.sun);

    this.moon = new THREE.DirectionalLight(0x8dafff, 0.15);
    this.moon.position.set(65, 90, -55);
    this.moon.castShadow = false;
    this.scene.add(this.moon);

    this.rimLight = new THREE.DirectionalLight(0x6bd4ea, 0.24);
    this.rimLight.position.set(55, 28, -68);
    this.rimLight.castShadow = false;
    this.scene.add(this.rimLight);

    if (!this.isSoftwareGl) {
      this._initCSM();
    } else {
      this.csmEnabled = false;
      this.sun.intensity = 2.6;
    }

    this.worldGroup = new THREE.Group();
    this.scene.add(this.worldGroup);

    this.tempObject = new THREE.Object3D();

    this.postProcessor = new PostProcessor(this.renderer, this.scene, this.camera, this.telemetry);
    if (this.isSoftwareGl) {
      this.postProcessor.setQuality('low');
    }

    this._onContextLost = (e) => {
      e.preventDefault();
      this.contextLost = true;
      window.clearTimeout(this._contextRecoveryTimer);
      this._contextRecoveryTimer = window.setTimeout(() => {
        if (this.contextLost && this.onContextRestoreFailed) {
          this.onContextRestoreFailed();
        }
      }, 6500);
      if (this.onContextLost) this.onContextLost();
    };

    this._onContextRestored = () => {
      window.clearTimeout(this._contextRecoveryTimer);
      this.contextLost = false;
      try {
        this._rebuildGpuTargets();
        if (this.onContextRestored) this.onContextRestored();
      } catch (err) {
        console.error('Failed to restore WebGL resources:', err);
        if (this.onContextRestoreFailed) this.onContextRestoreFailed();
      }
    };

    this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
    this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);
  }

  _initCSM() {
    if (this.csm) {
      this.csm.remove();
      this.csm.dispose();
      this.csm = null;
    }
    if (!this.csmEnabled || !this.shadowsEnabled || this.isSoftwareGl) {
      this.sun.castShadow = this.shadowsEnabled && !this.isSoftwareGl;
      return;
    }
    this.sun.castShadow = false;
    this.csm = new CSM({
      maxFar: this.shadowDistance,
      cascades: this.csmCascades,
      mode: 'practical',
      parent: this.scene,
      shadowMapSize: this.shadowMapSize,
      lightNear: 1,
      lightFar: 320,
      lightMargin: 80,
      shadowBias: -0.00028,
      lightDirection: new THREE.Vector3(0.7, -0.55, -0.45).normalize(),
      camera: this.camera,
    });
    this.csm.fade = true;
    for (const light of this.csm.lights) {
      light.shadow.normalBias = 0.025;
      light.shadow.radius = 2;
    }
    this.setupShadowsForScene(this.scene);
  }

  /**
   * Registers scene materials with CSM so multi-cascade shadows apply uniformly.
   */
  setupShadowsForScene(root = this.scene) {
    if (!this.csm || !root) return;
    const seen = new Set();
    root.traverse((obj) => {
      if (!obj.isMesh || !obj.material) return;
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !seen.has(m) && (m.isMeshStandardMaterial || m.isMeshPhysicalMaterial || m.isMeshLambertMaterial || m.isMeshPhongMaterial)) {
          seen.add(m);
          if (!m.defines || !m.defines.USE_CSM) {
            this.csm.setupMaterial(m);
          }
        }
      }
    });
  }

  configureShadows({ enabled = true, resolution = 1024, distance = 165, cascades = 3 } = {}) {
    const nextEnabled = Boolean(enabled) && !this.isSoftwareGl;
    const nextRes = Math.max(256, Math.min(2048, resolution));
    const nextDist = Math.max(50, Math.min(260, distance));
    const nextCascades = Math.max(3, Math.min(4, cascades));

    const needsRebuild =
      this.shadowsEnabled !== nextEnabled ||
      this.shadowMapSize !== nextRes ||
      this.shadowDistance !== nextDist ||
      this.csmCascades !== nextCascades;

    this.shadowsEnabled = nextEnabled;
    this.shadowMapSize = nextRes;
    this.shadowDistance = nextDist;
    this.csmCascades = nextCascades;
    this.renderer.shadowMap.enabled = nextEnabled;

    if (needsRebuild) {
      this.sun.shadow.mapSize.set(nextRes, nextRes);
      if (this.sun.shadow.map) {
        this.sun.shadow.map.dispose();
        this.sun.shadow.map = null;
      }
      this._initCSM();
      this.warmupShaders();
    }
  }

  /**
   * Rebuilds the PMREM environment map on time-of-day or weather shifts.
   * Explicitly disposes the previous WebGLRenderTarget to prevent VRAM leaks.
   */
  updateEnvironmentMap(envState) {
    if (!this.renderer || this.contextLost) return;
    const prev = this.envMapRT;
    const next = createEnvironmentMap(this.renderer, envState);
    this.envMapRT = next;
    this.scene.environment = next.texture;
    if (prev && prev !== next) {
      prev.dispose();
    }
  }

  _rebuildGpuTargets() {
    if (!this.renderer) return;
    this.updateEnvironmentMap(null);
    if (this.postProcessor) {
      const savedConfig = this.postProcessor.getConfig();
      this.postProcessor.dispose();
      this.postProcessor = new PostProcessor(this.renderer, this.scene, this.camera, this.telemetry);
      this.postProcessor.applyConfig(savedConfig);
      this.postProcessor.resize(window.innerWidth, window.innerHeight);
      this.postProcessor.setPixelRatio(this.adaptiveScale);
    }
    this._initCSM();
    this.warmupShaders();
  }

  setRenderScale(scale) {
    this.renderScale = Math.max(0.5, Math.min(1.0, scale));
    this.cappedDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.adaptiveScale = this.cappedDpr * this.renderScale;
    this.renderer.setPixelRatio(this.adaptiveScale);
    if (this.postProcessor) this.postProcessor.setPixelRatio(this.adaptiveScale);
  }

  setPixelRatio(scale) {
    const capped = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.cappedDpr = capped;
    this.adaptiveScale = Math.max(0.5, Math.min(capped, scale));
    this.renderScale = this.adaptiveScale / Math.max(1, capped);
    this.renderer.setPixelRatio(this.adaptiveScale);
    if (this.postProcessor) this.postProcessor.setPixelRatio(this.adaptiveScale);
  }

  resize() {
    const w = Math.max(1, window.innerWidth || 1);
    const h = Math.max(1, window.innerHeight || 1);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.cappedDpr = this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    this.adaptiveScale = Math.max(0.5, Math.min(this.cappedDpr, this.cappedDpr * this.renderScale));
    this.renderer.setPixelRatio(this.adaptiveScale);
    if (this.csm) this.csm.updateFrustums();
    if (this.postProcessor) this.postProcessor.resize(w, h);
  }

  updateAdaptiveResolution(autoMode = false, nowMs = performance.now()) {
    if (!autoMode || !this.renderer || this.contextLost) return false;
    if (!this._lastAdaptiveAdjust) this._lastAdaptiveAdjust = 0;
    if (nowMs - this._lastAdaptiveAdjust < 1800) return false;
    const stats = this.telemetry.getPercentiles();
    if (stats.samples < 45) return false;

    let nextScale = this.renderScale;
    if (stats.p95Ms > 24 && this.renderScale > 0.65) {
      nextScale = Math.max(0.65, Number((this.renderScale - 0.05).toFixed(2)));
    } else if (stats.p95Ms < 14.5 && this.renderScale < 1.0) {
      nextScale = Math.min(1.0, Number((this.renderScale + 0.05).toFixed(2)));
    }
    if (nextScale !== this.renderScale) {
      this._lastAdaptiveAdjust = nowMs;
      this.setRenderScale(nextScale);
      return true;
    }
    return false;
  }

  setShadowThrottleFrames(everyN = 1) {
    const next = Math.max(1, Math.min(4, Math.floor(Number(everyN) || 1)));
    this.shadowThrottleFrames = next;
    if (this.renderer?.shadowMap) {
      this.renderer.shadowMap.autoUpdate = next === 1;
      if (next > 1) this.renderer.shadowMap.needsUpdate = true;
    }
  }

  render(deltaTime) {
    if (this.contextLost || !this.renderer) return;
    this._shadowFrameCounter = (this._shadowFrameCounter + 1) % 1000000;
    const refreshShadow = this.shadowsEnabled && (this._shadowFrameCounter % this.shadowThrottleFrames === 0);
    if (this.renderer.shadowMap && this.shadowThrottleFrames > 1) {
      this.renderer.shadowMap.needsUpdate = refreshShadow;
    }
    if (this.csm && refreshShadow) {
      this.csm.update();
    }
    const startMs = performance.now();
    if (this.postProcessor && !this.isSoftwareGl) {
      this.postProcessor.render(deltaTime);
    } else {
      this.renderer.render(this.scene, this.camera);
    }
    this.telemetry.recordFrame(performance.now() - startMs);
    this.telemetry.recordRenderInfo(this.renderer.info);
  }

  warmupShaders() {
    if (!this.isSoftwareGl && !this.contextLost && this.renderer && typeof this.renderer.compile === 'function') {
      try {
        this.renderer.compile(this.scene, this.camera);
        return true;
      } catch (err) {
        console.warn('Shader pre-compile skipped:', err);
      }
    }
    return false;
  }

  async compileAsync() {
    if (!this.isSoftwareGl && !this.contextLost && this.renderer && this.renderer.compileAsync) {
      await this.renderer.compileAsync(this.scene, this.camera);
      return true;
    }
    return this.warmupShaders();
  }

  setAnimationLoop(callback) {
    this._swLoopToken = (this._swLoopToken || 0) + 1;
    if (this._swLoopTimer) {
      window.clearTimeout(this._swLoopTimer);
      this._swLoopTimer = null;
    }
    if (!this.isSoftwareGl) {
      this.renderer.setAnimationLoop(callback);
      return;
    }
    this.renderer.setAnimationLoop(null);
    if (!callback) return;
    const token = this._swLoopToken;
    const afterDraw = (next) => {
      if (this._swLoopToken !== token || this.contextLost) return;
      const gl = this.renderer?.getContext?.();
      const sync = gl && typeof gl.fenceSync === 'function' ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
      if (sync && gl) {
        gl.flush();
        const poll = () => {
          if (this._swLoopToken !== token || this.contextLost) {
            try { gl.deleteSync(sync); } catch {}
            return;
          }
          const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            this._swLoopTimer = window.setTimeout(poll, 5);
          } else {
            try { gl.deleteSync(sync); } catch {}
            this._swLoopTimer = window.setTimeout(next, 60);
          }
        };
        this._swLoopTimer = window.setTimeout(poll, 5);
      } else {
        this._swLoopTimer = window.setTimeout(next, 60);
      }
    };
    const tick = () => {
      if (this._swLoopToken !== token) return;
      callback(performance.now());
      afterDraw(tick);
    };
    this._swLoopTimer = window.setTimeout(tick, 16);
  }

  dispose() {
    this._swLoopToken = (this._swLoopToken || 0) + 1;
    if (this._swLoopTimer) {
      window.clearTimeout(this._swLoopTimer);
      this._swLoopTimer = null;
    }
    window.clearTimeout(this._contextRecoveryTimer);
    if (this.canvas) {
      this.canvas.removeEventListener('webglcontextlost', this._onContextLost);
      this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored);
    }
    if (this.csm) {
      this.csm.remove();
      this.csm.dispose();
      this.csm = null;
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
