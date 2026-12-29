import * as THREE from 'three';
import { fitModel } from './map-dressing.js';
import { mountAnnexPortals, preloadAnnexDetail, preloadAnnexFit, preloadAnnexJunctions, preloadAnnexPitLining, preloadAnnexUtilities, preloadIntakeFurniture } from './architecture-kit.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { waitForRenderIdle } from './render-idle.js';
import { annexDoorways } from './annex-doorways.js';
import { mountServiceEquipment } from './service-equipment.js';
import { TURN_GUIDES } from './backrooms-track.js';
import { transferSpace } from './transfer-space.js';
import { mountTransferSecrets } from './transfer-secrets.js';
import { FOLDS } from './transfer-fold.js';
import { mountTransferGallery } from './transfer-gallery.js';
import { makeOfficeProgramWarmup } from './office-phase-programs.js';

// The conversion from longitudinal distance to world Z is the same one used
// by the chase simulation. There is no floor mesh beneath pits or phase spans.
const asset = new URL('./assets/env/backrooms-annex.glb', import.meta.url);
let template;
export function preloadBackroomsSet() {
  if (!template)
    template = new GLTFLoader()
      .loadAsync(asset.href)
      .then((gltf) => gltf.scene)
      .catch((error) => {
        template = null;
        console.warn('Records annex scenery could not load.', error);
        return null;
      });
  return template;
}

