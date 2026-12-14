// Finishes are staged behind the active collision layer. All coordinates in
// this file are world-space unless they belong to the fixed lens or sky.
import { phaseActive } from './phase.js';
import { casting, readySheet } from './classic-sprites.js';
import { clockFace } from './classic-counter.js';
import { IRON, BRASS, BLACK, oval, wires, shower, steam, crumbs, district, bolt } from './period-pixel.js';

const { sin, cos, round, PI } = Math;
export function warmRotor(a, dt, frozen, night) {
  if (a.rotorSpeed == null) a.rotorSpeed = night ? 0.165 : 4.92;
  if (frozen) return;
  const span = Math.max(0, Math.min(0.06, dt || 0));
  const target = night ? 0.165 : 4.92;
  const tau = night ? 0.54 : 0.31;
  const gain = 1 - Math.exp(-span / tau);
  a.rotor = ((a.rotor || 0) + target * span + (a.rotorSpeed - target) * tau * gain) % (PI * 2);
  a.rotorSpeed += (target - a.rotorSpeed) * gain;
}
export function extractor(a, x, y, r) {
  if (x < -r - 5 || x > 485 + r) return;
  const c = a.c;
  a.box(x - r - 4, y - r - 4, r * 2 + 9, r * 2 + 9, IRON);
  oval(a, x + 1, y + 1, r + 2, r + 2, IRON[2]);
  oval(a, x, y, r + 1, r + 1, IRON[0]);
  oval(a, x, y, r, r, BLACK);
  for (let j = 0; j < 6; j++) {
    const angle = (j * PI) / 3 + (a.rotor || 0);
    const tip = angle + 0.43;
    for (let d = 3; d < r - 2; d++) {
      const bend = d / r;
      const t = angle + 0.43 * bend;
      const px = x + d * cos(t),
        py = y + d * sin(t);
      const size = 1 + Math.floor(sin(bend * PI) * r * 0.217);
      a.rect(px - size * 0.5, py - size * 0.5, size + 1, size + 1, IRON[2]);
      a.rect(px - size * 0.5, py - size * 0.5, size, size, IRON[1]);
      a.line(px - size * 0.5, py - size * 0.5, Math.max(1, size * 0.49), IRON[0]);
    }
    a.line(x + (r - 3) * cos(tip), y + (r - 3) * sin(tip), 2, IRON[1]);
  }
  if (r > 18) {
    c.save();
    c.globalAlpha = 0.68;
    for (let k = -2; k <= 2; k++) {
      const q = k * r * 0.35,
        l = Math.floor(Math.sqrt(r * r - q * q));
      a.line(x - l, y + q, 2 * l, IRON[2]);
      a.rect(x + q, y - l, 1, l * 2, IRON[2]);
    }
    c.restore();
    for (const i of [-1, 1]) for (const j of [-1, 1]) bolt(a, x + i * r, y + j * r, IRON);
  }
  oval(a, x, y, 4, 4, IRON[3]);
  bolt(a, x, y, BRASS);
}
function pool(a, x, y, w, h, opacity, warm) {
  const c = a.c;
  c.save();
  c.translate(round(x), round(y));
  c.beginPath();
  c.moveTo(-6, 0);
  c.lineTo(6, 0);
  c.lineTo(w + 19, h);
  c.lineTo(-w + 12, h);
  c.closePath();
  c.clip();
  const g = c.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, warm ? '#ffd278' : '#9ce1de');
  g.addColorStop(1, warm ? '#e7a75100' : '#539dc800');
  c.globalCompositeOperation = 'lighter';
  c.fillStyle = g;
  c.globalAlpha = opacity;
  c.fillRect(-w - 10, 0, w * 2 + 42, h);
  c.restore();
}
function chain(a, x, y, len, t) {
  const fall = Math.floor(len / 5);
  for (let i = 0; i < fall; i++) {
    const u = x + Math.round(sin(t * 2.13) * 3 * (i / fall));
    a.rect(u, y + 5 * i, 3, 6, BLACK);
    a.rect(u, y + 5 * i, 1, 4, i % 2 ? IRON[1] : IRON[2]);
    a.line(u, y + 5 * i, 2, IRON[1]);
    if (i % 2 === 0) a.rect(u + 1, y + 5 * i + 1, 1, 3, IRON[2]);
  }
}
export function serviceBay(a, s, p, x, y) {
  if (!readySheet(a)) return;
  const { floor, sector } = s,
    t = s.reducedEffects ? 0 : a.t;
  const id = (parseInt(p.id) * 7 + parseInt(p.id.split('-')[1]) * 11 + sector * 13) % 5;
  const over = x + 145;
  if (floor === 2 && sector >= 3) return;
  if (floor === 0) {
    const shift = Math.round(2 * sin(2.48 * t + p.x));
    if (id !== 2) {
      wires(a, over - 187, y - 105, 186, 14 + id * 3, y - 99, BLACK, 2);
      wires(a, over - 187, y - 106, 184, 21 - id, y - 102, IRON[2]);
      chain(a, x + 140, y - 103, 48 + id * 4, t);
    }
    a.rect(over + 17, y - 119, 3, 75, BLACK);
    const bx = over + 18 + shift;
    casting(a, 'cage', bx - 10, y - 54, 20, 44);
    a.glow(bx, y - 23, 43, 42, '#ffc075', s.night ? 0.145 : 0.25);
    pool(a, bx, y - 20, 39, 112, s.night ? 0.12 : 0.18, true);
    if (!s.reducedEffects && id % 2 === 0)
      steam(a, x - 155, y + 54, t * 0.78, 67, 1.46, s.night ? '#698595' : '#b4c1b3', 0.24);
  } else if (floor === 1) {
    if (id % 2 === 0) {
      casting(a, 'call', over + 8, y - 77, 15, 63);
      a.rect(over + 14, y - 122, 2, 48, IRON[3]);
      a.glow(over + 15, y - 26, 28, 25, '#ff5627', s.night ? 0.197 + 0.05 * cos(t * 3.09) : 0.035);
    } else {
      casting(a, 'clock', over - 4, y - 108, 31, 71);
      oval(a, over + 11, y - 52, 10, 10, '#b1ac86');
      clockFace(a, over + 11, y - 52, 10, s.night ? 60 : 59, s.night ? 60 : 57 + (Math.floor(t) % 3));
    }
    if (sector < 2) casting(a, 'papers', x + 60, y + 1, 25, 14);
  } else {
    if ((sector !== 2 && p.kind === 'O') || id === 2) casting(a, 'cage', x - 163, y - 97, 24, 54);
    wires(a, x - 187, y - 112, 184, 26 + id * 2, y - 105, IRON[3], 2);
    if (sector === 2 && !s.reducedEffects) {
      for (let i = 0; i < 5; i++) {
        const u = (t * 0.33 + i * 0.2) % 1;
        a.rect(x - 146 + i * 56 + sin(i + t) * 2, y - 92 + 89 * u, 1, 4, '#91cac9');
      }
    }
  }
}

