// Hand-inked detail for the half-metre inserts. The local origin of a hand
// is its contact point. Sleeves, knuckles and the thumb follow the same grip.
import { IRON, BRASS, NOTE, BLACK, line, oval, bolt, ease } from './period-pixel.js';
import { casting } from './classic-sprites.js';

const SKIN = ['#f5c48a', '#bf8359', '#854c37', '#4a2d27'];
const CUFF = ['#91a692', '#596f63', '#374b4b', '#1c3037'];
const SLEEVE = ['#71908a', '#456366', '#2a4148', '#162531'];
const { round, sin } = Math;

export function room(a, hot = false) {
  a.rect(0, 0, 480, 270, BLACK);
  for (let j = -1; j < 5; j++) {
    const x = 26 + 117 * j;
    a.box(x, 1, 113, 247, [IRON[1], hot ? '#412f27' : '#213637', hot ? '#2b2521' : '#172527', BLACK]);
    a.line(x + 5, 37, 89, IRON[3]);
    a.line(x + 8, 92, 43, IRON[3]);
    for (let k = 0; k < 9; k++) {
      a.rect(x + 17, 124 + 6 * k, 79, 4, BLACK);
      a.line(x + 16, 123 + 6 * k, 76, hot ? '#573f31' : '#3b5251');
    }
    for (const dx of [7, 102]) {
      bolt(a, x + dx, 21, IRON);
      if ((j + dx) % 3 === 0) {
        a.rect(x + dx - 1, 24, 3, 13, '#513d32');
        a.rect(x + dx, 35, 1, 6, '#72513a');
      }
    }
  }
  const c = a.c;
  const shade = c.createLinearGradient(0, 0, 382, 122);
  shade.addColorStop(0, hot ? '#cc71313b' : '#73bdbb22');
  shade.addColorStop(0.66, '#0510222c');
  shade.addColorStop(1, '#090d19a6');
  c.fillStyle = shade;
  c.fillRect(0, 0, 480, 270);
}
export function bench(a, y = 173) {
  for (let i = 0; i < 7; i++) {
    const v = y + 13 * i;
    a.rect(0, v, 480, 13, '#342a28');
    a.rect(0, v, 480, 11, i % 2 ? '#583b2b' : '#664531');
    a.line(0, v, 480, i % 2 ? '#704a32' : '#936442');
    for (let k = 0; k < 4; k++) {
      const x = (i * 71 + k * 131) % 479;
      a.line(x, v + 2 + ((i + k) % 6), 12 + ((k + i) % 4) * 9, '#8a5737');
      a.line(x + 9, v + 6, 13 + i * 2, '#432d24');
    }
  }
  a.glow(102, y + 3, 172, 47, '#ffac51', 0.13);
}
export function lamp(a, x, y, t, quiet) {
  a.rect(x - 2, 0, 5, y + 14, BLACK);
  a.rect(x - 2, 0, 1, y + 14, IRON[2]);
  const k = quiet ? 0 : round(2 * sin(t * 2.1));
  casting(a, 'cage', x - 20 + k, y, 42, 93);
  a.glow(x + k, y + 51, 78, 76, '#ffc268', 0.28);
  a.glow(x + k, y + 50, 21, 28, '#ffe395', 0.3);
}
// A four-stop ramp on the arm. The leading edge is lit from the left, with
// a separate ridge of light along the first phalanx.
export function grip(a, x, y, { flip = 1, close = 1, guest = false, scale = 1 } = {}) {
  const c = a.c;
  c.save();
  c.translate(round(x), round(y));
  c.scale(scale * flip, scale);
  const sleeve = guest ? CUFF : SLEEVE;
  const p = guest ? ['#eed2a6', '#b29674', '#725540', '#3e322e'] : SKIN;
  const cast = (x, y, w, h, col) => a.rect(x, y, w, h, col);
  for (let i = 0; i < 78; i++) {
    const u = 29 + i * 3,
      v = 8 + Math.floor(i * 0.68);
    const h = 19 + Math.min(18, Math.floor(i / 2));
    cast(u, v - h, 4, h * 2, sleeve[3]);
    cast(u, v - h + 1, 4, h * 2 - 4, sleeve[2]);
    cast(u, v - h + 1, 4, h - 2, sleeve[1]);
    if (i < 11 || (i > 24 && i < 37)) a.line(u, v - h + 1, 4, sleeve[0]);
    if (i % 24 > 18) cast(u, v - 6 - ((i % 24) - 18) * 3, 4, 4, sleeve[2]);
  }
  line(a, 55, -5, 82, 5, sleeve[0], 2);
  line(a, 64, 23, 76, 19, sleeve[3], 3);
  oval(a, 23, 6, 27, 19, p[3]);
  oval(a, 23, 4, 26, 18, p[2]);
  oval(a, 23, 1, 25, 14, p[1]);
  a.rect(17, -10, 18, 4, p[0]);
  a.rect(27, -12, 13, 4, p[1]);
  for (let i = 3; i >= 0; i--) {
    const u = 3 + i * 2 - round((1 - close) * (8 - i * 2));
    const v = -9 + i * 7 + round(close * (i - 1) * 1.7);
    cast(u, v - 2, 20 - i, 9, p[3]);
    cast(u - 2, v, 15, 6, p[2]);
    cast(u, v - 1, 14, 5, p[1]);
    a.line(u + 1, v - 2, 10 - i, p[0]);
    cast(u + 1, v, 4, 3, i < 2 ? p[0] : p[1]);
    cast(u + 9, v + 2, 1, 3, p[2]);
    cast(u + 13, v, 2, 2, p[2]);
  }
  const thumb = round(9 * (1 - close));
  line(a, 6, -12 - thumb, 23, -3, p[3], 9);
  line(a, 5, -13 - thumb, 24, -3, p[1], 8);
  line(a, 6, -13 - thumb, 22, -4, p[0], 2);
  cast(5, -12 - thumb, 6, 4, p[0]);
  a.line(10, -7 - thumb, 4, p[2]);
  for (let i = 0; i < 14; i++) {
    const v = -13 + i * 2.7;
    const u = 42 - i;
    cast(u, v, 19, 4, sleeve[3]);
    cast(u + 1, v, 16, 3, i < 6 ? sleeve[1] : sleeve[2]);
    cast(u + 1, v, 3, 3, sleeve[0]);
    cast(u + 12, v, 2, 3, sleeve[3]);
  }
  bolt(a, 48, 2, BRASS);
  c.restore();
}