export function planAnnexSet(track) {
  const placements = [],
    lights = [],
    signs = [],
    contacts = [];
  const { centerX: cx, startZ, endZ, width } = track;
  const sideRooms = annexDoorways(track);
  const limit = width / 2;
  const roomAt = (distance) =>
    distance < track.length * 0.22
      ? 0
      : distance < track.length * 0.49
        ? 1
        : distance < track.length * 0.75
          ? 2
          : 3;
  function put(name, x, y, z, scale = [1, 1, 1], yaw = 0, phase = 'neutral', shade = 1) {
    const matrix = new THREE.Matrix4().makeRotationY(yaw);
    matrix.scale(new THREE.Vector3(...scale)).setPosition(x, y, z);
    placements.push({ name, matrix, phase, shade, z });
  }
  const unsupported=track.obstacles.filter(o=>o.kind==='gap'||o.kind==='bridge');
  function recessThreshold(x,z,yaw) {
    let start=startZ-z-2.4;
    const end=start+4.8;
    const at=(a,b)=>{
      if (b-a<=.19) return;
      put('recessbar',x,0,startZ-(a+b)/2,[1,1,(b-a-.08)/2.4],yaw);
    };
    for (const pit of unsupported) {
      const stop=pit.at+pit.length;
      if (stop<=start || pit.at>=end) continue;
      at(start,pit.at);
      start=Math.max(start,stop);
    }
    at(start,end);
  }
  function carpet(from, to, phase) {
    const seam=track.length*.22;
    if (!phase && from<seam && seam<to) {
      carpet(from,seam);
      carpet(seam,to);
      for (let lane=-1;lane<=1;lane++) put('floorbar',cx+lane*width/3,0,startZ-seam,[width/7.2,1,1]);
      return;
    }
    const count = Math.ceil((to - from) / (phase ? 1.2 : 2.4));
    if (count < 1) return;
    const step = (to - from) / count;
    for (let i = 0; i < count; i++) {
      const distance = from + (i + .5)*step;
      const z = startZ - distance;
      const covered = !phase && roomAt(distance)===0;
      if (covered) for (const side of [-1,1])
        // Sit room-side of the RC29 cove toe; stitches must not be buried.
        put('carpetbound',cx+side*(limit-.103),0,z,[1,1,step/2.4],side<0?Math.PI:0);
      for (let lane = -1; lane <= 1; lane++) {
        put(
          phase ? 'bridge' : covered ? 'carpet' : 'cementfloor',
          cx + (lane * width) / 3,
          0,
          z,
          [width / 7.2, 1, step / (phase ? 1.2 : 2.4)],
          0,
          phase || 'neutral',
          0.955 + 0.015 * ((i + lane + 4) % 4)
        );
      }
    }
  }
  let from = -13;
  for (const ob of track.obstacles) {
    const lengthX = ob.right - ob.left;
    const z = startZ - ob.at - ob.length / 2;
    if (ob.kind === 'gap' || ob.kind === 'bridge') {
      carpet(from, ob.at);
      if (ob.kind === 'bridge') {
        carpet(ob.at,ob.at+ob.length,ob.phase);
        for (const [sx,sz,yaw] of [[1,1,0],[1,-1,Math.PI/2],[-1,-1,Math.PI],[-1,1,-Math.PI/2]]) {
          put('bridgecorner',cx+sx*(limit-.047),0,z+sz*(ob.length/2-.049),[1,1,1],yaw,ob.phase);
        }
      }
      // The fixed nose assemblies grip the permanent ledges, never the
      // bridge. Slight setback keeps the rolled face within the shaft rim.
      for (let lane = -1; lane <= 1; lane++) {
        const x=cx+lane*width/3;
        put('dangerlip',x,0,startZ-ob.at+.027,[width/7.2,1,1]);
        put('dangerlip',x,0,startZ-ob.at-ob.length-.027,[width/7.2,1,1],Math.PI);
        put(
          'cementfloor',
          cx + (lane * width) / 3,
          -4.25,
          z,
          [width / 7.2, 1, ob.length / 2.4],
          0,
          'neutral',
          0.44
        );
      }
      for (const side of [-1, 1])
        put(
          'pitwall',
          cx + side * (limit + 0.06),
          -4.17,
          z,
          [ob.length / 4.8, 1.262, 1],
          (-side * Math.PI) / 2,
          'neutral',
          0.62
        );
      for (const edge of [-1, 1])
        put(
          'pitwall',
          cx,
          -4.2,
          z + (edge * ob.length) / 2,
          [width / 4.8, 1.272, 0.8],
          edge < 0 ? 0 : Math.PI,
          'neutral',
          0.62
        );
      from = ob.at + ob.length;
    } else if (ob.kind === 'hurdle') {
      for (let i = 0; i < 4; i++) {
        put('barrier', cx + ob.left + (lengthX * (i + 0.5)) / 4, 0, z, [
          lengthX / 4 / 1.91,
          ob.height / 0.64,
          ob.length / 0.62
        ]);
      }
      contacts.push([cx, z, lengthX, ob.length + 0.24]);
    } else if (ob.kind === 'rack') {
      for (let i = 0; i < 3; i++)
        for (const row of [-1, 1]) {
          put(
            'rack',
            cx + ob.left + (lengthX * (i + 0.5)) / 3,
            0,
            z + (row * ob.length) / 4,
            [lengthX / 3 / 1.52, ob.height / 1.97, ob.length / 2 / 0.57],
            row === 1 ? 0 : Math.PI
          );
        }
      contacts.push([cx + (ob.left + ob.right) / 2, z, lengthX + 0.16, ob.length + 0.32]);
    }
    if (ob.kind === 'rack' || ob.kind === 'bridge')
      signs.push({
        z: z + 6.8,
        label:
          ob.kind === 'rack'
            ? ob.left < -2
              ? 'RIGHT   >'
              : '<   LEFT'
            : ob.phase === 'night'
              ? '18:00  /  NIGHT'
              : '17:59  /  DAY',
        accent: ob.kind === 'bridge' ? '#d9d4a2' : '#bcd8b5'
      });
  }
  carpet(from, track.length + 3.0);
  const near = startZ + 13;
  const far = endZ - 3;
  const bays = Math.ceil((near - far) / 4.8);
  const roomWall = ['wall', 'tiledwall', 'concretewall', 'concretewall'];
  const roomHeight = [3.3, 4.15, 4.85, 3.6];
  const roomSigns = ['INTAKE  /  A', 'RETURN AIR  /  B', 'MICROFILM  /  C', 'FIRE STAIR  /  D'];
  let priorRoom = -1;
  for (let i = 0; i < bays; i++) {
    const z = near - (i + 0.5) * 4.8;
    const room = roomAt(startZ - z);
    const h = roomHeight[room];
    const wall = roomWall[room];
    const change = room !== priorRoom;
    const opening = i % 8 >= 2 && i % 8 <= 4;
    const gallery = room === 2 && !change && opening;
    const utility = room === 1 && !change && i % 4 === 2;
    if (change) {
      signs.push({
        z: z - 0.55,
        label: roomSigns[room],
        accent: room === 3 ? '#ffc791' : '#ece0ae',
        width: 2.25
      });
      if (priorRoom >= 0) {
        const lower = Math.min(h, roomHeight[priorRoom]);
        const upper = Math.max(h, roomHeight[priorRoom]);
        put('concretewall', cx, lower - 0.09, z + 2.4, [width / 4.8, (upper - lower + 0.13) / 3.3, 1.5]);
        put('transferbeam', cx, 2.82, z + 2.05, [1.01, 0.88, 1.4]);
        for (const side of [-1,1]) put('paneljoint',cx+side*(limit+.005),0,z+2.4,[1,lower,1],-side*Math.PI/2);
      }
    }
    priorRoom = room;
    for (const side of [-1, 1]) {
      const turn = (-side * Math.PI) / 2;
      const storage = room === 0 && (i + (side < 0 ? 4 : 0)) % 9 === 5;
      const doorwayBay = sideRooms.some(door=>door.side===side&&Math.abs(door.z-z)<door.length/2+2.4);
      const recess = doorwayBay ? 0 : gallery ? 2.45 : utility ? 1.6 : storage ? 1.36 : 0;
      const wallX = cx + side * (limit + 0.07 + recess);
      const openings = !recess ? sideRooms.filter(door=>door.side===side&&Math.abs(door.z-z)<4.2) : [];
      let slices=[[z-2.4,z+2.4]];
      for(const door of openings) slices=slices.flatMap(([lo,hi])=>{
        const a=door.z-door.length/2,b=door.z+door.length/2;
        if(b<=lo||a>=hi)return [[lo,hi]];
        return [[lo,Math.max(lo,a)],[Math.min(hi,b),hi]].filter(([x,y])=>y-x>.01);
      });
      for(const [lo,hi] of slices) {
        const centre=(lo+hi)/2,scale=(hi-lo)/4.8;
        put(wall, wallX, 0, centre, [scale,h/3.3,1],turn,'neutral',.9+.025*((i+side+2)%4));
        put('cove',wallX-side*.061,0,centre,[scale,1,1],turn);
        put('crown',wallX-side*.041,h-.016,centre,[scale,1,1],turn);
      }
      if (recess) {
        recessThreshold(cx+side*(limit+.025),z,side<0?Math.PI:0);
        const x = cx + side * (limit + recess / 2);
        for (const end of [-1, 1]) {
          // Adjacent microfilm bays share one gallery instead of adding dead-end partitions.
          const openEnd = gallery && ((end === 1 && (i - 1) % 8 >= 2) || (end === -1 && i % 8 < 4));
          if (!openEnd) {
            const yaw=end === -1 ? 0 : Math.PI;
            put(wall,x,0,z+end*2.4,[recess/4.8,h/3.3,1],yaw);
            put('cove',x,0,z+end*2.339,[recess/4.8,1,1],yaw);
            put('crown',x,h-.016,z+end*2.359,[recess/4.8,1,1],yaw);
            put('paneljoint',wallX-side*.056,0,z+end*2.362,[.78,h,1],turn);
          }
          put('cementfloor', x, 0, z + end * 1.2, [recess / 2.4, 1, 1]);
          put('ceiling', x, h, z + end * 1.2, [recess / 2.4, 1, 1]);
        }
        put('pipes', cx + side * (limit + 0.085), 0.7, z, [2.07, 0.64, 0.68], turn);
        if (gallery) {
          put('rack', wallX - side * 0.36, 0, z, [2.1, 1.22, 1], turn);
          if (i % 2 === 0) put('cart', x, 0, z + 0.93, [1.1, 0.94, 1.1], turn + side * 0.37);
        } else if (utility) {
          put('ventilator', wallX - side * 0.11, 1.9, z, [1.06, 1.06, 1.06], turn);
          put('ventrotor', wallX - side * 0.11, 1.9, z, [1.06, 1.06, 1.06], turn);
          put('pipes', wallX - side * 0.17, 0.35, z, [1.82, 0.75, 1.3], turn);
          // Put the new assets behind the corridor boundary and off the existing pipe runs.
          const binSide=i%8===2 ? -1 : 1;
          if(side===binSide) put('recessbin',wallX-side*.752,0,z+1.47,[1,1,1],turn);
          put('recessextinguisher',wallX-side*.191,1.10,z-1.52,[1,1,1],turn);
          lights.push({ x: wallX - side * 0.36, z, y: 2.81, strength: 15 });
        } else {
          put('cart', x, 0, z + 0.8, [1, 1, 1], turn + 0.11);
          put('cabinet', cx + side * (limit + 0.94), 0, z - 0.86, [1, 1, 1], turn);
        }
        continue;
      }

      // Human-sized side doors are generated from the shared physical room
      // plan below, never pasted onto this intact corridor wall.
      if ((room === 0 && (i + side + 4) % 5 === 0) || (room === 3 && i % 3 === 1))
        put('grille', cx + side * (limit + 0.024), 2.67, z + 0.56, [1, 1, 0.48], turn);
      if (room === 1) put('pipes', cx + side * (limit + 0.045), 2.5, z, [2.07, 1.14, 1.38], turn);
      if (room === 3 && (i + side) % 3 === 0) {
        const x = cx + side * (limit - 0.08);
        put('bulkheadlamp', x, 2.25, z, [1, 1, 1], turn);
        lights.push({ x: x - side * 0.18, z, y: 2.25, strength: 12, type: 'alarm' });
      }
    }
    for (let lane = -1; lane <= 1; lane++)
      for (const dz of [-1.2, 1.2])
        put(
          'ceiling',
          cx + (lane * width) / 3,
          h,
          z + dz,
          [width / 7.2, 1, 1],
          0,
          'neutral',
          0.9 + 0.024 * ((i + lane + 3) % 4)
        );
    if (room === 1 || (room === 2 && i % 2 === 1))
      put('transferbeam', cx, room === 1 ? 3.5 : 4.02, z - 2.27, [1.04, 1, 1], 0);
    if (i % 2 === 0 || (room === 3 && i % 3 === 0)) {
      const x = cx + Math.sin(i * 1.7) * (i % 3 === 0 ? 1.42 : 0.65);
      const y = [3.165, 3.37, 3.99, 3.32][room];
      put('troffer', x, y, z, [1.04, 1, 1], i % 8 === 0 ? 0 : Math.PI / 2);
      lights.push({ x, z, y: y - 0.07, strength: room === 2 ? 25 : i % 9 === 0 ? 13 : 18 });
    }
  }
  for(const room of sideRooms) {
    const x=room.x+room.side*room.depth/2,z=room.z;
    put('cementfloor',x,0,z,[room.depth/2.4,1,room.length/2.4]);
    put('ceiling',x,3.3,z,[room.depth/2.4,1,room.length/2.4]);
    put('wall',room.x+room.side*(room.depth+.04),0,z,[room.length/4.8,1,1],-room.side*Math.PI/2);
    for(const end of [-1,1])put('wall',x,0,z+end*room.length/2,[room.depth/4.8,1,1],end<0?0:Math.PI);
    // Keep the entry, door sweep and straight running lanes empty. The fit is
    // in real metres, behind the public wall and to one side of the room axis.
    put(room.side<0?'slingcart':'aidstand',room.x+room.side*(room.depth-.38),0,z+.78,[1,1,1],-room.side*Math.PI/2);
    put('troffer',x,3.17,z,[.8,1,1],Math.PI/2);
    lights.push({x,y:3.0,z,strength:16});
  }
  // End walls flank the SAME physical lift portals as the simulation. Remove
  // the second fire-door/rear-door meshes that previously stood behind them.
  for(const [z,turn] of [[endZ-.76,0],[startZ+2.4+.76,Math.PI]]) {
    const wing=(width-1.72)/2;
    for(const side of [-1,1])put('wall',cx+side*(.86+wing/2),0,z,[wing/4.8,1,1],turn);
    put('wall',cx,2.62,z,[1.72/4.8,.21,1],turn);
  }
  for (const sign of signs) {
    const bay = THREE.MathUtils.clamp(Math.floor((near - sign.z) / 4.8), 0, bays - 1);
    sign.ceilingY = roomHeight[roomAt(startZ - near + (bay + .5) * 4.8)];
  }
  // Sample the built bay, not just the nominal section: turns can cross a ceiling step.
  function ceilingAt(d) {
    const bay=Math.floor((d+near-startZ)/4.8);
    return roomHeight[roomAt(startZ-near+(bay+.5)*4.8)];
  }
  return { placements, lights, signs, contacts, ceilingAt };
}

