import { LEVELS, TILE, decodeLevel } from './levels.js';
import { CRIMSON_ARCHIVE, hasCrimsonArchive } from './crimson-archive.js';

// Ordered from the lowest basement level to the rooftop.
// Story progression moves: B2 -> F4 -> F3M -> B1/2 -> R3.
export const BUILDING_FLOORS = Object.freeze([
  Object.freeze({
    id: 'boiler',
    code: 'B2',
    rank: 0,
    storyOrder: 0,
    chapter: 0,
    crimson: false,
    backrooms: false,
    title: ['The Boiler Room', '锅炉房'],
    subtitle: ['B2 · Pressure Control', '地下二层 · 压力控制'],
    arrivalLift: Object.freeze({ col: 5, row: 17, face: Object.freeze([0, 1]) }),
  }),
  Object.freeze({
    id: 'backrooms',
    code: 'B½',
    rank: 1,
    storyOrder: 3,
    chapter: 1,
    crimson: false,
    backrooms: true,
    title: ['Transfer Corridor', '档案中转通道'],
    subtitle: ['B½ · Outgoing Files', '地下夹层 · 待转交档案'],
    arrivalLift: Object.freeze({ col: 2, row: 143, face: Object.freeze([0, 1]) }),
  }),
  Object.freeze({
    id: 'crimson-archive',
    code: 'F3M',
    rank: 2,
    storyOrder: 2,
    chapter: 1,
    crimson: true,
    backrooms: false,
    title: ['The Red Archive', '红色档案室'],
    subtitle: ['F3M · Sealed Records', '四楼夹层 · 封存档案'],
    arrivalLift: Object.freeze({ col: 1, row: 9, face: Object.freeze([-1, 0]) }),
  }),
  Object.freeze({
    id: 'office',
    code: 'F4',
    rank: 3,
    storyOrder: 1,
    chapter: 1,
    crimson: false,
    backrooms: false,
    title: ['Gary’s Office', 'Gary 的办公室'],
    subtitle: ['F4 · Personnel Records', '四楼 · 人员档案'],
    arrivalLift: Object.freeze({ col: 10, row: 16, face: Object.freeze([0, 1]) }),
  }),
  Object.freeze({
    id: 'roof',
    code: 'R3',
    rank: 4,
    storyOrder: 4,
    chapter: 2,
    crimson: false,
    backrooms: false,
    title: ['The Rooftop', '屋顶花园'],
    subtitle: ['R3 · Roof Garden', '天台 · 屋顶花园'],
    arrivalLift: Object.freeze({ col: 11, row: 17, face: Object.freeze([0, 1]) }),
  }),
]);

// Top-to-bottom elevator button order inside the cab panel.
export const LIFT_DIRECTORY_ORDER = Object.freeze([
  'roof',
  'office',
  'crimson-archive',
  'backrooms',
  'boiler',
]);

const BY_ID = new Map(BUILDING_FLOORS.map(floor => [floor.id, floor]));

export function isBuildingCampaign(levels) {
  return hasCrimsonArchive(levels);
}

export function floorById(id) {
  return BY_ID.get(id) ?? null;
}

export function floorForLevel(level, levels = LEVELS) {
  if (!isBuildingCampaign(levels) || !level) return null;
  if (level.crimson) return BY_ID.get('crimson-archive');
  return BY_ID.get(level.id) ?? null;
}

export function nextStoryFloorId(currentId, levels = LEVELS) {
  if (!isBuildingCampaign(levels)) return null;
  switch (currentId) {
    case 'boiler': return 'office';
    case 'office': return 'crimson-archive';
    case 'crimson-archive': return 'backrooms';
    case 'backrooms': return 'roof';
    default: return null;
  }
}

export function previousStoryFloorId(currentId, levels = LEVELS) {
  if (!isBuildingCampaign(levels)) return null;
  switch (currentId) {
    case 'office': return 'boiler';
    case 'crimson-archive': return 'office';
    case 'backrooms': return 'crimson-archive';
    case 'roof': return 'backrooms';
    default: return null;
  }
}

// Physical shaft stops passed between any two floors so the cab floor display
// counts realistically through intermediate levels.
const SHAFT_STOPS = Object.freeze(['B2', 'B1', 'B½', 'F1', 'F2', 'F3', 'F3M', 'F4', 'R1', 'R2', 'R3']);
const FLOOR_STOP_INDEX = Object.freeze({
  boiler: 0,
  backrooms: 2,
  'crimson-archive': 6,
  office: 7,
  roof: 10,
});

export const LIFT_RIDE_DURATION = 3.85;
export const LIFT_SWAP_TIME = 1.52;

export function shaftFloorSequence(fromId, toId) {
  const start = FLOOR_STOP_INDEX[fromId];
  const end = FLOOR_STOP_INDEX[toId];
  if (!Number.isInteger(start) || !Number.isInteger(end) || start === end) {
    return [floorById(toId)?.code ?? 'F1'];
  }
  const step = end > start ? 1 : -1;
  const stops = [];
  for (let i = start; i !== end + step; i += step) stops.push(SHAFT_STOPS[i]);
  return stops;
}

export function directReturnFloorId(currentId) {
  switch (currentId) {
    case 'office': return 'boiler';
    case 'crimson-archive': return 'office';
    case 'backrooms': return 'crimson-archive';
    case 'roof': return 'office';
    default: return null;
  }
}

