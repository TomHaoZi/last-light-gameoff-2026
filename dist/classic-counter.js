// The shift punch from the 3D booth, with pixel clockwork registered to the
// porcelain and paper. The boundary between memories is a broken arc.
import { casting, readySheet } from './classic-sprites.js';
import { ease, line, oval, text, crumbs, BRASS, IRON, BLOOD, NOTE, BLACK } from './period-pixel.js';

const { sin, cos, PI } = Math;
const hourStep = PI / 6,
  tick = PI / 30;
function hand(a, cx, cy, angle, len, tail, width, ink, highlight) {
  const x = sin(angle),
    y = -cos(angle);
  line(a, cx + 0.4 - x * tail, cy + 1 - y * tail, cx + 0.4 + x * len, cy + 1 + y * len, '#6e4f4385', width);
  line(a, cx - x * tail, cy - y * tail, cx + x * len, cy + y * len, ink, width);
  if (highlight) line(a, cx - x * tail, cy - y * tail, cx + x * (len - 1), cy + y * (len - 1), highlight);
}
export function clockFace(a, x, y, r, at, second, ink = BLACK) {
  if (r > 17) {
    for (let k = 1; k <= 12; k++) {
      const ang = k * hourStep;
      text(
        a,
        k,
        x + sin(ang) * r * 0.716,
        y - cos(ang) * r * 0.716 + 3,
        Math.round(0.196 * r),
        k === 12 ? BLOOD[2] : ink
      );
    }
    text(a, 'MERIDIAN', x, y - r * 0.31, 6, ink);
    text(a, '№ 01759', x, y + r * 0.41, 5, ink);
  }
  const big = r >= 24;
  hand(a, x - (big ? 1 : 0), y, (5 + at / 60) * hourStep, r * 0.516, r * 0.13, big ? 3 : 1, ink);
  hand(a, x, y, at * tick, r * 0.767, r * 0.16, big ? 2 : 1, ink);
  hand(a, x, y, second * tick, r * 0.859, r * 0.28, 1, BLOOD[2]);
  if (big) {
    oval(a, x, y, 4, 4, BRASS[3]);
    oval(a, x - 0.4, y - 0.35, 3, 3, BRASS[1]);
    a.line(x - 1, y - 2, 3, BRASS[0]);
    a.line(x - 1, y, 3, BRASS[3]);
  } else a.rect(x - 1, y, 3, 2, BRASS[1]);
}
function char(a, age, staticOnly) {
  const t = staticOnly ? 1 : age;
  const c = a.c;
  c.save();
  const broken = [
    [233, 126],
    [225, 112],
    [212, 109],
    [211, 101],
    [201, 93],
    [197, 85]
  ];
  for (let i = 0; i < broken.length - 1; i++) {
    const [x, y] = broken[i],
      [u, v] = broken[i + 1];
    if (t * 0.1 > i * 0.009) {
      line(a, x + 1, y, u + 1, v, '#8ba094');
      line(a, x, y, u, v, '#3a4b4a');
    }
  }
  if (t > 0.1) line(a, 212, 109, 215, 117, '#2a3e49');
  c.globalAlpha = 0.24;
  for (let k = 0; k < 11; k++) {
    const x = 334 + k * 15,
      h = 14 + ((k * 13) % 37);
    a.rect(x, 0, 15, h, BLACK);
    a.rect(x + 7, h - 1, 7, 12 + ((k * 7) % 13), BLACK);
    a.rect(x + 9, h + 11, 2, 27, BLACK);
  }
  c.restore();
  if (staticOnly) return;
  for (let j = 0; j < 12; j++) {
    const u = (t * (0.29 + (j % 3) * 0.11) + j * 0.43) % 1;
    const x = 303 + ((j * 107) % 176) + sin(u * 3.1415 + j) * 8;
    const y = 237 - u * (168 + ((j * 97) % 59));
    c.save();
    c.globalAlpha = 0.86 * sin(u * PI);
    a.rect(x, y, j % 3 ? 2 : 1, 3, j % 2 ? BLOOD[0] : BRASS[0]);
    a.rect(x + 1, y + 3, 1, 2, BLOOD[1]);
    a.glow(x, y, 5, 7, '#ec7534', 0.07);
    c.restore();
  }
}
function timecard(a, y, evening) {
  const c = a.c;
  c.save();
  c.beginPath();
  c.rect(157, 178, 68, 55);
  c.clip();
  const stock = evening ? ['#cdc6ad', '#ada787', '#807666', '#3e4742'] : NOTE;
  a.box(162, y, 59, 44, stock);
  a.line(163, y + 1, 56, stock[0]);
  text(a, 'G A R Y', 191, y + 9, 7, stock[3]);
  a.line(167, y + 12, 47, stock[2]);
  text(a, '17:59', 191, y + 23, 11, evening ? '#7e3a32' : '#85352e');
  a.line(167, y + 26, 47, stock[2]);
  text(a, 'OUT', 191, y + 33, 6, stock[3]);
  for (let j = 0; j < 5; j++) for (const left of [164, 216]) a.rect(left, y + 6 + j * 6, 2, 2, stock[2]);
  c.restore();
}
export function counter(a, scene, reduced) {
  const { beat, time } = scene;
  const after = beat > 0;
  if (!readySheet(a)) return false;
  const slip = after ? (reduced ? 1 : ease(0.009, 0.438, time)) : 0;
  const offset = slip < 1 && after ? Math.round(sin(slip * 12) * 1.76) : 0;
  a.c.save();
  a.c.translate(offset, 0);
  casting(a, slip >= 1 ? 'after' : 'before', 0, 0);
  if (slip > 0 && slip < 1) {
    const c = a.c;
    c.save();
    c.beginPath();
    for (let y = 10; y < 253; y += 4) {
      const w = Math.ceil(slip * 606) - 61 + (y - 120) * 0.35 + sin(y * 11) * 7;
      c.rect(0, y, w, 4);
    }
    c.clip();
    casting(a, 'after', 0, 0);
    c.restore();
  }
  const lamp = after ? (1 - slip) * 0.34 : 0.21 + 0.015 * cos(4 * time);
  if (lamp > 0) a.glow(44, 96, 118, 111, '#ffc473', lamp);
  if (after) a.glow(476, 184, 144, 112, '#ff5d2c', reduced ? 0.11 : 0.1 + 0.026 * sin(time * 3.46));
  const wind = after ? 0 : 3.6 - time;
  const second = after
    ? 59 + ease(0.01, 0.093, time) + (reduced ? 0 : 0.291 * sin(44 * time) * Math.exp(-6 * time))
    : 59 - Math.floor(wind);
  clockFace(a, 191.5, 89.5, 53, after ? 59 + ease(0.012, 0.177, time) : 59, second);
  text(a, 'M E R I D I A N', 191, 170, 6, BRASS[3]);
  text(a, 'GARY', 400, 223, 8, BRASS[3]);
  timecard(a, after ? 180 + ease(0.048, 0.27, time) * 5 : 180, after);
  if (after) char(a, time, reduced);
  else crumbs(a, time, reduced, 308, 144, 0, 24);
  for (const x of [120, 261]) {
    a.line(x, 99, 4, '#ac7038');
    a.rect(x + 1, 100, 1, 6, '#6a4c2c');
    a.rect(x + 1, 124, 2, 5, '#613428');
    a.line(x + 2, 125, 4, '#9f6139');
  }
  for (const [x, y, w] of [
    [122, 212, 5],
    [262, 206, 3],
    [143, 153, 5],
    [215, 145, 6],
    [222, 146, 7],
    [245, 138, 3]
  ]) {
    a.line(x, y, w, '#83503a');
    a.line(x - 1, y - 1, w - 1, '#497b5b');
  }
  a.c.restore();
  return true;
}
export function keyRoom(a, scene, quiet, silhouette, zh) {
  if (!readySheet(a)) return false;
  const { beat, time } = scene;
  const night = beat === 2;
  const t = quiet ? 1 : time,
    open = night ? ease(1.36, 2.19, time) : 0;
  const floor = 194;
  a.rect(0, 0, 480, 270, BLACK);
  a.rect(0, 10, 480, 184, night ? '#1c3240' : '#36443e');
  const surface = night
    ? ['#465e6a', '#263a49', '#20303c', '#142330']
    : ['#708077', '#47584e', '#334339', '#1b2a2b'];
  for (let i = 0; i < 7; i++) {
    const x = i * 46 - 17;
    a.box(x, 25, 43, 150, surface);
    a.rect(x + 6, 35, 29, 13, surface[2]);
    a.line(x + 9, 36, 21, surface[1]);
    a.rect(x + 9, 38, 19, 8, night ? '#354651' : '#857254');
    text(a, '0' + (46 + i), x + 18, 44, 6, night ? IRON[1] : NOTE[0]);
    for (let j = 0; j < 4; j++) {
      a.line(x + 8, 53 + j * 5, 23, surface[3]);
      a.line(x + 8, 54 + j * 5, 22, surface[1]);
    }
    if (i % 2 === 0) a.rect(x + 6, 76, 3, 13, surface[3]);
    a.rect(x + 10, 95, 2, 57, surface[2]);
  }
  a.rect(0, 159, 281, 35, IRON[3]);
  a.pipe(0, 16, 480, 7, false, surface);
  a.box(276, 12, 16, 181, surface);
  a.pipe(441, 15, 11, 177, true, surface);
  for (let i = 0; i < 5; i++) a.box(449, 40 + 28 * i, 34, 8, surface);
  a.box(290, 32, 150, 166, IRON);
  a.rect(297, 39, 137, 154, '#335161');
  a.rect(300, 42, 130, 151, '#517b7c');
  for (let j = 0; j < 7; j++) {
    a.rect(299 + 19 * j, 116 + ((7 * j) % 21), 19, 95, '#3c565d');
    a.rect(303 + 19 * j, 140 + ((7 * j) % 21), 6, 8, '#dfb974');
  }
  a.rect(0, floor, 480, 78, night ? '#162633' : '#243338');
  a.line(0, floor, 480, IRON[1]);
  for (let j = 0; j < 6; j++) {
    a.line(0, 202 + 11 * j, 480, surface[2]);
    line(a, j * 91 + 39, 194, j * 112 + 13, 245, surface[2]);
  }
  const w = Math.round(65 * (1 - open));
  if (w > 0) {
    casting(a, 'doors', 299, 44, w, 152, 0, 0.5);
    casting(a, 'doors', 429 - w, 44, w, 152, 0.5, 1);
  }
  a.box(331, 20, 65, 17, IRON);
  a.rect(333, 22, 60, 12, '#1f594d');
  text(a, zh ? '出口' : 'E X I T', 363, 32, 10, '#e8e2ac');
  a.glow(363, 30, 39, 22, '#9efcdf', 0.24);
  if (open > 0) {
    a.glow(366, 114, 31 + 67 * open, 85, '#97d5cf', open * 0.26);
    for (let j = 0; j < 11; j++) a.line(364 - 60 * open - 3 * j, 196 + j * 2, 119 * open + 3 * j, '#72837a');
  }
  casting(a, 'desk', 34, 61);
  clockFace(a, 122, 92, 16, night ? 60 : 59, night ? 60 : 58);
  a.box(110, 116, 20, 10, NOTE);
  text(a, night ? '18:00' : '17:59', 120, 123, 6, BLACK);
  casting(a, 'call', 249, 19, 23, 95);
  if (night) a.glow(261, 91, 33, 33, '#f53d24', quiet ? 0.26 : 0.25 + 0.125 * cos(time * 5));
  else a.glow(74, 96, 71, 54, '#ffcd78', 0.26);
  if (night) a.rect(16, 58, 205, 138, '#1b263957');
  const progress = night ? ease(0.05, 1.43, time) : ease(0, 0.86, time);
  const x = quiet
    ? night
      ? 238
      : 105
    : night
      ? 106 + 143 * progress + 106 * ease(2.13, 3.26, time)
      : 55 + 51 * progress;
  const c = a.c;
  c.save();
  c.translate(Math.round(x), 193);
  c.scale(2, 2);
  silhouette(a, 0, 0, t, (!quiet && progress < 1) || (!quiet && night && time > 2.19 && time < 3.26));
  if (night) {
    a.line(14, -10, 6, BRASS[0]);
    a.rect(18, -9, 2, 2, BRASS[1]);
    a.rect(14, -11, 3, 3, BRASS[1]);
  }
  c.restore();
  crumbs(a, t, quiet);
  return true;
}
