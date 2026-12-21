import test from 'node:test';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { Art } from '../dist/art.js';
import { freshSave } from '../dist/save.js';
import { Simulation } from '../dist/simulation.js';
import { beginScene, updateScene } from '../dist/cinema.js';
import { drawStoryScene } from '../dist/cinematic-art.js';
import { CELLS } from '../dist/classic-sprites.js';
import { warmRotor } from '../dist/classic-facilities.js';

const sheet = await loadImage(await readFile(new URL('../dist/classic-castings.png', import.meta.url)));
function studio() {
  const art = new Art(createCanvas(480, 270));
  const s = new Simulation(freshSave());
  art.sheet = sheet;
  s.mode = 'playing';
  return { art, s };
}
const pixels = (a) => a.c.getImageData(0, 0, 480, 270).data;
const countDifferences = (a, b) => a.reduce((n, v, i) => n + (b[i] !== v), 0);
test('all Cycles plates have integer, nonempty crops inside the shipped atlas', () => {
  const c = createCanvas(sheet.width, sheet.height).getContext('2d');
  c.drawImage(sheet, 0, 0);
  assert.equal(sheet.width, 960);
  for (const [name, [x, y, w, h]] of Object.entries(CELLS)) {
    assert.ok([x, y, w, h].every(Number.isInteger));
    assert.ok(x >= 0 && x + w <= sheet.width && y >= 0 && y + h <= sheet.height, name);
    const data = c.getImageData(x, y, w, h).data;
    assert.ok(
      data.some((v, i) => i % 4 === 3 && v === 255),
      name
    );
  }
});
test('each job has a timed action, a synchronized physical cue and a safe sheet-less path', () => {
  const { s, art } = studio(),
    jobs = new Set(),
    sound = [];
  const old = s.emit.bind(s);
  s.emit = (type, detail) => {
    if (type === 'sound') sound.push(detail.name);
    old(type, detail);
  };
  for (let i = 0; i < 18; i++) {
    s.loadSector(Math.floor(i / 6), i % 6);
    const id = s.station.scene;
    jobs.add(id);
    const before = sound.length;
    beginScene(s, id);
    art.sheet = null;
    assert.equal(drawStoryScene(art, s), false);
    art.sheet = sheet;
    const take = (t) => {
      for (let n = 0; s.scene?.time < t && n < 600; n++) updateScene(s, {}, 1 / 120);
      assert.ok(drawStoryScene(art, s), id);
      return pixels(art);
    };
    const start = take(0.16),
      later = take(2.21);
    assert.ok(countDifferences(start, later) > 30, id);
    assert.ok(sound.length > before, 'missing cue at ' + id);
    for (let n = 0; n < 440 && s.scene; n++) updateScene(s, {}, 1 / 30);
    assert.equal(s.scene, null, id);
    assert.equal(s.player.lifeState, 'alive');
  }
  assert.equal(jobs.size, 18);
  assert.equal(sound.filter((q) => q === 'phone-scene').length, 1);
});

test('a missing deck casts no contact shadow in any room, even midway through a switch', () => {
  const { s, art } = studio();
  s.reducedEffects = true;
  let checked = 0;
  for (let i = 0; i < 18; i++) {
    s.loadSector(Math.floor(i / 6), i % 6);
    const all = s.platforms;
    for (const night of [false, true]) {
      const inactive = night ? 'day' : 'night',
        deck = all.find((q) => q.phase === inactive);
      if (!deck) continue;
      s.camera = deck.x - 144;
      s.cameraY = deck.y - 160;
      s.night = night;
      s.phaseMix = 0.5;
      s.platforms = all;
      art.render(s, 0);
      const visible = pixels(art);
      s.platforms = all.filter((q) => q.phase !== inactive);
      art.render(s, 0);
      assert.equal(countDifferences(visible, pixels(art)), 0, s.room + ' ' + inactive);
      checked++;
    }
  }
  assert.ok(checked >= 18);
});
test('rotors coast for the same distance at 30 and 120 Hz and freeze on pause', () => {
  function simulate(hz) {
    const a = {};
    warmRotor(a, 0, false, false);
    for (let n = 0; n < hz; n++) warmRotor(a, 1 / hz, false, true);
    const frozen = { ...a };
    warmRotor(a, 0.04, true, false);
    assert.deepEqual(a, frozen);
    assert.ok(a.rotorSpeed > 0.165 && a.rotorSpeed < 1);
    return a.rotor;
  }
  assert.ok(Math.abs(simulate(30) - simulate(120)) < 1e-7);
});
test('the two Classic endings stage different exits and return control only after the last beat', () => {
  const { s, art } = studio();
  const frames = [];
  for (const [id, beats] of [
    ['ending-normal', 5],
    ['ending-complete', 6]
  ]) {
    s.loadSector(2, 5);
    beginScene(s, id, 'ending');
    let elapsed = 0;
    for (let n = 0; n < beats; n++) {
      assert.equal(s.scene.beat, n);
      assert.equal(s.player.lifeState, 'cinematic');
      while (s.scene?.beat === n && elapsed < beats * 4.2 + 1) {
        updateScene(s, {}, 1 / 60);
        elapsed += 1 / 60;
        if (s.scene?.beat === 1 && s.scene.time >= 2 && s.scene.time < 2 + 1 / 60) {
          assert.ok(drawStoryScene(art, s));
          frames.push(pixels(art));
        }
      }
    }
    assert.equal(s.scene, null);
    assert.ok(Math.abs(elapsed - beats * 4.2) < 0.08);
  }
  assert.equal(frames.length, 2);
  assert.ok(countDifferences(...frames) > 300);
});
