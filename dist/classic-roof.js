import {
  BRASS,
  NOTE,
  BLOOD,
  BLACK,
  IRON,
  GLASS,
  oval,
  line,
  text,
  shower,
  ease,
  district
} from './period-pixel.js';
import { casting } from './classic-sprites.js';
import { room, bench, grip, card, inkStroke, linkage, lamp } from './classic-hands.js';

const { PI, sin, cos, round } = Math;
const leaf = ['#d6d981', '#87a958', '#496c49', '#1c3934'];
const earth = ['#dca566', '#af6947', '#693c36', '#422936'];
function sprig(a, x, y, t, n, quiet) {
  const height = (n % 2 ? 29 : 36) + 14 * t;
  const bend = quiet ? 0 : round(1.65 * sin(n + t * 6));
  line(a, x, y, x + bend, y - height + 6, leaf[3], 4);
  line(a, x, y, x + bend, y - height + 6, leaf[1], 2);
  for (let j = 0; j < 5; j++) {
    const dir = (j % 2 ? 1 : -1) * (n === 2 ? -1 : 1);
    const p = 12 + (j * (height - 14)) / 5;
    const size = (j === 4 ? 13 : 21 + (n % 2) * 4) - j * 0.65;
    const u = x + bend * (p / height),
      v = y - p;
    const slope = 1.02 - t * 1.62 - j * 0.115;
    for (let k = 0; k <= size; k++) {
      const along = k / size;
      const w = round(5 * sin(PI * along));
      const yy = v + k * slope - sin(PI * along) * 6;
      a.rect(u + dir * k, yy - w, 2, w * 2 + 3, leaf[3]);
      a.rect(u + dir * k, yy - w, 1, w * 2, leaf[dir > 0 && j !== 3 ? 2 : 1]);
      if (k > 2) a.line(u + dir * k, yy - w, 1, leaf[0]);
      if (k < size * 0.72) a.line(u + dir * k, yy, 1, leaf[2]);
    }
    if (t > 0.64 && j === 4) {
      const yy = v + size * slope - 4,
        xx = u + dir * size;
      oval(a, xx, yy, 5, 4, BLOOD[1]);
      oval(a, xx + 3, yy - 4, 3, 3, BLOOD[0]);
      oval(a, xx, yy - 2, 2, 2, BRASS[0]);
    }
  }
}
function planters(a, { b, t, elapsed, quiet }) {
  district(a, elapsed, false, 126, -17, quiet);
  a.rect(0, 99, 480, 120, '#18243066');
  const drop = b ? ease(0.27, 1.71, t) : 0;
  // Trellis: hinge pin stays fixed as the top rail folds into a walkway.
  const endX = 430 - 242 * sin(drop * 1.46),
    endY = 180 - 242 * cos(drop * 1.46);
  for (let j = 0; j < 19; j++) {
    const u = j / 19;
    const x = 430 + (endX - 430) * u,
      y = 180 + (endY - 180) * u;
    line(a, x, y, x + 16 * cos(drop * 1.46), y - 16 * sin(drop * 1.46), IRON[2], 4);
  }
  linkage(a, 430, 180, endX, endY, 4, IRON);
  a.rect(0, 178, 480, 80, BLACK);
  a.line(0, 178, 480, IRON[1]);
  for (let j = 0; j < 3; j++) {
    const x = 97 + j * 111;
    const bloom = b ? 1 : ease(0.48 + j * 0.86, 1.43 + j * 0.87, t);
    a.box(x - 33, 151, 67, 37, earth);
    for (let k = 0; k < 7; k++) {
      a.rect(x - 23 + k * 8, 162, 3, 22, earth[k < 3 ? 1 : 2]);
      a.line(x - 24 + k * 8, 164, 3, earth[0]);
    }
    a.box(x - 38, 144, 76, 12, earth);
    oval(a, x, 144, 35, 5, earth[3]);
    a.line(x - 28, 147, 43, BRASS[2]);
    sprig(a, x + 7, 144, bloom, j, quiet);
    a.line(x - 29, 149, 35 * bloom, GLASS[1]);
    a.line(x - 28, 151, 21 * bloom, GLASS[0]);
    if (bloom > 0.62) a.glow(x - 9, 96, 43, 46, '#ffdd7d', 0.11);
  }
  if (b === 0) {
    const pass = ease(0.36, 2.82, t);
    const x = 70 + 223 * pass + 211 * ease(2.92, 3.56, t),
      y = 47 + 3 * sin(pass * PI * 4);
    a.box(x + 51, y - 41, 67, 50, IRON);
    a.box(x + 47, y + 3, 74, 11, IRON);
    line(a, x + 53, y - 6, x, y - 16, IRON[3], 11);
    line(a, x + 54, y - 6, x, y - 16, IRON[1], 7);
    line(a, x + 50, y - 7, x, y - 17, IRON[0], 2);
    a.box(x - 4, y - 20, 14, 18, IRON);
    grip(a, x + 102, y - 13, { close: 0.9, scale: 0.84 });
    if (t > 0.18 && t < 3.05)
      for (let i = 0; i < 38; i++) {
        const u = ((quiet ? 0 : t * 2.56) + i * 0.367) % 1;
        const v = y - 1 + 98 * u * u;
        a.rect(
          x + 3 + round(u * ((i % 5) - 2) * 4) - u * 4,
          v,
          1 + (i % 2),
          3 + u * 4,
          i % 3 ? '#98ccda' : '#d5e3d0'
        );
      }
  }
}