// Edge light and a broad shadow are painted before the collision pass. No
// silhouettes, light probes, or dust positions are derived from hidden decks.
export function roomLight(a, s) {
  const c = a.c,
    y = round(a.viewTop),
    n = a.n;
  const outside = s.floor === 2 && s.sector >= 3;
  c.save();
  c.translate(0, y);
  const shade = c.createLinearGradient(0, 0, 0, 246);
  const density = outside ? 0.76 : 1;
  shade.addColorStop(0, 'rgba(13,20,31,' + (0.43 + n * 0.11) * density + ')');
  shade.addColorStop(0.4, 'rgba(11,25,29,' + (0.1 + n * 0.15) * density + ')');
  shade.addColorStop(1, 'rgba(8,18,29,' + (0.42 + n * 0.07) * density + ')');
  c.fillStyle = shade;
  c.fillRect(0, 0, 480, 246);
  const t = s.reducedEffects ? 0 : a.t;
  if (!outside) {
    const drift = round(a.cam * 0.26);
    for (let i = 0; i < 3; i++) {
      const x = i * 263 - (drift % 263) - 46;
      const j = i + Math.floor(drift / 263);
      const top = 10 + 7 * ((s.sector + j * 2) % 3);
      c.save();
      c.beginPath();
      for (const k of [0, 1, 2]) {
        const u = x + k * 19;
        c.moveTo(u, top);
        c.lineTo(u + 17, top);
        c.lineTo(u + 113, top + 163);
        c.lineTo(u + 86, top + 163);
        c.closePath();
      }
      c.clip();
      const shaft = c.createLinearGradient(x, top, x + 85, top + 163);
      shaft.addColorStop(0, s.floor === 0 ? '#f5ba71' : '#ebe1b6');
      shaft.addColorStop(1, '#cae8df00');
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = (1 - 0.68 * n) * (0.16 + 0.035 * sin(j * 2.09));
      c.fillStyle = shaft;
      c.fillRect(x, top, 169, 166);
      crumbs(a, t, s.reducedEffects, 149, 123, x, top + 20);
      c.restore();
    }
  }
  c.restore();
}

