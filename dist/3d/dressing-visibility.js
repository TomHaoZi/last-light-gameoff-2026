import { INTERIOR_WALL_HEIGHT, TILE } from './levels.js';

const wallBase = -0.24;
const clearance = 0.02;
// A ray translated at the near end by p can be displaced by at most p
// anywhere along its length. Testing the centre against the inset wall proves
// occlusion for the whole square, including the moving headlamp.
const radius = 0.48;

export function dressingBounds(points, [width, height, depth]) {
  let minX = Infinity,
    minZ = Infinity,
    minY = Infinity;
  let maxX = -Infinity,
    maxZ = -Infinity,
    maxY = -Infinity;
  for (const { x, y, z, yaw } of points) {
    const cos = Math.abs(Math.cos(yaw)),
      sin = Math.abs(Math.sin(yaw));
    const dx = (width * cos + depth * sin) / 2 + 0.018;
    const dz = (width * sin + depth * cos) / 2 + 0.018;
    minX = Math.min(minX, x - dx);
    maxX = Math.max(maxX, x + dx);
    minZ = Math.min(minZ, z - dz);
    maxZ = Math.max(maxZ, z + dz);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y + height);
  }
  return boundsOf(minX, minY, minZ, maxX, maxY, maxZ);
}

export function boxBounds({ min, max }) {
  return boundsOf(min.x, min.y, min.z, max.x, max.y, max.z);
}

function boundsOf(minX, minY, minZ, maxX, maxY, maxZ) {
  return {
    minX,
    minY,
    minZ,
    maxX,
    maxY,
    maxZ,
    corners: [
      [minX, minZ],
      [minX, maxZ],
      [maxX, minZ],
      [maxX, maxZ]
    ]
  };
}

export function opaqueWallSpans(map, portals = []) {
  // Collision maps keep the lift socket solid, but makeWall cuts a doorway.
  const solid = (col, row) =>
    map.get(col, row)?.kind === '#' &&
    !portals.some(({ tile, face: [dx, dz] }) => tile.col + dx === col && tile.row + dz === row);
  const spans = new Map();
  const add = (col, row, endCol, endRow) => {
    const key = [col, row, endCol, endRow].join('/');
    spans.set(key, [
      col * TILE + 0.015,
      row * TILE + 0.015,
      (endCol + 1) * TILE - 0.015,
      (endRow + 1) * TILE - 0.015
    ]);
  };
  for (const { col, row } of map.walls) {
    if (!solid(col, row)) continue;
    if (!solid(col - 1, row)) {
      let end = col;
      while (solid(end + 1, row)) end++;
      add(col, row, end, row);
    }
    if (!solid(col, row - 1)) {
      let end = row;
      while (solid(col, end + 1)) end++;
      add(col, row, col, end);
    }
  }
  return [...spans.values()];
}

function between(source, bounds, [x0, z0, x1, z1]) {
  return (
    (source.x < x0 && bounds.minX > x1) ||
    (source.x > x1 && bounds.maxX < x0) ||
    (source.z < z0 && bounds.minZ > z1) ||
    (source.z > z1 && bounds.maxZ < z0)
  );
}

function crosses(source, x, z, [x0, z0, x1, z1]) {
  const dx = x - source.x,
    dz = z - source.z;
  if (!dx && (source.x <= x0 || source.x >= x1)) return false;
  if (!dz && (source.z <= z0 || source.z >= z1)) return false;
  const ax = dx ? (x0 - source.x) / dx : -Infinity;
  const bx = dx ? (x1 - source.x) / dx : Infinity;
  const az = dz ? (z0 - source.z) / dz : -Infinity;
  const bz = dz ? (z1 - source.z) / dz : Infinity;
  const enter = Math.max(0, Math.min(ax, bx), Math.min(az, bz));
  const leave = Math.min(1, Math.max(ax, bx), Math.max(az, bz));
  return leave - enter > 1e-5;
}

export function dressingOccluded(spans, bounds, eye, light, wallTop = INTERIOR_WALL_HEIGHT) {
  if (bounds.minY < wallBase || bounds.maxY >= wallTop - clearance) return false;
  if (Math.max(eye.y, light.y) >= wallTop - clearance || Math.min(eye.y, light.y) < wallBase) return false;
  // The wall must be in front of the whole bound. Its projected silhouette
  // is convex, so the four corner rays cover the intervening faces.
  const hidden = (source) =>
    spans.some(
      (span) =>
        between(source, bounds, span) && bounds.corners.every(([x, z]) => crosses(source, x, z, span))
    );
  return hidden(eye) && (eye === light || hidden(light));
}

function withinRadius(a, b) {
  return Math.max(Math.abs(a.x - b.x), Math.abs(a.z - b.z)) <= radius;
}

// A new instance belongs to each indoor stage. Actors, lifts and moving
// machinery never register. Track the actual fitted mesh or a conservative
// union of its parts, including surfaces which can cast a headlamp shadow.
export class InteriorBatches {
  constructor(map, portals) {
    this.spans = opaqueWallSpans(map, portals).map(([x, z, a, b]) => [
      x + radius,
      z + radius,
      a - radius,
      b - radius
    ]);
    this.batches = [];
    this.last = null;
  }

  trackMesh(mesh) {
    mesh.computeBoundingBox();
    this.track([mesh], boxBounds(mesh.boundingBox));
  }

  track(instances, bounds) {
    if (!instances.length) return;
    this.batches.push({ bounds, instances });
    this.last = null;
  }

  update(eye, light) {
    const { last } = this;
    const inside =
      Math.max(eye.y, light.y) < INTERIOR_WALL_HEIGHT - clearance && Math.min(eye.y, light.y) >= wallBase;
    const cull = inside && withinRadius(eye, light);
    if (last && last.cull === cull && withinRadius(eye, last) && withinRadius(light, last)) return;
    this.last = { x: eye.x, z: eye.z, cull };
    for (const { bounds, instances } of this.batches) {
      const visible = !cull || !dressingOccluded(this.spans, bounds, eye, eye);
      for (const batch of instances) batch.visible = visible;
    }
  }
}
