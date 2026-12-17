import * as THREE from 'three';

const CHUNK_SIZE = 64;
const WORLD_HALF = 126;
const CHUNK_COUNT = 4;

export function disposeObject3DResources(root) {
  if (!root) return;
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((node) => {
    if (node.userData?.sharedResource) return;
    if (node.geometry) geometries.add(node.geometry);
    if (node.material) {
      const mats = Array.isArray(node.material) ? node.material : [node.material];
      for (const m of mats) {
        if (!m) continue;
        materials.add(m);
        for (const key of Object.keys(m)) {
          const val = m[key];
          if (val && val.isTexture) textures.add(val);
        }
      }
    }
  });

  for (const t of textures) t.dispose();
  for (const m of materials) m.dispose();
  for (const g of geometries) g.dispose();
}

/**
 * Persists mission contacts, player-owned/parked vehicles, and safehouse states
 * while their spatial chunks are outside the active streaming ring.
 */
export class OffChunkEntityStore {
  constructor() {
    this.records = new Map();
  }

  setRecord(id, data) {
    if (!id) return;
    const prev = this.records.get(id) || {};
    this.records.set(id, { ...prev, ...data, id, updatedAt: Date.now() });
  }

  getRecord(id) {
    return this.records.get(id) || null;
  }

  hasRecord(id) {
    return this.records.has(id);
  }

  removeRecord(id) {
    return this.records.delete(id);
  }

  getAll() {
    return [...this.records.values()];
  }

  clear() {
    this.records.clear();
  }
}

export class Chunk {
  constructor(cx, cz, chunkSize = CHUNK_SIZE, worldHalf = WORLD_HALF) {
    this.cx = cx;
    this.cz = cz;
    this.key = `${cx},${cz}`;
    this.minX = cx * chunkSize - worldHalf;
    this.maxX = this.minX + chunkSize;
    this.minZ = cz * chunkSize - worldHalf;
    this.maxZ = this.minZ + chunkSize;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.loaded = false;
    this.hydrated = false;
    this.lodLevel = null; // 'near' | 'mid' | 'far'
    this.collisionActive = false;
    this.aiActive = false;
    this.generationId = 0;
    this.nearGroup = null;
    this.midGroup = null;
    this.farGroup = null;
    this.rootGroup = null;
  }

  contains(x, z) {
    return x >= this.minX && x < this.maxX && z >= this.minZ && z < this.maxZ;
  }

  distanceTo(px, pz) {
    const dx = Math.max(0, this.minX - px, px - this.maxX);
    const dz = Math.max(0, this.minZ - pz, pz - this.maxZ);
    return Math.sqrt(dx * dx + dz * dz);
  }

  add(object) {
    this.group.add(object);
  }

  show() {
    if (!this.group.visible) this.group.visible = true;
    if (this.rootGroup && !this.rootGroup.visible) this.rootGroup.visible = true;
    this.loaded = true;
  }

  hide() {
    if (this.group.visible) this.group.visible = false;
    if (this.rootGroup && this.rootGroup.visible) this.rootGroup.visible = false;
  }

  setLod(level) {
    if (this.lodLevel === level && this.hydrated) return;
    this.lodLevel = level;
    if (this.nearGroup) this.nearGroup.visible = level === 'near';
    if (this.midGroup) this.midGroup.visible = level !== 'far';
    if (this.farGroup) this.farGroup.visible = level === 'far';
  }

  unload() {
    this.generationId++;
    this.hide();
    this.loaded = false;
    this.hydrated = false;
    this.collisionActive = false;
    this.aiActive = false;
    if (this.nearGroup) {
      this.nearGroup.visible = false;
      disposeObject3DResources(this.nearGroup);
    }
    if (this.midGroup) {
      this.midGroup.visible = false;
      disposeObject3DResources(this.midGroup);
    }
    if (this.farGroup) {
      this.farGroup.visible = false;
      disposeObject3DResources(this.farGroup);
    }
    disposeObject3DResources(this.group);
    while (this.group.children.length > 0) {
      this.group.remove(this.group.children[0]);
    }
  }
}

