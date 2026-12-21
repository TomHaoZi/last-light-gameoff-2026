import { casting, readySheet } from './classic-sprites.js';
import {
  BLACK,
  IRON,
  GLASS,
  NOTE,
  BRASS,
  BLOOD,
  district,
  crumbs,
  ease,
  line,
  oval,
  shower,
  text,
  wires
} from './period-pixel.js';

const { sin, cos, PI } = Math;
const OVERALL = ['#b9b397', '#72847c', '#41635e', '#253a43'];
const BLUE = ['#96bdcb', '#657e9c', '#3c536c', '#263348'];
const PLUM = ['#dcad93', '#9b6660', '#694453', '#362941'];
const TAN = ['#e4bf81', '#998659', '#6d5646', '#3a3241'];
const SKIN = ['#ffdb9b', '#dca471', '#a16048', '#522f33'];
const plate = (a, x, y, w, h, shade) => {
  a.rect(x + 4, y + 4, w, h, BLACK);
  a.box(x, y, w, h, shade);
  a.box(x + 4, y + 4, w - 8, h - 8, shade);
};
const arc = (a, x, y, u, v, col, w) => {
  line(a, x + 1, y + 1, u + 1, v + 1, col[3], w);
  line(a, x, y, u, v, col[1], w);
};
// A different stride, build and uniform for each person. The case hangs
// from the same wrist through the stoop, recovery and last walk.
export function castSprite(a, index, x, y, travel, moving, opts = {}) {
  const { reach = 0, bend = 0, bag = 0, hold = 0, still = false } = opts;
  const c = a.c;
  const coat = [OVERALL, BLUE, PLUM, TAN, IRON][index];
  const t = travel * [0.33, 0.371, 0.31, 0.34, 0.293][index] + index * 0.91;
  const swing = moving && !still ? sin(t) : 0;
  const bob = moving && !still ? Math.round(cos(t * 2) * 0.68) : 0;
  const gary = index === 4,
    skirt = index === 0 || index === 2;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.scale(2, 2);
  const h = [-1, 1, 0, -2, 2][index];
  const head = -27 - h + bob + Math.round(bend * 4);
  const lunge = Math.round(bend * 3);
  for (let i = 0; i < 2; i++) {
    const foot = i === 0 ? -swing : swing;
    const lift = moving && !still ? Math.max(0, cos(t + i * PI)) * 2.7 : 0;
    const u = (i ? 2 : -2) + foot * 3.75;
    arc(a, i ? 1 : -2, -10, u, -4 - lift, coat, 3);
    a.rect(u, -3 - lift, 4, 3, BLACK);
    a.rect(u + 2, -2 - lift, 4, 2, BLACK);
    a.line(u, -3 - lift, 3, '#875941');
  }
  const y0 = head + 10;
  const armY = y0 + 7;
  arc(a, lunge - 3, y0, lunge - 6 + 2 * swing, armY, coat, 3);
  a.rect(lunge - 6 + swing * 2, armY + 1, 3, 3, SKIN[2]);
  if (skirt) {
    const drift = still ? 0 : Math.round(swing);
    for (let i = 0; i < 10; i++) {
      const w = 5 + Math.floor(i * 0.26);
      a.line(-w + drift, -13 + i, 2 * w, coat[i === 9 ? 3 : 2]);
      a.line(-w + drift, -13 + i, w, coat[i === 9 ? 2 : 1]);
      if (i > 3) a.line(-w + 2 + drift, -13 + i, 1, coat[0]);
    }
  }
  a.rect(-5 + lunge, y0, 11, 9, coat[3]);
  a.rect(-4 + lunge, y0 - 1, 9, 8, coat[1]);
  a.rect(-5 + lunge, y0 + 2, 4, 6, coat[2]);
  a.line(lunge - 3, y0, 7, coat[0]);
  a.line(lunge - 4, y0 + 5, 10, BLACK);
  a.line(lunge + 2, y0 + 5, 2, BRASS[1]);
  a.rect(lunge + 3, y0, 1, 4, coat[0]);
  if (index === 1 || index === 3) {
    a.box(-7, y0, 4, 10, index === 1 ? TAN : IRON);
    a.line(-6, y0 + 3, 3, BRASS[1]);
  }
  if (index === 2 || index === 0) {
    a.rect(lunge - 4, head + 4, 4, 9, '#38252b');
    a.rect(lunge - 6 + (still ? 0 : Math.round(-swing)), head + 7, 4, 5, '#4c302f');
  }
  a.rect(lunge - 3, head + 2, 8, 8, SKIN[3]);
  a.rect(lunge, head + 3, 6, 6, SKIN[1]);
  a.rect(lunge + 5, head + 6, 2, 2, SKIN[0]);
  a.rect(lunge + 4, head + 5, 1, 1, BLACK);
  a.line(lunge + 2, head + 9, 3, SKIN[2]);
  a.line(lunge - 3, head + 3, 6, '#422d2a');
  a.rect(lunge - 3, head + 1, 9, 3, '#462f2c');
  a.rect(lunge - 3, head + 4, 3, 4, BLACK);
  a.line(lunge - 1, head + 1, 6, '#735143');
  if (index === 0) {
    a.box(lunge - 4, head - 1, 11, 4, NOTE);
    a.line(lunge + 2, head - 2, 4, NOTE[0]);
    a.line(lunge - 3, head + 3, 10, OVERALL[2]);
  } else if (gary) {
    a.box(lunge - 4, head, 11, 4, TAN);
    a.line(lunge - 1, head, 6, '#dfb462');
    a.line(lunge + 2, head + 3, 8, '#c29a54');
    a.line(lunge + 4, head + 4, 5, BLACK);
    a.line(lunge + 1, head + 8, 5, '#6f4330');
    a.rect(lunge + 1, y0 + 2, 3, 2, NOTE[1]);
  } else if (index === 1) {
    a.rect(lunge + 1, head + 5, 5, 2, IRON[2]);
    a.line(lunge + 1, head + 5, 4, IRON[0]);
    a.rect(lunge - 2, head - 1, 6, 2, BLACK);
  } else if (index === 3) {
    a.box(lunge - 4, head, 10, 4, PLUM);
    a.rect(lunge + 3, head, 3, 2, PLUM[1]);
  }
  const elbow = 1.6 - swing * 2.37 + reach * 3 + hold * 2;
  const hx = 3 - swing * 3.62 + reach * 5 + hold * 5 + 3 * bend;
  const hy = armY + 0.59 + 1.82 * bend - 7.6 * hold;
  arc(a, lunge - 1, y0, elbow - 2, y0 + 4, coat, 3);
  arc(a, elbow - 2, y0 + 4, hx - 1, hy - 1, coat, 3);
  a.line(lunge - 1, y0, 3, coat[0]);
  a.line(hx - 1, hy - 2, 3, coat[2]);
  a.rect(hx - 1, hy, 4, 2, SKIN[2]);
  a.line(hx - 1, hy, 3, SKIN[0]);
  c.restore();
  const palm = [x + hx * 2 + 2, y + hy * 2 + 3];
  if (bag) lunch(a, ...palm, bag);
  return palm;
}
function lunch(a, x, y, weight) {
  const c = a.c;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(0.057 * sin(weight * 3.6));
  casting(a, 'pail', -14, -1, 29, 19);
  c.restore();
}
export function openingLeaves(a, x, y, amount) {
  const w = Math.max(5, Math.round((1 - 0.91 * amount) * 63));
  casting(a, 'doors', x, y, w, 147, 0, 0.5);
  casting(a, 'doors', x + 126 - w, y, w, 147, 0.5, 1);
  if (amount > 0.33) {
    a.rect(x + w - 1, y + 4, 2, 139, '#debc76');
    a.rect(x + 126 - w, y + 4, 2, 139, BRASS[2]);
  }
}
function roof(a, world, time, light, amount, quiet) {
  const night = !light;
  district(a, time, night, 19, 0, quiet);
  a.rect(0, 185, 480, 86, BLACK);
  a.rect(0, 186, 480, 14, IRON[3]);
  a.line(0, 185, 479, IRON[1]);
  for (let i = 0; i < 7; i++) {
    const x = i * 73;
    line(a, x, 186, x + (x - 240) * 0.27, 236, IRON[2]);
    a.line(x, 197, 71, IRON[2]);
    a.line(x + 3, 210, 69, GLASS[3]);
    a.line(x + 6, 216, 69, IRON[3]);
    a.line(x + 2, 222, 70, IRON[2]);
  }
  a.rect(0, 145, 299, 5, IRON[3]);
  a.line(0, 145, 299, IRON[1]);
  a.line(0, 165, 298, IRON[3]);
  for (let j = 0; j < 7; j++) a.rect(j * 48 + 12, 148, 3, 37, IRON[3]);
  for (const [x, h] of [
    [5, 19],
    [68, 13],
    [132, 17]
  ]) {
    for (let j = 0; j < 8; j++) {
      const dx = x + ((j * 29) % 47),
        dy = 162 - ((j * 23) % h);
      line(a, dx, 166, dx - 4, dy, IRON[3], 2);
      a.box(dx - 7, dy - 2, 9, 5, OVERALL);
      a.line(dx - 7, dy - 1, 5, '#bdc19a');
    }
    a.box(x, 164, 55, 19, TAN);
    a.box(x - 2, 161, 59, 5, OVERALL);
    a.line(x + 5, 171, 41, TAN[2]);
    a.rect(x + 8, 183, 6, 3, BLACK);
    a.rect(x + 42, 183, 6, 3, BLACK);
  }
  a.box(282, 22, 178, 166, IRON);
  a.box(285, 20, 167, 12, GLASS);
  a.box(266, 16, 201, 10, IRON);
  a.rect(284, 26, 175, 7, '#1d2838');
  for (let i = 0; i < 9; i++) a.line(284, 35 + i * 16, 162, IRON[2]);
  a.pipe(445, 25, 9, 162, true, GLASS);
  a.pipe(456, 22, 6, 166, true, IRON);
  plate(a, 293, 39, 144, 148, IRON);
  a.rect(299, 44, 132, 142, light ? '#f3d396' : '#a0b9be');
  a.rect(299, 78, 130, 117, light ? '#dfa065' : '#66818c');
  for (let j = 0; j < 6; j++) {
    const h = 74 - ((j * 19) % 34);
    a.rect(303 + j * 21, 186 - h, 20, h, light ? '#a27654' : '#425565');
    a.rect(306 + j * 21, 189 - h, 4, 5, light ? '#f4ddaa' : '#bbac81');
  }
  openingLeaves(a, 301, 43, amount);
  const beam = amount * (light ? 0.92 : 0.44);
  if (beam > 0) {
    for (let j = 0; j < 21; j++) {
      const x = 365 - 60 * amount - j * 3;
      a.rect(x, 186 + j * 2, 120 * amount + 2 * j, 2, j % 4 === 0 ? '#99815c' : '#786749');
      if (j % 2) a.line(x + 11, 186 + j * 2, 20 + j, BRASS[0]);
    }
    a.glow(366, 131, 88 + 33 * amount, 108, '#ffcc82', 0.32 * beam);
  }
  a.box(332, 26, 62, 15, IRON);
  a.rect(334, 27, 57, 11, light ? '#326753' : IRON[3]);
  text(a, world.lang === 'zh' ? '出口' : 'E X I T', 363, 36, 9, light ? '#ffffb1' : IRON[0]);
  if (light) a.glow(363, 34, 35, 22, '#ffe290', 0.35);
  casting(a, 'call', 273, 42, 21, 94);
  if (!light) a.glow(284, 119, 18, 14, '#f08853', 0.23);
  wires(a, 0, 23, 281, 20, 17, IRON[3], 2);
  wires(a, 0, 25, 284, 32, 22, IRON[2]);
  if (!quiet) shower(a, time, night ? 0.78 : 0.37);
}

