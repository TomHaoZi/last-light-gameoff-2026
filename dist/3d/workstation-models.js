import { Group } from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
// Floor origin, +Z outwards; the instrument feet land on the cabinet's machined shelf.
const mounts = [
  { type: 'pressure', instrument: 'station-pressure-service', stand: 'station-pressure-stand', right: .225, height: 1.185, front: .015 },
  { type: 'timeclock', instrument: 'station-timeclock-service', stand: 'station-timeclock-stand', right: .198, height: 1.006, front: .102 },
  { type: 'flow', instrument: 'station-flow-service', stand: 'station-flow-stand', right: .202, height: 1.181, front: .022 }
];

function discard(template) {
  const geometries = new Set(), materials = new Set();
  template?.traverse(part => {
    if (!part.isMesh) return;
    geometries.add(part.geometry);
    for (const mat of [].concat(part.material)) materials.add(mat);
  });
  for (const item of geometries) item.dispose();
  for (const item of materials) item.dispose();
}

async function load(file) {
  try {
    return (await loader.loadAsync(new URL('./assets/env/' + file + '.glb', import.meta.url).href)).scene;
  } catch (error) {
    console.warn('Could not load ' + file, error);
    return null;
  }
}

export async function mountWorkstations(visual) {
  const { theme, stage } = visual, mount = mounts[theme];
  if (!mount || visual.crimson) return false;
  const slots = visual.decoded.stations.map(tile => ({ tile, record: visual.objects.get(tile.key || tile.kind) }))
    .filter(({record}) => record?.kind === 'station');
  if (!slots.length) return false;
  const name = 'station-' + mount.type;
  // Never stack a Blender cabinet over an unisolated neutral batch. The lens,
  // dynamic plaque and outlet belong to the simulation, not to the fallback.
  const [instrument, stand] = await Promise.all([load(mount.instrument),
    slots.some(({record}) => record.standFallback) ? load(mount.stand) : null]);
  if (stage !== visual.stage || !instrument?.getObjectByName('Mechanism')) {
    discard(stand); discard(instrument); return false;
  }
  const hasBody = stand?.getObjectByName('Stand_' + mount.type) && stand.getObjectByName('Action_' + mount.type);
  if (!hasBody) discard(stand);
  for (const {tile,record} of slots) {
    const { x, z, dx, dz } = visual.edgeOffset(tile, .73);
    const frame = new Group();
    frame.name = name + '-' + (tile.key || tile.kind);
    frame.rotation.y = Math.atan2(-dx, -dz);
    frame.position.set(x, 0, z);
    const model = instrument.clone(true);
    model.position.set(mount.right, mount.height, mount.front);
    frame.add(model);
    if (hasBody && record.standFallback) {
      const cabinet = stand.clone(true), action = cabinet.getObjectByName('Action_' + mount.type);
      frame.add(cabinet);
      const axis = theme === 1 ? 'x' : 'z';
      action.rotation[axis] = record.action.rotation[axis];
      record.standFallback.visible = false;
      record.action.visible = false;
      record.action = action;
    }
    frame.traverse(part => {
      if (part.isMesh) part.castShadow = part.receiveShadow = true;
    });
    stage.add(frame);
    const mechanism = model.getObjectByName('Mechanism');
    record.workstation = { theme, mechanism, base: mechanism.position.clone() };
  }
  return true;
}

export function updateWorkstation(record, pose, time, reduced) {
  const instrument = record.workstation;
  if (!instrument) return;
  const { mechanism, theme, base } = instrument;
  const value = pose.meter;
  if (theme === 0) {
    const tremble = reduced ? 0 : Math.sin(time * 5.6) * .026 * pose.discharge;
    // Needle geometry points up. The engraved zero is at 215 degrees;
    // increasing pressure sweeps clockwise across the numbered face.
    mechanism.rotation.z = (125 - value * 200) * Math.PI / 180 + tremble;
  } else if (theme === 1) {
    // Feed INTO the throat along the card plane, keeping the back edge captured.
    // Ejecting along +Z detached it from the shoe and drove it into the lower roller.
    mechanism.position.z = base.z - value * .030;
    mechanism.position.y = base.y + value * (.030 * .033 / .073);
  } else {
    const flow = reduced ? 0 : Math.sin(time * 11) * .0034 * pose.discharge;
    mechanism.position.y = base.y + value * .071 + flow;
  }
}
