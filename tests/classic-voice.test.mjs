import test from 'node:test';
import assert from 'node:assert/strict';
import { OfflineAudioContext } from 'node-web-audio-api';
import { Sound } from '../dist/audio.js';
import {
  fileForVoice,
  GUIDANCE_LINES,
  MOURNING_LINES,
  SOB_FILES,
  nextSob,
  shapeSob
} from '../dist/3d/mourning-audio.js';

function fixture() {
  const rate = 24000;
  const audio = new OfflineAudioContext(2, rate, rate);
  let time = 0;
  const sound = new Sound();
  sound.ctx = new Proxy(audio, {
    get(target, key) {
      if (key === 'currentTime') return time;
      const item = Reflect.get(target, key, target);
      return typeof item === 'function' ? item.bind(target) : item;
    }
  });
  sound.menu = false;
  sound.master = audio.createGain();
  sound.guidanceMusic = audio.createGain();
  sound.guidanceRoom = audio.createGain();
  let contacts = 0;
  sound.noise = () => contacts++;
  const buffer = audio.createBuffer(1, rate * 3, rate);
  for (const line of [GUIDANCE_LINES.boiler, MOURNING_LINES.guide, MOURNING_LINES.glance]) {
    sound.guidanceAudio.set(fileForVoice(line), buffer);
  }
  return { sound, buffer, at: (t) => (time = t), contacts: () => contacts };
}

test('Classic pauses once across blur and visibility events and resumes only on play', async () => {
  const { sound, at, contacts } = fixture();
  await sound.playGuidance('boiler');
  const previous = sound.officeVoice.source;
  at(1.006);
  sound.setFocus(false);
  sound.pauseOfficeVoice();
  assert.equal(sound.officeVoice, null);
  at(34);
  sound.setFocus(true);
  assert.equal(sound.officeVoice, null);
  await sound.resumeOfficeVoice();
  assert.equal(sound.officeVoice.offset, 1);
  assert.notEqual(previous, sound.officeVoice.source);
  previous.onended();
  assert.ok(sound.officeVoice.source, 'stale cleanup must leave the current speaker alone');
  assert.equal(contacts(), 1);
  sound.pauseOfficeVoice();
  sound.stopOfficeVoice();
  await sound.resumeOfficeVoice();
  assert.equal(sound.officeVoice, null, 'the next section cannot inherit a recording');
});

test('Classic discards a stale gaze warning and ignores late decodes after pausing', async () => {
  const { sound, buffer } = fixture();
  sound.floor = 1;
  await sound.warnMourning('glance');
  sound.pauseOfficeVoice();
  await sound.resumeOfficeVoice();
  assert.equal(sound.officeVoice, null);
  sound.guidanceAudio.clear();
  let finish;
  sound.loadGuidance = () => new Promise((resolve) => (finish = resolve));
  const first = sound.warnMourning('guide');
  assert.equal(sound.isMourningPlaying(), false);
  sound.pauseOfficeVoice();
  finish(buffer);
  await first;
  assert.equal(sound.officeVoice, null);
  sound.guidanceAudio.set(fileForVoice(MOURNING_LINES.guide), buffer);
  await sound.resumeOfficeVoice();
  assert.equal(sound.isMourningPlaying(), true);
  assert.equal(sound.officeVoice.offset, 0);
});

test('the two voices can alternate full and short breaths even when one file arrives late', () => {
  const inputs = new Map();
  assert.equal(nextSob(inputs), undefined);
  const [soft, held] = SOB_FILES;
  inputs.set(soft, 3.232);
  const first = nextSob(inputs, null, () => 0);
  const second = nextSob(inputs, first, () => 0);
  assert.notEqual(first.offset, second.offset);
  inputs.set(held, 2.304);
  let last = second;
  const uses = new Set();
  for (let i = 0; i < 18; i++) {
    const take = nextSob(inputs, last, () => (i % 3) / 3);
    assert.notEqual(take.file, last.file);
    assert.ok(take.offset + take.length <= inputs.get(take.file));
    assert.ok(take.length / 0.94 < 2.7, 'the cry ends before another can begin');
    uses.add(take);
    last = take;
  }
  assert.equal(uses.size, 5);
});

test('the breath envelope opens and closes smoothly at the chosen playback speed', async () => {
  const rate = 24000;
  const out = new OfflineAudioContext(1, rate * 2, rate);
  const gain = out.createGain();
  const tone = out.createConstantSource();
  tone.connect(gain).connect(out.destination);
  const length = 0.82 / 0.94;
  shapeSob(gain.gain, 0, 0.8, length);
  tone.start(0);
  const samples = (await out.startRendering()).getChannelData(0);
  assert.ok(Math.abs(samples[0]) < 0.001);
  assert.ok(samples[700] > 0.79);
  assert.ok(Math.abs(samples[Math.ceil(length * rate)]) < 0.002);
  assert.ok(samples.slice(Math.ceil(length * rate) + 4).every((x) => x === 0));
});

test('Classic retains cry playback when only the second file is decoded', () => {
  const { sound, buffer } = fixture();
  sound.sfx = sound.ctx.createGain();
  assert.equal(sound.playSob(0, false), false);
  sound.sobs.set(SOB_FILES[1], buffer);
  assert.ok(sound.playSob(0, false));
  assert.equal(sound.lastSob.file, SOB_FILES[1]);
  const first = sound.lastSob;
  sound.stopSobs();
  assert.ok(sound.playSob(0.1, true));
  assert.notEqual(sound.lastSob, first);
  sound.stopSobs();
  assert.equal(sound.sobVoices.size, 0);
});

test('Classic voice captions change on the edited pause and survive a pause or language change', async () => {
  const { sound, at } = fixture();
  sound.floor = 1;
  await sound.warnMourning('guide');
  at(.65);
  assert.equal(sound.voiceCaption('en'), MOURNING_LINES.guide.words[0]);
  sound.pauseOfficeVoice();
  at(4.5);
  assert.equal(sound.voiceCaption('zh'), '');
  await sound.resumeOfficeVoice();
  at(6.02);
  assert.equal(sound.voiceCaption('zh'), MOURNING_LINES.guide.words[1]);
  at(6.27);
  assert.equal(sound.voiceCaption('zh'), MOURNING_LINES.guide.next.words[1]);
  sound.stopOfficeVoice();
  assert.equal(sound.voiceCaption('en'), '');
});

test('a late intercom decode cannot interrupt the next chase sound', async () => {
  const { sound, buffer } = fixture();
  let provide;
  sound.loadGuidance = () => new Promise(done => { provide = done; });
  sound.setChase({ elapsed: 2.55 });
  sound.setChase({ elapsed: 2.84 });
  provide(buffer);
  await Promise.resolve();
  assert.equal(sound.officeVoice, null);
  assert.ok(!sound.audit.includes('voice-relay-run'));
});