const approx = {
  wall: [4.8, 3.3, 0.09, '#aca078'],
  carpet: [2.4, 0.074, 2.4, '#726957'],
  cementfloor: [2.4, 0.086, 2.4, '#73786c'],
  concretewall: [4.8, 3.3, 0.13, '#858579'],
  pitwall: [4.8, 3.3, 0.13, '#858579'],
  tiledwall: [4.8, 3.3, 0.13, '#708780'],
  transferbeam: [7.75, 0.53, 0.47, '#794e3d'],
  ceiling: [2.4, 0.05, 2.4, '#a49f8a'],
  troffer: [1.26, 0.085, 0.48, '#eee4ad'],
  barrier: [1.91, 0.64, 0.62, '#d4a557'],
  rack: [1.52, 1.97, 0.57, '#987952'],
  slingcart: [.94, .89, .46, '#9b8462'],
  aidstand: [.77, .97, .43, '#597268'],
  doorframe: [1.36, 2.29, 0.16, '#79684c'],
  doorleaf: [1.18, 2.18, 0.085, '#79684c'],
  bridge: [2.4, 0.114, 1.2, '#82959b'],
  door: [1.36, 2.29, 0.16, '#79684c'],
  exit: [1.16, 0.36, 0.19, '#a5c9ab']
};
function previewKits() {
  const byName = new Map();
  for (const [name, [w, h, d, color]] of Object.entries(approx)) {
    const geometry = new THREE.BoxGeometry(w, h, d);
    const floor = name === 'carpet' || name === 'bridge' || name === 'cementfloor';
    geometry.translate(0, floor ? -h / 2 : name === 'exit' ? 0 : h / 2, 0);
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.8 });
    byName.set(name, [{ geometry, material }]);
  }
  return byName;
}
function authoredKits(scene) {
  const byName = new Map();
  scene.updateMatrixWorld(true);
  for (const node of scene.children) {
    const list = [];
    node.traverse((part) => {
      if (part.isMesh) list.push({ geometry: part.geometry, material: part.material });
    });
    byName.set(node.name.replace(/^Annex_/, ''), list);
  }
  return byName;
}

