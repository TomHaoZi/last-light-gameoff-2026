import {Group, InstancedMesh, Matrix4, Mesh} from 'three';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';

const url = new URL('./assets/env/service-equipment.glb', import.meta.url);
let template;
function workshop() {
  // Cache the CPU-only, never-mounted source. Level teardown disposes everything
  // on the stage, so the mounted section owns its own buffers and finishes.
  return template ??= new GLTFLoader().loadAsync(url.href).then(({scene}) => {
    const sections = new Map();
    scene.updateMatrixWorld(true);
    for (const root of scene.children) {
      const parts = [];
      root.traverse(p => { if (p.isMesh) parts.push(p); });
      if (parts.length) sections.set(root.name, parts);
    }
    return sections;
  }).catch(error => {
    template = null;
    console.warn('Service equipment unavailable; retaining the local fittings.', error);
    return null;
  });
}

// Points are matrices in the receiving parent's coordinates. Validate the
// entire requested set before swapping anything (e.g. sign cases and hangers).
export async function mountServiceEquipment(visual, parent, plans) {
  const stage = visual.stage;
  if (!plans.length) return false;
  const sections = await workshop();
  if (visual.stage !== stage || !plans.every(p => sections?.has(p.key) && p.points.length)) return false;
  const localMaterials = new Map();
  for (const {key, points, castShadow = true} of plans) {
    const group = new Group();
    group.name = 'Service equipment: ' + key;
    for (const part of sections.get(key)) {
      const geo = part.geometry.clone();
      let material = localMaterials.get(part.material);
      if (!material) {
        material = part.material.name === 'Equipment light' ? visual.materials.lamp : part.material.clone();
        localMaterials.set(part.material, material);
      }
      let mesh;
      if (points.length === 1) {
        mesh = new Mesh(geo, material);
        mesh.matrixAutoUpdate = false;
        mesh.matrix.multiplyMatrices(points[0], part.matrixWorld);
        mesh.matrixWorldNeedsUpdate = true;
      } else {
        mesh = new InstancedMesh(geo, material, points.length);
        const transform = new Matrix4();
        points.forEach((point, i) => mesh.setMatrixAt(i, transform.multiplyMatrices(point, part.matrixWorld)));
        mesh.computeBoundingSphere();
      }
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      group.add(mesh);
    }
    parent.add(group);
  }
  // Commit synchronously while still on the captured stage: no stale fallback
  // changes or phase-independent rerender after a chapter switch.
  for (const plan of plans) plan.onMount?.();
  visual.overlayFrame = null;
  visual.renderer.shadowMap.needsUpdate = true;
  return true;
}

export function replaceServiceEquipment(visual, key, fallback, offsets = [0], castShadow = true) {
  fallback.updateMatrix();
  const points = offsets.map(z => fallback.matrix.clone().multiply(new Matrix4().makeTranslation(0, 0, z)));
  return mountServiceEquipment(visual, fallback.parent, [{key, points, castShadow, onMount() { fallback.visible = false; }}]);
}
