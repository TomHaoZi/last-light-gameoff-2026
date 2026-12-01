import assert from 'node:assert/strict';
import test from 'node:test';
import { storyRecordsFor, storyEndingCopy, STORY_TRANSITIONS } from '../dist/3d/story-records.js';
import { Simulation3D } from '../dist/3d/simulation.js';
import { LEVELS, decodeLevel } from '../dist/3d/levels.js';

const ids = progress => storyRecordsFor(progress).map(record => record.id);
const work = { 0: ['A', 'B', 'C'], 1: ['A', 'B', 'C'], 2: ['A', 'B', 'C'] };

test('the written story follows the discovered timeline without revealing later rooms at clock-in', () => {
  assert.deepEqual(ids({}), []);
  assert.deepEqual(ids({ chapter: 0, work: { 0: ['A'] } }), []);
  assert.deepEqual(ids({ chapter: 0, evidence: ['0/1'] }), ['the-stopped-minute']);
  assert.deepEqual(ids({ chapter: 0, work: { 0: ['C'] } }), ['the-stopped-minute']);
  const office = { chapter: 1, work: { 0: work[0] }, evidence: ['1/1'] };
  assert.deepEqual(ids(office), ['the-stopped-minute', 'the-sisters-on-duty']);
  office.evidence.push('1/2');
  assert.deepEqual(ids(office), ['the-stopped-minute', 'the-missing-return', 'the-sisters-on-duty']);
});

test('existing archive, chase and roof saves reconstruct the chain without extra persisted flags', () => {
  const archive = { schema: 1, chapter: 1, work, evidence: [], crimson: true, crimsonWork: ['A'] };
  const red = new Simulation3D({ progress: archive });
  const before = JSON.stringify(red.progress);
  assert.deepEqual(ids(red.progress), ['the-stopped-minute', 'the-missing-return', 'the-sisters-on-duty']);
  assert.equal(JSON.stringify(red.progress), before, 'reading the journal never mutates a save');
  const chase = new Simulation3D({ progress: { ...archive, crimson: false, backrooms: true, crimsonWork: ['A', 'B'] } });
  assert.deepEqual(ids(chase.progress), ['the-stopped-minute', 'the-missing-return', 'the-sisters-on-duty', 'the-transfer-route']);
  const olderRoof = new Simulation3D({ progress: { schema: 1, chapter: 2, work, evidence: [] } });
  assert.equal(ids(olderRoof.progress).length, 5, 'old roof saves catch up even without newer archive flags');
  assert.equal(olderRoof.progress.evidence.length, 0, 'written context never awards optional evidence');
});

test('all five records remain bilingual, ordered, reusable and separate from the six evidence requirements', () => {
  const progress = { chapter: 2, work, evidence: [] };
  const english = storyRecordsFor(progress, 'en'), chinese = storyRecordsFor(progress, 'zh');
  assert.deepEqual(english.map(record => record.id), chinese.map(record => record.id));
  assert.equal(new Set(english.map(record => record.id)).size, 5);
  for (const [index, record] of english.entries()) {
    assert.ok(record.title && record.body);
    assert.match(chinese[index].title + chinese[index].body, /[\u4e00-\u9fff]/);
    assert.notEqual(record.body, chinese[index].body);
  }
  english[0].body = 'caller edit';
  assert.notEqual(storyRecordsFor(progress)[0].body, 'caller edit');
  assert.equal(LEVELS.reduce((sum, level) => sum + decodeLevel(level).clues.length, 0), 6);
  for (const pair of Object.values(STORY_TRANSITIONS)) assert.ok(pair.length === 2 && pair.every(Boolean));
});

test('complete journal context alone cannot earn the complete ending; evidence and independent power still matter', () => {
  const evidence = LEVELS.flatMap((level, index) => decodeLevel(level).clues.map(clue => index + '/' + clue.key));
  const save = { schema: 1, chapter: 2, work, evidence, powered: true, finished: true };
  for (const [patch, expected] of [[{ evidence: [] }, 'normal'], [{ powered: false }, 'normal'], [{}, 'complete']]) {
    const run = new Simulation3D({ progress: { ...save, ...patch } });
    assert.equal(storyRecordsFor(run.progress).length, 5);
    assert.equal(run.ending, expected);
    const copy = storyEndingCopy(run.ending);
    assert.match(copy, expected === 'complete' ? /EVERYONE HAS LEFT/ : /One high window stays lit/);
    assert.match(storyEndingCopy(run.ending, 'zh'), expected === 'complete' ? /所有人，已离开/ : /一扇窗亮着/);
  }
});