function instanceSet(groups, placements, kits) {
  const entries = new Map();
  for (const entry of placements) {
    const key = entry.phase + '/' + entry.name;
    if (!entries.has(key)) entries.set(key, []);
    entries.get(key).push(entry);
  }
  const buckets = [];
  for (const list of entries.values()) {
    const { name, phase } = list[0];
    for (const { geometry, material } of kits.get(name) ?? []) {
      const inst = new THREE.InstancedMesh(geometry, material, list.length);
      inst.name = 'Records ' + name + ' ' + phase;
      inst.castShadow = ![
        'carpet',
        'cementfloor',
        'ceiling',
        'wall',
        'tiledwall',
        'concretewall',
        'pitwall',
        'bridge',
        'dangerlip', 'cove', 'crown', 'doorsill', 'floorbar', 'paneljoint', 'bridgecorner', 'carpetbound', 'recessbar'
      ].includes(name);
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      inst.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      groups[phase].add(inst);
      buckets.push({ inst, list });
    }
  }
  const color = new THREE.Color();
  const hinge = new THREE.Matrix4().makeTranslation(-0.593, 0, 0);
  const offset = new THREE.Matrix4().makeTranslation(0.593, 0, 0);
  const rotation = new THREE.Matrix4(),
    moving = new THREE.Matrix4();
  const spin = new THREE.Matrix4();
  let fanAngle = 0;
  let lastCell = null,
    lastDoor = -1;
  return {
    get batches() { return buckets.map(({ inst }) => inst); },
    update(z, door = 0, dt = 0, night = false) {
      const cell = Math.floor(z / 6);
      const newCell = lastCell !== cell;
      if (!newCell && door === lastDoor && !dt) return;
      fanAngle += dt * (night ? 1.65 : 7.4);
      lastCell = cell;
      lastDoor = door;
      rotation.makeRotationY(1.49 * THREE.MathUtils.smoothstep(door, 0.06, 0.87));
      for (const { inst, list } of buckets) {
        const swinging = list[0].name === 'doorleaf';
        const rotor = list[0].name === 'ventrotor';
        if (!newCell && !swinging && !rotor) continue;
        let n = 0;
        for (const p of list) {
          if (Math.abs(p.z - cell * 6 - 3) > 66) continue;
          inst.setMatrixAt(
            n,
            swinging
              ? moving.copy(p.matrix).multiply(hinge).multiply(rotation).multiply(offset)
              : rotor
                ? moving.copy(p.matrix).multiply(spin.makeRotationZ(fanAngle + p.z * 0.7))
                : p.matrix
          );
          inst.setColorAt(n, color.setRGB(p.shade, p.shade, p.shade));
          n++;
        }
        inst.count = n;
        inst.visible = n > 0;
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      }
    },
    clear() {
      for (const { inst } of buckets) {
        inst.removeFromParent();
        inst.dispose();
      }
    }
  };
}

