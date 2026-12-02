import { scheduleClerkFlinch } from './clerk-surfaces.js';
import { sceneGateOccludes } from './scene-doors.js';

// These values track the first-person eye and the authored model's face.
export const EYE_HEIGHT = 1.66;
const FACE_HEIGHT = 1.65;
const CHARGE_SPEED = 8.8;
const CONTACT_RADIUS = .62;
const MODEL_FOOTPRINT = 1.55;
const BODY_RADIUS = 0.34;
const BODY_HEIGHTS = [0.72, 0.94, 1.16, 1.38, 1.58, 1.76];

// The crosshair is one ray. It meets her if that ray passes through the body,
// from the hips to the head, at any distance. The old face-only cone missed
// a look that was already on her chest.
export function crosshairMeetsBody(eye, dir, ghost) {
  for (const height of BODY_HEIGHTS) {
    const vx = ghost.x - eye.x;
    const vy = (ghost.y ?? 0) + height - eye.y;
    const vz = ghost.z - eye.z;
    const along = vx * dir.x + vy * dir.y + vz * dir.z;
    if (along <= 0.2) continue;
    const miss = vx * vx + vy * vy + vz * vz - along * along;
    if (miss <= BODY_RADIUS * BODY_RADIUS) return true;
  }
  return false;
}

export function firstSightWall(map, ax, az, bx, bz, tileSize, intersectsHeight) {
  const dx = bx - ax;
  const dz = bz - az;
  const stepX = Math.sign(dx);
  const stepZ = Math.sign(dz);
  let col = Math.floor(ax / tileSize);
  let row = Math.floor(az / tileSize);
  let nextX = dx ? ((col + Number(dx > 0)) * tileSize - ax) / dx : Infinity;
  let nextZ = dz ? ((row + Number(dz > 0)) * tileSize - az) / dz : Infinity;
  const spanX = dx ? tileSize / Math.abs(dx) : Infinity;
  const spanZ = dz ? tileSize / Math.abs(dz) : Infinity;
  // Trace tile boundaries instead of sampling at fixed intervals. A narrow
  // crossing of the corner of an office partition still blocks the stare.
  while (Math.min(nextX, nextZ) < 1) {
    const enter = Math.min(nextX, nextZ);
    if (Math.abs(nextX - nextZ) < 1e-8) {
      const side = map.get(col + stepX, row);
      const forward = map.get(col, row + stepZ);
      if (!intersectsHeight || intersectsHeight(enter, enter)) {
        if (side?.kind === '#') return side;
        if (forward?.kind === '#') return forward;
      }
    }
    if (nextX <= nextZ) {
      col += stepX;
      nextX += spanX;
    } else {
      row += stepZ;
      nextZ += spanZ;
    }
    const tile = map.get(col, row);
    const exit = Math.min(nextX, nextZ, 1);
    if (tile?.kind === '#' && (!intersectsHeight || intersectsHeight(enter, exit))) return tile;
  }
  return null;
}

export function mourningHiddenByPartition(map, player, ghost, tileSize) {
  // Check the complete silhouette including the wings. Four corner rays
  // must all enter the same uninterrupted, full-height strip of wall.
  if (player.y > .92 || (ghost.y ?? 0) > .35 ||
      Math.hypot(player.x - ghost.x, player.z - ghost.z) < 12) return false;
  const hits = [];
  for (const dx of [-MODEL_FOOTPRINT, MODEL_FOOTPRINT]) {
    for (const dz of [-MODEL_FOOTPRINT, MODEL_FOOTPRINT]) {
      const wall = firstSightWall(map, player.x, player.z, ghost.x + dx, ghost.z + dz, tileSize);
      if (!wall) return false;
      hits.push(wall);
    }
  }
  const { col, row } = hits[0];
  if (hits.every(wall => wall.col === col)) {
    const rows = hits.map(wall => wall.row);
    for (let y = Math.min(...rows); y <= Math.max(...rows); y++) {
      if (map.get(col, y)?.kind !== '#') return false;
    }
    return true;
  }
  if (hits.every(wall => wall.row === row)) {
    const cols = hits.map(wall => wall.col);
    for (let x = Math.min(...cols); x <= Math.max(...cols); x++) {
      if (map.get(x, row)?.kind !== '#') return false;
    }
    return true;
  }
  return false;
}

