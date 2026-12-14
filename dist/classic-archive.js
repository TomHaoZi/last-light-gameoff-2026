import { BRASS, NOTE, BLOOD, BLACK, IRON, GLASS, oval, line, text, steam, ease } from './period-pixel.js';
import { casting } from './classic-sprites.js';
import { castSprite, openingLeaves } from './classic-exit.js';
import { room, bench, card, grip, linkage, inkStroke, lamp } from './classic-hands.js';

const { PI, sin, cos, round } = Math;
const GREEN = '#254c46',
  RED = '#833326',
  INK = '#472f29';

function sign(a, x, y, amount, quiet) {
  const strokes = [
    [21, -17],
    [12, -19],
    [6, -16],
    [10, -10],
    [17, -10],
    [8, -10],
    [2, -6],
    [3, -1],
    [11, 2],
    [22, -1],
    [32, -15],
    [31, -19],
    [28, -16],
    [24, -4],
    [26, 1],
    [35, -1],
    [40, -7],
    [38, -1],
    [41, 1],
    [60, -3]
  ];
  inkStroke(
    a,
    strokes.map(([u, v]) => [x + u, y + v]),
    amount,
    GREEN,
    quiet
  );
  if (amount > 0.91) a.rect(x + 41, y - 12, 3, 3, GREEN);
}

