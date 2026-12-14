import assert from 'node:assert/strict';
import test from 'node:test';
import { Dialogue } from '../dist/3d/dialogue.js';

const settle = () => new Promise(resolve => setImmediate(resolve));

test('Chinese captions preload and play only the English guide recording', async t => {
  const requested = [];
  t.mock.method(globalThis, 'fetch', async url => {
    requested.push(new URL(url).pathname.split('/').at(-1));
    return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
  });
  const { dialogue, sources, words } = fixture(t);
  dialogue.setLanguage('zh');
  dialogue.play('mourningGuide');
  await settle();
  assert.deepEqual(requested, ['mourning-guide-en.m4a']);
  assert.equal(sources.length, 1);
  assert.match(words.textContent, /[\u4e00-\u9fff]/);
  dialogue.setLanguage('en');
  assert.doesNotMatch(words.textContent, /[\u4e00-\u9fff]/);
  assert.equal(sources.length, 1, 'changing captions does not restart speech');
});

function fixture(t, decode = () => ({ duration: 1.8 })) {
  const speaker = {}, words = {};
  const caption = { hidden: true, querySelector: tag => tag === 'strong' ? speaker : words };
  const sources = [];
  const dialogue = new Dialogue({
    context: { currentTime: 0, decodeAudioData: decode },
    playDialogue(buffer, channel, position, offset) {
      const source = new EventTarget();
      source.offset = offset;
      source.position = position;
      this.dialogueStartedAt = this.context.currentTime + .008;
      source.stop = () => { source.stopped = true; };
      sources.push(source);
      return source;
    },
    stopDialogue(source) { source.stop(); }
  }, caption);
  for (const id of ['lost', 'evacuate', 'calling', 'trapped', 'clerk-return', 'clerk-stay', 'clerk-listen']) {
    dialogue.files.set(id, Promise.resolve(new ArrayBuffer(1)));
  }
  t.after(() => dialogue.stop());
  return { dialogue, caption, words, sources };
}

test('pausing an unfinished recording continues that line before queued dialogue', async t => {
  const { dialogue, caption, words, sources } = fixture(t);
  dialogue.play('lost');
  dialogue.play('evacuate');
  await settle();
  assert.equal(words.textContent, 'I don’t know where I am.');
  dialogue.sound.context.currentTime = .758;
  dialogue.pause();
  assert.equal(caption.hidden, true);
  assert.equal(sources[0].stopped, true);
  sources[0].dispatchEvent(new Event('ended'));
  dialogue.play('lost');
  dialogue.setLanguage('zh');
  dialogue.sound.context.currentTime = 23;
  dialogue.resume();
  await settle();
  assert.equal(words.textContent, '我不知道我在哪儿。');
  assert.equal(sources.length, 2);
  assert.equal(sources[1].offset, .75, 'skip the spoken prefix and exclude the paused time');

  sources[1].dispatchEvent(new Event('ended'));
  dialogue.pause();
  dialogue.resume();
  await settle();
  assert.equal(words.textContent, '快离开这里！');
  assert.equal(sources.length, 3);
  assert.equal(sources[2].offset, 0);
});

test('two pauses retain the second subtitle, recording position and cumulative offset', async t => {
  const { dialogue, caption, words, sources } = fixture(t, () => ({ duration: 4.5 }));
  dialogue.files.set('register', Promise.resolve(new ArrayBuffer(1)));
  const position = { x: 2, z: 7 };
  const clock = dialogue.sound.context;
  dialogue.play('register', { position });
  await settle();
  assert.equal(words.textContent, 'Scan complete.');
  for (const [time, resume, expected] of [[1.708, 31, 1.7], [31.508, 50, 2.2]]) {
    clock.currentTime = time;
    dialogue.pause();
    dialogue.pause();
    assert.equal(caption.hidden, true);
    clock.currentTime = resume;
    dialogue.resume();
    await settle();
    assert.equal(words.textContent, 'Anomaly detected.');
    assert.ok(Math.abs(sources.at(-1).offset - expected) < 1e-8);
    assert.equal(sources.at(-1).position, position);
    assert.equal(dialogue.active.captionTimer, undefined);
  }
  assert.equal(sources.length, 3);
});

test('pause during decode never starts an obsolete source or a stale positional threat', async t => {
  let release;
  const promise = new Promise(resolve => { release = resolve; });
  const { dialogue, sources } = fixture(t, () => promise);
  dialogue.play('calling');
  dialogue.play('clerkDontMove');
  await settle();
  dialogue.pause();
  dialogue.play('mourningGlance', { urgent: true });
  dialogue.resume();
  release({ duration: 2.6 });
  await settle();
  assert.equal(sources.length, 1);
  assert.equal(sources[0].offset, 0);
  assert.equal(dialogue.active.id, 'calling');
  assert.equal(dialogue.queue.length, 0);
});

test('changing chapters prevents pending recordings from starting, and a new shift can replay lines', async t => {
  let finishDecode;
  const decoding = new Promise(resolve => { finishDecode = resolve; });
  const { dialogue, caption, words, sources } = fixture(t, () => decoding);
  dialogue.play('calling');
  dialogue.stop();
  finishDecode({ duration: 2.6 });
  await settle();
  assert.equal(sources.length, 0);
  assert.equal(caption.hidden, true);

  dialogue.play('calling');
  await settle();
  sources[0].dispatchEvent(new Event('ended'));
  dialogue.stop();
  dialogue.play('calling');
  await settle();
  assert.equal(sources.length, 1);
  dialogue.reset();
  dialogue.play('calling');
  await settle();
  assert.equal(words.textContent, 'Sister? Are you there?');
  assert.equal(sources.length, 2);
});

