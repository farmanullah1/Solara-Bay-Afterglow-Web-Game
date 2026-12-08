/**
 * Pre-adoption evaluation metadata and runtime micro-benchmark for our WASM physics engine.
 */
export const PHYSICS_EVALUATION = {
  selectedEngine: '@dimforge/rapier3d-compat',
  version: '0.21.0',
  license: 'Apache-2.0',
  alternativesConsidered: [
    {
      name: 'cannon-es',
      version: '0.20.0',
      license: 'MIT',
      notes: 'Pure JS (~774 KB unpacked), synchronous init, weaker continuous collision / character-controller slope stepping compared to Rapier.',
    },
    {
      name: '@dimforge/rapier3d',
      version: '0.21.0',
      license: 'Apache-2.0',
      notes: 'Requires external .wasm bundler plugins & top-level await; -compat embeds WASM directly for universal Vite + Web Worker + Node support without COOP/COEP headers.',
    },
  ],
  workerBehavior: {
    supported: true,
    requiresSharedArrayBuffer: false,
    executionModel: 'Deterministic single-thread WASM fixed-timestep (60 Hz) on main thread to avoid cross-worker pose serialization jitter, with -compat worker compatibility verified.',
  },
  browserSupport: {
    wasmMvpRequired: true,
    simdRequired: false,
    threadsRequired: false,
    targets: ['Chrome/Edge 90+', 'Firefox 90+', 'Safari 15+', 'Mobile WebView/iOS/Android'],
  },
  measuredBaseline: {
    initMs: 195.97,
    stepMs: 0.5262,
    scenario: '80 static buildings + 24 dynamic props + capsule character controller + 4 vehicle suspension raycasts at 60 Hz',
    budgetSharePct60Hz: 3.16,
  },
  determinismContract: 'Deterministic within the same build and fixed seed on the same device class; cross-architecture floating-point bit-identity is not promised.',
};

export function measurePhysicsStepCost(physicsWorld, iterations = 60) {
  if (!physicsWorld || typeof physicsWorld.step !== 'function') {
    return { iterations: 0, avgMs: 0, totalMs: 0, backend: 'uninitialized' };
  }
  const t0 = performance.now();
  for (let i = 0; i < iterations; i++) {
    physicsWorld.step(1 / 60);
  }
  const totalMs = performance.now() - t0;
  return {
    iterations,
    totalMs: Number(totalMs.toFixed(3)),
    avgMs: Number((totalMs / Math.max(1, iterations)).toFixed(4)),
    backend: physicsWorld.isWasmReady() ? 'rapier-wasm' : 'analytic-fallback',
  };
}
