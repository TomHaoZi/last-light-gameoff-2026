// Original lettering and stationery for the time office. Generate once with
// node scripts/time-office-print.mjs. The game downloads the impressions only.
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { mkdir, writeFile } from 'node:fs/promises';

const folder = new URL('../dist/3d/print/', import.meta.url);
await mkdir(folder, { recursive: true });
let seed = 1759;
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
function paper(width, height, scale = 2) {
  const canvas = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale));
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  const save = (name, quality = 89) =>
    writeFile(new URL(name + '.webp', folder), canvas.toBuffer('image/webp', quality));
  return { g, width, height, save };
}
function circle(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
function rule(g, color, width, ...points) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.stroke();
}
function wear({ g, width, height }, density, pressure) {
  // Patches of dry ink and long grooves left by a draw across the type.
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < width * height * density; i++) {
    const x = rand() * width, y = rand() * height;
    const r = .17 + rand() ** 6 * 1.62;
    g.globalAlpha = pressure * (.23 + rand() * .77);
    g.beginPath();
    for (let j = 0; j < 7; j++) {
      const a = j * .8976;
      g.lineTo(x + Math.cos(a) * r * (1 + 1.2 * rand()), y + Math.sin(a) * r * rand());
    }
    g.fill();
  }
  for (let i = 0; i < 58; i++) {
    const x = rand() * width, y = rand() * height, length = rand() ** 2 * width * .25;
    g.globalAlpha = .18 + rand() * pressure * .65;
    rule(g, '#382b21', .18 + rand() * .72, x, y, x + length, y - .048 * length);
  }
  g.restore();
}

const cuts = {
  L: [56, 'M0 1H36V5L29 7V106Q29 111 35 111H39Q49 111 53 83H57L55 117H0V113L7 111V7L0 5Z'],
  A: [68, 'M3 111 27 0H36L61 111L67 113V117H31V113L39 111L34 85H15L10 110L19 113V117H0V113ZM16 79H33L24 36Z'],
  S: [54, 'M47 0H51L52 35H48C45 17 37 5 27 5C19 5 16 12 16 20C16 30 21 35 34 49C50 66 55 75 55 88C55 106 44 119 29 119C18 119 11 111 8 111L5 118H1L0 80H4C8 103 16 114 27 114C34 114 39 107 39 99C39 89 36 86 21 69C6 53 1 43 1 29C1 13 11 0 26 0C35 0 42 6 44 6Z'],
  T: [62, 'M0 1H62L63 36H59C55 14 52 7 42 7V111L50 113V117H12V113L20 111V7C10 7 7 14 3 36H0Z'],
  I: [34, 'M0 1H34V5L28 7V111L34 113V117H0V113L6 111V7L0 5Z'],
  G: [67, 'M55 1H59V39H55C52 18 45 5 36 5C25 5 23 18 23 57C23 103 26 114 36 114C38 114 41 112 41 107V70L34 68V64H67V68L62 70V108C55 115 46 119 34 119C11 119 0 99 0 60C0 23 12 0 34 0C43 0 48 5 52 7Z'],
  H: [71, 'M0 1H34V5L28 7V53H43V7L37 5V1H71V5L65 7V111L71 113V117H37V113L43 111V59H28V111L34 113V117H0V113L6 111V7L0 5Z'],
};
{
  const letters = 'LASTLIGHT';
  const gaps = [3, 6, 8, 31, 7, 8, 6, 8, 0];
  const w = [...letters].reduce((x, c, i) => x + cuts[c][0] + gaps[i], 0);
  const card = paper(w + 4, 130);
  const { g } = card;
  const paint = g.createLinearGradient(0, 0, 7, 123);
  paint.addColorStop(0, '#ede5d3');
  paint.addColorStop(.30, '#fff6e5');
  paint.addColorStop(.7, '#e2d7c0');
  paint.addColorStop(.89, '#d1c1a6');
  paint.addColorStop(1, '#a68769');
  let x = 2;
  for (const [i, letter] of [...letters].entries()) {
    g.save();
    g.translate(x, 3 + [0, .58, -.34, .12, .22, -.4, .72, 0, -.7][i]);
    g.rotate((rand() - .5) * .009);
    const [width, path] = cuts[letter];
    const glyph = new Path2D(path);
    g.fillStyle = paint;
    g.fill(glyph, 'evenodd');
    g.clip(glyph, 'evenodd');
    for (let m = 0; m < 65; m++) {
      const u = rand() * width;
      rule(g, rand() < .5 ? '#60443120' : '#fff7da26', rand() * 1.2, u, rand() * 42, u - .7, 65 + rand() * 60);
    }
    g.restore();
    x += width + gaps[i];
  }
  wear(card, .10, .97);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 330; i++) {
    const x = rand() * w;
    rule(g, '#694226c0', .42 + rand() * 1.2, x, 125, x + 1, 121 - rand() ** 3 * 13);
  }
  rule(g, '#694226ac', 1.4, 5, 92, 164, 77, 188, 76);
  rule(g, '#694226dc', 1.3, w - 30, 36, w - 100, 34, w - 207, 36);
  await card.save('wordmark', 85);
}

