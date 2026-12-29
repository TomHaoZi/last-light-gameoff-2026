import test from 'node:test';
import assert from 'node:assert/strict';
import { PRACTICE_CHAPTERS, practiceRun } from '../dist/3d/chapter-practice.js';
import { Simulation3D } from '../dist/3d/simulation.js';

const settings = { quality: 'medium', autoResolution: true, reduceMotion: true, difficulty: 'hard' };

test('all six stages are available without a campaign save', () => {
  for (const [id, chapter, annex] of [['boiler',0,false],['office',1,false],['crimson',1,false],['annex',1,true],['roof',2,false],['duct',2,false]]) {
    const state = practiceRun(id, settings);
    assert.equal(state.levelIndex, chapter);
    assert.equal(Boolean(state.chase), annex);
    assert.equal(Boolean(state.level.crimson), id === 'crimson');
    assert.equal(Boolean(state.roofCombat), id === 'roof');
    assert.equal(Boolean(state.duct), id === 'duct');
    assert.equal(state.checkpoint, state.map.spawn);
    assert.equal(state.completed.size, annex ? 3 : 0); // Annex starts after the office handover.
    assert.deepEqual(state.progress.evidence, []);
    assert.equal(state.progress.powered, false);
    assert.equal(state.mode, 'menu');
    for (const [key, value] of Object.entries(settings)) assert.equal(state[key], value);
  }
  assert.equal(PRACTICE_CHAPTERS.length, 6);
  assert.equal(practiceRun('unknown', settings), null);
});

test('changing a chapter run cannot mutate campaign state or a second practice run', () => {
  const campaign = new Simulation3D();
  const snapshot = campaign.saveData();
  const run = practiceRun('roof', campaign);
  run.progress.evidence.push('2/1');
  run.progress.powered = true;
  run.reset();
  assert.deepEqual(campaign.saveData(), snapshot);
  assert.deepEqual(practiceRun('roof', campaign).progress.evidence, []);
});
