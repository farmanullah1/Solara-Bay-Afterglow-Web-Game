export const BUILD_HASH = 'sb-afterglow-v6-0.1.0';

function detectBrowser(ua) {
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  if (/Chrome\//i.test(ua) && !/Edg\//i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) return 'Safari';
  return 'Unknown';
}

function detectOS(ua) {
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Mac OS X|Macintosh/i.test(ua)) return 'macOS';
  if (/Linux/i.test(ua) && !/Android/i.test(ua)) return 'Linux';
  if (/Android/i.test(ua)) return 'Android';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'iOS';
  return 'Unknown';
}

export class PerformanceTelemetry {
  constructor(capacity = 240) {
    this.capacity = capacity;
    this.samples = new Float32Array(capacity);
    this.count = 0;
    this.cursor = 0;
    this.passCosts = {
      ssrMs: 0,
      ssaoMs: 0,
      bloomMs: 0,
    };
    this.renderStats = {
      drawCalls: 0,
      triangles: 0,
      geometries: 0,
      textures: 0,
    };
    this.gpuRenderer = 'Unknown WebGL GPU';
    this.isSoftwareGl = false;
    this.history = [];
  }

  setGpuInfo(gpuRenderer, isSoftwareGl = false) {
    this.gpuRenderer = gpuRenderer || 'Unknown WebGL GPU';
    this.isSoftwareGl = Boolean(isSoftwareGl);
  }

  recordFrame(deltaMs) {
    if (!Number.isFinite(deltaMs) || deltaMs <= 0 || deltaMs > 1000) return;
    this.samples[this.cursor] = deltaMs;
    this.cursor = (this.cursor + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
  }

  recordPassCost(key, ms) {
    if (key in this.passCosts && Number.isFinite(ms)) {
      this.passCosts[key] = this.passCosts[key] * 0.85 + ms * 0.15;
    }
  }

  recordRenderInfo(info) {
    if (!info) return;
    if (info.render) {
      this.renderStats.drawCalls = info.render.calls || 0;
      this.renderStats.triangles = info.render.triangles || 0;
    }
    if (info.memory) {
      this.renderStats.geometries = info.memory.geometries || 0;
      this.renderStats.textures = info.memory.textures || 0;
    }
  }

  getPercentiles() {
    if (this.count === 0) {
      return { medianMs: 16.7, p95Ms: 16.7, p99Ms: 16.7, avgFps: 60, low1PctFps: 60, samples: 0 };
    }
    const arr = Array.from(this.samples.subarray(0, this.count)).sort((a, b) => a - b);
    const pick = (q) => arr[Math.min(arr.length - 1, Math.max(0, Math.floor((arr.length - 1) * q)))];
    const medianMs = pick(0.5);
    const p95Ms = pick(0.95);
    const p99Ms = pick(0.99);
    const avgMs = arr.reduce((acc, v) => acc + v, 0) / arr.length;
    return {
      medianMs: Number(medianMs.toFixed(2)),
      p95Ms: Number(p95Ms.toFixed(2)),
      p99Ms: Number(p99Ms.toFixed(2)),
      avgFps: Math.round(1000 / Math.max(1, avgMs)),
      low1PctFps: Math.round(1000 / Math.max(1, p99Ms)),
      samples: this.count,
    };
  }

  getRecentSeries(limit = 60) {
    const out = [];
    const n = Math.min(limit, this.count);
    for (let i = 0; i < n; i++) {
      const idx = (this.cursor - n + i + this.capacity) % this.capacity;
      out.push(Number(this.samples[idx].toFixed(2)));
    }
    return out;
  }

  captureSnapshot(meta = {}) {
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const stats = this.getPercentiles();
    const mem = typeof performance !== 'undefined' && performance.memory
      ? Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2))
      : null;

    const record = {
      timestamp: new Date().toISOString(),
      buildHash: BUILD_HASH,
      hardware: {
        gpuRenderer: this.gpuRenderer,
        isSoftwareGl: this.isSoftwareGl,
        cores: typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || null : null,
      },
      browser: detectBrowser(ua),
      os: detectOS(ua),
      userAgent: ua,
      resolution: {
        width: typeof window !== 'undefined' ? window.innerWidth : 0,
        height: typeof window !== 'undefined' ? window.innerHeight : 0,
        devicePixelRatio: typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
        cappedDpr: meta.cappedDpr ?? 1,
        internalScale: meta.internalScale ?? 1,
        effectivePixelRatio: meta.effectivePixelRatio ?? 1,
      },
      graphicsPreset: meta.preset || 'auto',
      frameTimesMs: stats,
      passCostsMs: {
        ssr: Number(this.passCosts.ssrMs.toFixed(3)),
        ssao: Number(this.passCosts.ssaoMs.toFixed(3)),
        bloom: Number(this.passCosts.bloomMs.toFixed(3)),
      },
      renderStats: { ...this.renderStats },
      jsHeapMB: mem,
    };
    this.history.push(record);
    if (this.history.length > 25) this.history.shift();
    return record;
  }
}