export function beam(a, x, y, w, wx, carpet) {
  const left = Math.max(0, -x),
    right = Math.min(w, 480 - x);
  if (right <= left) return;
  a.rect(x + left, y + 18, right - left, 3, BLACK);
  a.line(x + left, y + 18, right - left, carpet ? '#393338' : IRON[2]);
  const n = a.n,
    c = a.c;
  c.save();
  c.globalAlpha = 0.43;
  a.rect(x + left, y + 21, right - left, 3, BLACK);
  c.restore();
  // Shallow alternating joist ends, each terminating inside the footprint.
  for (let i = 6 + Math.floor(left / 55) * 55; i + 17 < right; i += 55) {
    const j = (Math.floor((wx + i) / 27) + y) % 3;
    const sx = x + i;
    a.rect(sx, y + 17, 14, 4, IRON[3]);
    a.line(sx, y + 17, 13, IRON[1]);
    a.rect(sx + 2, y + 21, 5, 6, BLACK);
    a.rect(sx + 2, y + 21, 3, 5, IRON[2]);
    a.line(sx + 2, y + 21, 2, IRON[1]);
    a.line(sx + 8, y + 19, 2, BRASS[2]);
    for (let k = 0; k < 5; k++) a.line(sx + 6, y + 21 + k, 6 - k, IRON[3]);
    if (j === 1 && !carpet) {
      a.rect(sx + 10, y + 13, 2, 5, BRASS[3]);
      a.rect(sx + 10, y + 12, 2, 3, BRASS[2]);
    } else if (j === 2) a.line(sx + 10, y + 18, 3, IRON[0]);
  }
  if (!carpet) {
    for (let i = 0; i + 15 < w; i += 43) {
      const length = Math.min(4 + ((Math.floor(wx + i + y) * 7) % 12), w - i - 3);
      if (i + length < left || i > right) continue;
      a.line(x + i + 3, y, length, n > 0.6 ? '#a5b9b7' : '#e2c899');
      a.line(x + i + 6, y + 1, 3, IRON[1]);
    }
  }
}