function escapeMap(a, { b, t, elapsed, quiet, zh }) {
  room(a);
  bench(a, 24);
  casting(a, 'papers', 2, 97, 141, 78);
  lamp(a, 44, -12, elapsed, quiet);
  const u = b ? 1 : ease(0.29, 1.68, t);
  const drop = quiet ? 0 : round((1 - u) * 24);
  const c = a.c;
  c.save();
  c.translate(0, drop);
  card(a, 88, 21, 322, 191);
  text(a, zh ? '应急疏散图    /   屋顶' : 'WEST  —  ROOF EVACUATION', 245, 46, 12, BLACK);
  a.line(109, 53, 278, NOTE[2]);
  for (const [x, y, w, h] of [
    [112, 67, 83, 44],
    [206, 67, 76, 44],
    [294, 67, 86, 44],
    [112, 157, 59, 29],
    [184, 157, 119, 29],
    [319, 157, 61, 29]
  ]) {
    a.rect(x, y, w, h, IRON[3]);
    a.rect(x + 2, y + 2, w - 4, h - 4, NOTE[1]);
    a.rect(x + 9, y + h - 3, 18, 4, NOTE[1]);
    for (let i = 0; i < w - 27; i += 11) line(a, x + i + 5, y + 5, x + i + 11, y + 12, NOTE[2]);
  }
  text(a, zh ? '机房' : 'PLANT', 156, 95, 9, IRON[3]);
  text(a, zh ? '楼梯' : 'STAIR', 338, 95, 9, IRON[3]);
  a.box(266, 118, 64, 26, BLOOD);
  text(a, zh ? '封锁' : 'SEALED', 298, 135, 10, NOTE[0]);
  for (let i = 0; i < 11; i++) a.line(124 + 10 * i, 135, 5, IRON[2]);
  oval(a, 123, 135, 5, 5, IRON[2]);
  if (b) {
    const progress = ease(0.28, 1.82, t);
    inkStroke(
      a,
      [
        [224, 135],
        [278, 129],
        [315, 133],
        [368, 123],
        [351, 117],
        [368, 123],
        [353, 134]
      ],
      progress,
      BLACK,
      quiet
    );
    if (t > 1.74) text(a, 'G.', 350, 153, 13, BLACK);
  } else a.glow(286, 138, 78, 43, '#f6aa49', 0.18);
  c.restore();
}

function shutter(a, { b, t, elapsed, quiet, zh }) {
  district(a, elapsed, true, 304, 0, quiet);
  if (!quiet) shower(a, elapsed, 0.72);
  const y = round(91 * ease(1.72, 3.53, elapsed) - 91 * ease(4.14, 5, elapsed));
  a.rect(0, 188, 480, 62, BLACK);
  for (const x of [0, 352]) {
    a.rect(x, 0, 128, 188, IRON[3]);
    a.box(x + 7, 6, 114, 204, IRON);
    for (let i = 0; i < 12; i++) a.box(x + 20, 43 + i * 12, 89, 8, GLASS);
  }
  a.box(128, 10, 30, 193, IRON);
  a.box(323, 10, 29, 193, IRON);
  for (let i = 0; i < 7; i++) a.box(156, -65 + y + 14 * i, 170, 14, IRON);
  a.box(151, 28 + y, 180, 12, BRASS);
  for (let i = 0; i < 12; i++) line(a, 160 + 14 * i, 29 + y, 156 + 14 * i, 36 + y, IRON[3], 3);
  if (b > 0) {
    a.box(66, 66, 52, 111, IRON);
    a.rect(82, 79, 22, 89, BLACK);
    const held = ease(0.17, 0.6, elapsed - 3.6),
      lever = 78 + 76 * held;
    a.box(70, lever, 44, 15, BLOOD);
    grip(a, 96, lever + 4, { flip: -1, close: held });
  }
  casting(a, 'call', 367, 19, 34, 143);
  const bell = b ? 0 : quiet ? 0.19 : 0.27 + 0.21 * sin(t * 9.66);
  a.glow(384, 109, 79, 68, '#fb532b', bell);
  if (b === 2) {
    a.box(189, 58, 100, 25, IRON);
    a.rect(191, 60, 96, 20, IRON[3]);
    text(a, zh ? '出口    →' : 'EXIT   →', 239, 75, 13, BRASS[0]);
    a.glow(250, 72, 83, 49, '#c4e892', 0.21);
  }
}

export function roofInsert(a, q) {
  if (q.id === 'plants') planters(a, q);
  else if (q.id === 'evacuation') escapeMap(a, q);
  else shutter(a, q);
}
