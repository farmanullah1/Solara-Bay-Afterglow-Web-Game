/**
 * Generic object pool for reusing objects of the same type.
 * Reduces garbage collection by recycling objects instead of creating/destroying them.
 *
 * @template T
 */
export class ObjectPool {
  /**
   * Create a new object pool.
   * @param {Function} createFn - Factory function that creates a new object
   * @param {Function} resetFn - Function to reset an object to its initial state
   * @param {number} maxSize - Maximum number of objects in the pool
   */
  constructor(createFn, resetFn, maxSize = 64) {
    /** @type {Function} Factory function that creates a new object */
    this.createFn = createFn;
    /** @type {Function} Function to reset an object to its initial state */
    this.resetFn = resetFn;
    /** @type {number} Maximum number of objects in the pool */
    this.maxSize = maxSize;
    /** @type {Array<T>} Pool of available objects */
    this.pool = [];
    /** @type {Array<T>} Active objects currently in use */
    this.active = [];
    /** @type {number} Number of objects currently created */
    this.count = 0;
  }

  /**
   * Acquire an object from the pool. Creates a new one if the pool is empty
   * and under maxSize, otherwise reuses an inactive object.
   * @returns {T} An object from the pool
   */
  acquire() {
    // Find an inactive object in the pool
    for (let i = 0; i < this.pool.length; i++) {
      const obj = this.pool[i];
      if (!obj._active) {
        obj._active = true;
        this.resetFn(obj);
        this.active.push(obj);
        return obj;
      }
    }

    // Create a new object if under max size
    if (this.count < this.maxSize) {
      const obj = this.createFn();
      obj._active = true;
      this.resetFn(obj);
      this.pool.push(obj);
      this.active.push(obj);
      this.count++;
      return obj;
    }

    // Pool exhausted - reuse the oldest active object
    const obj = this.active.shift();
    this.resetFn(obj);
    this.active.push(obj);
    return obj;
  }

  /**
   * Release an object back to the pool.
   * @param {T} obj - Object to release
   */
  release(obj) {
    const idx = this.active.indexOf(obj);
    if (idx !== -1) {
      this.active.splice(idx, 1);
      obj._active = false;
    }
  }

  /**
   * Release all active objects back to the pool.
   */
  releaseAll() {
    for (const obj of this.active) {
      obj._active = false;
    }
    this.active.length = 0;
  }

  /**
   * Get the number of active objects.
   * @returns {number} Number of active objects
   */
  getActiveCount() {
    return this.active.length;
  }

  /**
   * Get the total number of objects created.
   * @returns {number} Total object count
   */
  getCount() {
    return this.count;
  }

  /**
   * Dispose of the pool and release all objects.
   */
  dispose() {
    this.pool.length = 0;
    this.active.length = 0;
    this.count = 0;
  }
}
