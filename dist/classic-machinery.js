// Regulator, gallery and transfer gear share the same cast iron foundry.
// All angles and travel are absolute functions of the cut time.
import {
  BRASS,
  NOTE,
  BLOOD,
  BLACK,
  IRON,
  GLASS,
  bolt,
  oval,
  line,
  text,
  wires,
  steam,
  ease
} from './period-pixel.js';
import { casting } from './classic-sprites.js';
import { room, grip, linkage, lamp } from './classic-hands.js';
import { extractor } from './classic-facilities.js';

const { PI, sin, cos, round } = Math;
const BLUE = ['#98d0cb', '#5d9eaa', '#36687b', '#233945'];
const MOSS = ['#dce696', '#93bc69', '#416043', '#1c312c'];
const metal = ['#9da48f', '#56645e', '#353c3a', '#252829'];
export function trunk(a, x, w = 17, r = IRON) {
  a.box(x, 0, w, 254, r);
  a.rect(x + 2, 0, Math.ceil(w * 0.18), 233, r[0]);
  a.rect(x + w - 5, 0, 4, 241, r[2]);
  for (let i = 0; i < 3; i++) {
    const y = i * 86 + 28 + (x % 22);
    a.box(x - 5, y, w + 10, 14, r);
    bolt(a, x - 1, y + 6);
    bolt(a, x + w + 1, y + 6);
    a.rect(x + 1, y + 14, 3, 10, '#643a2d');
    a.rect(x + 2, y + 20, 1, 10, '#83422b');
    a.line(x - 2, y + 2, 12, r[0]);
  }
}
function dial(a, x, y, r, pressure, label) {
  const n = round(r * 0.84);
  oval(a, x + 4, y + 6, r + 3, r + 4, '#0e141b95');
  oval(a, x, y, r + 3, r + 3, BLACK);
  oval(a, x, y, r + 1, r + 1, BRASS[2]);
  oval(a, x - 1, y - 1, r, r, BRASS[1]);
  oval(a, x - 1, y - 1, r - 3, r - 3, IRON[3]);
  oval(a, x, y, n, n, NOTE[1]);
  oval(a, x + 1, y + 2, n - 2, n - 2, '#e1cca6');
  for (let i = 0; i <= 24; i++) {
    const u = -2.24 + (i * 4.48) / 24,
      dx = sin(u),
      dy = -cos(u),
      m = i % 3 === 0 ? 0.66 : 0.775;
    line(a, x + dx * r * m, y + dy * r * m, x + dx * r * 0.8, y + dy * r * 0.8, i > 18 ? BLOOD[2] : BLACK);
    if (i > 17 || (i > 3 && i < 11))
      line(
        a,
        x + dx * r * 0.81,
        y + dy * r * 0.81,
        x + sin(u + 0.118) * r * 0.8,
        y - cos(u + 0.118) * r * 0.8,
        i > 17 ? BLOOD[1] : MOSS[2],
        2
      );
    if (i % 6 === 0 && n >= 38) text(a, i / 3, x + dx * r * 0.51, y + dy * r * 0.51 + 3, 9, IRON[3]);
  }
  text(a, label, x, y + 0.418 * r, n < 38 ? 7 : 10, '#573929');
  const ang = -2.24 + 4.48 * pressure;
  const ux = sin(ang),
    uy = -cos(ang);
  line(a, x - ux * 7, y - uy * 7, x + ux * r * 0.7, y + uy * r * 0.7, BLOOD[2], 2);
  oval(a, x, y, 4, 4, BRASS[3]);
  bolt(a, x, y, BRASS);
  a.line(x - 0.38 * r, y - 0.26 * r, round(r * 0.35), '#fffbe681');
}
function valve(a, x, y, r, theta, held) {
  const col = BLOOD;
  oval(a, x, y, 18, 18, IRON[3]);
  oval(a, x - 1, y - 2, 15, 15, IRON[1]);
  for (let i = 0; i < 5; i++) {
    const u = theta + i * PI * 0.4;
    linkage(a, x, y, x + r * cos(u), y + r * sin(u), 3, col);
  }
  for (let j = 0; j < 5; j++) {
    for (let k = 0; k < 53; k++) {
      const v = (k / 53) * PI * 0.4 + j * PI * 0.4,
        dx = r * cos(v),
        dy = r * sin(v);
      const lit = dx + dy < 0;
      a.rect(x + dx - 5, y + dy - 5, 11, 11, col[3]);
      a.rect(x + dx - 4, y + dy - 4, 8, 8, lit ? col[1] : col[2]);
      if (lit) a.line(x + dx - 4, y + dy - 4, 5, col[0]);
    }
  }
  oval(a, x, y, 11, 11, col[3]);
  oval(a, x - 1, y - 1, 9, 9, col[1]);
  bolt(a, x, y, BRASS);
  // The index mark and grip follow the same point on the wheel.
  const u = x + r * cos(theta),
    v = y + r * sin(theta);
  a.box(u - 4, v - 5, 11, 12, BRASS);
  if (held > 0) grip(a, u - 3 + 239 * (1 - held), v - 1 + 32 * (1 - held), { close: held });
}

