import * as THREE from 'three';
import { clamp } from '../engine/Time.js';

const WORLD_SIZE = 252;
const ROAD_GAP = 30;
const ROAD_WIDTH = 12;

const mat = (color, roughness = 0.82, metalness = 0.02, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

const shared = {
  ground: mat(0x777d7d),
  road: mat(0x202833, 0.96),
  sidewalk: mat(0xa0a2a0),
  lane: mat(0xf5d3a6, 0.7, 0.05),
  white: mat(0xe9e9e4, 0.5),
  dark: mat(0x111722, 0.7),
  glass: new THREE.MeshPhysicalMaterial({ color: 0x5f9ca7, roughness: 0.22, metalness: 0.25, transparent: true, opacity: 0.78 }),
  palm: mat(0x245d4e),
  trunk: mat(0x88654d),
};

const buildingCollision = [];
const palmRecords = [];
const tempObject = new THREE.Object3D();

function createFacadeTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 512;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 256, 512);
  g.addColorStop(0, '#5d6574'); g.addColorStop(0.55, '#313d50'); g.addColorStop(1, '#182537');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 512);
  ctx.fillStyle = 'rgba(255,255,255,.1)';
  for (let x = 0; x <= 256; x += 64) ctx.fillRect(x, 0, 3, 512);
  for (let y = 0; y <= 512; y += 64) ctx.fillRect(0, y, 256, 3);
  for (let y = 12; y < 500; y += 32) {
    for (let x = 10; x < 250; x += 32) {
      const n = Math.random();
      ctx.fillStyle = n > 0.35 ? (n > 0.8 ? 'rgba(255,205,148,.92)' : 'rgba(167,208,219,.54)') : 'rgba(9,17,30,.85)';
      ctx.fillRect(x, y, 18, 19);
      ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fillRect(x + 2, y + 2, 14, 1);
    }
  }
  const texture = new THREE.CanvasTexture(c);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 4;
  return texture;
}