const digit = {
  1: 'M3 8 9 3H12V29M4 29H19',
  7: 'M2 8V3H19V5L8 29M6 17H16',
  5: 'M19 3H4L3 15L7 13H15L19 17V25L15 29H6L2 26V23',
  9: 'M18 14L14 17H6L2 14V7L6 3H14L18 7V25L14 29H5L2 26'
};
{
  const card = paper(145, 58, 2);
  const { g } = card;
  g.strokeStyle = g.fillStyle = '#f05b37';
  g.lineWidth = 2.2;
  g.strokeRect(3, 3, 139, 52);
  g.lineWidth = .94;
  g.strokeRect(6.5, 6.5, 132, 45);
  g.lineWidth = 3.86;
  for (const [k, idx] of [[1, 19], [7, 43], [5, 81], [9, 105]]) {
    g.save();
    g.translate(idx, 13 + rand() * 1.15);
    g.stroke(new Path2D(digit[k]));
    g.restore();
  }
  for (const y of [22, 35]) circle(g, 72.5, y, 2.36);
  wear(card, .21, .86);
  await card.save('time', 94);
}
{
  const card = paper(401, 66);
  const { g } = card;
  const stock = g.createLinearGradient(42, 0, 309, 90);
  stock.addColorStop(0, '#ecd9ac');
  stock.addColorStop(.26, '#f4e4bd');
  stock.addColorStop(.67, '#e5c792');
  stock.addColorStop(1, '#d6af77');
  g.fillStyle = stock;
  const edge = new Path2D('M3 8L14 6L15 4L67 4L76 5L137 4L168 5L235 3L279 4L352 2L388 3L398 5L398 21C386 24 387 39 398 41L397 59L377 61L363 59L342 60L270 60L251 59L225 61L141 61L115 62L99 61L42 63L34 62L5 63L5 46C15 44 17 27 4 25Z');
  g.fill(edge);
  g.save();
  g.clip(edge);
  for (let i = 0; i < 2300; i++) {
    const x = rand() * 400, y = rand() * 65;
    rule(g, rand() > .3 ? '#71442122' : '#fff5d43b', rand() * .85, x, y, x + rand() * 5, y + rand() * 1.3);
  }
  for (let i = 0; i < 54; i++) {
    const x = rand() * 404;
    circle(g, x, rand() > .5 ? 0 : 65, 1.4 + rand() ** 3 * 9);
    g.fillStyle = '#71401b16';
  }
  rule(g, '#79452588', .9, 13, 10, 390, 6);
  rule(g, '#65361f74', 1, 13, 59, 391, 55);
  rule(g, '#65361f44', 1, 63, 11, 63, 58);
  rule(g, '#6336192e', .87, 65, 11, 65, 58);
  // A folded corner, counterfoil and a hand-inked arrow.
  rule(g, '#fff3db63', 1.7, 208, 3, 200, 63);
  rule(g, '#6e3f2135', 1.4, 211, 3, 201, 63);
  rule(g, '#893e2a', 3.2, 358, 22, 370, 31, 358, 41);
  g.restore();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 3; i <= 61; i += 6.36) circle(g, 333, i, 1.5);
  for (let i = 0; i < 70; i++) {
    const x = rand() * 401;
    circle(g, x, rand() > .5 ? 2.8 : 62, rand() * 2.17);
  }
  wear(card, .017, .45);
  await card.save('ticket', 90);
}

{
  // Black book cloth. Fine cross-threads catch the upper left light, with
  // irregular groups of abraded fibres along the direction of the weave.
  const plate = paper(384,384,1);
  const { g, width, height } = plate;
  g.fillStyle = '#161919';
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < width; i += 2) {
    rule(g, '#caa27310', .64 + rand(), 0, i, width, i);
    rule(g, '#05050440', .5 + rand(), i, 0, i, height);
  }
  for (let j = 0; j < 180; j++) {
    const x = rand() * width, y = rand() * height;
    for (let f = 0; f < 16; f++) {
      const u = x + rand() ** 2 * 23;
      const v = y + rand() * 5;
      rule(g, f % 5 === 0 ? '#0d0f104c' : '#ebd4ac12', .42, u, v, u + rand() ** 3 * 12, v - .5);
    }
  }
  await plate.save('linen', 85);
}