function pressure(a, { id, b, t, elapsed, quiet, zh }) {
  const bypass = id === 'freight',
    main = id === 'main-valve';
  room(a, true);
  trunk(a, 8, 23, metal);
  trunk(a, 48, 10, BRASS);
  trunk(a, 438, 29, metal);
  wires(a, 96, 0, 325, 37, 1, BLACK, 3);
  wires(a, 16, 2, 251, 28, 1, IRON[2], 2);
  casting(a, 'governor', 25, 81, 197, 173);
  const u = b ? 1 : ease(bypass ? 0.94 : 0.68, 2.67, t);
  const noise = quiet ? 0 : (1 - u) * 0.031 * sin(elapsed * 31.6);
  if (main) {
    a.box(82, 26, 316, 99, metal);
    for (let i = 0; i < 3; i++) {
      const p = b ? 1 : ease(0.21 + i * 0.52, 1.43 + i * 0.57, t);
      const x = 139 + 102 * i;
      dial(a, x, 76, 37, 0.88 - 0.618 * p + noise, '0' + (i + 1));
      a.box(x - 8, 121, 16, 10, IRON);
      a.rect(x - 6, 123, 12, 6, p > 0.79 ? MOSS[1] : BLOOD[1]);
      if (p > 0.79) a.glow(x, 126, 16, 13, MOSS[0], 0.19);
    }
    if (b) {
      a.box(104, 143, 275, 50, [metal[1], metal[2], metal[3], BLACK]);
      bolt(a, 114, 169);
      bolt(a, 364, 169);
      const note = zh ? '加里    /    先放行' : 'G A R Y   —   RELEASE FIRST';
      text(a, note, 239, 171, 13, BLACK);
      text(a, note, 239, 170, 13, '#bfad8a');
      a.glow(145 + 171 * ease(0.3, 2.91, t), 166, 82, 27, '#f3bb6d', 0.22);
    } else valve(a, 278, 182, 39, -1.09 + u * 1.88, ease(0.07, 0.38, t) * (1 - ease(2.77, 3.34, t)));
  } else if (bypass) {
    a.box(212, 37, 186, 149, metal);
    for (let j = 0; j < 8; j++) a.box(227, 50 + j * 15, 155, 14, IRON);
    if (b) {
      const gap = round(ease(0.39, 1.74, t) * 116);
      a.rect(226, 170 - gap, 157, gap, BLACK);
      a.box(223, 164 - gap, 166, 9, metal);
      for (let i = 0; i < 6 && i * 18 < gap; i++) {
        a.line(229, 167 - i * 18, 149, IRON[1]);
        a.line(248 + i * 5, 166 - i * 18, 10, BRASS[1]);
      }
      a.glow(282, 169, 137, 53, '#ffce76', (0.32 * gap) / 116);
    }
    dial(a, 133, 74, 49, 0.91 - 0.62 * u + noise, 'bar');
    valve(a, 151, 167, 41, -1.38 + u * 2.22, b ? 0 : ease(0.15, 0.79, t) * (1 - ease(2.67, 3.1, t)));
    if (b && !quiet) steam(a, 180, 182, t, 137, 2.27, '#d6c39f', 0.39);
  } else {
    a.box(106, 48, 247, 152, IRON);
    dial(a, 212, 117, 71, 0.937 - 0.673 * u + noise, 'bar');
    const r = b ? 1 : ease(0.41, 1.21, t);
    linkage(a, 318, 162, 355, 61 + 99 * r, 7, metal);
    a.box(330, 51 + 99 * r, 61, 21, BLOOD);
    if (!quiet)
      for (let i = 0; i < 5; i++)
        steam(a, 281 + 29 * i, 182, elapsed + i * 1.37, 132, 3.05, '#d0d6cb', 0.54 * (1 - u));
    if (b) {
      for (let i = 0; i < 4; i++) a.rect(344 + i * 7, 151, 4, 13 + (i % 2) * 4, '#502c29');
      a.line(341, 163, 33, BRASS[2]);
      a.glow(362, 151, 49, 47, '#ffae56', 0.22);
    }
  }
  a.glow(15, 48, 168, 147, '#f2913b', 0.17);
}

