/**
 * Uniform 2D spatial hash grid for fast O(1) amortized nearby-actor, prop,
 * and collision queries without N^2 brute-force checks.
 */
export class SpatialGrid2D {
  /**
   * @param {number} cellSize - Cell width/depth in world meters (default: 18)
   */
  constructor(cellSize = 18) {
    this.cellSize = Math.max(2, cellSize);
    this.invCellSize = 1 / this.cellSize;
    /** @type {Map<number, Array<{item: any, x: number, z: number, r: number, id: number}>>} */
    this.cells = new Map();
    this._entries = [];
    this._pool = [];
    this._stamp = 1;
    this._seenStamp = new Map();
  }

  _hash(cx, cz) {
    // Shift into positive range [-2048..2047] and pack safely into 32-bit int
    return (((cx + 2048) & 0xffff) << 16) | ((cz + 2048) & 0xffff);
  }

  clear() {
    for (const bucket of this.cells.values()) {
      bucket.length = 0;
    }
    this._pool.push(...this._entries);
    this._entries.length = 0;
  }

  /**
   * Insert an entity/prop at (x, z) with bounding radius r.
   */
  insert(item, x, z, r = 0.5) {
    const entry = this._pool.length > 0 ? this._pool.pop() : { item: null, x: 0, z: 0, r: 0, id: 0, stamp: 0 };
    entry.item = item;
    entry.x = x;
    entry.z = z;
    entry.r = r;
    entry.id = this._entries.length;
    entry.stamp = 0;
    this._entries.push(entry);

    const minCx = Math.floor((x - r) * this.invCellSize);
    const maxCx = Math.floor((x + r) * this.invCellSize);
    const minCz = Math.floor((z - r) * this.invCellSize);
    const maxCz = Math.floor((z + r) * this.invCellSize);

    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const key = this._hash(cx, cz);
        let bucket = this.cells.get(key);
        if (!bucket) {
          bucket = [];
          this.cells.set(key, bucket);
        }
        bucket.push(entry);
      }
    }
  }

  /**
   * Query all items whose bounding circle potentially overlaps (x, z, radius).
   * Returns deduplicated array of items.
   */
  queryRadius(x, z, radius, out = []) {
    out.length = 0;
    const stamp = ++this._stamp;
    const minCx = Math.floor((x - radius) * this.invCellSize);
    const maxCx = Math.floor((x + radius) * this.invCellSize);
    const minCz = Math.floor((z - radius) * this.invCellSize);
    const maxCz = Math.floor((z + radius) * this.invCellSize);

    for (let cz = minCz; cz <= maxCz; cz++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.cells.get(this._hash(cx, cz));
        if (!bucket || bucket.length === 0) continue;
        for (let i = 0; i < bucket.length; i++) {
          const e = bucket[i];
          if (e.stamp === stamp) continue;
          e.stamp = stamp;
          const dx = e.x - x;
          const dz = e.z - z;
          const maxD = radius + e.r;
          if (dx * dx + dz * dz <= maxD * maxD) {
            out.push(e.item);
          }
        }
      }
    }
    return out;
  }

  size() {
    return this._entries.length;
  }
}