export function wallSigns(visual, track, signs) {
  const geometry = new THREE.BoxGeometry(1, 0.32, 0.045);
  const materials = new Map();
  const inserts = [], cases = [], drops = [];
  for (const sign of signs) {
    if (!materials.has(sign.label)) {
      const c = document.createElement('canvas');
      c.width = 384;
      c.height = 88;
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#384a40';
      ctx.fillRect(0, 0, 384, 88);
      ctx.strokeStyle = '#8e987c';
      ctx.lineWidth = 4;
      ctx.strokeRect(5, 5, 374, 78);
      ctx.fillStyle = sign.accent || '#decda8';
      ctx.font = 'bold 39px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(sign.label, 192, 45, 350);
      for (const x of [14, 370]) {
        ctx.fillStyle = '#b7b6a2';
        ctx.beginPath();
        ctx.arc(x, 44, 3, 0, Math.PI * 2);
        ctx.fill();
      }
      const texture = new THREE.CanvasTexture(c);
      texture.colorSpace = THREE.SRGBColorSpace;
      visual.localTextures.push(texture);
      materials.set(
        sign.label,
        new THREE.MeshStandardMaterial({
          map: texture,
          roughness: 0.48,
          metalness: 0.14,
          emissive: '#494638',
          emissiveMap: texture,
          emissiveIntensity: 0.36
        })
      );
    }
    // The next-turn sign hangs above the path; archive range plates sit on the wall.
    const m = new THREE.Mesh(geometry, materials.get(sign.label));
    const side = sign.side || 0;
    m.position.set(track.centerX + side * (track.width / 2 - 0.025), side ? 1.86 : 2.85, sign.z);
    m.rotation.y = sign.facing ?? (-side * Math.PI) / 2;
    m.scale.x = sign.width ?? (side ? 1.14 : 1.62);
    m.receiveShadow = true;
    visual.stage.add(m);
    if (!side) {
      m.updateMatrix();
      inserts.push(m);
      cases.push(m.matrix.clone());
      drops.push(m.matrix.clone().multiply(new THREE.Matrix4().makeTranslation(0, .181, 0))
        .scale(new THREE.Vector3(1, sign.ceilingY - m.position.y - .181, 1)));
    }
  }
  if (!cases.length) return Promise.resolve(false);
  return mountServiceEquipment(visual, visual.stage, [
    {key: 'TransferSignCase', points: cases, onMount() {
      // Keep the double-sided, chapter-specific printing inside the bezel.
      for (const insert of inserts) { insert.scale.x *= .954; insert.scale.y = .872; }
    }},
    {key: 'TransferSignDrops', points: drops}
  ]);
}