function addGroundAndCoast(worldGroup, scene) {
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE), shared.ground);
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.16; ground.receiveShadow = true; worldGroup.add(ground);
  const promenade = new THREE.Mesh(new THREE.PlaneGeometry(35, WORLD_SIZE), mat(0xb5a89b, 0.95));
  promenade.rotation.x = -Math.PI / 2; promenade.position.set(-111, -0.105, 0); worldGroup.add(promenade);
  const waterUniforms = { uTime: { value: 0 } };
  const waterMat = new THREE.ShaderMaterial({
    uniforms: waterUniforms,
    vertexShader: `varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
    fragmentShader: `uniform float uTime; varying vec2 vUv; void main(){float a=sin(vUv.x*42.0+uTime*0.55)*0.035+sin(vUv.y*65.0-uTime*0.7)*0.025;float glint=pow(max(0.0,sin((vUv.x+vUv.y)*72.0+uTime)),18.0)*0.11;vec3 deep=vec3(0.025,0.15,0.23);vec3 light=vec3(0.16,0.38,0.46);vec3 col=mix(deep,light,clamp(vUv.y*0.6+0.2+a+glint,0.0,1.0));gl_FragColor=vec4(col,1.0);}`
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(130, WORLD_SIZE + 25, 1, 1), waterMat);
  water.rotation.x = -Math.PI / 2; water.position.set(-193, -0.24, 0); worldGroup.add(water);
  worldGroup.userData = worldGroup.userData || {};
  worldGroup.userData.waterUniforms = waterUniforms;

  const roadGeo = new THREE.PlaneGeometry(WORLD_SIZE, ROAD_WIDTH);
  const roadsX = new THREE.InstancedMesh(roadGeo, shared.road, 7);
  const roadsZ = new THREE.InstancedMesh(roadGeo, shared.road, 7);
  for (let i = -3; i <= 3; i++) {
    tempObject.position.set(0, -0.095, i * ROAD_GAP); tempObject.rotation.set(-Math.PI / 2, 0, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); roadsX.setMatrixAt(i + 3, tempObject.matrix);
    tempObject.position.set(i * ROAD_GAP, -0.094, 0); tempObject.rotation.set(-Math.PI / 2, 0, Math.PI / 2); tempObject.updateMatrix(); roadsZ.setMatrixAt(i + 3, tempObject.matrix);
  }
  roadsX.instanceMatrix.needsUpdate = true; roadsZ.instanceMatrix.needsUpdate = true; worldGroup.add(roadsX, roadsZ);
  const dashGeo = new THREE.BoxGeometry(3.2, 0.035, 0.16);
  const dashCount = 7 * 16 * 2;
  const dashes = new THREE.InstancedMesh(dashGeo, shared.lane, dashCount);
  let d = 0;
  for (let laneIndex = -3; laneIndex <= 3; laneIndex++) {
    for (let k = -8; k < 8; k++) {
      tempObject.position.set(k * 15 + 7.5, -0.06, laneIndex * ROAD_GAP); tempObject.rotation.set(0, 0, 0); tempObject.scale.set(1, 1, 1); tempObject.updateMatrix(); dashes.setMatrixAt(d++, tempObject.matrix);
      tempObject.position.set(laneIndex * ROAD_GAP, -0.06, k * 15 + 7.5); tempObject.rotation.set(0, Math.PI / 2, 0); tempObject.updateMatrix(); dashes.setMatrixAt(d++, tempObject.matrix);
    }
  }
  dashes.count = d; dashes.instanceMatrix.needsUpdate = true; worldGroup.add(dashes);

  for (let i = 0; i < 4; i++) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(10, 0.45, 24 + i * 4), mat(0x8a7969));
    pier.position.set(-94, 0.05, -78 + i * 50); worldGroup.add(pier);
    for (let j = 0; j < 5; j++) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(.22, .27, 2.6, 6), shared.trunk);
      post.position.set(-98.7, -1.0, -86 + i * 50 + j * 5); worldGroup.add(post);
    }
  }
}

function addBuildings(worldGroup) {
  const texture = createFacadeTexture();
  const buildingMat = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.88, metalness: 0.06 });
  const maxBuildings = 80;
  const buildings = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), buildingMat, maxBuildings);
  buildings.castShadow = false; buildings.receiveShadow = true;
  let count = 0;
  const palettes = [0xc4a4a0, 0x91a6b2, 0xc6b78f, 0x9e95ba, 0xb0a49a, 0x849b93];
  const rand = (min, max) => min + Math.random() * (max - min);
  const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  for (let bx = -4; bx < 4; bx++) {
    for (let bz = -4; bz < 4; bz++) {
      const centerX = bx * ROAD_GAP + ROAD_GAP / 2;
      const centerZ = bz * ROAD_GAP + ROAD_GAP / 2;
      if (centerX < -55 && Math.random() < 0.86) continue;
      if (Math.abs(centerX) < 25 && Math.abs(centerZ) < 25 && Math.random() < 0.7) continue;
      const width = rand(8, 15.5), depth = rand(8, 15.5), height = rand(15, centerX > 45 ? 70 : 48);
      const x = centerX + rand(-3.2, 3.2), z = centerZ + rand(-3.2, 3.2);
      tempObject.position.set(x, height / 2 - 0.12, z);
      tempObject.rotation.set(0, Math.round(rand(0, 3)) * Math.PI / 2, 0);
      tempObject.scale.set(width, height, depth); tempObject.updateMatrix();
      buildings.setMatrixAt(count, tempObject.matrix);
      const palette = palettes[Math.floor(Math.random() * palettes.length)];
      const tint = new THREE.Color(palette); tint.multiplyScalar(rand(.82, 1.12));
      buildings.setColorAt(count, tint);
      buildingCollision.push({ x, z, hx: width * .5 + 1.5, hz: depth * .5 + 1.5, h: height });
      count++;
    }
  }
  buildings.count = count; buildings.instanceMatrix.needsUpdate = true; if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
  worldGroup.add(buildings);

  for (let i = 0; i < 9; i++) {
    const x = -77 + (i % 3) * 10, z = -90 + Math.floor(i / 3) * 72;
    if (x < -62) {
      const shop = new THREE.Mesh(new THREE.BoxGeometry(7, 5 + (i % 2) * 2, 9), mat([0xc78e77,0x8d9ca6,0xb6a084][i % 3]));
      shop.position.set(x, shop.geometry.parameters.height / 2, z); shop.castShadow = true; worldGroup.add(shop);
      buildingCollision.push({ x, z, hx: 4.8, hz: 5.8, h: 7 });
    }
  }
}

function addPalm(x, z, scale = 1) {
  palmRecords.push({ x, z, scale, lean: (Math.random() - 0.5) * 0.16 });
}

function buildPalmInstances(worldGroup) {
  if (!palmRecords.length) return;
  const trunkGeo = new THREE.CylinderGeometry(.22, .36, 5.2, 7);
  const leafGeo = new THREE.ConeGeometry(.45, 4.8, 5, 1);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x28634d, roughness: .84, side: THREE.DoubleSide });
  const trunks = new THREE.InstancedMesh(trunkGeo, shared.trunk, palmRecords.length);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, palmRecords.length * 7);
  trunks.castShadow = false; leaves.castShadow = false;
  let leafIndex = 0;
  for (let i = 0; i < palmRecords.length; i++) {
    const p = palmRecords[i];
    tempObject.position.set(p.x, 2.5 * p.scale, p.z);
    tempObject.rotation.set(0, 0, p.lean); tempObject.scale.set(p.scale, p.scale, p.scale); tempObject.updateMatrix();
    trunks.setMatrixAt(i, tempObject.matrix);
    for (let j = 0; j < 7; j++) {
      const a = (j / 7) * Math.PI * 2;
      tempObject.position.set(p.x + Math.cos(a) * 1.65 * p.scale, 5.15 * p.scale, p.z + Math.sin(a) * 1.65 * p.scale);
      tempObject.rotation.set(Math.sin(a) * .72, a, -Math.cos(a) * .72);
      tempObject.scale.set(p.scale, p.scale, p.scale); tempObject.updateMatrix();
      leaves.setMatrixAt(leafIndex++, tempObject.matrix);
    }
  }
  trunks.instanceMatrix.needsUpdate = true; leaves.instanceMatrix.needsUpdate = true;
  worldGroup.add(trunks, leaves);
}

function addStreetFurniture(worldGroup) {
  const rand = (min, max) => min + Math.random() * (max - min);
  for (let i = 0; i < 22; i++) {
    const x = -98 + Math.random() * 20;
    const z = -112 + i * 10 + rand(-2, 2);
    addPalm(x, z, rand(.82, 1.08));
  }
  for (let i = 0; i < 12; i++) {
    const x = -48 + (i % 4) * 14;
    const z = -42 + Math.floor(i / 4) * 35;
    addPalm(x, z, rand(.76, .95));
  }
  buildPalmInstances(worldGroup);

  const poleGeo = new THREE.CylinderGeometry(.09, .13, 5.6, 6);
  const poleMat = mat(0x34414a, .5, .38);
  const armGeo = new THREE.BoxGeometry(1.7, .12, .12);
  const lampGeo = new THREE.SphereGeometry(.24, 8, 6);
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffd29b, emissive: 0xff9f63, emissiveIntensity: 1.4 });
  const positions = [];
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
    if (Math.random() < .35) continue;
    positions.push({ x: i * ROAD_GAP + 8.3, z: j * ROAD_GAP + 8.3 });
  }
  const poles = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);
  const arms = new THREE.InstancedMesh(armGeo, poleMat, positions.length);
  const lamps = new THREE.InstancedMesh(lampGeo, lampMat, positions.length);
  positions.forEach((p, i) => {
    tempObject.position.set(p.x, 2.8, p.z); tempObject.rotation.set(0, 0, 0); tempObject.scale.set(1,1,1); tempObject.updateMatrix(); poles.setMatrixAt(i, tempObject.matrix);
    tempObject.position.set(p.x + .7, 5.35, p.z); tempObject.updateMatrix(); arms.setMatrixAt(i, tempObject.matrix);
    tempObject.position.set(p.x + 1.45, 5.2, p.z); tempObject.updateMatrix(); lamps.setMatrixAt(i, tempObject.matrix);
  });
  poles.instanceMatrix.needsUpdate = true; arms.instanceMatrix.needsUpdate = true; lamps.instanceMatrix.needsUpdate = true;
  worldGroup.add(poles, arms, lamps);
  for (const p of [{x:-91,z:-72},{x:-91,z:32},{x:-45,z:2},{x:53,z:-45}]) {
    const glow = new THREE.PointLight(0xffa66e, .42, 12, 2); glow.position.set(p.x,5.1,p.z); worldGroup.add(glow);
  }
}

function collidesWithBuildings(pos, radius = .65) {
  if (Math.abs(pos.x) > 120 || Math.abs(pos.z) > 120) return true;
  for (const b of buildingCollision) {
    if (Math.abs(pos.x - b.x) < b.hx + radius && Math.abs(pos.z - b.z) < b.hz + radius) return true;
  }
  return false;
}

function addMarinaSign(worldGroup) {
  const signCanvas = document.createElement('canvas'); signCanvas.width = 512; signCanvas.height = 128;
  const sctx = signCanvas.getContext('2d'); sctx.fillStyle = '#172b39'; sctx.fillRect(0,0,512,128); sctx.strokeStyle = '#ffb58d'; sctx.lineWidth = 5; sctx.strokeRect(5,5,502,118);
  sctx.fillStyle = '#ffe0bd'; sctx.font = '800 43px Arial'; sctx.textAlign = 'center'; sctx.fillText('SOLARA MARINA', 256, 78);
  const signTexture = new THREE.CanvasTexture(signCanvas); signTexture.colorSpace = THREE.SRGBColorSpace;
  const board = new THREE.Mesh(new THREE.BoxGeometry(13,.12,2.8), mat(0x263b48)); board.position.set(-68,6,-110); worldGroup.add(board);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(12.8,2.4), new THREE.MeshBasicMaterial({ map: signTexture })); sign.position.set(-68,6,-108.54); worldGroup.add(sign);
}

function addSunAndHalo(worldGroup) {
  const sunBall = new THREE.Mesh(new THREE.SphereGeometry(7.5, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffbd8f }));
  sunBall.position.set(-80, 65, -145); worldGroup.add(sunBall);
  const halo = new THREE.Mesh(new THREE.SphereGeometry(12, 20, 16), new THREE.MeshBasicMaterial({ color: 0xffa57e, transparent: true, opacity: .12, side: THREE.BackSide }));
  halo.position.copy(sunBall.position); worldGroup.add(halo);
}

export class WorldBuilder {
  constructor(worldGroup, scene) {
    this.worldGroup = worldGroup;
    this.scene = scene;
  }

  build() {
    addGroundAndCoast(this.worldGroup, this.scene);
    addBuildings(this.worldGroup);
    addStreetFurniture(this.worldGroup);
    addSunAndHalo(this.worldGroup);
    addMarinaSign(this.worldGroup);
  }

  getBuildingCollision() { return buildingCollision; }
  getWaterUniforms() { return this.worldGroup.userData && this.worldGroup.userData.waterUniforms; }
  collidesWithBuildings(pos, radius) { return collidesWithBuildings(pos, radius); }
}