function register(a, t, zh, quiet) {
  const c = a.c;
  const enter = ease(0.27, 0.74, t);
  if (!enter) return;
  c.save();
  c.globalAlpha = 0.72 * enter;
  a.rect(0, 0, 480, 246, BLACK);
  c.globalAlpha = enter;
  c.translate(108, Math.round(quiet ? 29 : 29 + 55 * (1 - enter)));
  a.box(6, 8, 273, 164, GLASS);
  a.box(-4, -4, 275, 169, OVERALL);
  for (let j = 4; j > 0; j--) a.box(-2 + j, j, 263, 156, NOTE);
  a.rect(9, 3, 5, 154, NOTE[2]);
  for (let j = 0; j < 6; j++) {
    oval(a, 14, 15 + j * 23, 3, 3, NOTE[3]);
    a.box(-4, 12 + j * 23, 19, 5, IRON);
  }
  text(a, zh ? '西楼  /  交班簿' : 'WEST BUILDING   /   ATTENDANCE', 32, 24, 10, NOTE[3], 'left');
  a.rect(220, 11, 27, 17, NOTE[2]);
  text(a, '052', 233, 23, 10, NOTE[0]);
  for (let j = 0; j < 5; j++) {
    a.line(32, 35 + j * 15, 214, NOTE[2]);
    if (j < 3) {
      const y = 39 + j * 15;
      for (let k = 0; k < 4; k++) a.rect(36 + k * 11, y + 3, 7 - ((k * j) % 4), 2, NOTE[2]);
      text(a, '17:' + (51 + j * 2), 213, y + 7, 7, NOTE[3]);
    }
  }
  a.rect(176, 35, 1, 58, NOTE[2]);
  a.rect(107, 35, 1, 58, NOTE[2]);
  text(a, 'G A R Y', 38, 91, 9, NOTE[3], 'left');
  text(a, '17:59', 121, 92, 9, BLOOD[2], 'left');
  line(a, 115, 87, 158, 85, BLOOD[2], 2);
  line(a, 119, 92, 155, 82, BLOOD[2]);
  const stamp = ease(0.89, 1.18, t);
  if (stamp > 0.87) {
    text(a, '18:01', 210, 91, 12, '#145142');
    a.rect(33, 106, 207, 32, '#245044');
    a.rect(36, 108, 201, 28, NOTE[1]);
    text(a, zh ? '所有人都已离开' : 'EVERYONE HAS LEFT', 136, 127, 16, '#254c39');
  }
  if (t < 1.43 && !quiet) {
    const h = ease(1.13, 1.43, t);
    const x = 125 + 211 * (1 - stamp + h),
      y = -12 - 126 * (1 - stamp + h);
    a.box(x - 92, y + 105, 191, 32, IRON);
    a.box(x - 96, y + 99, 194, 17, TAN);
    a.box(x - 24, y + 30, 49, 71, TAN);
    oval(a, x, y + 29, 39, 14, TAN[3]);
    oval(a, x, y + 24, 38, 13, TAN[1]);
    a.line(x - 22, y + 19, 31, TAN[0]);
  }
  c.restore();
}