function pageBody(a, { id, b, t, elapsed, quiet, zh }) {
  const inOffice = id !== 'duty-signoff';
  const signing = id === 'register' || !inOffice;
  const damaged = id === 'register' && b === 1;
  const shift = quiet ? 0 : round((1 - ease(0.06, 0.8, elapsed)) * 29 - elapsed * 0.57);
  const c = a.c;
  room(a);
  bench(a, 31);
  casting(a, 'papers', 348, 50, 165, 90);
  casting(a, 'pail', -49, 71, 153, 101);
  a.glow(24, 109, 135, 122, '#ffae59', 0.22);
  c.save();
  c.translate(shift, 0);
  a.box(82, 17, 307, 214, IRON);
  a.box(86, 20, 299, 206, [IRON[1], IRON[2], IRON[3], BLACK]);
  card(a, 94, 25, 278, 196);
  const write = (s, x, y, size = 10, col = INK) => text(a, s, x, y, size, col, 'left');
  for (let i = 0; i < 8; i++) {
    const y = 39 + i * 24;
    a.rect(101, y, 5, 6, NOTE[3]);
    a.box(79, y - 1, 24, 5, IRON);
  }
  if (damaged) {
    for (let i = 0; i < 91; i++) {
      const x = 251 + Math.floor(7 * sin(i * 0.32) + i * 0.39);
      a.rect(x, 39 + i * 2, 375 - x, 2, IRON[3]);
      a.rect(x - 7, 39 + i * 2, 8, 2, NOTE[2]);
      a.line(x - 6, 39 + i * 2, 7, NOTE[0]);
    }
  }
  const historic = !signing || damaged;
  const heading = historic
    ? zh
      ? '西楼  /  疏散登记'
      : 'WEST BLDG   /   EVACUATION'
    : zh
      ? '西楼  /  今日交班'
      : 'WEST BLDG   /   NIGHT DUTY';
  write(damaged ? (zh ? '疏散登记' : 'EVACUATION') : heading, 124, 49, 12);
  if (!damaged) {
    a.rect(315, 34, 44, 20, NOTE[2]);
    write(historic ? '2014' : zh ? '今天' : 'TODAY', 322, 48, 10, NOTE[0]);
  }
  const end = damaged ? 254 : 358;
  a.rect(199, 61, 1, 104, NOTE[2]);
  if (!damaged) a.rect(284, 61, 1, 104, NOTE[2]);
  for (let i = 0; i < 5; i++) a.line(120, 61 + i * 26, end - 120, NOTE[2]);
  write(zh ? '姓名' : 'NAME', 131, 78, 9, NOTE[3]);
  write(zh ? '状态' : 'STATUS', 209, 78, 9, NOTE[3]);
  if (!damaged) write(zh ? '时间' : 'TIME', 302, 78, 9, NOTE[3]);
  const row = (name, mark, time, i) => {
    const y = 103 + 26 * i;
    write(name, 131, y, 11);
    write(mark, 208, y, 10, GREEN);
    if (!damaged) write(time, 302, y, 11);
  };
  row('M. LEE', zh ? '离开' : 'LEFT', '17:51', 0);
  row('S. KIM', zh ? '离开' : 'LEFT', '17:55', 1);
  const brightened = b > 0 || t > 1.3;
  if (historic) {
    if (id === 'public-list') {
      a.rect(126, 140, 226, 23, NOTE[0]);
      a.line(146, 141, 169, NOTE[1]);
      for (let i = 0; i < 6; i++) a.line(146 + i * 21, 157 - (i % 3), 9 + i, NOTE[1]);
      if (brightened) a.glow(214, 149, 129, 27, '#ffe49c', 0.19);
    } else if (damaged) {
      write('G A R Y', 131, 155, 12);
      inkStroke(
        a,
        [
          [206, 150],
          [231, 135],
          [238, 138],
          [226, 153],
          [215, 149],
          [235, 144],
          [244, 154],
          [261, 143]
        ],
        1,
        GREEN,
        true
      );
    } else {
      row('G A R Y', zh ? '已撤离' : 'LEFT', '17:59', 2);
      const amount = b > 1 ? 1 : b === 1 ? ease(0.22, 1.03, t) : 0;
      if (amount > 0)
        inkStroke(
          a,
          [
            [201, 155],
            [266, 150],
            [348, 144],
            [211, 149]
          ],
          amount,
          RED,
          quiet
        );
      if (b >= 1) {
        const lift = quiet ? 0 : round(21 * (1 - ease(1.15, 1.74, t)));
        const note = zh ? '返回放行消防门    /    去向未确认' : 'RETURNED TO HOLD DOOR   /   UNKNOWN';
        if (b > 1 || t > 1.18) write(note, 126, 188 + (b === 1 ? lift : 0), 10, RED);
      }
    }
  } else {
    const start = id === 'duty-signoff' ? 1 : 0;
    const u = b < start ? 0 : b === start ? ease(0.27, 1.82, t) : 1;
    if (u > 0.93) write('18:00', 302, 155, 11);
    if (u > 0) sign(a, 127, 157, u, quiet);
    if (u === 1) write(zh ? '接班' : 'ON DUTY', 209, 155, 10, GREEN);
    if (!u) write(zh ? '交班人签字' : 'SIGN HERE', 130, 155, 9, NOTE[2]);
    if (!inOffice && b === 2) write(zh ? '备用回路已通电' : 'AUXILIARY FEED LIVE', 126, 190, 10, GREEN);
  }
  if (!damaged) {
    a.line(123, 199, 233, NOTE[2]);
    write('W   /   ' + (historic ? '04' : '52'), 287, 211, 8, NOTE[3]);
  }
  c.restore();
  // An electrical relay closes on the wall under the desk lamp.
  if (!inOffice) {
    casting(a, 'call', 412, 21, 39, 166);
    if (b === 2 && t > 0.26) {
      oval(a, 431, 133, 7, 9, '#ffd69a');
      a.glow(431, 132, 48, 51, '#ff993e', 0.48);
    }
  }
}

