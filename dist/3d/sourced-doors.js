import { Float32BufferAttribute, Group, SRGBColorSpace, TextureLoader } from 'three';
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

// Add both faces to the existing Field brass batch once, before instancing.
// The GLB has two full-width panels and a split crown, all at |z| = 39.5 mm.
function inlayPanels(geometry) {
  const { position, normal } = geometry.attributes;
  if (!geometry.index || !normal || Object.keys(geometry.attributes).length !== 2) return;
  const vertices = Array.from(position.array), normals = Array.from(normal.array);
  const indices = Array.from(geometry.index.array);
  const panels = [
    [.175, 1.165, .33, .75], [.175, 1.165, 1.01, 1.37],
    [.175, .585, 1.68, 2.06], [.76, 1.165, 1.68, 2.06]
  ];
  for (const side of [1, -1]) for (const [left, right, bottom, top] of panels) {
    // A low rounded ridge catches the light as the door swings. Sink both
    // edges into the veneer rather than laying coplanar strips over it.
    for (const step of [-1, 0, 1]) {
      const inset = .028 + step * .004, cut = .04 - step * .00234;
      const l = left + inset, r = right - inset, b = bottom + inset, t = top - inset;
      const ring = [[l+cut,b], [r-cut,b], [r,b+cut], [r,t-cut],
                    [r-cut,t], [l+cut,t], [l,t-cut], [l,b+cut]];
      const start = vertices.length / 3;
      for (let i = 0; i < 8; i++) {
        const angle = (i - 2.5) * Math.PI / 4;
        vertices.push(...ring[i], side * (step === 0 ? .0415 : .0393));
        normals.push(-step * .6 * Math.cos(angle), -step * .6 * Math.sin(angle),
          side * (step === 0 ? 1 : .8));
        if (step === -1) continue;
        const a = start + i, next = start + (i + 1) % 8;
        if (side === 1) indices.push(a-8, next-8, next, a-8, next, a);
        else indices.push(a-8, next, next-8, a-8, a, next);
      }
    }
  }
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

function loadWood() {
  if (!woodPromise) woodPromise = new GLTFLoader().loadAsync(woodUrl).then(({ scene }) => {
    const parts = scene.children;
    const datums = new Set(parts.map(part => part.userData.doorDatum));
    if (!['Field', 'Index', 'Mortise', 'Pintle'].every(key => datums.has(key)) ||
        !parts.every(part => part.isMesh && part.material?.isMeshStandardMaterial) ||
        !parts.some(part => part.material.name === 'Registry_Veneer' && part.geometry.attributes.uv)) {
      throw Error('Incomplete authored door');
    }
    const brass = parts.find(part => part.userData.doorDatum === 'Field' &&
      part.material.name === 'Satin_old_brass');
    if (brass) inlayPanels(brass.geometry);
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