export function lastWindow(a, t, full, power, quiet) {
  a.rect(0, 0, 480, 270, BLACK);
  const pan = quiet ? 7 : Math.round(ease(0, 2.1, t) * 9);
  const c = a.c;
  c.save();
  c.translate(0, pan - 7);
  district(a, t, true, 69, 6, quiet);
  a.rect(67, 48, 338, 208, '#142735');
  a.box(65, 46, 334, 204, GLASS);
  a.rect(74, 49, 314, 202, '#263947');
  for (let j = 0; j < 9; j++) {
    const x = 79 + 34 * j;
    a.rect(x - 6, 46, 5, 195, GLASS[3]);
    a.line(x - 6, 48, 3, GLASS[0]);
    a.rect(x - 4, 48, 1, 186, GLASS[1]);
  }
  for (let row = 0; row < 4; row++) {
    const y = 63 + 41 * row;
    for (let j = 0; j < 9; j++) {
      const x = 79 + 34 * j;
      a.rect(x - 2, y, 27, 34, BLACK);
      a.line(x - 4, y - 2, 30, IRON[1]);
      a.line(x - 4, y + 32, 30, IRON[2]);
      const late = row === 0 && j === 5;
      const on = late && (!full || t < 0.84);
      const pane = on ? '#ffd782' : (row + j) % 3 ? '#263942' : '#1e313d';
      for (let k = 0; k < 3; k++) {
        a.rect(x + k * 8, y + 2, 7, 24, pane);
        a.rect(x + k * 8, y + 3, 7, 4, on ? '#fff2ba' : GLASS[2]);
        a.line(x + k * 8, y + 17, 7, on ? BRASS[2] : BLACK);
      }
      a.line(x - 1, y + 27, 25, on ? BRASS[2] : IRON[2]);
      if (late) {
        const brightness = on ? 0.44 : quiet ? 0 : 0.35 * (1 - ease(0.84, 1.25, t));
        if (brightness) a.glow(x + 10, y + 14, 39, 29, '#ffbe66', brightness);
      }
    }
    a.rect(64, y + 33, 332, 6, '#182a33');
    a.line(66, y + 33, 329, '#466473');
  }
  a.box(58, 41, 354, 11, IRON);
  a.line(62, 43, 349, GLASS[2]);
  a.rect(76, 35, 68, 6, IRON[3]);
  a.rect(95, 20, 7, 17, BLACK);
  a.box(121, 28, 32, 13, IRON);
  for (let i = 0; i < 3; i++) a.line(124, 33 + i * 2, 23, IRON[3]);
  a.box(187, 173, 98, 57, IRON);
  a.rect(192, 181, 88, 56, BLACK);
  a.box(211, 169, 45, 13, IRON);
  text(a, 'EXIT', 234, 179, 9, power ? '#fce797' : '#71908a');
  if (power) a.glow(234, 176, 39, 24, '#ffdf8d', 0.37);
  c.restore();
  for (let j = 0; j < 3; j++) wires(a, -2, 7 + j * 6, 487, 30 - j * 4, 27 + j * 6, BLACK, j === 0 ? 3 : 1);
  a.rect(396, 98, 7, 138, BLACK);
  line(a, 399, 104, 380, 88, BLACK, 4);
  a.rect(352, 86, 32, 8, BLACK);
  a.line(355, 94, 24, '#f4d49d');
  a.glow(367, 96, 38, 35, '#f9ac5c', 0.32);
  if (!quiet) shower(a, t, 0.97, 0, 241);
}