export class WorldStreamer {
  constructor(scene, chunkSize = CHUNK_SIZE) {
    this.scene = scene;
    this.chunkSize = chunkSize;
    this.chunks = [];
    this.activeChunks = new Set();
    this._prevActive = new Set();
    this._enteredScratch = [];
    this._leftScratch = [];

    this.renderDistance = 125;
    this.hysteresis = 20;
    this.nearThreshold = 45;
    this.midThreshold = 90;
    this.collisionRadius = 92;
    this.aiRadius = 115;

    this.playerX = 0;
    this.playerZ = 0;

    // Time-sliced async hydration queue with generation-guarded cancellation
    this.hydrationQueue = [];
    this._queuedSet = new Set();
    this.frameBudgetMs = 2.5;
    this.offChunkStore = new OffChunkEntityStore();

    // Spatial scale profiling comparison (128m active cell vs 256m macro sector)
    this.scaleProfile = this._evaluateScaleProfile();

    for (let cz = 0; cz < CHUNK_COUNT; cz++) {
      for (let cx = 0; cx < CHUNK_COUNT; cx++) {
        const chunk = new Chunk(cx, cz, CHUNK_SIZE, WORLD_HALF);
        this.chunks.push(chunk);
        if (this.scene) this.scene.add(chunk.group);
      }
    }
  }

  _evaluateScaleProfile() {
    const span = 512; // -256..256 including Coral Keys & outer districts
    const cell128Count = Math.pow(span / 128, 2); // 16 sectors across 512m
    const cell256Count = Math.pow(span / 256, 2); // 4 macro sectors
    return {
      evaluatedScalesMeters: [128, 256],
      selectedActiveScaleMeters: 128,
      subdivisionRenderCellMeters: this.chunkSize,
      sectorCounts: { m128: cell128Count, m256: cell256Count },
      lastHydrationMs: 0,
      hydratedCount: 0,
      cancelledTasks: 0,
    };
  }

  bindChunkMeshGroups(chunkGroups, detailGroups = null, impostorGroups = null, rootGroups = null) {
    if (!Array.isArray(chunkGroups)) return;
    for (let i = 0; i < this.chunks.length && i < chunkGroups.length; i++) {
      const chunk = this.chunks[i];
      chunk.midGroup = chunkGroups[i];
      if (detailGroups && detailGroups[i]) {
        chunk.nearGroup = detailGroups[i];
      }
      if (impostorGroups && impostorGroups[i]) {
        chunk.farGroup = impostorGroups[i];
      }
      if (rootGroups && rootGroups[i]) {
        chunk.rootGroup = rootGroups[i];
      }
      chunk.hydrated = true;
      chunk.lodLevel = null;
      chunk.setLod('far');
    }
  }

  setPlayerPosition(x, z) {
    this.playerX = x;
    this.playerZ = z;
    const delta = this.update();
    this.processQueue(this.frameBudgetMs);
    return delta;
  }

  setRenderDistance(distance) {
    this.renderDistance = Math.max(70, Math.min(220, distance));
    this.nearThreshold = Math.round(this.renderDistance * 0.36);
    this.midThreshold = Math.round(this.renderDistance * 0.72);
    this.collisionRadius = Math.max(75, Math.round(this.renderDistance * 0.78));
    this.aiRadius = Math.max(90, Math.round(this.renderDistance * 0.92));
  }

  setLodThresholds(nearDist, midDist, renderDist) {
    this.nearThreshold = nearDist;
    this.midThreshold = midDist;
    this.renderDistance = renderDist;
  }

  scheduleHydration(chunk, onHydrate = null) {
    if (!chunk) return 0;
    const gen = ++chunk.generationId;
    if (!this._queuedSet.has(chunk)) {
      this._queuedSet.add(chunk);
      this.hydrationQueue.push({ chunk, generationId: gen, onHydrate });
    } else {
      for (const task of this.hydrationQueue) {
        if (task.chunk === chunk) {
          task.generationId = gen;
          task.onHydrate = onHydrate;
          break;
        }
      }
    }
    return gen;
  }

