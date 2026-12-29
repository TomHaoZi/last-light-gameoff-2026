import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial } from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';

const loader = new GLTFLoader();
// Floor origin, +Z outwards; the instrument feet land on the cabinet's machined shelf.
const mounts = [
  { type: 'pressure', instrument: 'station-pressure-service', stand: 'station-pressure-stand', right: .225, height: 1.185, front: .015 },
  { type: 'timeclock', instrument: 'station-timeclock-service', stand: 'station-timeclock-stand', right: .198, height: 1.006, front: .102 },
  { type: 'flow', instrument: 'station-flow-service', stand: 'station-flow-stand', right: .202, height: 1.181, front: .022 }
];

// One fixed inlay mesh per housing, shared by all clones. Dimensions in mm;
// the three front planes sit just proud of the enamel, feed lip and scale plate.
function serviceInlays(theme) {
  const positions = [], colors = [];
  const z = [49.4, 26.4, 24.4][theme];
  const ink = new Color(0x302d25), brass = new Color(0xe1bd79), oxide = new Color(0xa43d25);
  function stroke(x, y, width, height, color, angle = 0) {
    const c = Math.cos(angle), s = Math.sin(angle);
    for (const [u, v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]) {
      const a = u * width / 2, b = v * height / 2;
      positions.push((x + a*c - b*s) / 1000, (y + a*s + b*c) / 1000, z / 1000);
      colors.push(color.r, color.g, color.b);
    }
  }
  if (theme === 0) {
    // Extend the printed graduations into the clear annulus outside the needle tip.
    for (let i = 0; i <= 20; i++) {
      const angle = (125 - 10*i) * Math.PI / 180;
      const major = i % 2 === 0, radius = major ? 65.5 : 66.5;
      stroke(-33 - radius*Math.sin(angle), 208 + radius*Math.cos(angle),
        major ? 2.6 : 1.4, major ? 5 : 3, i >= 18 ? oxide : ink, angle);
    }
  } else if (theme === 1) {
    // Brass stops register the 142 mm card; a split chevron marks the centreline.
    for (const side of [-1, 1]) {
      stroke(side * 71, 115, 3, 14, brass);
      stroke(side * 65, 121, 10, 2, brass);
      stroke(side * 4, 115, 2.5, 10, brass, -side * Math.PI / 4);
    }
  } else {
    // Left margin of the sight glass: reference the float's 71 mm travel,
    // leaving the original right-hand scale and the brass rails untouched.
    for (let i = 0; i <= 10; i++) {
      const major = i % 5 === 0, width = major ? 9 : 5;
      stroke(-39 - width/2, 142 + i*7.1, width, major ? 3 : 1.6, major ? oxide : ink);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const marks = new Mesh(geometry, new MeshStandardMaterial({
    vertexColors: true, metalness: theme === 1 ? .55 : .04, roughness: .58
  }));
  marks.name = ['Bezel indices', 'Card registration stops', 'Float reference marks'][theme];
  return marks;
}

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
  const inlays = serviceInlays(theme);
  inlays.receiveShadow = true;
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
    // Add after the shadow pass: flush markings should not cast shadows.
    model.add(inlays.clone());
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
