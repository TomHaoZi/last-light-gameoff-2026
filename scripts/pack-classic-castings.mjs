// Compile the Blender passes to the Classic palette. Each alloy has an
// explicit four-colour ramp. No error diffusion. Reject isolated flecks on
// broad enamel faces but retain the ends of fine wires and tick marks.
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { join } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { CELLS } from '../dist/classic-sprites.js';
const src = process.argv[2];
if (!src) throw Error('Provide the directory of Classic rostrum renders');
const families = [
  ['bdd6bd', '7fa88f', '446c61', '1d3836'], // green enamel
  ['7faf9c', '43806e', '2b554c', '18332e'], // cast iron
  ['ffc976', 'df9148', 'af6628', '713e24'], // brass
  ['ffdf9c', 'be9257', '82643f', '574430'], // rubbed brass
  ['ffe5c6', 'dfc8a7', 'a89975', '665f4c'], // bone
  ['ffb17b', 'dc6943', '993722', '641f16'], // fired enamel
  ['ed8259', 'ae4a2e', '712e1e', '412521'], // red shadow
  ['bcd8cb', '73949a', '43636a', '29434b'], // tool steel
  ['e6d6b8', '8d9685', '505a52', '313b36'], // gunmetal
  ['667577', '3a4948', '26322f', '182021'], // irons
  ['65544b', '413734', '2e2825', '1b1b1b'], // mahogany
  ['a4c0c9', '637893', '354965', '232d3e'], // night
  ['c1cfcb', '8facc8', '516884', '22324a'],
  ['5f646a', '373e49', '252a36', '111b25']
];
const palette = families.flat().map((col) => col.match(/../g).map((v) => parseInt(v, 16)));
const lookup = new Map();
function colour(r, g, b, night) {
  const key = night * 2 ** 24 + (r >> 2) * 4096 + (g >> 2) * 64 + (b >> 2);
  if (lookup.has(key)) return lookup.get(key);
  const dark = Math.max(0, 1 - (r + g + b) / 289);
  r = r * 0.952 + 12 * dark;
  g = g * 0.963 + 15 * dark;
  b = b * 0.967 + 21 * dark;
  if (night) {
    b = b * 0.97 + 12;
    g = g * 0.98 + 2;
    r *= 0.94;
  }
  let best = Infinity,
    chosen;
  for (let i = 0; i < palette.length; i++) {
    const [x, y, z] = palette[i];
    const dr = r - x,
      dg = g - y,
      db = b - z;
    const e = dr * dr * 0.89 + dg * dg * 1.24 + db * db * 0.74 + (dr - dg) ** 2 * 0.34 + (dr - db) ** 2 * 0.085;
    if (e < best) {
      best = e;
      chosen = i;
    }
  }
  lookup.set(key, chosen);
  return chosen;
}
const target = createCanvas(960, 684),
  dst = target.getContext('2d');
for (const [key, [x, y, w, h]] of Object.entries(CELLS)) {
  const image = await loadImage(join(src, key + '.png'));
  if (image.width !== w * 2 || image.height !== h * 2) throw Error('Wrong render scale for ' + key);
  const canvas = createCanvas(w, h),
    ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, w, h);
  const plane = ctx.getImageData(0, 0, w, h),
    data = plane.data;
  const values = new Int16Array(w * h);
  for (let i = 0; i < values.length; i++) {
    const [r, g, b, a] = data.subarray(4 * i, 4 * i + 4);
    values[i] = a < (key === 'crane' ? 72 : 111) ? -1 : colour(r, g, b, +['after'].includes(key));
  }
  for (let i = 0; i < values.length; i++) {
    let c = values[i];
    if (c < 0) {
      data.fill(0, 4 * i, 4 * i + 4);
      continue;
    }
    if (i % w > 0 && i % w < w - 1 && i > w && i < values.length - w) {
      const adj = [values[i - 1], values[i + 1], values[i - w], values[i + w]];
      if (!adj.includes(c) && !adj.includes(-1)) {
        const twin = adj.find((n) => adj.filter((a) => n === a).length >= 3);
        if (twin != null) c = twin;
      }
    }
    data.set(palette[c], 4 * i);
    data[i * 4 + 3] = 255;
  }
  dst.putImageData(plane, x, y);
}
await writeFile(process.argv[3] || 'dist/classic-castings.png', target.toBuffer('image/png'));