function contactPatches(visual, contacts) {
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(48, 48, 3, 48, 48, 48);
  g.addColorStop(0, 'rgba(28,20,13,.63)');
  g.addColorStop(0.65, 'rgba(30,21,15,.35)');
  g.addColorStop(1, 'rgba(32,23,18,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 96);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  visual.localTextures.push(map);
  const m = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(),
    new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }),
    contacts.length
  );
  const o = new THREE.Object3D();
  o.rotation.x = -Math.PI / 2;
  contacts.forEach(([x, z, w, d], i) => {
    o.position.set(x, 0.012, z);
    o.scale.set(w * 1.12, d * 1.4, 1);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
  });
  visual.stage.add(m);
}

function driftingFibres(visual, lights, track) {
  const count = 144;
  const coords = new Float32Array(count * 3),
    alpha = new Float32Array(count);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    'position',
    new THREE.BufferAttribute(coords, 3).setUsage(THREE.DynamicDrawUsage)
  );
  geometry.setAttribute('aGlow', new THREE.BufferAttribute(alpha, 1).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { tint: { value: new THREE.Color('#ffe3a6') } },
    vertexShader: `attribute float aGlow; varying float glow; void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(8./max(1.,-mv.z),1.,2.8);glow=aGlow;}`,
    fragmentShader: `uniform vec3 tint;varying float glow;void main(){float a=1.-smoothstep(.12,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(tint,glow*a);}`
  });
  const dust = new THREE.Points(geometry, material);
  dust.frustumCulled = false;
  visual.stage.add(dust);
  // Map half-metre slices to their actual fixture, including irregular bays.
  const minZ = Math.floor(track.endZ - 24);
  const nearest = Array.from({ length: Math.ceil((track.length + 60) * 2) }, (_, i) => {
    const z = minZ + i * 0.5;
    return lights.reduce((a, b) => (Math.abs(a.z - z) <= Math.abs(b.z - z) ? a : b));
  });
  const warm = new THREE.Color('#ffe3a6'),
    cold = new THREE.Color('#b9d9d8');
  const fibre=new THREE.Vector3();
  return function update(state,space) {
    dust.visible = !(state.reduceMotion || state.reducedMotion || state.reducedEffects);
    if (!dust.visible) return;
    material.uniforms.tint.value.copy(state.night ? cold : warm);
    const t = state.time;
    const i0 = Math.floor(state.z / 12);
    for (let i = 0; i < count; i++) {
      const s = i + 1,
        band = i % 3,
        z = (i0 + band - 1) * 12 + ((s * 0.754877666) % 1) * 12;
      const x = track.centerX + (((s * 0.61803399) % 1) - 0.5) * 6.9 + Math.sin(t * 0.63 + s) * 0.12;
      // Height is local to this section of the helix. Fibres accelerate down
      // from the local ceiling into the deck, even when the deck is overhead.
      const age=(s*.37+t*(.36+(s%5)*.019))%1;
      const y=3.04-3.01*age*age;
      const fixture = nearest[Math.min(nearest.length - 1, Math.max(0, Math.round((z - minZ) * 2)))];
      const dx = x - fixture.x,
        dz = z - fixture.z;
      const light = Math.max(0, 1 - (dx * dx + dz * dz) / 27);
      space.place(fibre.set(x,y,z)).toArray(coords,i*3);
      alpha[i] = 0.075 + 0.45 * light;
    }
    geometry.attributes.position.needsUpdate = true;
    geometry.attributes.aGlow.needsUpdate = true;
  };
}

const importedKits = new Map();
function preloadImportedKit(file, name, fit) {
  if (!importedKits.has(file)) importedKits.set(file, new GLTFLoader().loadAsync(new URL('./assets/env/' + file + '.glb', import.meta.url).href).then(({ scene }) => {
    const kit = [];
    const transform = fitModel(scene,fit);
    scene.traverse(part => {
      if (!part.isMesh) return;
      // Envelopes match the original course. No phase or collision state changes.
      const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld).applyMatrix4(transform);
      geometry.name = name;
      kit.push({ geometry, material: part.material });
      part.geometry.dispose();
    });
    return kit;
  }).catch(error => { importedKits.delete(file); console.warn('Annex kit unavailable: ' + file,error); return null; }));
  return importedKits.get(file);
}

