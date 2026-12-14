import * as T from 'three';
import { randomStream } from './cast-finish.js';

// The last window is a real room in the central bay. Both endings use this
// opening, sill and lamp. The other bays remain inexpensive instances.
export const windowBay = Object.freeze({ x: 2.62, y: 17.68, z: -29, width: 1.76, height: 2.29, glass: 0.11 });

export function facade(chalk, width, height) {
  const { x, y, z, width: w, height: h } = windowBay;
  const brick = 0x66554b;
  const depth = 1.52;
  chalk(0, height / 2, z - depth - 3.54, width, height, 7, brick);
  function segment(a, b, c, d) {
    chalk((a + b) / 2, (c + d) / 2, z - 0.04 - depth / 2, b - a, d - c, depth, brick);
  }
  const l = x - w / 2,
    r = x + w / 2;
  segment(-width / 2, l, 0, height);
  segment(r, width / 2, 0, height);
  segment(l, r, 0, y - h / 2);
  segment(l, r, y + h / 2, height);
}

function wetPane() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 672;
  const g = c.getContext('2d'),
    rand = randomStream(7159);
  const silver = g.createLinearGradient(0, 0, 236, 640);
  for (const [t, ink] of [
    [0, '#8eb0b94a'],
    [0.41, '#a9cac811'],
    [0.82, '#21314522'],
    [1, '#8ea5b842']
  ])
    silver.addColorStop(t, ink);
  g.fillStyle = silver;
  g.fillRect(0, 0, 512, 672);
  for (let j = 0; j < 38; j++) {
    const x = rand() * 512,
      y = rand() * 672;
    g.lineWidth = 0.4 + rand() * 1.25;
    g.strokeStyle = j % 2 ? '#111d2e22' : '#dfe4e233';
    g.beginPath();
    g.moveTo(x, y);
    g.bezierCurveTo(x + 5, y + 28, x - 3.8, y + 62, x + 4, y + 128);
    g.stroke();
  }
  for (let i = 0; i < 1670; i++) {
    const x = rand() * 512,
      y = rand() * 672;
    const r = 0.35 + Math.pow(rand(), 6) * 1.45;
    g.fillStyle = '#10273462';
    g.beginPath();
    g.ellipse(x, y, r, r * 1.39, 0, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = '#f9e9cdad';
    g.beginPath();
    g.arc(x - r * 0.18, y + r * 0.68, r * 0.57, 0, Math.PI * 2);
    g.fill();
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function lightFalloff() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 336;
  const g = c.getContext('2d');
  const glow = g.createRadialGradient(167, 74, 5, 159, 61, 276);
  for (const [stop, colour] of [
    [0, '#fffdfa'],
    [0.31, '#fff5dc'],
    [0.56, '#d7b897'],
    [1, '#514340']
  ])
    glow.addColorStop(stop, colour);
  g.fillStyle = glow;
  g.fillRect(0, 0, 256, 336);
  for (let x = 0; x < 256; x += 19) {
    g.fillStyle = '#381a0713';
    g.fillRect(x, 0, 1, 336);
    g.fillStyle = '#fffaea12';
    g.fillRect(x + 1, 0, 1, 336);
  }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export function fitWindow(parent, prism) {
  const { x, y, z, width: w, height: h, glass } = windowBay;
  const sill = y - h / 2;
  const back = new T.Mesh(
    new T.PlaneGeometry(w + 0.03, h + 0.06),
    new T.MeshBasicMaterial({ map: lightFalloff(), fog: false })
  );
  back.position.set(x, y, z - 1.47);
  back.name = 'West office · tungsten pool';
  parent.add(back);
  const pane = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: wetPane(),
      transparent: true,
      depthWrite: false,
      fog: false
    })
  );
  pane.name = 'Rain on the west sash';
  pane.position.set(x, y, z + glass);
  parent.add(pane);
  for (const side of [-1, 1]) {
    const edge = x + (side * w) / 2;
    for (let j = 0; j < 3; j++) {
      prism(edge + side * (0.036 + j * 0.037), y, z + 0.132 - 0.028 * j, 0.061, h + 0.16, 0.083, 0x273334);
      prism(edge - side * 0.052, y + 0.7 - j * 0.745, z + 0.221, 0.031, 0.031, 0.02, 0x997d54);
    }
    for (let j = 0; j < 2; j++) {
      prism(edge - side * 0.018, y + 0.426 - j * 1.47, z + 0.218, 0.076, 0.161, 0.058, 0x2c3130);
    }
    // Worn ochre paint on the two inner returns.
    prism(edge + side * 0.041, y, z - 0.67, 0.1, h, 1.43, 0x54433b);
  }
  for (let j = 0; j < 7; j++) prism(x, y + 1.1 - j * 0.058, z - 0.033, 1.72, 0.042, 0.094, 0x63503f);
  for (const offset of [0.122, 0.183, 0.249])
    prism(x + 0.68, y + 0.612, z + offset, 0.013, 0.82, 0.014, 0x272021);
  prism(x + 0.678, y + 0.212, z + 0.249, 0.036, 0.053, 0.034, 0x926f45);
  prism(x, sill - 0.036, z + 0.143, 2.025, 0.121, 0.52, 0x635e50);
  prism(x, sill + 0.028, z + 0.233, 1.792, 0.034, 0.032, 0x9d8d70);
  // Keep the cap, mouth and raised hand clear of the sash cross rail.
  for (const dy of [-1.115, -0.685, 0.727, 1.119]) prism(x, y + dy, z + 0.173, 1.784, 0.042, 0.103, 0x181f1f);
  prism(x, y, z + 0.173, 0.054, h, 0.102, 0x172125);
  prism(x, y - 0.665, z + 0.233, 0.121, 0.062, 0.035, 0x987250);
  for (const s of [-1, 1]) prism(x + s * 0.037, y - 0.66, z + 0.26, 0.013, 0.013, 0.013, 0x3e3026);
  // A hanging shade and a row of file cartons, visible from outside.
  prism(x + 0.55, y + 0.89, z - 0.55, 0.009, 0.91, 0.01, 0x473831);
  prism(x + 0.55, y + 0.46, z - 0.55, 0.27, 0.085, 0.24, 0x45352e);
  prism(x + 0.55, y + 0.514, z - 0.55, 0.153, 0.068, 0.154, 0x665031);
  const bulb = new T.Mesh(new T.SphereGeometry(0.043, 14, 12), new T.MeshBasicMaterial({ fog: false }));
  bulb.position.set(x + 0.55, y + 0.407, z - 0.55);
  parent.add(bulb);
  prism(x + 0.541, y - 0.774, z - 0.64, 0.69, 0.051, 0.797, 0x41322b);
  for (let j = 0; j < 5; j++) {
    const q = x + 0.411 + 0.081 * j;
    prism(q, y - 0.584, z - 0.47, 0.073, 0.34, 0.276, j % 2 ? 0x363831 : 0x594436);
    prism(q, y - 0.496, z - 0.326, 0.052, 0.071, 0.014, 0x83765b);
  }
  for (let i = 0; i < 4; i++) {
    const w = 0.308 - i * 0.038;
    prism(x - 0.68, y - 0.91 + i * 0.051, z - 0.32, w, 0.042, 0.26, i % 2 ? 0x363831 : 0x594436);
  }
  return (colour) => {
    back.material.color.copy(colour);
    bulb.material.color.copy(colour).multiplyScalar(2.2);
  };
}
