import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SRGBColorSpace, TextureLoader, Vector2 } from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const shutterUrl = new URL('./assets/env/fire-shutter.glb', import.meta.url).href;
let shutterPromise;
const sharedGeometry = new WeakSet();
export const isSharedSourcedDoorGeometry = geometry => sharedGeometry.has(geometry);

function loadShutter() {
  if (!shutterPromise) shutterPromise = new GLTFLoader().loadAsync(shutterUrl).then(gltf => {
    gltf.scene.traverse(part => { if (part.isMesh) sharedGeometry.add(part.geometry); });
    return gltf;
  }).catch(error => { shutterPromise = null; throw error; });
  return shutterPromise;
}

function curtainFrom(template, { width = 2.16, copies = Math.max(1, Math.round(width / 1.08)) } = {}) {
  const curtain = new Group();
  curtain.name = 'curtain';
  const widen = width / (copies * 1.08);
  for (let index = 0; index < copies; index++) {
    const copy = template.clone(true);
    copy.traverse(part => {
      if (part.isMesh) part.material = Array.isArray(part.material)
        ? part.material.map(material => material.clone()) : part.material.clone();
    });
    copy.position.x = (index - (copies - 1) / 2) * 1.08 * widen;
    copy.scale.x = widen;
    curtain.add(copy);
  }
  // The scan sits on the floor and sticks out along +Z. Center it in the jamb.
  curtain.position.z = -0.15;
  return curtain;
}

async function mountShutters(visual, stage) {
  let gltf;
  try {
    gltf = await loadShutter();
  } catch (error) {
    console.warn('Fire shutter unavailable', error);
    return;
  }
  if (visual.stage !== stage) return;
  const template = gltf.scene.getObjectByName('rollershutter_door');
  if (!template) return;
  template.traverse(part => {
    if (!part.isMesh) return;
    part.castShadow = true;
    part.receiveShadow = true;
    if (part.material) {
      part.material.envMapIntensity = .55;
      part.material.needsUpdate = true;
    }
  });
  for (const holder of visual.sceneDoorHolders) {
    if (holder.userData.kind !== 'shutter') continue;
    holder.userData.curtain = curtainFrom(template, { width: holder.userData.leafWidth });
    holder.add(holder.userData.curtain);
    const leaf = holder.getObjectByName('leaf');
    if (leaf) leaf.visible = false;
    holder.userData.pose = undefined;
    holder.userData.curtainReady = true;
  }
  if (visual.door) {
    for (const child of visual.door.children) child.visible = false;
    visual.door.userData.curtain = curtainFrom(template, { width: 1.5984, copies: 1 });
    visual.door.add(visual.door.userData.curtain);
    visual.door.position.y = 0;
    visual.door.scale.set(1, 1, 1);
  }
}

async function mountWood(visual, stage) {
  const loader = new TextureLoader();
  const names = ['door-wood-color.jpg', 'door-wood-normal.jpg', 'door-wood-rough.jpg'];
  const results = await Promise.allSettled(names.map(name => loader.loadAsync(
    new URL('./assets/surfaces/' + name, import.meta.url).href
  )));
  const maps = results.filter(result => result.status === 'fulfilled').map(result => result.value);
  const failure = results.find(result => result.status === 'rejected');
  if (failure || visual.stage !== stage) {
    for (const texture of maps) texture.dispose();
    if (failure) console.warn('Wood door maps unavailable', failure.reason);
    return;
  }
  const anisotropy = Math.min(8, visual.renderer.capabilities.getMaxAnisotropy());
  const [map, normalMap, roughnessMap] = maps;
  visual.localTextures.push(...maps);
  map.colorSpace = SRGBColorSpace;
  for (const texture of maps) {
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
  }
  const wood = new MeshStandardMaterial({
    map, normalMap, roughnessMap, roughness: .92, metalness: .04,
    normalScale: new Vector2(1.05, 1.05), envMapIntensity: .42
  });
  const edge = visual.materials.low;
  for (const holder of visual.sceneDoorHolders) {
    if (holder.userData.kind !== 'wood') continue;
    const leaf = holder.getObjectByName('leaf');
    if (!leaf) continue;
    for (const child of [...leaf.children]) leaf.remove(child);
    const width = holder.userData.leafWidth;
    const slab = new Mesh(new BoxGeometry(width, 2.28, 0.058), [edge, edge, edge, edge, wood, wood]);
    slab.position.set(width / 2, 1.16, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    leaf.add(slab);
    const stile = visual.materials.lacquer;
    // Both faces stay modeled: a return trip must not expose an unfinished
    // reverse face or a handle that exists only on the corridor side.
    for (const side of [-1,1]) {
      for (const y of [1.72, .72]) {
        const rail = new Mesh(new BoxGeometry(width * .78, .07, .02), stile);
        rail.position.set(width / 2, y, side * .034); rail.castShadow = true; leaf.add(rail);
      }
      const kick = new Mesh(new BoxGeometry(width * .86, .16, .018), visual.materials.dark);
      kick.position.set(width / 2, .22, side * .032); kick.castShadow = true; leaf.add(kick);
      const plate = new Mesh(new BoxGeometry(.064,.26,.012),visual.materials.steel);
      plate.position.set(width*.8,1.02,side*.036); leaf.add(plate);
      const pull = new Mesh(new BoxGeometry(.034, .2, .042), visual.materials.brass);
      pull.position.set(width * .8, 1.02, side * .062); pull.castShadow = true; leaf.add(pull);
    }
    for (const y of [.32,1.16,2.04]) {
      const pin = new Mesh(new CylinderGeometry(.014,.014,.12,12),visual.materials.brass);
      pin.position.set(.015,y,0);pin.castShadow=true;leaf.add(pin);
      const hinge = new Mesh(new BoxGeometry(.06,.10,.012),visual.materials.steel);
      hinge.position.set(.032,y,-.035);leaf.add(hinge);
    }
  }
}

export function mountSourcedDoors(visual) {
  const stage = visual.stage;
  return Promise.all([
    mountShutters(visual, stage),
    visual.sceneDoorHolders.some(holder => holder.userData.kind === 'wood') ? mountWood(visual, stage) : null
  ]);
}
