import { Group, SRGBColorSpace, TextureLoader } from 'three';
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

const woodUrl = new URL('./assets/env/registry-double-face.glb', import.meta.url).href;
const woodWidth = 1.36; // Blender's authored hinge-to-latch distance, in metres.
let woodPromise;
function loadWood() {
  if (!woodPromise) woodPromise = new GLTFLoader().loadAsync(woodUrl).then(({ scene }) => {
    const parts = scene.children;
    const datums = new Set(parts.map(part => part.userData.doorDatum));
    if (!['Field', 'Index', 'Mortise', 'Pintle'].every(key => datums.has(key)) ||
        !parts.every(part => part.isMesh && part.material?.isMeshStandardMaterial) ||
        !parts.some(part => part.material.name === 'Registry_Veneer' && part.geometry.attributes.uv)) {
      throw Error('Incomplete authored door');
    }
    for (const part of parts) sharedGeometry.add(part.geometry);
    return parts;
  }).catch(error => { woodPromise = null; throw error; });
  return woodPromise;
}

async function mountWood(visual, stage) {
  const loader = new TextureLoader();
  const names = ['door-wood-color.jpg', 'door-wood-normal.jpg', 'door-wood-rough.jpg'];
  const [model, ...textures] = await Promise.allSettled([loadWood(), ...names.map(name =>
    loader.loadAsync(new URL('./assets/surfaces/' + name, import.meta.url).href))]);
  const failed = [model, ...textures].find(result => result.status === 'rejected');
  if (failed || visual.stage !== stage) {
    for (const result of textures) if (result.status === 'fulfilled') result.value.dispose();
    if (failed) console.warn('Wood door unavailable; retaining fallback leaf', failed.reason);
    return;
  }
  const maps = textures.map(result => result.value);
  const [map, normalMap, roughnessMap] = maps;
  map.colorSpace = SRGBColorSpace;
  const anisotropy = Math.min(8, visual.renderer.capabilities.getMaxAnisotropy());
  for (const texture of maps) {
    texture.flipY = false; // GLB texture coordinates, not Three BoxGeometry UVs.
    texture.anisotropy = anisotropy;
    texture.needsUpdate = true;
  }
  visual.localTextures.push(...maps);
  const stageMaterials = new Map();
  for (const holder of visual.sceneDoorHolders) {
    if (holder.userData.kind !== 'wood') continue;
    const leaf = holder.getObjectByName('leaf');
    if (!leaf) continue;
    const width = holder.userData.leafWidth;
    const group = new Group(); group.name = 'RegistryDoor';
    for (const part of model.value) {
      const copy = part.clone(false);
      // Widen only the joinery. Move the lock and card to their new mounting
      // lines without deforming the brasswork, and keep the pintle at x=0.
      switch (part.userData.doorDatum) {
        case 'Field': copy.scale.x = width / woodWidth; break;
        case 'Mortise': copy.position.x = width; break;
        case 'Index': copy.position.x = width / 2; break;
      }
      if (!stageMaterials.has(part.material)) {
        const m = part.material.clone();
        if (m.name === 'Registry_Veneer') {
          Object.assign(m, {map, normalMap, roughnessMap, roughness: .92, envMapIntensity: .42});
          m.color.setHex(0xffffff); // Original JPEG supplies the finished wood colour.
          m.normalScale.setScalar(1.05);
        }
        stageMaterials.set(part.material, m);
      }
      copy.material = stageMaterials.get(part.material);
      copy.castShadow = copy.receiveShadow = true;
      group.add(copy);
    }
    // The engine owns the leaf's hinge, swing sign, progress and blocking.
    // Swap only its contents, including if the async load ends mid-swing.
    leaf.clear(); leaf.add(group);
  }
}

export function mountSourcedDoors(visual) {
  const stage = visual.stage;
  return Promise.all([
    mountShutters(visual, stage),
    visual.sceneDoorHolders.some(holder => holder.userData.kind === 'wood') ? mountWood(visual, stage) : null
  ]);
}
