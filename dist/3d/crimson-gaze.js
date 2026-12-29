import { sceneGateOccludes } from './scene-doors.js';
import { archiveGateOccludes } from './archive-access.js';
import { EYE_HEIGHT, firstSightWall } from './mourning-gaze.js';
import {
  ARCHIVE_CEILING, PELVIS, advanceClerkSurfaces, clerkSurfaceBasis, climbPivot, fallPivot,
  crawlWeight, scheduleClerkFlinch
} from './clerk-surfaces.js';

export const CRIMSON_FOV = 65;
const HALF_VERTICAL = Math.tan(CRIMSON_FOV * Math.PI / 360);
const SAMPLES = [[0,.22],[0,.83],[0,1.40],[0,1.74],[-.38,1.28],[.38,1.28],[-.48,.97],[.48,.97]];

// Project body samples into the same perspective rectangle as the live camera.
// Testing full height and lateral samples makes peripheral sightings count.
export function crimsonOnScreen(map, viewer, ghost, tileSize) {
  const sx = Math.sin(viewer.yaw), cz = Math.cos(viewer.yaw);
  const cp = Math.cos(viewer.pitch), sp = Math.sin(viewer.pitch);
  const halfWidth = HALF_VERTICAL * (viewer.viewAspect || 16 / 9);
  const eye = viewer.y + EYE_HEIGHT;
  const bearing = ghost.facing ?? 0;
  const basis=clerkSurfaceBasis(ghost);
  const weight = crawlWeight(ghost.climb);
  const turn = weight * Math.PI / 2;
  const upright = Math.cos(turn), prone = Math.sin(turn);
  const pivot = climbPivot(ghost.y ?? 0) * weight;
  const dropping = ghost.climb?.surface === 'drop';
  const originY = (ghost.y ?? 0) + (dropping ? fallPivot(ghost.y) : 0);
  for (const [side, height] of SAMPLES) {
    // Project the same body axis as the renderer. Testing a standing body
    // beneath the ceiling used to freeze her when only empty air was visible.
    const reach = dropping ? height - PELVIS : height;
    const h = upright * reach + prone * (dropping ? .06 : side ? .06 : .18);
    const along = prone * reach - (dropping ? 0 : pivot);
    const x = ghost.x + (basis ? basis.right[0]*side+basis.up[0]*h+basis.forward[0]*along : Math.cos(bearing)*side);
    const z = ghost.z + (basis ? basis.right[2]*side+basis.up[2]*h+basis.forward[2]*along : -Math.sin(bearing)*side);
    const dx = x - viewer.x, dz = z - viewer.z;
    const sampleHeight=originY+(basis ? basis.right[1]*side+basis.up[1]*h+basis.forward[1]*along : h);
    if(sampleHeight<0||sampleHeight>ARCHIVE_CEILING)continue;
    const dy = sampleHeight - eye;
    const forward = dx * sx - dz * cz;
    const depth = forward * cp + dy * sp;
    if (depth < .045 || depth > 143) continue;
    if (Math.abs(dx * cz + dz * sx) > depth * halfWidth || Math.abs(dy * cp - forward * sp) > depth * HALF_VERTICAL) continue;
    if (!firstSightWall(map, viewer.x, viewer.z, x, z, tileSize) &&
        !sceneGateOccludes(viewer.sceneDoors??[],viewer,{x,z},eye,sampleHeight) &&
        !archiveGateOccludes(viewer.roomDoors??[],viewer,{x,z},eye,sampleHeight)) return true;
  }
  return false;
}

export function updateCrimsonClerk(state, dt, tileSize, sanctuary, rules, supported) {
  const ghost = state.ghosts[0];
  if (!ghost?.active) return;
  if (!ghost.climb?.surface) ghost.y=state.groundAt(ghost.x,ghost.z);
  const dx = state.x - ghost.x, dz = state.z - ghost.z;
  const range = Math.hypot(dx, dz);
  const blocked = firstSightWall(state.map, state.x, state.z, ghost.x, ghost.z, tileSize) ||
    sceneGateOccludes(state.sceneDoors??[],state,ghost,state.y+EYE_HEIGHT,(ghost.y||0)+1.4) ||
    archiveGateOccludes(state.roomDoors,state,ghost,state.y+EYE_HEIGHT,(ghost.y||0)+1.4);
  const frozen = crimsonOnScreen(state.map, state, ghost, tileSize);
  const wasCharging = ghost.charging;
  ghost.watching = frozen;
  ghost.unseen = frozen || sanctuary ? 0 : (ghost.unseen ?? 0) + dt;
  ghost.charging = ghost.unseen > .065;
  ghost.alert = ghost.charging ? 1 : 0;
  state.watching = false; // The original Clerk warning must not say "look away" here.
  state.tension = Math.min(1, .28 + .64 * Math.max(0, 1 - range / 14) + (ghost.charging ? .25 : 0));
  if (ghost.charging && !wasCharging) state.emit('sound', { name: 'mourning-rush', position: ghost });
  if (frozen && wasCharging) state.emit('sound', { name: 'mourning-release', position: ghost });
  if (!frozen && !sanctuary && range < 18 && state.time >= ghost.nextCry) {
    state.emit('sound', { name: 'mourning-cry', position: ghost });
    ghost.nextCry = state.time + 2.75;
  }
  scheduleClerkFlinch(ghost,state.time,frozen,range,(...event)=>state.emit(...event),true);
  if (!ghost.charging) return;
  if ((range > 1.1 || ghost.climb) && advanceClerkSurfaces(state,ghost,dt,tileSize,supported,blocked)) return;
  const target = !blocked ? state : state.ghostRoute(state.map.at(ghost.x, ghost.z), state.map.at(state.x, state.z));
  if (target) {
    const tx = target.x - ghost.x, tz = target.z - ghost.z;
    const dist = Math.hypot(tx, tz);
    if (dist > .001) {
      const escalation = 1 + (state.completed?.size ?? 0) * .05;
      const speed = 9.6 * escalation * Math.max(.82, Math.min(1.18, rules.gazeSpeed));
      const amount = Math.min(dist, speed * dt);
      const x = ghost.x + tx * amount / dist, z = ghost.z + tz * amount / dist;
      if (supported(x,z) && !state.blocks(x,z,.42) && !state.ghostSanctuary(x,z)) {
        ghost.x = x;
        ghost.z = z;
        ghost.y=state.groundAt(x,z);
        ghost.facing = Math.atan2(tx,tz);
        ghost.stride = (ghost.stride ?? 0) + amount;
        if (ghost.stride >= (ghost.nextStride ?? 1.55)) {
          ghost.dragStep = !ghost.dragStep;
          ghost.nextStride = ghost.stride + (ghost.dragStep ? 1.62 : 2.34);
          state.emit('sound', {name:'mourning-drag', position:ghost});
        }
      }
    }
  }
  if (range < .65 && !blocked && state.y < .88) {
    state.emit('sound', { name: 'mourning-strike', position: ghost });
    state.startDeath('ghost', ghost);
  }
}