function sightGlass(a, { id, b, t, elapsed, quiet, zh }) {
  const up = id === 'reservoir';
  room(a, !up);
  trunk(a, 22, 26, metal);
  trunk(a, 414, 32, BRASS);
  trunk(a, 331, 30, metal);
  a.box(64, 33, 205, 187, metal);
  a.box(76, 39, 178, 173, IRON);
  a.box(82, 50, 161, 150, GLASS);
  const part = b ? 1 : ease(0.23, 2.75, t);
  const level = round(182 - (up ? 0.1 + part * 0.81 : 0.91 - part * 0.72) * 137);
  a.rect(89, 53, 148, 142, BLACK);
  a.rect(89, level, 148, 196 - level, BLUE[2]);
  a.rect(90, level, 61, 196 - level, BLUE[1]);
  for (let k = 0; k < 30; k++) {
    const u = 90 + k * 5,
      v = level + (quiet ? 0 : round(1.5 * sin(elapsed * 7.62 + k * 0.57)));
    a.rect(u, v, 5, 4, BLUE[1]);
    a.line(u, v - 1, 5, BLUE[0]);
  }
  for (let k = 0; k < 17; k++) {
    const u = 101 + ((19 + k * 47) % 116);
    const v = level + 4 + ((k * 47 + (quiet ? 0 : elapsed * -27) + 8192) % Math.max(3, 189 - level));
    a.rect(u, v, 3, 2, BLUE[0]);
    a.line(u, v + 2, 2, BLUE[2]);
  }
  a.rect(166, 20, 7, level - 20, BRASS[2]);
  a.rect(167, 20, 2, level - 20, BRASS[0]);
  oval(a, 169, level, 28, 8, BRASS[3]);
  oval(a, 168, level - 1, 27, 7, BRASS[2]);
  oval(a, 165, level - 3, 23, 5, BRASS[1]);
  a.line(148, level - 5, 21, BRASS[0]);
  for (let j = 0; j < 3; j++) a.rect(97 + j * 5, 55, 3, 138, '#cbf8f537');
  a.rect(161, 53, 19, 141, '#ddf7ff13');
  for (let j = 0; j <= 16; j++) {
    a.line(228 - (j % 4) * 3, 61 + j * 8, 8 + (j % 4) * 3, NOTE[0]);
    if (j % 4 === 0) text(a, String(100 - j * 5), 210, 63 + j * 8, 7, NOTE[0]);
  }
  a.box(278, 49, 124, 119, metal);
  const dy = (quiet ? 0 : sin(elapsed * 5.7)) * 5 * part;
  dial(a, 342, 110, 46, 0.31 + part * 0.18 + dy * 0.003, up ? 'L' : 'bar');
  text(a, up ? (zh ? '水塔' : 'TOWER') : zh ? '冷水泵' : 'PUMP  02', 340, 189, 12, BRASS[0]);
  for (const u of [73, 258]) for (const v of [41, 208]) bolt(a, u, v, BRASS);
  if (part > 0.71) a.glow(160, level, 92, 42, '#74d6dd', 0.19);
}

function span(a, { b, t, quiet, zh }) {
  room(a);
  const t0 = b ? 1 : ease(0.22, 2.33, t),
    catching = b ? 1 : ease(2.31, 2.66, t);
  a.rect(0, 69, 480, 79, BLACK);
  for (let j = 0; j < 9; j++) a.line(j * 54, 121, 49, IRON[1]);
  trunk(a, 366, 34);
  trunk(a, 66, 34);
  const x = round(205 + 49 * t0),
    dz = round((1 - t0) * 22);
  for (let i = 0; i < 2; i++) {
    const u = i ? 260 : x - 274,
      y = i ? 131 : 131 + dz;
    a.box(u, y, 274, 57, metal);
    a.box(u, y + 9, 274, 9, IRON);
    for (let k = 0; k < 11; k++) {
      a.rect(u + 7 + k * 24, y - 4, 12, 6, IRON[2]);
      a.line(u + 7 + k * 24, y - 4, 11, IRON[0]);
      bolt(a, u + 11 + k * 24, y + 35);
    }
    a.rect(u + 4, y + 42, 267, 6, IRON[3]);
  }
  a.box(262, 65, 77, 68, metal);
  a.box(275, 73, 52, 62, IRON);
  a.box(x - 42, 116 + dz, 39, 32, BRASS);
  const pinY = 62 + 55 * catching;
  linkage(a, 294, 85, 221, pinY, 6, BRASS);
  a.box(219, pinY, 14, 29, BRASS);
  if (!b) grip(a, 241 - 44 * (1 - t0), 111 + dz, { flip: -1, close: t0 });
  a.box(149, 25, 183, 28, IRON);
  a.rect(151, 27, 178, 23, BLACK);
  text(
    a,
    catching < 0.9 ? (zh ? '正在合拢' : 'COUPLING') : zh ? '回程已开放' : 'RETURN OPEN',
    240,
    43,
    13,
    catching < 0.9 ? BRASS[0] : MOSS[0]
  );
  if (catching === 1) a.glow(244, 40, 92, 32, MOSS[0], 0.23);
  if (!quiet) steam(a, 40, 192, t, 129, 2, '#bed3c9', 0.16);
}