// The first side bays enter the streaming cell during the very first airborne
// shift. Stage their *actual* instanced variants and full-size maps separately,
// without delaying input or moving the cost to the first draw of the course.
async function prepareRecess(visual, batches, mounted) {
  const { renderer, stage, frameTarget, scene, camera, rig, lamp } = visual;
  const current = () => mounted() && stage === visual.stage && !renderer.getContext().isContextLost();
  const reflect = makeOfficeProgramWarmup(renderer, stage, rig, lamp.shadow, current);
  const textures = new Set();
  const models = new THREE.Group();
  // Borrow the drawables, never reparent them or force them into view.
  for (const batch of batches) {
    if (!batch.instanceColor) batch.setColorAt(0, new THREE.Color(1, 1, 1));
    models.children.push(batch);
    for (const name of ['map','normalMap','roughnessMap','metalnessMap','aoMap']) {
      const texture = batch.material[name];
      if (texture) textures.add(texture);
    }
  }
  await waitForRenderIdle();
  if (!current()) return;
  const previous = renderer.getRenderTarget();
  let compiling;
  try {
    renderer.setRenderTarget(frameTarget);
    compiling = renderer.compileAsync(models, camera, scene);
  } finally {
    renderer.setRenderTarget(previous);
  }
  await compiling;
  if (!current()) return;
  await reflect(models);
  for (const texture of textures) {
    await waitForRenderIdle();
    if (!current()) return;
    if (!renderer.properties.get(texture).__webglTexture) renderer.initTexture(texture);
  }
}