  processQueue(budgetMs = this.frameBudgetMs) {
    if (this.hydrationQueue.length === 0) return 0;
    const start = performance.now();
    let processed = 0;

    while (this.hydrationQueue.length > 0) {
      if (processed > 0 && performance.now() - start >= budgetMs) break;
      const task = this.hydrationQueue.shift();
      this._queuedSet.delete(task.chunk);

      // Generation-guarded cancellation: skip stale tasks if chunk unloaded or moved away
      if (task.generationId !== task.chunk.generationId || !this.activeChunks.has(task.chunk)) {
        this.scaleProfile.cancelledTasks++;
        continue;
      }

      if (typeof task.onHydrate === 'function') {
        task.onHydrate(task.chunk);
      }
      task.chunk.hydrated = true;
      task.chunk.show();
      processed++;
      this.scaleProfile.hydratedCount++;
    }

    this.scaleProfile.lastHydrationMs = performance.now() - start;
    return processed;
  }

  update() {
    this._prevActive.clear();
    for (const c of this.activeChunks) this._prevActive.add(c);
    this.activeChunks.clear();

    for (let i = 0; i < this.chunks.length; i++) {
      const chunk = this.chunks[i];
      const dist = chunk.distanceTo(this.playerX, this.playerZ);
      const active = dist <= this.renderDistance + this.hysteresis;

      chunk.collisionActive = dist <= this.collisionRadius;
      chunk.aiActive = dist <= this.aiRadius;

      if (dist <= this.nearThreshold) chunk.setLod('near');
      else if (dist <= this.midThreshold) chunk.setLod('mid');
      else chunk.setLod('far');

      if (active) {
        if (!chunk.hydrated) {
          this.scheduleHydration(chunk);
        } else {
          chunk.show();
        }
        this.activeChunks.add(chunk);
      } else if (dist > this.renderDistance + this.hysteresis * 2) {
        if (chunk.loaded || chunk.group.visible) {
          chunk.generationId++;
          chunk.hide();
          chunk.lodLevel = null;
          if (chunk.nearGroup) chunk.nearGroup.visible = false;
          if (chunk.midGroup) chunk.midGroup.visible = false;
          if (chunk.farGroup) chunk.farGroup.visible = false;
        }
      }
    }

    this._enteredScratch.length = 0;
    this._leftScratch.length = 0;
    for (const chunk of this.activeChunks) {
      if (!this._prevActive.has(chunk)) this._enteredScratch.push(chunk);
    }
    for (const chunk of this._prevActive) {
      if (!this.activeChunks.has(chunk)) this._leftScratch.push(chunk);
    }

    return { entered: this._enteredScratch, left: this._leftScratch };
  }

  isCollisionActiveAt(x, z) {
    const chunk = this.getChunkAt(x, z);
    return chunk ? chunk.collisionActive : true;
  }

  isAiActiveAt(x, z) {
    const chunk = this.getChunkAt(x, z);
    return chunk ? chunk.aiActive : false;
  }

  getProfilingMetrics() {
    return {
      ...this.scaleProfile,
      activeChunkCount: this.activeChunks.size,
      totalChunkCount: this.chunks.length,
      queuedHydrations: this.hydrationQueue.length,
      offChunkRecords: this.offChunkStore.records.size,
    };
  }

  unloadChunk(chunk) {
    if (!chunk) return;
    this.activeChunks.delete(chunk);
    chunk.unload();
  }

  getActiveChunks() {
    return [...this.activeChunks];
  }

  getChunkAt(x, z) {
    const cx = Math.max(0, Math.min(CHUNK_COUNT - 1, Math.floor((x + WORLD_HALF) / this.chunkSize)));
    const cz = Math.max(0, Math.min(CHUNK_COUNT - 1, Math.floor((z + WORLD_HALF) / this.chunkSize)));
    return this.chunks[cz * CHUNK_COUNT + cx] || null;
  }

  getChunkIndex(x, z) {
    const cx = Math.max(0, Math.min(CHUNK_COUNT - 1, Math.floor((x + WORLD_HALF) / this.chunkSize)));
    const cz = Math.max(0, Math.min(CHUNK_COUNT - 1, Math.floor((z + WORLD_HALF) / this.chunkSize)));
    return cz * CHUNK_COUNT + cx;
  }

  dispose() {
    this.hydrationQueue.length = 0;
    this._queuedSet.clear();
    this.offChunkStore.clear();
    for (const chunk of this.chunks) {
      chunk.unload();
      if (this.scene && chunk.group.parent === this.scene) {
        this.scene.remove(chunk.group);
      }
    }
    this.chunks = [];
    this.activeChunks.clear();
  }
}