export function bootShadow(a, s) {
  const p = s.player;
  if (!p.grounded || p.anim === 'fallDeath') return;
  const left = p.x + 7,
    foot = round(p.y + 28);
  const deck = s.platforms.find(
    (q) => phaseActive(q, s.night) && Math.abs(q.y - foot) < 1.5 && q.x <= left + 6 && q.x + q.w >= left - 6
  );
  if (!deck) return;
  const x = Math.max(deck.x, round(left - 8)),
    end = Math.min(deck.x + deck.w, round(left + 12));
  if (end <= x) return;
  a.rect(x - a.cam, foot, end - x, 2, '#14232ab0');
  a.line(x - a.cam + 1, foot - 1, Math.max(1, end - x - 3), '#121d236c');
}
export function skyline(a, s) {
  const t = s.reducedEffects ? 0 : a.t;
  a.rect(0, 0, 480, 270, s.night ? '#142334' : '#293340');
  district(a, t, s.night, a.cam * 0.55, 0, s.reducedEffects);
  if (!s.reducedEffects) shower(a, t, 0.23 + 0.55 * a.n, a.cam * 0.31, 234);
}

export function foreground(a, s) {
  const x = -(Math.round(a.cam * 1.12) % 343);
  const t = s.reducedEffects ? 0 : a.t;
  if (s.floor === 2 && s.sector >= 3) return;
  const q = Math.floor((a.cam * 1.12) / 343);
  for (let i = 0; i < 3; i++) {
    const u = x + i * 343;
    if (u < -310 || u > 490) continue;
    const fall = 17 + 6 * ((q + i + s.sector) % 3) + 1.3 * sin(t * 1.87 + (q + i));
    wires(a, u + 19, -4, 141, fall, -2, BLACK, 2);
    wires(a, u + 21, -6, 141, fall + 4, -4, IRON[3]);
    a.rect(u + 34, 0, 10, 8, BLACK);
    a.line(u + 36, 6, 7, IRON[2]);
    if (s.floor === 0) {
      a.rect(u + 216, 0, 107, 9, BLACK);
      a.line(u + 216, 3, 105, IRON[2]);
      a.rect(u + 212, 0, 12, 12, IRON[3]);
      a.rect(u + 214, 0, 3, 10, IRON[2]);
      a.rect(u + 295, 0, 15, 12, BLACK);
      a.rect(u + 298, 0, 1, 10, IRON[2]);
    }
  }
}

export function safeLamps(a, s) {
  const lamps = s.checkpoints || [];
  const isPair = (lamp, q) => Math.abs(q.x - lamp.x) < 24 && Math.abs(q.y - lamp.y) < 6;
  for (let i = 0; i < lamps.length; i++) {
    const lamp = lamps[i],
      y = lamp.y,
      x = lamp.x - a.cam;
    if (x < -43 || x > 523 || y < a.viewTop - 37 || y > a.viewBottom + 31) continue;
    // Arrival and the first save share a single physical fitting. They remain
    // distinct logical spawn points so existing checkpoint IDs always load.
    if (i && lamps.some((q, j) => j < i && isPair(lamp, q))) continue;
    const live = lamps.some((q) => q.id === s.checkpointId && isPair(lamp, q));
    a.rect(x + 3, y - 12, 6, 40, IRON[3]);
    a.rect(x + 3, y - 9, 3, 36, IRON[1]);
    a.rect(x + 4, y - 8, 1, 34, IRON[0]);
    a.box(x, y + 22, 12, 6, IRON);
    a.box(x - 6, y - 17, 23, 12, IRON);
    a.rect(x - 4, y - 15, 18, 7, live ? '#e4a755' : '#6f7869');
    a.rect(x - 3, y - 15, 16, 5, live ? '#ffedb0' : '#c6b584');
    for (const dx of [0, 9]) a.rect(x + dx, y - 16, 1, 8, IRON[2]);
    a.rect(x - 8, y - 30, 27, 12, IRON[3]);
    a.line(x - 7, y - 30, 24, IRON[1]);
    a.label(s.lang === 'zh' ? '安全' : 'SAFE', x - 3, y - 21, live ? '#ffe9a9' : '#b4b498', 7);
    a.glow(x + 5, y - 10, 42, 42, '#efc879', live ? 0.23 : 0.097);
    if (live) pool(a, x + 5, y - 6, 13, 34, 0.12, true);
  }
}
