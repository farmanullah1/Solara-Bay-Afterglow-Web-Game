import * as THREE from 'three';

// Chunk size in world units. The playable district is 252x252; we split it
// into a 4x4 grid of 64x64 chunks with a 1-chunk hysteresis ring.
const CHUNK_SIZE = 64;
const WORLD_HALF = 126;
const CHUNK_COUNT = 4; // 4x4 grid covers 256x256

// A chunk describes a spatial region of the world.
export class Chunk {
  constructor(cx, cz) {
    this.cx = cx; // chunk grid x index
    this.cz = cz; // chunk grid z index
    this.minX = cx * CHUNK_SIZE - WORLD_HALF;
    this.maxX = this.minX + CHUNK_SIZE;
    this.minZ = cz * CHUNK_SIZE - WORLD_HALF;
    this.maxZ = this.minZ + CHUNK_SIZE;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.loaded = false;
    this.lodLevel = 'far'; // 'near' | 'mid' | 'far'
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
    this.loaded = true;
  }

  hide() {
    if (this.group.visible) this.group.visible = false;
  }
}

export class WorldStreamer {
  constructor(scene, chunkSize = CHUNK_SIZE) {
    this.scene = scene;
    this.chunkSize = chunkSize;
    this.chunks = [];
    this.activeChunks = new Set();
    this.renderDistance = 110; // world units
    this.hysteresis = 20; // world units
    this.playerX = 0;
    this.playerZ = 0;

    // Build the chunk grid
    for (let cz = 0; cz < CHUNK_COUNT; cz++) {
      for (let cx = 0; cx < CHUNK_COUNT; cx++) {
        const chunk = new Chunk(cx, cz);
        this.chunks.push(chunk);
        this.scene.add(chunk.group);
      }
    }
  }

  setPlayerPosition(x, z) {
    this.playerX = x;
    this.playerZ = z;
    this.update();
  }

  setRenderDistance(distance) {
    this.renderDistance = distance;
  }

  update() {
    const prevActive = new Set(this.activeChunks);
    this.activeChunks.clear();

    for (const chunk of this.chunks) {
      const dist = chunk.distanceTo(this.playerX, this.playerZ);
      const active = dist <= this.renderDistance + this.hysteresis;

      // Determine LOD level
      if (dist <= 40) chunk.lodLevel = 'near';
      else if (dist <= 80) chunk.lodLevel = 'mid';
      else chunk.lodLevel = 'far';

      if (active) {
        chunk.show();
        this.activeChunks.add(chunk);
      } else if (dist > this.renderDistance + this.hysteresis * 2) {
        chunk.hide();
      }
    }

    // Return chunks that changed state (entered/left active set)
    const entered = [];
    const left = [];
    for (const chunk of this.activeChunks) {
      if (!prevActive.has(chunk)) entered.push(chunk);
    }
    for (const chunk of prevActive) {
      if (!this.activeChunks.has(chunk)) left.push(chunk);
    }

    return { entered, left };
  }

  getActiveChunks() {
    return [...this.activeChunks];
  }

  getChunkAt(x, z) {
    const cx = Math.floor((x + WORLD_HALF) / this.chunkSize);
    const cz = Math.floor((z + WORLD_HALF) / this.chunkSize);
    return this.chunks.find(c => c.cx === cx && c.cz === cz) || null;
  }

  getChunkIndex(x, z) {
    const cx = Math.floor((x + WORLD_HALF) / this.chunkSize);
    const cz = Math.floor((z + WORLD_HALF) / this.chunkSize);
    return cz * CHUNK_COUNT + cx;
  }
}
