/**
 * DynoGhostRecorder — 30 Hz trajectory recorder for dyno trials and activities.
 * Pure functions, no DOM, no timers. Testable under node:test.
 */
export const DYNO_GHOST_HZ = 30;
export const DYNO_GHOST_MAX_SEC = 60;
export const DYNO_GHOST_MAX_BYTES = 4096;

export function createRecorder() {
  const maxFrames = DYNO_GHOST_HZ * DYNO_GHOST_MAX_SEC;
  return {
    frames: new Float32Array(maxFrames * 8),
    count: 0,
    maxFrames,
    hz: DYNO_GHOST_HZ,
  };
}

export function recordFrame(rec, x, z, yaw, speed, throttle, brake, slip) {
  if (!rec || rec.count >= rec.maxFrames) return rec;
  const off = rec.count * 8;
  rec.frames[off] = x;
  rec.frames[off + 1] = z;
  rec.frames[off + 2] = yaw;
  rec.frames[off + 3] = speed;
  rec.frames[off + 4] = throttle;
  rec.frames[off + 5] = brake;
  rec.frames[off + 6] = slip;
  rec.frames[off + 7] = 0; // reserved
  rec.count++;
  return rec;
}

export function serialize(rec) {
  if (!rec || rec.count === 0) return '';
  const slice = rec.frames.subarray(0, rec.count * 8);
  // base64 encode Float32Array
  const bytes = new Uint8Array(slice.buffer, slice.byteOffset, slice.byteLength);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

export function deserialize(b64) {
  if (!b64) return createRecorder();
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  const floats = new Float32Array(bytes.buffer);
  const rec = createRecorder();
  rec.count = Math.min(Math.floor(floats.length / 8), rec.maxFrames);
  for (let i = 0; i < rec.count * 8; i++) rec.frames[i] = floats[i];
  return rec;
}

export const DYNO_GHOST_RECORDER_VERSION = 1;