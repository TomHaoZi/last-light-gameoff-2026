// World-space light transport for the permanent fittings. The texture coordinates
// are metres in the building, so the pools don't skate about as the eye turns.
// Only masonry, permanent props and wired lamps participate. In particular, a
// hole and an inactive bridge produce identical light and occlusion.
import { firstSightWall } from './mourning-gaze.js';
import { TILE } from './levels.js';

const clamp = (x) => Math.max(0, Math.min(1, x));
function raster(bounds, resolution, channels) {
  const { minCol, minRow, maxCol, maxRow } = bounds;
  const width = (maxCol + 1 - minCol) * resolution,
    height = (maxRow + 1 - minRow) * resolution;
  const data = new Uint8Array(width * height * channels);
  const density = resolution / TILE,
    ox = minCol * TILE,
    oz = minRow * TILE;
  const radius = (x, z, r, fn) => {
    const ax = Math.max(0, Math.floor((x - r - ox) * density)),
      az = Math.max(0, Math.floor((z - r - oz) * density));
    const bx = Math.min(width, Math.ceil((x + r - ox) * density)),
      bz = Math.min(height, Math.ceil((z + r - oz) * density));
    for (let j = az; j < bz; j++)
      for (let i = ax; i < bx; i++) {
        const u = (i + 0.5) / density + ox,
          v = (j + 0.5) / density + oz;
        fn((j * width + i) * channels, u - x, v - z, u, v);
      }
  };
  return { width, height, data, radius };
}

// The same integrator serves the first frame and a staged lift arrival.
// Yield only BETWEEN lights, never halfway through accumulating a texel.
export function* practicalPasses(map, sources, dressings, theme) {
  const light = raster(map.bounds, 9, 4);
  const lens = raster(map.bounds, 18, 4);
  const pixels = light.data;
  // Compile an integer grid once. Rays crossing onto a wall graze its
  // inward face. There is no need to allocate one string per crossed cell.
  const { minCol, minRow, maxCol, maxRow } = map.bounds;
  const span = maxCol + 1 - minCol;
  const mask = new Uint8Array(span * (maxRow - minRow + 1));
  for (const { col, row } of map.walls) mask[(row - minRow) * span + col - minCol] = 1;
  const solid = { kind: '#' };
  const grid = {
    get: (i, j) => (i >= minCol && i <= maxCol && mask[(j - minRow) * span + i - minCol] ? solid : null)
  };
  let count = 0;
  for (const { x, z } of map.walls) {
    if (++count % 64 === 0) yield;
    light.radius(x, z, 2.55, (i, dx, dz) => {
      const a = Math.max(0, Math.abs(dx) - TILE * 0.5),
        b = Math.max(0, Math.abs(dz) - TILE * 0.5);
      const d = a * a + b * b;
      pixels[i + 3] = Math.max(pixels[i + 3], 255 * (0.56 * Math.exp(-d * 16) + 0.44 * Math.exp(-d * 1.55)));
    });
  }
  for (const { size, points } of dressings.values())
    for (const { x, y, z, yaw } of points) {
      if (++count % 24 === 0) yield;
      if (y > 0.065) continue;
      const c = Math.cos(yaw),
        s = Math.sin(yaw);
      light.radius(x, z, Math.max(size[0], size[2]) + 1, (i, dx, dz) => {
        const a = Math.max(0, Math.abs(dx * c - dz * s) - size[0] * 0.49);
        const b = Math.max(0, Math.abs(dx * s + dz * c) - size[2] * 0.49);
        pixels[i + 3] = Math.max(pixels[i + 3], 248 * Math.exp(-(a * a + b * b) * 12.9));
      });
    }
  for (const { x, y, z, type, strength, vertical } of sources) {
    yield;
    const channel = type === 'general' ? 0 : type === 'safe' ? 1 : 2;
    const power = clamp(strength / 19),
      spread = channel === 0 ? 6.6 : 3.75;
    light.radius(x, z, spread, (index, dx, dz, u, v) => {
      const d = dx * dx + dz * dz;
      if (d >= spread * spread || firstSightWall(grid, x, z, u, v, TILE)) return;
      const falloff = 1 - d / (spread * spread);
      const pool = (falloff * falloff) / (1 + d / (y * y * 0.62 + 0.18));
      pixels[index + channel] = Math.min(255, pixels[index + channel] + Math.round(power * pool * 263));
      if (y < 1.6 && channel === 1 && d < 0.32)
        pixels[index + 3] = Math.max(pixels[index + 3], 213 * Math.exp(-d * 14));
    });
    if (y < 2.32) {
      // Low beacons have their own reflection plane. Store its lens in
      // unused alpha, never in the overhead green channel.
      if (theme === 2 && channel === 1 && Math.abs(y - 1.35) < 0.01) {
        lens.radius(x, z, 0.75, (i, dx, dz) => {
          const d = dx * dx + dz * dz;
          const glow = 0.8 * Math.exp(-d * 37) + 0.2 * Math.exp(-d * 8);
          lens.data[i + 3] = Math.max(lens.data[i + 3], power * 255 * glow);
        });
      }
      continue;
    }
    const w = channel === 0 && theme === 1 ? 0.57 : 0.365;
    lens.radius(x, z, 1.33, (i, dx, dz) => {
      const a = Math.max(0, Math.abs(vertical ? dz : dx) - w),
        b = Math.max(0, Math.abs(vertical ? dx : dz) - 0.088);
      const sq = a * a + b * b;
      lens.data[i + channel] = Math.max(
        lens.data[i + channel],
        power * 255 * (0.76 * Math.exp(-sq * 80) + 0.24 * Math.exp(-sq * 5.25))
      );
    });
  }
  const rect = [minCol * TILE, minRow * TILE, 1 / (span * TILE), 1 / ((maxRow + 1 - minRow) * TILE)];
  const clean = ({ width, height, data }) => ({ width, height, data });
  return { light: clean(light), lens: clean(lens), rect };
}

export function developField(passes, deadline = Infinity) {
  do {
    const step = passes.next();
    if (step.done) return step.value;
  } while (deadline === Infinity || performance.now() < deadline);
  return null;
}

export function bakePracticalField(...args) {
  return developField(practicalPasses(...args));
}

// Keep a light in its own fixture. A change in ranking used to teleport a
// bulb across the room every 120 ms. Vacated sockets now ramp to zero first.
export function selectSockets(sockets, ranking) {
  const assigned = new Set();
  for (const slot of sockets) {
    slot.want = Boolean(slot.source && ranking.includes(slot.source));
    slot.pending = null;
    if (slot.want) assigned.add(slot.source);
  }
  for (const source of ranking) {
    if (assigned.has(source)) continue;
    const empty = sockets.find((s) => !s.source);
    if (empty) {
      empty.source = source;
      empty.want = true;
    } else {
      const fading = sockets.find((s) => !s.want && !s.pending);
      if (fading) fading.pending = source;
    }
  }
}

export function stepSocket(slot, dt, immediate = false) {
  const rate = immediate ? 2 : Math.max(0, dt) / 0.105;
  if (!slot.want) {
    slot.level = Math.max(0, slot.level - rate);
    if (!slot.level) {
      slot.source = slot.pending;
      slot.pending = null;
      slot.want = !!slot.source;
      if (immediate && slot.want) slot.level = 1;
    }
  } else slot.level = Math.min(1, slot.level + rate);
  return slot.source;
}
