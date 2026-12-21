// Repeatable compositor proof, separate from the real-time Chrome automation.
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Simulation } from '../dist/simulation.js';
import { Art } from '../dist/art.js';
import { freshSave } from '../dist/save.js';
import { beginScene, updateScene } from '../dist/cinema.js';
const dir = process.env.PROOF;
if (!dir) throw Error('Set PROOF to the output folder');
await mkdir(dir, { recursive: true });
const g = createCanvas(480, 270);
const a = new Art(g);
if (process.env.QA_LANG === 'zh') {
  const font = process.env.QA_FONT || '/System/Library/Fonts/STHeiti Light.ttc';
  if (!GlobalFonts.registerFromPath(font, 'ClassicProof')) throw Error('Set QA_FONT to a CJK typeface');
  const fontProperty = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(a.c), 'font');
  Object.defineProperty(a.c, 'font', {
    get() {
      return fontProperty.get.call(this);
    },
    set(v) {
      fontProperty.set.call(this, v + ', ClassicProof');
    }
  });
}
a.sheet = await loadImage('dist/classic-castings.png');
const state = new Simulation(freshSave());
state.mode = 'playing';
state.lang = process.env.QA_LANG || 'en';
state.reducedEffects = !!process.env.REDUCED;
const save = async (file) => {
  a.render(state, 1 / 60);
  await writeFile(join(dir, file + '.png'), g.toBuffer('image/png'));
};
for (const [id, stamps] of Object.entries({
  clock: [
    [0.44, 1.75, 3.24],
    [0.39, 2.59],
    [0.99, 2.42]
  ],
  'ending-normal': [[0.84], [2.61], [.98, 2.3], [1.2, 3], [0.85, 3.53]],
  'ending-complete': [[0.85], [1.67, 3.24], [0.55, 1.85, 3.67], [.98, 2.3], [1.2, 3], [1.44, 3.94]]
})) {
  state.scene = null;
  beginScene(state, id);
  for (const [index, times] of stamps.entries())
    for (const t of times) {
      for (let j = 0; state.scene && (state.scene.beat < index || state.scene.time < t) && j < 1200; j++)
        updateScene(state, {}, 1 / 120);
      if (!state.scene || state.scene.beat !== index) throw Error('Wrong beat ' + id);
      await save(id + '-' + index + '-' + t);
    }
}
state.scene = null;
for (let floor = 0; floor <= 2; floor++) {
  for (const sector of [0, 3, 5]) {
    state.loadSector(floor, sector);
    state.mode = 'playing';
    state.time = 3.616;
    for (const n of [0, 1]) {
      state.night = !!n;
      state.phaseMix = n;
      await save('room-' + floor + '-' + sector + '-' + n);
    }
  }
}
if (process.env.INSERTS)
  for (let floor = 0; floor < 3; floor++)
    for (let sector = 0; sector < 6; sector++) {
      state.loadSector(floor, sector);
      const id = state.station.scene;
      beginScene(state, id);
      let frames = 0;
      const target = (process.env.TIMES || '1.43,3.16').split(',').map(Number);
      const seen = new Set();
      while (state.scene && frames++ < 2000) {
        updateScene(state, {}, 1 / 120);
        if (!state.scene) break;
        for (const t of target)
          if (state.scene.time >= t) {
            const file = id + '-' + state.scene.beat + '-' + t;
            if (!seen.has(file)) {
              seen.add(file);
              await save(file);
            }
          }
      }
    }