export function mountBackroomsSet(visual, track) {
  const plan = planAnnexSet(track),
    fallback = previewKits();
  const space=transferSpace(track),secrets=mountTransferSecrets(visual,track);
  const m=visual.materials,b=visual.batches.neutral;
  // Guard cheeks and hand rails are built from the actual collision intervals.
  let previousGuide;
  for(const guide of TURN_GUIDES){
    const {left,right,side,at,length,height}=guide;
    const x=track.centerX+(left+right)/2,z=track.startZ-at-length/2;
    const inner=track.centerX+(side>0?right:left);
    b.box(m.dark,x,height/2,z,right-left,height,length);
    b.box(m.brass,x,height-.1,z,right-left+.01,.09,length+.01);
    b.box(m.steel,inner-side*.055,height*.5,z,.11,height,.54);
    for(const y of [.18,1.07])b.box(m.dayLine,inner-side*.04,y,z,.117,.043,.44);

    // Fit the service cover to just the exposed riser facing approaching players.
    const covered=previousGuide?.index===guide.index ? previousGuide.right-previousGuide.left : 0;
    previousGuide=guide;
    const reveal=right-left-covered,face=z+length/2;
    const panelX=inner-side*reveal/2,w=reveal-.066;
    if(w>.13){
      b.box(m.steel,panelX,.66,face+.008,w,.86,.02);
      b.box(m.dark,panelX,.69,face+.02,w*.74,.39,.012);
      for(let row=-2;row<=2;row++){
        b.box(m.edgeMetal,panelX,.69+row*.071,face+.032,w*.68,.032,.024);
      }
      for(const edge of [-1,1])for(const y of [.29,1.03]){
        b.box(m.brass,panelX+edge*(w/2-.033),y,face+.023,.033,.033,.014);
      }
      // Short and long inspection dashes sit below the grille, not on the deck.
      for(let tick=0;tick<3;tick++){
        const h=tick===0?.082:.046;
        b.box(m.brass,panelX+side*(.28*w-tick*.041),.38+h/2,face+.021,.021,h,.01);
      }
    }
    // A split hinge pin on the aisle side, between the two reflective strips.
    const pinX=inner+side*.012,pinZ=z+.188;
    b.box(m.dark,pinX,.63,pinZ,.03,.66,.045);
    for(const y of [.39,.63,.87]){
      b.box(m.edgeMetal,inner+side*.009,y,pinZ-.049,.024,.109,.158);
      b.box(m.brass,pinX,y,pinZ,.052,.128,.064);
    }
  }
  // A row of chevrons is visible before each turn even when the bridge is off.
  // The arrows live high on both walls, never on a missing phase surface.
  for(const {centre,side,index} of FOLDS){
    for(let i=0;i<8;i++){
      const d=centre*track.length-15+i*2.2,z=track.startZ-d;
      const wall=track.centerX-side*(track.width*.5-.19);
      b.box(m.edgeMetal,wall,2.4,z,.09,.54,.76);
      for(let j=0;j<5;j++)for(const sign of [-1,1]){
        b.box(index%2?m.nightLine:m.dayLine,wall+side*.062,2.4+sign*j*.041,z-.14+j*.064,.047,.051,.093);
      }
    }
  }
  // Paired survey lights run around the entire cross-section. Their lower
  // edges mark the rotation of gravity without drawing across a missing deck.
  for(const {centre} of FOLDS){
    for(let i=-25;i<=25;i++){
      const d=centre*track.length+i*.62,z=track.startZ-d;
      const h=plan.ceilingAt(d);
      for(const side of [-1,1]){
        const x=track.centerX+side*3.37;
        b.box(m.steel,x,h-.23,z,.089,.092,.623);
        b.box(side>0?m.dayLine:m.nightLine,x-side*.05,h-.275,z,.038,.036,.592);
        if(i%5===0){
          b.box(m.edgeMetal,x,1.11,z,.085,1.69,.083);
          b.box(m.lamp,x-side*.052,.55,z,.04,.53,.054);
          b.box(m.brass,x-side*.38,h-.25,z,.82,.105,.095);
        }
      }
    }
  }
  // Maintenance recesses are not doors. Guard the same spans as the bronze
  // sills, leaving the actual side rooms and every jump/bridge gap untouched.
  for(const {name,matrix} of plan.placements){
    if(name!=='recessbar')continue;
    const e=matrix.elements,x=e[12],z=e[14],length=2.4*Math.abs(e[10]);
    const b=visual.batches.neutral,m=visual.materials;
    for(const y of [.49,1.07])b.box(m.brass,x,y,z,.063,.062,length);
    for(const u of [-.46,0,.46]){
      b.box(m.steel,x,.55,z+length*u,.052,1.1,.052);
      b.box(m.dark,x,.063,z+length*u,.104,.126,.104);
    }
  }
  const secondary = [
    ['recessbin','annex-recess-bin','Poly Haven rusted metal can',[.855,.906,.556]],
    ['recessextinguisher','annex-recess-extinguisher','Poly Haven wall fire extinguisher',[.280,.659,.367]]
  ];
  const secondaryKeys = new Set(secondary.map(([key]) => key));
  const corePlacements = plan.placements.filter(item => !secondaryKeys.has(item.name));
  const decor = [];
  let active = true;
  let meshes = instanceSet(visual.groups, plan.placements, fallback);
  meshes.update(track.startZ);
  for (const l of plan.lights)
    visual.lightSource(l.x, l.y, l.z, l.strength, l.type || 'general', l.type ? 0.6 : 0.42);
  const signHardwareReady = wallSigns(visual, track, plan.signs);
  contactPatches(visual, plan.contacts);
  const animateDust = driftingFibres(visual, plan.lights, track);
  const gallery = mountTransferGallery(visual,track);
  const removeFallback = () => {
    for (const list of fallback.values())
      for (const { geometry, material } of list) {
        geometry.dispose();
        material.dispose();
      }
    fallback.clear();
  };
  // makeSceneDoors registers the physical frame plans synchronously just after
  // this mount returns. Start their independent replacement after registration.
  const portalsReady = Promise.resolve().then(() => active && mountAnnexPortals(visual));
  const coreReady = Promise.all([
    preloadBackroomsSet(),
    preloadImportedKit('annex-steel-rack','Poly Haven worn metal rack',[1.52,1.97,.57]),
    preloadImportedKit('annex-shipping-crate','Poly Haven wooden shipping crate',[1.91,.64,.62]),
    preloadAnnexPitLining(),
    preloadAnnexJunctions(),
    preloadAnnexUtilities(),
    preloadAnnexDetail(),
    preloadAnnexFit(),
    preloadIntakeFurniture()
  ]).then(([scene, rack, crate, pit, junctions, utilities, detail, fit, intake]) => {
    if (!scene || !active) return false;
    meshes.clear();
    removeFallback();
    const kits = authoredKits(scene);
    if (rack?.length) kits.set('rack', rack);
    if (crate?.length) kits.set('barrier',crate);
    kits.set('pitwall',pit.length ? pit : kits.get('concretewall'));
    for (const name of ['slingcart','aidstand']) kits.set(name,intake.get(name) ?? kits.get('cabinet'));
    for (const [name,kit] of [...junctions,...utilities,...detail,...fit]) kits.set(name,kit);
    meshes = instanceSet(visual.groups, corePlacements, kits);
    meshes.update(visual.camera.position.z);
    visual.renderer.shadowMap.needsUpdate = true;
    return true;
  });
  const ready = coreReady.then(async mounted => {
    if (!mounted) return false;
    // Finish the course before side-recess props can compete with its fetch,
    // upload or initial draw. Each decoration can succeed independently.
    for (const [key, file, preparation, size] of secondary) {
      await waitForRenderIdle();
      if (!active) return false;
      const kit = await preloadImportedKit(file, preparation, size);
      if (!active) return false;
      if (!kit?.length) continue;
      const instances = instanceSet(visual.groups, plan.placements.filter(item => item.name === key), new Map([[key, kit]]));
      instances.update(visual.camera.position.z);
      decor.push(instances);
      void prepareRecess(visual, instances.batches, () => active).catch(error => {
        if (active) console.warn('Annex preparation deferred to first draw',error);
      });
      visual.renderer.shadowMap.needsUpdate = true;
    }
    return true;
  });
  return {
    space,
    ready: Promise.all([ready, portalsReady, signHardwareReady, gallery.ready]).then(([mounted]) => mounted),
    update(state, dt) {
      secrets.update(state,state.reduceMotion);
      meshes.update(state.z, state.door, state.reduceMotion ? 0 : dt, state.night);
      for (const instances of decor) instances.update(state.z);
      animateDust(state,space);
      gallery.update(state,dt);
    },
    dispose() {
      active = false;
      secrets.dispose();space.dispose();
      gallery.dispose();
      meshes.clear();
      for (const instances of decor) instances.clear();
      removeFallback();
    }
  };
}