function receiver(a, { b, t, quiet, elapsed, zh }) {
  room(a);
  bench(a);
  lamp(a, 65, -9, elapsed, quiet);
  casting(a, 'papers', 333, 139, 111, 60);
  a.rect(93, 51, 1, 124, IRON[3]);
  a.rect(106, 90, 67, 48, BRASS[3]);
  card(a, 104, 85, 67, 48);
  text(a, zh ? '最后一扇门' : 'LAST DOOR', 137, 103, 9, INK);
  text(a, '18 : 00', 137, 119, 10, RED);
  const pick = b ? 1 : ease(0.81, 1.94, t);
  const hang = b === 2 ? ease(1.67, 2.57, t) : 0;
  const k = pick - hang;
  const ring = !b && t < 0.74 && !quiet ? round(2.7 * sin(53 * t)) : 0;
  const x = 226 + round(k * 83),
    y = 103 - round(k * 43) + ring;
  oval(a, 238, 184, 101, 11, '#1b181cef');
  a.box(150, 165, 163, 20, GLASS);
  a.box(163, 121, 138, 50, IRON);
  for (let i = 0; i < 9; i++) a.rect(160 + i * 19, 174, 12, 4, BLACK);
  for (const u of [173, 267]) a.box(u, 104, 18, 33, GLASS);
  oval(a, 232, 143, 39, 30, BLACK);
  oval(a, 232, 141, 37, 29, BRASS[2]);
  oval(a, 232, 139, 34, 26, NOTE[1]);
  oval(a, 232, 140, 18, 14, BRASS[2]);
  text(a, '104', 232, 144, 10, BLACK);
  for (let i = 0; i < 10; i++) {
    const u = 232 + round(27 * cos(i * 0.55)),
      v = 139 + round(20 * sin(i * 0.55));
    oval(a, u, v, 5, 4, IRON[3]);
    oval(a, u, v, 3, 2, BLACK);
  }
  // The braided handset lead follows the moving earpiece, with delayed sway.
  const sway = quiet ? 0 : sin(elapsed * 6) * 4 * k;
  for (let i = 0; i < 98; i++) {
    const p = i / 97;
    const u = x + 65 + (307 - x - 65) * p + sin(PI * p) * (50 + sway),
      v = y + 11 + (164 - y) * p + sin(PI * p) * 32;
    a.rect(u + sin(i * 1.23) * 3, v + cos(i * 1.23) * 4, 5, 4, BLACK);
    a.rect(u + sin(i * 1.23) * 3, v + cos(i * 1.23) * 4, 3, 2, GLASS[1]);
  }
  a.box(x - 70, y - 25, 140, 19, GLASS);
  a.rect(x - 57, y - 11, 113, 7, GLASS[3]);
  a.line(x - 47, y - 24, 85, GLASS[0]);
  for (const dx of [-61, 61]) {
    oval(a, x + dx, y - 8, 22, 21, GLASS[3]);
    oval(a, x + dx - 1, y - 9, 20, 19, GLASS[1]);
    a.box(x + dx - 19, y, 40, 12, GLASS);
    a.line(x + dx - 10, y - 22, 22, GLASS[0]);
    for (let i = 0; i < 6; i++) a.rect(x + dx - 15 + i * 5, y + 3, 2, 7, BLACK);
  }
  const reach = 1 - ease(0, 0.68, t);
  const miss = !b ? reach : b === 2 ? ease(2.65, 3.29, t) : 0;
  if (miss < 1) grip(a, x - 29 + miss * 289, y - 19 + miss * 95, { close: 0.84 * (1 - miss), scale: 0.81 });
  if (b === 1 && !quiet) a.glow(232, 141, 99, 72, '#bedbe6', 0.037 + 0.025 * sin(23 * t));
}

