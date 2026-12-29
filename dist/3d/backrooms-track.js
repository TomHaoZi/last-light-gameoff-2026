import { FOLDS } from './transfer-fold.js';
import { TILE } from './levels.js';
import { annexDoorways, annexRoomAt, annexWallBlocks } from './annex-doorways.js';
import { stepIndex, strideAngle } from './stride.js';

// Both the renderer and collision simulation use these edges, measured from
// the lift threshold towards the fire door. Forward travel decreases world Z.
const spawnRow = 142;
const exitRow = 3;
const centerX = 2.5 * TILE;
const width = 7.2;
const halfWidth = width / 2;
const startZ = (spawnRow + .5) * TILE;
const endZ = (exitRow + .5) * TILE;
const fullWidth = { left: -halfWidth, right: halfWidth };
const hurdle = (at, height = .47) => ({ kind: 'hurdle', at, length: .39, ...fullWidth, height });
const gap = (at, length = 1.85) => ({ kind: 'gap', at, length, ...fullWidth, height: 0 });
const bridge = (at, phase, length) => ({ kind: 'bridge', at, length, ...fullWidth, height: 0, phase });
const rack = (at, opening, openingWidth = 2.45, length = 1.7) => ({
  kind: 'rack', at, length, opening, height: 2.05,
  left: opening === 'left' ? openingWidth - halfWidth : -halfWidth,
  right: opening === 'right' ? halfWidth - openingWidth : halfWidth
});

export function rackLane(part) {
  return centerX + (part.opening === 'left' ? (part.left - halfWidth) / 2 : (part.right + halfWidth) / 2);
}

export const BACKROOMS_TRACK = Object.freeze({
  centerX, width, startZ, endZ, length: startZ - endZ, speed: 7.7,
  obstacles: [
    // Intake. Introduce two consecutive jumps and then the first offset aisles.
    hurdle(13, .38), gap(22, 1.95), bridge(33, 'night', 6.4),
    rack(48, 'left', 2.65), rack(57.8, 'right', 2.55, 2.16),
    // Copy room. A low hurdle and the break beyond it lead into the next phase span.
    hurdle(69, .43), gap(77, 2.3), bridge(88, 'day', 5.5), rack(105, 'left'),
    gap(116, 2.2), hurdle(125, .49), bridge(137, 'night', 6.0),
    // Microfilm. Steer through opposite tracks before the double jump.
    rack(153, 'right', 2.35, 2.22), rack(164, 'left', 2.45),
    hurdle(176, .40), gap(184, 2.45), bridge(196, 'day', 7.25),
    rack(210, 'right', 2.6), hurdle(222, .51), gap(230, 2.5), bridge(243, 'night', 6.5),
    // Dispatch. Cross the records aisles, jump twice and switch once more before the exit.
    rack(258, 'left', 2.35), rack(269, 'right', 2.45, 2.05), hurdle(279, .46), gap(287, 2.45),
    bridge(298, 'day', 7.5), rack(310, 'left', 2.5), hurdle(319, .42)
  ].map((part, index) => Object.freeze({ ...part, id: 'transfer-' + (index + 1) }))
});

// Every bend feeds a real narrowing throat, on the same side as the next
// rack opening. These stepped guides stand on permanent deck, never a bridge.
export const TURN_GUIDES=Object.freeze(FOLDS.flatMap(({centre,side,index})=>{
  const rack=BACKROOMS_TRACK.obstacles.find(p=>p.kind==='rack'&&p.at>centre*BACKROOMS_TRACK.length);
  if((rack.opening==='right'?1:-1)!==side)throw Error('Turn conflicts with opening '+index);
  return Array.from({length:7},(_,i)=>{
    const width=.22+(rack.right-rack.left-.22)*((i+1)/7)**1.65;
    return Object.freeze({index,side,at:rack.at-(7-i)*.6,length:.6,height:1.35,
      left:side===1?-halfWidth:halfWidth-width,right:side===1?width-halfWidth:halfWidth});
  });
}));

const rows = Array.from({ length: spawnRow + 8 }, (_, row) => row === 0 || row === spawnRow + 7 ? '#####' : '#...#');
rows[spawnRow] = '#.S.#';
rows[exitRow] = '#.E.#';
rows[spawnRow + 4] = '#.J.#';

export const BACKROOMS_LEVEL = {
  id: 'backrooms', theme: 'office', title: 'THE TRANSFER FLOOR', zh: '后室 · 中转层',
  subtitle: 'B½ / OUTGOING FILES', subtitleZh: '地下夹层 / 待转交档案',
  objective: 'Keep moving to the fire door. Jump low barriers and gaps, steer around shelving, and switch for missing bridges.',
  objectiveZh: '沿走廊持续奔向防火门。跳过矮栏和断口，绕过高架，切换昼夜接通长桥。',
  rows, spawnYaw: 0, doorways: annexDoorways(BACKROOMS_TRACK)
};

export const runDistance = z => startZ - z;

export function chaseFloor(distance, night, x = centerX) {
  if (annexRoomAt(BACKROOMS_TRACK,x,startZ-distance)) return true;
  for (const part of BACKROOMS_TRACK.obstacles) {
    if (distance < part.at) break;
    if (distance >= part.at + part.length) continue;
    return part.kind !== 'gap' && (part.kind !== 'bridge' || (part.phase === 'night') === night);
  }
  return true;
}

// The landing starts before the wall. Passing its Z mark alone cannot board the lift.
function clearsLiftFrame(x, radius) {
  return Math.abs(x - centerX) + radius <= .86;
}

export function atFireDoor(x, z, radius) {
  return z <= endZ && clearsLiftFrame(x, radius);
}

