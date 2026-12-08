// Authored door anchors, retained from the visible scene rather than generated
// from a wall-decoration hash. Each anchor now owns actual floor behind its wall.
// No renderer or level import: decoding and collision consume the same topology.
const OFFICE = [
  [16,1,1,0],[16,3,1,0],[4,4,0,1],[12,4,0,-1],[5,5,0,1],
  [15,6,1,0],[15,7,1,0],[5,9,0,1],[15,10,1,0],[15,11,1,0],
  [15,12,1,0],[19,13,-1,0],[19,14,-1,0],[19,15,-1,0],[11,17,0,-1],
];
const CRIMSON = [
  [4,0,0,1],[5,0,0,1],[11,2,0,-1],[15,2,1,0],[11,4,0,-1],[15,4,1,0],
  [5,5,0,1],[15,5,1,0],[12,6,0,-1],[15,6,1,0],[5,7,0,1],[12,9,0,-1],
  [11,11,0,-1],[12,11,0,-1],[16,11,1,0],[4,12,0,1],[5,12,0,1],
  [12,13,0,-1],[16,13,1,0],[4,14,0,1],[5,14,0,1],[16,14,1,0],
  [11,15,0,-1],[12,15,0,-1],
];
export const WALL_PORTALS = Object.freeze({ office: OFFICE, 'crimson-archive': CRIMSON });
const PURPOSES = [
  ['RECORDS TRANSFER', '档案转交间'], ['WARD SUPPLIES', '急救用品间'],
  ['MAINTENANCE', '维护室'], ['FILE SORTING', '档案整理间'],
  ['DUTY RECORDS', '值班记录室'],
];
const key = (col, row) => `${col}/${row}`;
const isFloor = kind => kind != null && kind !== ' ' && kind !== '#';

export function doorTopology(level, tileSize) {
  const cells = new Map();
  for (const [row, line] of level.rows.entries()) for (const [col, kind] of [...line].entries()) {
    if (kind !== ' ') cells.set(key(col, row), { col, row, kind });
  }
  const original = new Map(cells);
  const get = (col, row) => cells.get(key(col, row));
  const originalKind = (col, row) => original.get(key(col, row))?.kind;
  const protectedGaps = new Set();
  const pads = level.shortcut?.pads ?? [];
  for (let i = 1; i < pads.length; i++) {
    protectedGaps.add(key((pads[i - 1][0] + pads[i][0]) / 2, (pads[i - 1][1] + pads[i][1]) / 2));
  }
  const added = new Map(), doors = [], rooms = [];
  const carve = (col, row, room) => {
    if (protectedGaps.has(key(col, row))) return false;
    const old = get(col, row);
    if (isFloor(old?.kind)) return true;
    const tile = { col, row, kind: '.', room, doorRoute: true };
    cells.set(key(col, row), tile);
    added.set(key(col, row), tile);
    return true;
  };
  for (const [index, anchor] of (WALL_PORTALS[level.id] ?? []).entries()) {
    const id = `wall-${anchor.join('-')}`;
    // Keep the original exit lift's wall/cab volume intact. These two old
    // decorative leaves move to actual adjacent partition openings instead.
    const relocated = level.id === 'crimson-archive' && anchor[1] === 12 && anchor[3] === 1
      ? anchor[0] === 4 ? [2,12,0,1] : anchor[0] === 5 ? [6,12,0,1] : anchor : anchor;
    const [col, row, dx, dz] = relocated;
    if (originalKind(col, row) !== '#' || !isFloor(originalKind(col + dx, row + dz))) {
      throw Error(`Invalid authored door anchor ${level.id}/${anchor}`);
    }
    const room = { id, title: PURPOSES[index % PURPOSES.length], cells: [], entrance: [col + dx, row + dz] };
    // A thick partition can connect two real rooms. A perimeter wall instead
    // opens into a furnished chamber; negative grid coordinates keep old saves
    // and every authored marker at its original position.
    const tunnel = [[col, row]];
    let connection = null;
    for (let distance = 1; distance <= 3; distance++) {
      const c = col - dx * distance, r = row - dz * distance;
      if (isFloor(originalKind(c, r))) { connection = [c, r]; break; }
      if (originalKind(c, r) !== '#') break;
      tunnel.push([c, r]);
    }
    if (connection) {
      for (const [c, r] of tunnel) carve(c, r, id);
      room.connection = connection;
      room.kind = 'passage';
    } else {
      carve(col, row, id);
      for (let distance = 1; distance <= 2; distance++) for (let across = -1; across <= 1; across++) {
        carve(col - dx * distance + dz * across, row - dz * distance - dx * across, id);
      }
      room.kind = 'room';
    }
    room.cells = [...added.values()].filter(tile => tile.room === id).map(tile => [tile.col, tile.row]);
    rooms.push(room);
    doors.push({
      id, col, row, dx, dz, x: (col + .5 + dx * .5) * tileSize,
      z: (row + .5 + dz * .5) * tileSize, axis: dx ? 'ew' : 'ns',
      finish: 'wood', initial: false, span: .72, aperture: true,
      wallSpan: tileSize / 2, reach: 1.75, swingSign: dx || dz,
      title: room.title, room: id,
    });
  }
  // Add real enclosure around new floor, without filling the original shortcut
  // voids or changing any phase-owned tile, station, evidence or apparition.
  for (const tile of added.values()) for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
    const col = tile.col + dx, row = tile.row + dz, k = key(col, row);
    if (!cells.has(k) && !protectedGaps.has(k)) cells.set(k, { col, row, kind: '#', annexShell: true });
  }
  const all = [...cells.values()];
  const bounds = {
    minCol: Math.min(0, ...all.map(t => t.col)), minRow: Math.min(0, ...all.map(t => t.row)),
    maxCol: Math.max(level.rows[0].length - 1, ...all.map(t => t.col)),
    maxRow: Math.max(level.rows.length - 1, ...all.map(t => t.row)),
  };
  return { cells: all, doors, rooms, bounds };
}