function release(a, { b, t, elapsed, quiet, zh }) {
  room(a, true);
  const pull = b ? 1 : ease(0.44, 1.4, t),
    open = b === 0 ? 0 : b === 1 ? ease(0.08, 1.16, t) : 1;
  a.rect(223, 23, 163, 207, BLACK);
  a.rect(232, 37, 147, 186, '#c57c42');
  for (let i = 0; i < 9; i++) {
    a.rect(234, 177 - i * 12, 145, 10, '#734433');
    a.line(234, 177 - i * 12, 143, BRASS[1]);
  }
  a.glow(314, 87, 91, 149, '#ffd480', 0.44 * open);
  a.box(216, 29, 24, 164, IRON);
  a.box(363, 29, 24, 164, IRON);
  a.rect(238, 32, 126, 19, IRON[3]);
  openingLeaves(a, 239, 46, open);
  a.box(248, 16, 111, 24, IRON);
  a.rect(251, 18, 105, 18, IRON[3]);
  text(a, zh ? '安全出口  →' : 'STAIRS   →', 304, 31, 11, open > 0.3 ? '#ffe9ae' : IRON[1]);
  a.rect(0, 192, 480, 65, BLACK);
  a.line(0, 192, 480, IRON[1]);
  if (open > 0.3)
    for (let j = 0; j < 28; j++) a.line(300 - open * 50 - j * 1.2, 192 + j, 102 * open + j * 1.97, '#d38c4b66');
  a.box(135, 75, 41, 64, IRON);
  a.rect(146, 81, 14, 51, BLACK);
  const leverY = 93 + round(pull * 34);
  a.box(144, leverY, 19, 12, BLOOD);
  text(a, zh ? '放行' : 'PULL', 156, 71, 10, NOTE[0]);
  a.glow(167, 112, 93, 115, '#ec6128', 0.14);
  const c = a.c;
  c.save();
  c.translate(108, 192);
  c.scale(1.77, 1.77);
  const [x, y] = castSprite(a, 4, 0, 0, 0, false, { hold: 0.88 - pull * 0.43 });
  linkage(a, x, y, 24, (leverY + 4 - 192) / 1.77, 2, IRON);
  a.rect(21, (leverY + 2 - 192) / 1.77, 7, 5, '#d1a36d');
  c.restore();
  if (b) {
    for (let i = 0; i < 4; i++) {
      const u = elapsed - 3.6 - i * 0.71,
        along = ease(0.04, 3.92, u);
      if (along <= 0 || along >= 1) continue;
      const h = 1.22 - 0.52 * ease(0.61, 1, along);
      c.save();
      c.translate(round(-35 + 357 * along), round(208 - ease(0.65, 1, along) * 61));
      c.scale(h, h);
      castSprite(a, i, 0, 0, along * 360, true, { still: quiet });
      c.restore();
    }
  }
  if (!quiet)
    for (let i = 0; i < 3; i++)
      steam(a, 66 + i * 162, 183, elapsed * 0.67 + i * 0.52, 154, 3.22, '#978477', 0.29);
  if (b === 2) {
    a.rect(195, 0, 285, 219, '#110f19a3');
    a.glow(149, 116, 53, 81, '#ffb15f', 0.18);
    text(a, '17:59    /    18:00', 327, 121, 13, '#f5dca9');
    line(a, 250, 123, 307, 112, '#c4543c', 2);
  }
}

function handover(a, { b, t, elapsed, quiet, zh }) {
  room(a);
  bench(a, 168);
  // A strip of corridor light leaks below the desk shutter. The other hand
  // stays on the far side until Eli lets go.
  a.rect(233, 10, 247, 166, '#0c1821');
  for (let j = 0; j < 7; j++) {
    const y = 5 + j * 13;
    a.box(229, y, 266, 13, [IRON[1], IRON[2], IRON[3], BLACK]);
  }
  a.box(221, 84, 264, 12, IRON);
  a.line(227, 95, 253, '#d48a4c');
  a.rect(454, 97, 13, 72, '#e7a65e');
  a.glow(457, 151, 118, 79, '#ffaf4d', 0.33);
  lamp(a, 55, -20, elapsed, quiet);
  text(a, zh ? '加里' : 'G A R Y', 347, 58, 12, NOTE[0]);
  const lower = b === 0 ? ease(0.17, 1.28, t) : 1;
  const push = b === 0 ? 0 : b === 1 ? ease(0.26, 1.53, t) : 1;
  const take = b === 2 ? ease(0.73, 2.67, t) : 0;
  const drop = quiet ? 0 : round(Math.sin(PI * ease(1.28, 1.58, t)) * 2);
  const x = round(119 + push * 139 + take * 131),
    y = round(117 - (1 - lower) * 96 - take * 6 + drop);
  oval(a, x + 43, 181, 45, 4, '#21161b98');
  const opposite = b === 0 ? 0 : b === 1 ? ease(1.06, 1.82, t) : 1;
  const withdraw = b === 2 ? 1 : b === 1 ? ease(1.63, 2.48, t) : 0;
  if (opposite > 0) grip(a, x + 80 + (1 - opposite) * 224, y + 34, { guest: true, close: opposite });
  casting(a, 'pail', x, y, 95, 63);
  if (withdraw < 1) grip(a, x + 17 - withdraw * 233, y + 35 + withdraw * 22, { flip: -1, close: 1 - withdraw });
  if (opposite > 0.83) a.rect(x + 77, y + 31, 10, 6, '#c9ae86');
  a.glow(x + 31, y + 24, 49, 41, '#f8ad51', 0.095);
}

export function archiveInsert(a, q) {
  if (q.id === 'phone') receiver(a, q);
  else if (q.id === 'lunchbox') handover(a, q);
  else if (q.id === 'fire-door') release(a, q);
  else pageBody(a, q);
}