// Trace by arclength. The nib stays on the last drawn pixel through every
// stroke, then lifts off the paper before the cut.
export function inkStroke(a, points, progress, col, quiet = false) {
  const spans = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  let left = progress * spans.reduce((s, v) => s + v, 0),
    [u, v] = points[0];
  for (let i = 0; i < spans.length && left > 0; i++) {
    const k = Math.min(1, left / spans[i]);
    const [x, y] = points[i + 1],
      xx = u + (x - u) * k,
      yy = v + (y - v) * k;
    line(a, u, v, xx, yy, col, 2);
    u = xx;
    v = yy;
    left -= spans[i];
  }
  if (quiet || progress <= 0 || progress >= 1) return;
  const lift = 8 * (1 - ease(0, 0.07, progress) + ease(0.91, 1, progress));
  v -= lift;
  line(a, u + 1, v + 2, u + 19, v + 11, '#5a3d3240', 3);
  line(a, u, v, u + 9, v - 9, BLACK, 2);
  line(a, u + 3, v - 4, u + 11, v - 12, BRASS[1], 3);
  line(a, u + 9, v - 11, u + 65, v - 67, IRON[3], 6);
  line(a, u + 10, v - 11, u + 66, v - 67, IRON[1], 2);
  line(a, u + 57, v - 62, u + 60, v - 59, BRASS[0], 3);
  grip(a, u + 16, v - 12, { close: 0.71 });
}

// Routed tubular handle with a visible wear band at the pivot.
export function linkage(a, x, y, u, v, r = 4, mat = IRON) {
  line(a, x - r, y - r, u - r, v - r, mat[3], 2 * r + 1);
  line(a, x - r + 1, y - r, u - r + 1, v - r, mat[1], 2 * r - 2);
  line(a, x - r + 2, y - r, u - r + 2, v - r, mat[0], 2);
  line(a, x, y, u, v, mat[2], 2);
  oval(a, x, y, r + 4, r + 4, mat[3]);
  oval(a, x - 1, y - 1, r + 2, r + 2, mat[1]);
  bolt(a, x, y, BRASS);
}
export function card(a, x, y, w, h) {
  a.rect(x + 7, y + 9, w, h, '#130e13af');
  a.rect(x - 2, y + 3, w + 4, h, NOTE[3]);
  a.rect(x, y, w, h, NOTE[2]);
  a.rect(x + 1, y, w - 3, h - 4, NOTE[1]);
  a.line(x + 1, y, w - 5, NOTE[0]);
  for (let i = 0; i < 4; i++) a.line(x + 12 + i * 4, y + 4 + i * 3, 13 - i * 2, NOTE[0]);
}