function electricity(a, { id, b, t, elapsed, quiet, zh }) {
  const main = id === 'roof-power';
  const cut = b ? 1 : ease(0.87, 1.37, t);
  room(a);
  lamp(a, 420, -9, elapsed, quiet);
  if (main) {
    const before = a.rotor;
    const spin = Math.max(0, elapsed - 1.24);
    a.rotor = quiet ? 0 : Math.min(1.24, elapsed) * 7.1 + 3.21 * (1 - Math.exp(-spin * 2.2));
    extractor(a, 26, 87, 39);
    a.rotor = before;
  } else {
    trunk(a, 14, 19);
    trunk(a, 52, 10, BRASS);
    wires(a, 23, 22, 105, 50, 19, IRON[3], 3);
  }
  a.box(70, 31, 274, 180, metal);
  a.box(81, 46, 248, 149, IRON);
  a.rect(88, 51, 234, 137, BLACK);
  for (let i = 0; i < 4; i++) {
    const x = 109 + i * 63;
    a.rect(x - 4, 0, 9, 32, IRON[3]);
    a.rect(x - 3, 0, 2, 31, IRON[1]);
    a.box(x - 10, 25, 21, 21, IRON);
    a.rect(x - 4, 54, 9, 126, BRASS[2]);
    a.rect(x - 3, 54, 3, 124, BRASS[1]);
    for (const y of [62, 154]) a.box(x - 10, y, 23, 19, metal);
  }
  for (let i = 0; i < 3; i++) {
    const x = 136 + 64 * i,
      lever = i === 0 ? cut : i === 1 ? 1 : 0;
    linkage(a, x, 121, x + 6, 74 + 79 * lever, 5, BRASS);
    a.box(x - 10, 67 + lever * 80, 31, 18, i ? IRON : BLOOD);
    a.line(x - 9, 70 + lever * 80, 26, i ? IRON[0] : BLOOD[0]);
  }
  for (let i = 0; i < 2; i++) {
    const y = 110 + i * 65,
      lit = i === 0 ? cut < 0.36 : cut > 0.84;
    a.box(353, y - 28, 87, 54, IRON);
    text(
      a,
      i ? (zh ? '独立供电' : 'AUX') : main ? (zh ? '风机' : 'FAN') : zh ? '总闸' : 'MAIN',
      397,
      y - 11,
      10,
      NOTE[0]
    );
    const m = i ? MOSS : BLOOD;
    oval(a, 396, y + 7, 14, 14, BLACK);
    oval(a, 396, y + 7, 11, 11, m[lit ? 1 : 3]);
    a.line(390, y + 1, 8, m[lit ? 0 : 2]);
    if (lit) a.glow(397, y + 7, 45, 35, m[0], 0.25);
  }
  if (!b) {
    const held = ease(0.1, 0.75, t) * (1 - ease(1.63, 2.34, t));
    if (held) grip(a, 136 + held * 6 + (1 - held) * 361, 75 + 78 * cut, { close: held });
  }
  if (!quiet && cut > 0.69 && cut < 1) {
    for (let i = 0; i < 7; i++) line(a, 133, 85, 118 + 9 * i, 61 + i * 6, '#fff5b0');
    a.glow(133, 85, 79, 58, '#c5e6ff', 0.48);
  }
}

export function machineryInsert(a, q) {
  switch (q.id) {
    case 'bridge':
      return span(a, q);
    case 'coolant':
    case 'reservoir':
      return sightGlass(a, q);
    case 'circuit':
    case 'roof-power':
      return electricity(a, q);
    default:
      return pressure(a, q);
  }
}