test('the register changes by phase, the boiler knocks at its valve, and endings have distinct recordings', () => {
  const dialogue = new Dialogue({}, { querySelector: () => ({}) });
  const ids = [];
  const effects = [];
  dialogue.play = id => ids.push(id);
  dialogue.sound.cue = (...args) => effects.push(args);
  const valve = { kind: 'A', x: 4, z: 3 };
  const state = { levelIndex: 0, night: false, completed: new Set(), map: { stations: [valve] } };
  const story = station => dialogue.onGameEvent({ type: 'story', station }, state);
  const notice = id => dialogue.onGameEvent({ type: 'notice', id }, state);
  const sound = name => dialogue.onGameEvent({ type: 'sound', name }, state);
  notice('lamp');
  state.completed.add('B');
  notice('lamp');
  story('A');
  notice('locked');
  assert.deepEqual(effects, [['hatch', valve]]);
  state.levelIndex = 1;
  story('A');
  state.night = true;
  story('A');
  story('C');
  state.levelIndex = 2;
  notice('power');
  state.ending = 'normal';
  sound('ending');
  state.ending = 'complete';
  sound('ending');
  assert.deepEqual(ids, ['gap', 'doors', 'register', 'exchange', 'lunch', 'circuit', 'farewell', 'recovered']);
});

test('the two halves of a transmission have localized captions even without audio', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const speaker = {}, words = {};
  const caption = { hidden: true, querySelector: tag => tag === 'strong' ? speaker : words };
  const dialogue = new Dialogue({ context: null }, caption);
  dialogue.files.set('exchange', Promise.resolve(null));
  dialogue.play('exchange');
  assert.match(words.textContent, /number you have dialled/);
  t.mock.timers.tick(3310);
  assert.match(words.textContent, /hang up/);
  dialogue.setLanguage('zh');
  assert.equal(words.textContent, '请挂断，稍后再拨。');
  dialogue.stop();
  t.mock.timers.tick(4000);
  assert.equal(caption.hidden, true);
});

test('clerk movements share one take without consuming the archive recording', async t => {
  const { dialogue, sources } = fixture(t);
  const speak = (id, time) => dialogue.onGameEvent({ type: 'clerk-voice', id, position: { y: time } }, { time });
  speak('clerkWrongWay', 2);
  await settle();
  sources[0].dispatchEvent(new Event('ended'));
  dialogue.stop();
  speak('clerkDontMove', 9);
  await settle();
  assert.equal(sources.length, 1);
  dialogue.play('trapped');
  await settle();
  assert.equal(sources.length, 2);
  assert.equal(dialogue.active.id, 'trapped');
  dialogue.reset();
  speak('clerkDontMove', 1);
  await settle();
  assert.equal(sources.length, 3);
  assert.equal(sources[2].position.y, 1);
});

test('a ceiling cue cannot interrupt a warning or queue a voice at an obsolete position', async t => {
  const { dialogue, sources } = fixture(t);
  dialogue.files.set('mourning-glance-en', Promise.resolve(new ArrayBuffer(1)));
  dialogue.onGameEvent({ type: 'mourning-glance' }, { time: 3 });
  await settle();
  const cue = { type: 'clerk-voice', id: 'clerkAbove', position: { y: 3 } };
  dialogue.onGameEvent(cue, { time: 3.5 });
  await settle();
  assert.equal(dialogue.active.id, 'mourningGlance');
  assert.equal(dialogue.queue.length, 0);
  assert.equal(sources.length, 1);
  assert.ok(!sources[0].stopped);
  dialogue.stop();
  dialogue.onGameEvent(cue, { time: 7 });
  await settle();
  assert.equal(dialogue.active.id, 'clerkAbove');
  assert.equal(sources.at(-1).position.y, 3);
});

test('a climbing voice travels with its speaker and only answers from the same ceiling visit', async t => {
  for (const stay of [true, false]) {
    const { dialogue, sources } = fixture(t);
    const clerk = { key: 'east', x: 4, y: 0, z: 9, climb: { surface: 'wall' } };
    const state = { time: 2, ghosts: [{key: 'west'}, clerk] };
    const speak = id => dialogue.onGameEvent({
      type: 'clerk-voice', id, emitter: clerk.key, position: { x: clerk.x, y: clerk.y, z: clerk.z }
    }, state);
    speak('clerkWrongWay');
    await settle();
    clerk.y = 3.13;
    clerk.climb.surface = 'ceiling';
    state.time += 1.75;
    speak('clerkAbove');
    assert.equal(sources.length, 1);
    assert.equal(sources[0].position.y, 3.13);
    assert.ok(!sources[0].stopped);
    sources[0].dispatchEvent(new Event('ended'));
    if (!stay) clerk.climb = { surface: 'ceiling' }; // A new climb cannot inherit an old line.
    clerk.z += .7;
    dialogue.clearActive();
    await dialogue.next();
    assert.equal(sources.length, stay ? 2 : 1);
    assert.equal(dialogue.active?.id, stay ? 'clerkAbove' : undefined);
    assert.equal(sources.at(-1).position.z, 9.7);
    assert.equal(dialogue.queue.length, 0);
  }
});