export function chaseBlocked(x, z, y, radius) {
  const localX = x - centerX;
  const travelled = runDistance(z);
  if (annexWallBlocks(BACKROOMS_TRACK,x,z,radius)) return true;
  // Match the two rendered lift portals, not the old row-centre wall. The
  // central recess is supported but bounded; actual boarding belongs to the
  // physical lift passenger animation, not walking into an unbounded void.
  const rearPlane = startZ + TILE + .76;
  const exitPlane = endZ - .76;
  if ((z + radius >= rearPlane || z - radius <= exitPlane) && !clearsLiftFrame(x, radius)) return true;
  if (z + radius > rearPlane + 1.65 || z - radius < exitPlane - 1.65) return true;
  const hits = part => part.height > y + .012 && travelled + radius > part.at && travelled - radius < part.at + part.length &&
    localX + radius > part.left && localX - radius < part.right;
  return BACKROOMS_TRACK.obstacles.some(hits) || TURN_GUIDES.some(hits);
}

export function nextChaseObstacle(distance) {
  return BACKROOMS_TRACK.obstacles.find(part => part.at + part.length + .28 > distance);
}

export function beginPursuit(sim) {
  // Start inside the actual rear landing, not ten metres beyond its wall.
  // The delayed release preserves the running head start without wall phasing.
  const lead = 2.35;
  sim.chase = { started: false, elapsed: 0, releaseDelay: 1.08, distance: 0, danger: 0, headStart: lead };
  sim.ghosts = [{
    key: 'transfer-pursuer', index: 0, phase: 'both', active: true, alert: 0,
    x: centerX, z: startZ + lead, y: 0, home: sim.checkpoint, stride: 0, footfall: 0
  }];
}

export function advancePursuit(sim, dt) {
  const run = sim.chase;
  run.distance = Math.max(0, runDistance(sim.z));
  if (!run.started && run.distance < .025) return;
  run.started = true;
  run.elapsed += dt;

  const ghost = sim.ghosts[0];
  if (run.elapsed < run.releaseDelay) {
    run.headStart = Math.hypot(ghost.x-sim.x,ghost.z-sim.z);
    return;
  }
  ghost.alert = .9;
  const { x, z } = ghost;
  followRunner(sim, run, ghost, dt);
  const travel = Math.hypot(ghost.x - x, ghost.z - z);
  if (travel > .08 * dt && dt > 0) {
    ghost.stride += strideAngle(travel, dt);
    ghost.footfall = Math.max(ghost.footfall, stepIndex(ghost.stride, travel / dt));
  }
}

function followRunner(sim, run, ghost, dt) {
  const playerRoom=annexRoomAt(BACKROOMS_TRACK,sim.x,sim.z);
  const ghostRoom=annexRoomAt(BACKROOMS_TRACK,ghost.x,ghost.z);
  if(playerRoom||ghostRoom) {
    const room=playerRoom??ghostRoom;
    const atHall=Math.abs(ghost.x-centerX)<halfWidth-.35;
    const target=playerRoom
      ? atHall&&Math.abs(ghost.z-room.z)>.25 ? {x:room.x-room.side*.65,z:room.z} : sim
      : {x:room.x-room.side*.65,z:room.z};
    const dx=target.x-ghost.x,dz=target.z-ghost.z,distance=Math.hypot(dx,dz);
    const step=Math.min(distance,(BACKROOMS_TRACK.speed-.48)*dt);
    if(distance>.001) {
      const x=ghost.x+dx/distance*step,z=ghost.z+dz/distance*step;
      if(!sim.blocks(x,ghost.z,.24))ghost.x=x;
      if(!sim.blocks(ghost.x,z,.24))ghost.z=z;
    }
    ghost.y=0;
    const lead=Math.hypot(ghost.x-sim.x,ghost.z-sim.z);
    run.headStart=lead;run.danger=Math.max(0,Math.min(1,(12-lead)/11));sim.tension=.55+.45*run.danger;
    if(lead<=.68&&sim.canSee(ghost,sim))sim.startDeath('ghost',ghost);
    return;
  }
  // A clean runner can regain ground; the pursuer stays within earshot.
  const runSpeed = BACKROOMS_TRACK.speed;
  const speed = Math.min(runSpeed + .61, runSpeed - .48 + Math.max(0, ghost.z - sim.z - 7.1) * .35);
  ghost.z = Math.max(sim.z + .13, ghost.z - speed * dt);
  const lead = ghost.z - sim.z;
  const ghostDistance = runDistance(ghost.z);
  const ahead = BACKROOMS_TRACK.obstacles.find(part => ghostDistance < part.at + part.length + 1.4);

  // When viewed over the shoulder it takes the shelving opening and vaults gaps.
  let targetX = sim.x;
  ghost.y = 0;
  if (ahead?.kind === 'rack' && ghostDistance > ahead.at - 9 && lead >= 1.2) {
    targetX = rackLane(ahead);
  } else if (ahead?.kind === 'gap' || ahead?.kind === 'hurdle') {
    const arc = (ghostDistance - ahead.at + 1.1) / (ahead.length + 2.4);
    if (arc > 0 && arc < 1) ghost.y = Math.sin(Math.PI * arc) * .86;
  }
  ghost.x += (targetX - ghost.x) * Math.min(1, dt * (lead < 1.2 ? 6 : 2.5));
  run.headStart = lead;
  run.danger = Math.max(0, Math.min(1, (12 - lead) / 11));
  sim.tension = .55 + .45 * run.danger;
  if (Math.hypot(lead, ghost.x - sim.x) <= .68) sim.startDeath('ghost', ghost);
}