// Mechanical annunciator, drawn without the sprite sheet so the fallback
// renderer can play the same insert while the sheet is unavailable.
export function callInsert(a, pose, zh) {
  a.rect(0, 0, 480, 270, BLACK);
  plate(a, 49, 20, 382, 189, BRASS);
  a.box(57, 27, 366, 174, OVERALL);
  for (const side of [-1,1]) {
    const x = 240 + side * 94, drop = side < 0 ? pose.left : pose.right;
    for (const y of [40,186]) oval(a, 240 + side * 166, y, 4, 4, BRASS[1]);
    a.box(x-61, 42, 122, 23, NOTE);
    const name = side < 0 ? (zh ? '04  办公室' : '04  OFFICE') : (zh ? '03  档案室' : '03  FILES');
    text(a, name, x, 58, 12, BLACK);
    a.box(x-60, 71, 120, 37, IRON);
    a.rect(x-55, 75, 110, 28, drop>.35 ? '#ffb64a' : BLACK);
    for(let i=-3;i<=3;i++) a.rect(x+i*14,75,2,28,BRASS[3]);
    if(drop) a.glow(x,89,79,39,'#ffbd50',.53*drop);
    const h = Math.round(31 * Math.cos(drop*2.78));
    a.box(x-57,105-Math.max(0,h),114,Math.max(3,Math.abs(h)),BRASS);
    a.box(x-61,104,122,5,IRON);
    for (const dx of [-20,20]) {
      oval(a,x+dx,159,13,13,BRASS[1]);
      oval(a,x+dx,159,9,9,BLACK);
    }
    line(a,x+side*20,159,x+side*45,224,BLACK,7);
  }
  oval(a,240,91,31,31,BRASS[2]);
  oval(a,240,91,28,28,NOTE[1]);
  for(let i=-4;i<=4;i++) oval(a,240+23*sin(i*.23),91-23*cos(i*.23),1,1,BLACK);
  const angle=pose.needle*2-.92;
  line(a,240,93,240+22*sin(angle),93-22*cos(angle),BLOOD[2],2);
  oval(a,240,93,4,4,BLACK);
  oval(a,240,158,13,13,BRASS[2]);
  const y=178-41*pose.pull;
  line(a,240,158,240,y,BRASS[0],6);
  oval(a,240,y,10,9,BLACK);
  oval(a,238,y-3,5,2,IRON[1]);
}