export function travelDirection(fromId, toId) {
  const from = floorById(fromId);
  const to = floorById(toId);
  if (!from || !to || from.rank === to.rank) return 'same';
  return to.rank > from.rank ? 'up' : 'down';
}

export function arrivalLiftFor(level, map, levels = LEVELS) {
  const floor = floorForLevel(level, levels);
  const spec = floor?.arrivalLift;
  if (!spec || !map) return null;
  const tile = map.get(spec.col, spec.row);
  if (!tile || tile.kind === '#') return null;
  const [dx, dz] = spec.face;
  return {
    id: `arrival-lift-${floor.id}`,
    kind: 'arrival-lift',
    floorId: floor.id,
    code: floor.code,
    col: tile.col,
    row: tile.row,
    x: tile.x + dx * 0.42,
    z: tile.z + dz * 0.42,
    tileX: tile.x,
    tileZ: tile.z,
    face: spec.face,
    exitYaw: Math.atan2(-dx, dz),
    reach: 1.82,
    outdoorHeadhouse: floor.id === 'roof',
  };
}

// One coordinate frame owns the landing, cab and passenger. Local +Z is
// INSIDE the cab; local -Z is the corridor. The threshold is 0.76 m behind
// the landing centre, so the last animated step meets the simulation exactly.
export const LIFT_THRESHOLD_OFFSET = .76;

export function liftPortal(tile, face) {
  const [dx, dz] = face;
  return {
    x: tile.x + dx * LIFT_THRESHOLD_OFFSET,
    z: tile.z + dz * LIFT_THRESHOLD_OFFSET,
    yaw: Math.atan2(dx, dz),
    landingX: tile.x, landingZ: tile.z, face,
  };
}

// Cover the sill AND the recess behind it. In the Annex the passenger can
// back all the way past the leaves, not just stand on the door plane.
export function occupiesLanding(lift, body, radius) {
  if (!lift) return false;
  const [dx, dz] = lift.face;
  const x = body.x - lift.tileX, z = body.z - lift.tileZ;
  return x*dx + z*dz >= LIFT_THRESHOLD_OFFSET - radius - .055 &&
    Math.abs(x*dz - z*dx) <= .79 + radius;
}

export function arrivalLiftBlocks(lift, x, z, radius, opening = 0) {
  if (!lift) return false;
  const [dx, dz] = lift.face;
  const along = (x - lift.tileX) * dx + (z - lift.tileZ) * dz - LIFT_THRESHOLD_OFFSET;
  if (Math.abs(along) > radius + .055) return false;
  const across = Math.abs((x - lift.tileX) * dz - (z - lift.tileZ) * dx);
  const slide = opening * opening * (3 - 2 * opening) * .68;
  return across + radius > slide && across - radius < .79 + slide;
}

export function exitLiftFace(map) {
  if (map?.worldDepth > 200) return [0, -1]; // Long transfer corridor.
  for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
    const next = map.get(map.exit.col + dx, map.exit.row + dz);
    if (!next || next.kind === '#') return [dx, dz];
  }
  return [0, 1];
}

export function exitFacingYaw(map, exitTile) {
  if (!map || !exitTile) return 0;
  for (const [dx, dz] of [[0, 1], [-1, 0], [0, -1], [1, 0]]) {
    const next = map.get(exitTile.col + dx, exitTile.row + dz);
    if (next && next.kind !== '#' && next.kind !== ' ') return Math.atan2(dx, -dz);
  }
  return 0;
}

export function transitBanner(transit, lang = 'zh') {
  if (!transit) return '';
  const from = floorById(transit.from);
  const to = floorById(transit.to);
  if (!from || !to) return '';
  const zh = lang === 'zh';
  const arrow = transit.direction === 'down' ? '▼' : '▲';
  const verb = transit.direction === 'down'
    ? (zh ? '电梯下行' : 'LIFT DESCENDING')
    : (zh ? '电梯上行' : 'LIFT ASCENDING');
  return `${arrow} ${verb} · ${from.code} ${from.title[+zh]} → ${to.code} ${to.title[+zh]}`;
}

export function floorProgressSummary(floor, progress, levels = LEVELS) {
  if (!floor || !progress) return { done: 0, total: 0, cluesFound: 0, cluesTotal: 0 };
  if (floor.backrooms) {
    return { done: 0, total: 0, cluesFound: 0, cluesTotal: 0, chase: true };
  }
  if (floor.crimson) {
    const total = decodeLevel(CRIMSON_ARCHIVE).stations.length;
    const done = Array.isArray(progress.crimsonWork) ? progress.crimsonWork.length : 0;
    return { done, total, cluesFound: 0, cluesTotal: 0 };
  }
  const level = levels[floor.chapter];
  const decoded = decodeLevel(level);
  const done = Array.isArray(progress.work?.[floor.chapter]) ? progress.work[floor.chapter].length : 0;
  const cluesTotal = decoded.clues.length;
  const cluesFound = decoded.clues.filter(c =>
    Array.isArray(progress.evidence) && progress.evidence.includes(`${floor.chapter}/${c.key}`)
  ).length;
  return { done, total: decoded.stations.length, cluesFound, cluesTotal };
}
