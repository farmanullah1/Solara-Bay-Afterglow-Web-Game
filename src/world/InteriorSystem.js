export { InteriorManager } from './InteriorManager.js';
import { InteriorManager } from './InteriorManager.js';

export function createInteriorManager(scene, worldBuilder, renderer) {
  const manager = new InteriorManager(scene, worldBuilder);
  manager.renderer = renderer;
  return manager;
}