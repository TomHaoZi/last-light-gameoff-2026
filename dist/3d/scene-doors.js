import { TILE } from './levels.js';

export const OPEN_THRESHOLD = 0.86;

/** @type {Record<string, Array<{id:string,col:number,row:number,axis:'ew'|'ns',initial:boolean,story?:[string,string]}>>} */
export const SCENE_DOOR_SPECS = Object.freeze({
  boiler: [
    {
      id: 'duty-annex',
      col: 16,
      row: 11,
      x: 17 * TILE,
      z: 12 * TILE,
      span: TILE,
      axis: 'ns',
      finish: 'shutter',
      initial: false,
      story: [
        'The annex door sticks on years of heat. Behind it, Gary’s duty lamp still reads ON DUTY.',
        '附室门被多年的热气吸住。门后，Gary 的值班灯仍亮着「在岗」。',
      ],
    },
  ],
  office: [
    {
      id: 'oral-wing',
      col: 4,
      row: 5,
      axis: 'ns',
      finish: 'wood',
      initial: false,
      story: [
        'The oral-history wing is sealed. Old names wait on shelves behind this latch.',
        '口述史侧翼上了闩。闩后的架子上还留着没入档的姓名。',
      ],
    },
    {
      id: 'file-crossing',
      col: 18,
      row: 12,
      axis: 'ns',
      finish: 'wood',
      initial: true,
      story: null,
    },
    {
      id: 'lunch-hatch',
      col: 5,
      row: 6,
      axis: 'ew',
      finish: 'wood',
      initial: true,
      story: null,
    },
  ],
  roof: [],
});

function hingeWorld(spec) {
  const { col, row, axis } = spec;
  if (axis === 'ew') {
    return {
      x: (col + 1) * TILE,
      z: (row + 0.5) * TILE,
      axis,
      swing: 1,
      col,
      row,
    };
  }
  return {
    x: (col + 0.5) * TILE,
    z: (row + 1) * TILE,
    axis,
    swing: 1,
    col,
    row,
  };
}

const WALL_SKIP = new Set(['12/5/0/1', '7/15/1/0', '16/2/1/0', '12/17/0/-1']);

function officeWalls(level) {
  return level?.id === 'office' || level?.theme === 'office' || level?.id === 'crimson-archive';
}

function wallPattern(col, row, dx, dz) {
  return (row * 19 + col * 13 + (dx + 2) * 7 + dz * 17) % 19;
}

/** Every door drawn on an office wall, plus the authored passage doors. */
export function sceneDoorPlans(level, map) {
  const authored = SCENE_DOOR_SPECS[level?.id] ?? [];
  if (!officeWalls(level) || !map?.walls) return authored.map(spec => ({ ...spec }));
  const plans = authored.map(spec => ({ ...hingeWorld(spec), ...spec }));
  const taken = (x, z) => plans.some(door => Math.hypot(door.x - x, door.z - z) < 1.35);
  for (const tile of map.walls) {
    if (tile.col === 9 && tile.row === 0) continue;
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      const next = map.get(tile.col + dx, tile.row + dz);
      if (!next || next.kind === '#') continue;
      const key = `${tile.col}/${tile.row}/${dx}/${dz}`;
      if (WALL_SKIP.has(key)) continue;
      const pattern = wallPattern(tile.col, tile.row, dx, dz);
      if (pattern !== 1 && pattern !== 7) continue;
      const x = tile.x + dx * (TILE / 2 + 0.22);
      const z = tile.z + dz * (TILE / 2 + 0.22);
      if (taken(x, z)) continue;
      plans.push({
        id: `wall-${tile.col}-${tile.row}-${dx}-${dz}`,
        col: tile.col, row: tile.row, dx, dz,
        axis: dx ? 'ew' : 'ns',
        finish: 'wood',
        initial: true,
        swingSign: dx || dz,
        span: 0.48,
        reach: 1.15,
        x, z,
        story: null,
      });
    }
  }
  return plans;
}

export function createSceneDoors(level, map) {
  return sceneDoorPlans(level, map).map((spec) => {
    const hinge = spec.x != null ? spec : { ...spec, ...hingeWorld(spec) };
    return {
      ...hinge,
      open: Boolean(spec.initial),
      progress: spec.initial ? 1 : 0,
      x: hinge.x,
      z: hinge.z,
      narrated: false,
      swing: 0,
    };
  });
}

function occupies(door, x, z, r) {
  if (door.solid === false) return false;
  const span = door.span ?? TILE / 2;
  if (door.axis === 'ew') {
    return Math.abs(x - door.x) < 0.16 + r && Math.abs(z - door.z) < span + r;
  }
  return Math.abs(z - door.z) < 0.16 + r && Math.abs(x - door.x) < span + r;
}

export const sceneGateBlocks = (doors, x, z, r) => doors.some((d) => d.progress < OPEN_THRESHOLD && occupies(d, x, z, r));

// Reach the nearest part of a wide leaf, including from either entrance lane.
export function sceneDoorInteractionPoint(door, actor) {
  const span = door.span ?? TILE / 2;
  const clampAlong = (value, center) => Math.max(center - span, Math.min(center + span, value));
  return door.axis === 'ew' ? { x: door.x, z: clampAlong(actor.z, door.z) } :
    { x: clampAlong(actor.x, door.x), z: door.z };
}

export function sceneGateOccludes(doors, a, b, eye = 1.66, target = 1.32) {
  for (const door of doors) {
    if (door.solid === false || door.progress >= OPEN_THRESHOLD) continue;
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    if (door.axis === 'ew') {
      const denom = dx;
      if (Math.abs(denom) < 0.0001) continue;
      const t = (door.x - a.x) / denom;
      if (t <= 0.0001 || t >= 0.9999) continue;
      const z = a.z + dz * t;
      if (Math.abs(z - door.z) >= (door.span ?? TILE / 2)) continue;
      const h = eye + (target - eye) * t;
      if (h >= 0.12 && h <= 2.44) return true;
    } else {
      const denom = dz;
      if (Math.abs(denom) < 0.0001) continue;
      const t = (door.z - a.z) / denom;
      if (t <= 0.0001 || t >= 0.9999) continue;
      const x = a.x + dx * t;
      if (Math.abs(x - door.x) >= (door.span ?? TILE / 2)) continue;
      const h = eye + (target - eye) * t;
      if (h >= 0.12 && h <= 2.44) return true;
    }
  }
  return false;
}

export function advanceSceneDoors(doors, player, ghosts, dt) {
  for (const door of doors) {
    const blocked = !door.open && (occupies(door, player.x, player.z, 0.31) ||
      ghosts.some((g) => g.active && occupies(door, g.x, g.z, 0.27)));
    if (blocked) {
      door.swing = 0;
      continue;
    }
    const target = door.open ? 1 : 0;
    const pull = (target - door.progress) * 18 - door.swing * 6.4;
    door.swing += pull * dt;
    door.progress = Math.max(0, Math.min(1, door.progress + door.swing * dt));
    if (Math.abs(target - door.progress) < 0.012 && Math.abs(door.swing) < 0.08) {
      door.progress = target;
      door.swing = 0;
    }
  }
}
