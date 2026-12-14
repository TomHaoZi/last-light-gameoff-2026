import { readySheet } from './classic-sprites.js';
import { archiveInsert } from './classic-archive.js';
import { machineryInsert } from './classic-machinery.js';
import { roofInsert } from './classic-roof.js';
import { crumbs, BLACK } from './period-pixel.js';

const files = ['duty-signoff', 'register', 'public-list', 'record', 'phone', 'fire-door', 'lunchbox'];
const machines = ['freight', 'relief', 'main-valve', 'coolant', 'reservoir', 'bridge', 'circuit', 'roof-power'];
const roof = ['plants', 'evacuation', 'last-door'];

export function workInsert(a, world, scene) {
  if (!readySheet(a) || !(files.includes(scene.id) || machines.includes(scene.id) || roof.includes(scene.id)))
    return false;
  const { beat: b, time: t, id } = scene;
  const elapsed = b * 3.6 + t,
    quiet = !!world.reducedEffects,
    zh = world.lang === 'zh';
  const c = a.c;
  c.save();
  a.rect(0, 0, 480, 270, BLACK);
  c.beginPath();
  c.rect(0, 13, 480, 232);
  c.clip();
  const paint = files.includes(id) ? archiveInsert : machines.includes(id) ? machineryInsert : roofInsert;
  paint(a, { id, b, t, elapsed, quiet, zh });
  if (id !== 'fire-door') crumbs(a, elapsed, quiet, 370, 166, 35, 20);
  const vignette = c.createRadialGradient(212, 106, 81, 220, 110, 281);
  vignette.addColorStop(0, '#10182200');
  vignette.addColorStop(1, '#080f1bb2');
  c.fillStyle = vignette;
  c.fillRect(0, 0, 480, 270);
  c.restore();
  return true;
}