export function finalShift(a, world, scene, settled, silhouette) {
  if (!readySheet(a)) return false;
  const { time: t, beat } = scene,
    full = scene.id === 'ending-complete';
  const power = full || world.events?.includes('emergency-light');
  const quiet = world.reducedEffects;
  const last = beat === scene.beats - 1;
  const cut = full ? 2.37 : 2.18;
  if (settled || (last && t >= cut)) {
    lastWindow(a, settled ? 2 : t - cut, full, power, quiet);
    if (settled) a.rect(0, 0, 480, 246, '#101b29a6');
    return true;
  }
  const c = a.c,
    stamp = quiet ? 1 : t + beat * 4.2;
  const open = beat === 0 ? ease(0.57, 1.52, t) : 1;
  const active = power && (beat > 0 || t > 0.37);
  roof(a, world, stamp, active, open, quiet);
  const moving = last ? ease(0.08, 1.87, t) : 0;
  const eli = 265 + moving * 88 - (beat === 0 ? 20 * (1 - ease(0.04, 0.48, t)) : 0);
  oval(a, eli + 14, 191, 23, 3, BLACK);
  c.save();
  c.translate(Math.round(eli), 190);
  c.scale(2, 2);
  silhouette(a, 0, 0, stamp, !quiet && ((last && moving < 1) || (beat === 0 && t < 0.49)));
  if (!last && (t > 0.33 || beat > 0)) {
    line(a, 12, -13, 19, -16, IRON[2], 3);
    line(a, 12, -14, 19, -17, IRON[1], 2);
    a.rect(19, -17, 3, 3, SKIN[1]);
  }
  c.restore();
  if (full && beat === 1) {
    for (let i = 0; i < 4; i++) {
      const walk = ease(0.05 + i * 0.208, 3.15 + i * 0.284, t);
      const x = quiet ? 312 - i * 45 : 166 - i * 38 + (197 + i * 38) * walk;
      c.save();
      c.globalAlpha = 1 - ease(327, 365, x);
      oval(a, x, 198, 17, 3, BLACK);
      castSprite(a, i, x, 198, x, true, { still: quiet });
      c.restore();
    }
  }
  if (full && beat === 2) {
    const take = ease(0.42, 0.89, t),
      carry = ease(1.12, 1.62, t),
      travel = ease(1.5, 3.901, t);
    const x = quiet ? 228 : 202 + 165 * travel;
    c.save();
    c.globalAlpha = 1 - ease(329, 365, x);
    oval(a, x, 195, 19, 3, BLACK);
    const hand = castSprite(a, 4, x, 194, x, travel > 0 && travel < 1, {
      reach: take * (1 - carry),
      bend: take * (1 - carry),
      still: quiet
    });
    const y = 176 + (hand[1] - 176) * carry;
    lunch(a, hand[0] * take + 231 * (1 - take), y, stamp);
    c.restore();
  }
  if (full && last) register(a, t, world.lang === 'zh', quiet);
  if (!quiet) crumbs(a, stamp, quiet, 138, 113, 291, 47);
  return true;
}