export function updateMourningClerks(state, dt, tileSize, sanctuary, rules, supported) {
  const cosPitch = Math.cos(state.pitch);
  const lookX = Math.sin(state.yaw) * cosPitch;
  const lookY = Math.sin(state.pitch);
  const lookZ = -Math.cos(state.yaw) * cosPitch;
  const crowded = state.ghosts.length > 3;
  let nextVoice = null, voiceRange = Infinity;

  for (const ghost of state.ghosts) {
    const wasCharging = ghost.charging;
    ghost.watching = ghost.charging = false;
    if (!ghost.active || sanctuary) {
      ghost.gaze = ghost.alert = ghost.lockTime = 0;
      ghost.gazeWarned = false;
      continue;
    }

    if (!supported(ghost.x, ghost.z)) {
      ghost.x = ghost.home.x;
      ghost.z = ghost.home.z;
    }
    const dx = ghost.x - state.x;
    const dz = ghost.z - state.z;
    const range = Math.hypot(dx, dz);
    const aimed = crosshairMeetsBody(
      { x: state.x, y: state.y + EYE_HEIGHT, z: state.z },
      { x: lookX, y: lookY, z: lookZ },
      ghost
    );
    const lineClear = (aimed || range < CONTACT_RADIUS) &&
      !firstSightWall(state.map, state.x, state.z, ghost.x, ghost.z, tileSize) &&
      !sceneGateOccludes(state.sceneDoors ?? [], state, ghost, state.y + EYE_HEIGHT, (ghost.y ?? 0) + FACE_HEIGHT);
    ghost.watching = aimed && lineClear;
    ghost.lockTime = ghost.watching ? ghost.lockTime + dt : 0;
    ghost.gaze = Math.max(0, Math.min(1, ghost.gaze + dt * (ghost.watching ? 2 : -4)));
    ghost.alert = ghost.gaze;
    ghost.charging = ghost.watching && ghost.lockTime >= rules.gazeDelay;
    state.gaze = Math.max(state.gaze, ghost.gaze);
    state.watching ||= ghost.watching;
    state.tension = Math.max(state.tension, ghost.gaze, Math.max(0, 1 - range / 11) * .22);

    if (!ghost.gaze) ghost.gazeWarned = false;
    if (ghost.lockTime >= .075 && !ghost.gazeWarned) {
      ghost.gazeWarned = true;
      state.emit('sound', { name: 'mourning-lock', position: ghost });
      state.emit('mourning-glance');
    }
    if (ghost.charging && !wasCharging) {
      state.emit('sound', { name: 'mourning-rush', position: ghost });
      ghost.nextCry = Math.max(ghost.nextCry, state.time + .9);
    } else if (!ghost.charging && wasCharging && range < 10) {
      state.emit('sound', { name: 'mourning-release', position: ghost });
      ghost.nextCry = Math.max(ghost.nextCry, state.time + .54);
    }
    if (ghost.charging && range > .001) {
      const move = Math.min(range, CHARGE_SPEED * rules.gazeSpeed * dt);
      const x = ghost.x - dx / range * move;
      const z = ghost.z - dz / range * move;
      // Converging charges queue behind real bodies instead of collapsing
      // many full-sized meshes into the same point. Looking away still stops
      // every charge immediately, and inactive-phase figures do not obstruct.
      const overlaps = crowded && state.ghosts.some(other => {
        if (other === ghost || !other.active) return false;
        const next = (other.x-x)**2 + (other.z-z)**2;
        return next < 1.21 && next < (other.x-ghost.x)**2 + (other.z-ghost.z)**2;
      });
      if (!overlaps && supported(x, z) && !state.blocks(x, z, .24) && !state.ghostSanctuary(x, z)) {
        ghost.x = x;
        ghost.z = z;
      }
    }
    if (lineClear && Math.hypot(ghost.x - state.x, ghost.z - state.z) < CONTACT_RADIUS &&
        (state.y - (ghost.y ?? 0)) >= -.22 && (state.y - (ghost.y ?? 0)) < .85) {
      state.emit('sound', { name: 'mourning-strike', position: ghost });
      state.startDeath(ghost.charging ? 'gaze' : 'ghost', ghost);
      return;
    }
    if (!ghost.charging && !ghost.watching && range < 11 && !firstSightWall(state.map,state.x,state.z,ghost.x,ghost.z,tileSize)) {
      scheduleClerkFlinch(ghost,state.time,true,range,(...event)=>state.emit(...event));
    }
    if (!ghost.watching && range < 12 && state.time >= ghost.nextCry) {
      if (range < voiceRange) { nextVoice = ghost; voiceRange = range; }
    }
  }
  // A roomful of whispers needs space between voices. Keep the nearest eligible
  // positional cry, while preserving urgent stare/rush/release feedback above.
  if (nextVoice && state.time >= (state.nextMourningCry ?? 0)) {
    state.emit('sound', { name: 'mourning-cry', position: nextVoice });
    nextVoice.nextCry = state.time + 5.4 + (nextVoice.index % 7) * .89;
    state.nextMourningCry = state.time + (crowded ? 1.35 : .45);
  }
}
