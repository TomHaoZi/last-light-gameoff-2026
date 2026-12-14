// One pixel per unit. No antialiasing on hinges, wires, hands or silhouettes.
import { casting } from './classic-sprites.js';
export const IRON = ['#99bfb6', '#51757a', '#2a474f', '#142835'];
export const BRASS = ['#ffe69d', '#db9c52', '#976439', '#503529'];
export const GLASS = ['#7faaa8', '#45687b', '#294255', '#142435'];
export const NOTE = ['#f2dfba', '#c9b58e', '#977757', '#563e32'];
export const BLOOD = ['#ffad74', '#c85135', '#843a2d', '#431f24'];
export const RAIN = ['#8aafb2', '#577c87', '#395d72', '#263d50'];
export const BLACK = '#101d28';
export function ease(a, b, t) {
  const v = Math.min(1, Math.max(0, (t - a) / (b - a)));
  return v * v * (3 - 2 * v);
}
export function line(a, x, y, u, v, colour, width = 1) {
  const count = Math.max(1, Math.ceil(Math.max(Math.abs(u - x), Math.abs(v - y))));
  for (let i = 0; i <= count; i++)
    a.rect(x + ((u - x) * i) / count, y + ((v - y) * i) / count, width, width, colour);
}
export function oval(a, x, y, r, h, ink) {
  for (let i = -h; i <= h; i++) {
    const d = Math.floor(r * Math.sqrt(Math.max(0, 1 - (i * i) / (h * h + 0.1))));
    a.line(x - d, y + i, d * 2 + 1, ink);
  }
}
export function bolt(a, x, y, mat = IRON) {
  a.rect(x - 2, y - 2, 5, 5, mat[3]);
  a.rect(x - 2, y - 2, 4, 4, mat[1]);
  a.line(x - 2, y - 2, 4, mat[0]);
  line(a, x - 1, y + 1, x + 1, y - 1, mat[3]);
}
export function text(a, what, x, y, size, ink, align = 'center') {
  const c = a.c;
  c.save();
  c.textAlign = align;
  c.fillStyle = ink;
  c.font = 'bold ' + size + 'px monospace';
  c.fillText(what, Math.round(x), Math.round(y));
  c.restore();
}
export function wires(a, x, y, width, drop, attach, ink = BLACK, r = 1) {
  let previous = y;
  for (let i = 1; i <= width; i++) {
    const s = i / width;
    const next = y + drop * 4 * s * (1 - s) + (attach - y) * s;
    a.rect(x + i, Math.min(previous, next), 1, r + Math.floor(Math.abs(previous - next)), ink);
    previous = next;
  }
}
// Steam drifts into a cross draught and expands in connected clusters.
export function steam(a, x, y, t, h = 43, k = 1, tone = '#c9b999', strength = 0.25) {
  const c = a.c;
  c.save();
  for (let i = 0; i < 7; i++) {
    const u = (t * 0.36 + i / 7 + 14) % 1,
      w = 2 + Math.round((3 + u * 14) * k);
    const left = x - w * 0.5 + u * u * (h * 0.65) + Math.sin(t * 1.37 + i * 1.3) * u * 4;
    const py = y - u * h,
      hh = Math.ceil(w * 0.23);
    c.globalAlpha = Math.sin(u * Math.PI) ** 0.65 * strength;
    a.rect(left, py, w, hh, tone);
    a.rect(left + w * 0.24, py - hh, w * 0.73, hh, tone);
    a.rect(left + w * 0.13, py + hh, w * 0.6, Math.ceil(hh * 0.5), tone);
  }
  c.restore();
}
export function crumbs(a, t, quiet, w = 480, h = 190, x = 0, y = 0) {
  if (quiet) return;
  const c = a.c;
  c.save();
  for (let i = 0; i < 14; i++) {
    const u = x + ((i * 97 + t * (2 + (i % 5)) + Math.sin(i + t * 0.58) * 5) % w);
    const v = y + ((i * 53 + h - ((t * (1 + (i % 3))) % h)) % h);
    c.globalAlpha = 0.14 + 0.11 * Math.sin(i * 2 + t * 0.56);
    a.line(u, v, 2 + (i % 2), '#ffce83');
  }
  c.restore();
}
export function shower(a, t, rain = 1, shift = 0, h = 212) {
  const c = a.c;
  c.save();
  for (let j = 0; j < 57; j++) {
    const y = ((t * (105 + (j % 4) * 34) + j * 47) % (h + 12)) - 9;
    const x = ((((j * 133 + 0.18 * y - shift) % 505) + 505) % 505) - 12;
    c.globalAlpha = rain * (0.14 + (j % 4) * 0.042);
    const w = (j % 3) + 2;
    a.rect(x, y, 1, w, '#a4cbda');
    a.rect(x + 1, y + w, 1, w, '#95b5be');
  }
  c.restore();
}
function sunset(a, h, night, dy) {
  const p = night
    ? ['#142133', '#1e3045', '#30465b', '#385668', '#56717c', '#8d8980']
    : ['#243849', '#40525f', '#786361', '#b17b59', '#e4a664', '#f2cf86'];
  a.rect(0, 0, 480, h, p[0]);
  for (let i = 1; i < 6; i++) {
    const y = Math.round((i * h) / 6) - 6 + Math.round(dy);
    a.rect(0, y, 480, h - y, p[i]);
    for (let r = 0; r < 2; r++) for (let x = r; x < 480; x += 2) a.rect(x, y + r, 1, 1, p[i - 1]);
  }
  return p;
}
export function rooftops(a, t, night, pan = 0, dy = 0, quiet = false) {
  const c = a.c;
  c.save();
  const p = sunset(a, 198, night, dy);
  const x = 92 - pan * 0.16,
    y = 67 + dy;
  const sun = night ? '#d6d7b4' : '#ffe5a6';
  a.glow(x, y, 88, 74, sun, night ? 0.11 : 0.19);
  oval(a, x, y, 18, 18, sun);
  if (night) {
    oval(a, x + 6, y - 5, 14, 14, p[2]);
    a.line(x - 12, y + 11, 6, '#97adab');
    a.line(x - 14, y + 9, 4, '#adc3ba');
  }
  c.save();
  for (let i = 0; i < 7; i++) {
    const xx = ((i * 131 + (quiet ? 0 : t) * ((i % 3) + 1.5) - pan * 0.12 + 620) % 601) - 76,
      yy = 27 + ((i * 33) % 72) + dy;
    c.globalAlpha = 0.51;
    a.rect(xx + 16, yy, 25 + i * 2, 2, p[4]);
    a.rect(xx, yy + 2, 76 - i * 3, 4, p[3]);
    a.line(xx + 15, yy + 6, 60, p[4]);
    a.line(xx - 13, yy + 4, 22, p[2]);
  }
  c.restore();
  for (let layer = 0; layer < 2; layer++) {
    const width = layer ? 48 : 32;
    const drift = Math.round(pan * (layer ? 0.26 : 0.16));
    for (let j = -2; j < Math.ceil(480 / width) + 4; j++) {
      const i = j + Math.floor(drift / width);
      const seed = (i + 62) * 1357;
      const xx = width * j - (drift % width);
      const yy = dy + Math.floor((layer ? 107 : 81) + Math.abs(Math.sin(seed * 0.197 + layer * 57)) * 51);
      const col = night ? (layer ? '#172d3d' : '#344959') : layer ? '#3d4953' : '#795e50';
      const ink = night ? '#132436' : '#2c3542';
      const w = width - 2 - (seed % 6);
      a.rect(xx, yy, w, 222 - yy, col);
      a.line(xx - 1, yy, w + 2, ink);
      a.rect(xx + w - 6, yy + 1, 6, 218 - yy, ink);
      a.rect(xx + 5, yy - 4, 9 + (seed % 7), 4, col);
      if (seed % 5 < 2) {
        a.rect(xx + 8, yy - 18, 1, 15, ink);
        a.line(xx + 5, yy - 13, 7, ink);
        a.line(xx + 8, yy - 18, 2, '#ac5745');
      }
      for (let k = 0; k < 4; k++)
        for (let i = 0; i < (layer ? 5 : 3); i++) {
          const lit = night && (seed + 73 * i + 11 * k) % 7 < 2;
          a.rect(xx + 4 + i * 6, yy + 5 + 9 * k, 3, 4, lit ? '#d7b575' : night ? '#1d3445' : '#413c3d');
        }
    }
  }
  c.restore();
}
export function district(a, t, night, pan = 0, dy = 0, quiet = false) {
  const c = a.c;
  c.save();
  rooftops(a, t, night, pan, dy, quiet);
  const u = Math.floor(pan * 0.42) % 583;
  for (let k = -1; k < 2; k++) {
    const x = k * 583 - u;
    if (x > 480 || x + 577 < 0) continue;
    c.globalAlpha = night ? 0.69 : 0.85;
    casting(a, 'crane', x - 18, 54 + dy, 114, 136);
    casting(a, 'tank', x + 146, 66 + dy, 53, 145);
    casting(a, 'plant', x + 266, 69 + dy, 54, 154);
    if (!quiet) {
      steam(a, x + 282, 70 + dy, t, 52, 1.3, night ? '#99afb1' : '#edd3b3', 0.39);
      steam(a, x + 304, 79 + dy, t + 0.41, 44, 1.15, night ? '#99afb1' : '#efcaa4', 0.27);
    }
    c.globalAlpha = 1;
  }
  c.restore();
}
