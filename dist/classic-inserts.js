import { readySheet } from './classic-sprites.js';
import { archiveInsert } from './classic-archive.js';
import { machineryInsert } from './classic-machinery.js';
import { roofInsert } from './classic-roof.js';
import { crumbs, BLACK, BRASS, text } from './period-pixel.js';

// The brass guides belong to the stock. The type wheels can miss a line,
// but both slashes survive, even on a copy that never got its second strike.
function guide(a, y) {
  for (let i = 0; i < 13; i++) {
    const x = 15 - (i >> 1);
    a.line(x, y + i, 5, BRASS[3]);
    a.line(x + 1, y + i, 3, BRASS[i < 3 || i > 10 ? 2 : i === 5 ? 0 : 1]);
    a.line(x + 1, y + i, 1, BRASS[0]);
  }
}

function impression(a, y, time, status, ink) {
  // Broken corners and a light patch where the stamp straddles the fold.
  for (const v of [y, y + 16]) {
    a.line(25, v, 35, ink);
    a.line(62, v, 58, ink);
  }
  for (const x of [24, 120]) a.rect(x, y + 1, 1, 15, ink);
  text(a, time, 44, y + 12, 12, ink);
  text(a, status, 92, y + 12, status.length > 4 ? 10 : 12, ink);
}

// 132 x 74, with the blue carbon leaf slipped four pixels out of register.
// No retained ink state: rewinding past the stamp restores the bare ruling.
export function carbonTicket(a, x, y, { zh, powered, evidenceCount, clear = false }) {
  const c = a.c;
  c.save();
  c.translate(x, y);
  const paper = powered ? '#efdbad' : '#d0c7ac';
  const rule = powered ? '#ad8860' : '#99836c';
  const ink = '#273745';
  a.rect(6, 7, 134, 74, '#090f1abd');
  a.rect(4, 4, 132, 74, '#192737');
  a.line(5, 76, 129, '#496182');
  a.rect(0, 0, 132, 74, '#75543d');
  a.rect(1, 1, 130, 71, paper);
  a.line(2, 1, 127, powered ? '#fff1c5' : '#e6dcc1');
  for (const u of [3, 127]) {
    for (let v = 5; v < 71; v += 7) {
      a.rect(u, v, 2, 3, '#fff0c0');
      a.rect(u, v, 2, 2, ink);
    }
  }
  for (const u of [7, 124]) a.rect(u, 4, 1, 65, rule);
  for (const v of [4, 18, 38, 58, 69]) a.line(7, v, 118, rule);
  for (const u of [21, 64]) a.rect(u, 19, 1, 39, rule);
  text(a, zh ? '加里  /  复写联' : 'GARY / CARBON', 50, 15, 10, ink);
  a.rect(94, 5, 30, 13, ink);
  text(a, '052', 109, 15, 11, '#ffe3a6');
  guide(a, 22);
  guide(a, 42);
  impression(a, 20, '17:59', zh ? '离岗' : 'OUT', '#a32924');
  if (clear) impression(a, 40, '18:01', zh ? '全员撤离' : 'ALL CLEAR', '#096858');

  // The file clerk punches the stub, never the disputed attendance line.
  if (evidenceCount == null) text(a, zh ? '西楼' : 'WEST', 34, 67, 8, ink);
  else text(a, (zh ? '证据 ' : 'FILES ') + evidenceCount + '/6', 34, 67, 8, ink);
  for (let i = 0; i < 6; i++) {
    const u = 65 + 10 * i;
    a.rect(u, 61, 6, 6, rule);
    a.rect(u + 1, 62, 4, 4, i < evidenceCount ? ink : paper);
    a.line(u + 1, 67, 4, '#fff0c0');
  }
  c.restore();
}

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
