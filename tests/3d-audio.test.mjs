import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { readFile, readdir } from 'node:fs/promises';
import test from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import { HorrorAudio } from '../dist/3d/audio.js';
import { LIFT_RIDE_CUES, LIFT_WALK_STEPS, liftRidePose } from '../dist/3d/lift-ride.js';

// Deterministic control clock: schedule the real graph before native rendering.
// suspend() registration itself is asynchronous in the Node WebAudio backend.
function offlineTimeline(context) {
  let clock = 0;
  const graph = new Proxy(context, { get(target, key) {
    if (key === 'currentTime') return clock;
    const value = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  }});
  return { graph, render(events) {
    events.forEach(([at, action], index) => { clock = at; action(index); });
    return context.startRendering();
  }};
}

// Run both time-sensitive graphs once in Chromium. Its suspend() observes the
// actual AudioParam timeline; pre-scheduling through a synthetic clock cannot.
let browserMetrics;
function browserAudioMetrics() {
  browserMetrics ??= promisify(execFile)(process.execPath, [
    fileURLToPath(new URL('../scripts/browser-audio-regression.mjs', import.meta.url))
  ], { timeout: 90000, maxBuffer: 1024 * 1024 }).then(({ stdout }) => JSON.parse(stdout));
  return browserMetrics;
}

test('physical lift cues render finite, bounded audio from the shared ride clock', async () => {
  const rate = 24_000;
  const context = new OfflineAudioContext(2, 6 * rate, rate);
  const timeline = offlineTimeline(context);
  const audio = new HorrorAudio();
  audio.initialize(timeline.graph);
  const scheduled = new Set();
  const beats = [...LIFT_RIDE_CUES, ...LIFT_WALK_STEPS.map(step => ({ ...step, name: 'step' }))];
  const events = Array.from({ length: 101 }, (_, index) => {
    const elapsed = index * .05;
    return [elapsed, () => {
      const pose = liftRidePose({ elapsed, direction: 'up', stops: ['B2', 'F4'] }, true);
      audio.update({ hp: 1, level: 1, lift: elapsed < 3.85 ? { elapsed, phase: pose.phase, moved: pose.moving } : null });
      for (const beat of beats) {
        if (elapsed < beat.at || scheduled.has(beat)) continue;
        scheduled.add(beat);
        audio.cue(beat.name, { surface: beat.surface });
      }
    }];
  });
  const buffer = await timeline.render(events);
  let peak = 0, energy = 0;
  for (let channel = 0; channel < 2; channel++) {
    for (const sample of buffer.getChannelData(channel)) {
      assert.ok(Number.isFinite(sample));
      peak = Math.max(peak, Math.abs(sample));
      energy += sample * sample;
    }
  }
  assert.equal(scheduled.size, beats.length);
  assert.ok(peak > .02 && peak < .98, `Lift mix peak ${peak}`);
  assert.ok(energy > .1, 'Lift and low-health cues produced no signal');
});

test('blood-night ambience uses a gated bus that closes in day and inside the cab', async () => {
  const context = new OfflineAudioContext(2, 24_000, 24_000);
  const timeline = offlineTimeline(context);
  const audio = new HorrorAudio();
  audio.initialize(timeline.graph);
  const targets = [], ambience = [];
  const ramp = audio.bloodBus.gain.linearRampToValueAtTime.bind(audio.bloodBus.gain);
  audio.bloodBus.gain.linearRampToValueAtTime = (value, at) => { targets.push(value); return ramp(value, at); };
  audio.noise = (...args) => { if (args[5] === audio.bloodBus) ambience.push(args); };
  audio.tone = (...args) => { if (args[5] === audio.bloodBus) ambience.push(args); };
  audio.nextBloodGust = 0;
  await timeline.render([
    [.10, () => audio.update({ bloodMoon: true, night: true, level: 2 })],
    [.30, () => audio.update({ bloodMoon: false, night: false, level: 2 })],
    [.50, () => audio.update({ bloodMoon: true, night: true, level: 2, lift: { phase: 'close', moved: false, elapsed: 1.2 } })],
  ]);
  assert.deepEqual(targets, [1, 0, 0]);
  assert.equal(ambience.length, 4, 'Gust and both delayed sirens share the phase gate');
});

test('quiet, walking and running steps have distinct recorded weight without a new sound source', () => {
  const sound = new HorrorAudio();
  sound.initialize(new OfflineAudioContext(2, 24_000, 24_000));
  sound.recordings.set('step-stone', {});
  sound.random = () => .5;
  const steps = [];
  sound.playRecording = (name, at, bus, gain, speed) => {
    steps.push({ name, gain, speed, bus });
    return true;
  };
  for (const pace of ['quiet', 'walk', 'run']) {
    sound.lastCues.clear();
    sound.cue('step', { surface: 'concrete', pace });
  }
  assert.equal(steps.length, 3);
  assert.ok(steps.every(step => step.name === 'step-stone' && step.bus === sound.closeBus));
  assert.ok(steps[0].gain < steps[1].gain && steps[1].gain < steps[2].gain);
  assert.ok(steps[0].speed < steps[1].speed && steps[1].speed < steps[2].speed);
});

test('an injury sounds like one short body impact without a persistent tinnitus cue', async () => {
  const rate = 24_000;
  const context = new OfflineAudioContext(2, 2 * rate, rate);
  const timeline = offlineTimeline(context);
  const sound = new HorrorAudio();
  sound.initialize(timeline.graph);
  const calls = [];
  const originalTone = sound.tone.bind(sound);
  sound.tone = (...args) => { calls.push(args); return originalTone(...args); };
  const buffer = await timeline.render([
    [.10, () => { sound.cue('hit'); sound.update({ hp: 2, paused: false }); }],
    [1.20, () => sound.update({ hp: 2, paused: false })],
  ]);
  const samples = buffer.getChannelData(0);
  assert.ok(samples.every(Number.isFinite));
  const peak = Math.max(...samples.subarray(2_500, 9_000).map(Math.abs));
  assert.ok(peak > .01 && peak < .98, `impact peak ${peak}`);
  assert.ok(calls.some(([at, hz]) => at < .2 && hz < 150), 'the immediate thump is missing');
  assert.ok(calls.every(([, hz]) => hz < 4000), 'injury audio introduced a high ringing tone');
});

test('audio directions follow the rotating listener and distant sounds decay', () => {
  const sound = new HorrorAudio();
  sound.update({ x: 1, z: 7, yaw: Math.PI / 2 });
  assert.ok(sound.spatial({ x: 1, z: 11 }).pan > 0.8);
  assert.ok(sound.spatial({ x: 1, z: 3 }).pan < -0.8);
  assert.ok(sound.spatial({ x: 1, z: 9 }).amplitude > sound.spatial({ x: 1, z: 12 }).amplitude);
  sound.update({ x: 0, z: 0, yaw: 0 });
  assert.equal(sound.spatial({ x: 0, z: -1 }).pan, 0);
  assert.ok(sound.spatial({ x: 3, z: -1 }).pan > 0.6);
});

test('a three-room cue timeline with threats and overlapping effects produces bounded stereo PCM', async () => {
  const rate = 48_000;
  const seconds = 11;
  const context = new OfflineAudioContext(2, seconds * rate, rate);
  let clock = 0;
  const clocked = new Proxy(context, { get(target, key) {
    if (key === 'currentTime') return clock;
    const value = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  }});
  const sound = new HorrorAudio();
  sound.initialize(clocked);
  // Count scheduled sources only while they are live on the fixture's clock.
  // The real onended callbacks cannot run until the renderer processes audio.
  const voices = [];
  const trackVoice = sound.trackVoice.bind(sound);
  sound.trackVoice = (source, effects) => {
    trackVoice(source, effects);
    const voice = { end: Infinity };
    voices.push(voice);
    if (source.buffer) {
      const start = source.start.bind(source);
      source.start = (at, offset = 0, duration = source.buffer.duration - offset) => {
        voice.end = at + duration / source.playbackRate.value;
        start(at, offset, duration);
      };
    }
    const stop = source.stop.bind(source);
    source.stop = at => {
      voice.end = Math.min(voice.end, at);
      stop(at);
    };
  };
  const cues = new Map([
    [2, 'step'], [6, 'interact'], [11, 'pickup'], [22, 'door'], [35, 'shift'],
    [42, 'warning'], [43, 'howl'], [45, 'blocked'], [49, 'jump'], [52, 'land'], [59, 'hit'],
    [63, 'snarl'],
    [66, 'death'], [79, 'revive'], [89, 'ending'],
  ]);

  function scene(frame) {
    const level = frame < 35 ? 0 : frame < 70 ? 1 : 2;
    const night = frame >= 35;
    const tension = frame >= 43 && frame < 69 ? 0.86 : 0;
    const ghosts = frame >= 35 && frame < 71 ? [{ x: frame / 7 - 8, z: -3 }] : [];
    sound.update({ x: 0, z: 0, yaw: 0, level, night, tension, ghosts });
    const cue = cues.get(frame);
    if (cue === 'step') sound.cue(cue, { surface: 'metal' });
    else if (cue === 'door' || cue === 'warning') sound.cue(cue, { x: 4, z: -1 });
    else if (cue === 'howl') sound.cue(cue, { x: 12, z: 2 });
    else if (cue === 'snarl' || cue === 'death') sound.cue(cue, { x: -.44, z: -.43 });
    else if (cue) sound.cue(cue);
  }

  // Keep the original suspension grid and quantum rounding, without asking
  // the native renderer to register 100 suspension jobs before its own start.
  const quantum = 128;
  for (let frame = 0; frame < 100; frame++) {
    clock = Math.ceil((.085 + frame * .105) * rate / quantum) * quantum / rate;
    sound.liveVoices = voices.filter(voice => voice.end > clock).length;
    scene(frame);
  }
  assert.equal(sound.level, 2);
  assert.ok(sound.night);
  assert.ok(sound.lastCues.get('ending') > 9, 'the route stopped before the final cue');
  sound.liveVoices = voices.length;
  const buffer = await context.startRendering();
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);
  let peak = 0;
  let stereoDifference = 0;
  for (let index = 0; index < left.length; index++) {
    if (!Number.isFinite(left[index]) || !Number.isFinite(right[index])) {
      assert.fail(`Non-finite stereo sample at frame ${index}`);
    }
    stereoDifference += Math.abs(left[index] - right[index]);
    peak = Math.max(peak, Math.abs(left[index]), Math.abs(right[index]));
  }
  assert.ok(peak > 0.05 && peak < 0.98, `Unexpected stereo peak ${peak}`);
  assert.ok(stereoDifference / left.length > 0.003, 'Positional mix rendered effectively mono');
});

test('a live howl follows the listener and stays silent after the ghost changes phase', async () => {
  const { howl } = await browserAudioMetrics();
  assert.equal(howl.cooldownEmitters, 1, 'a second call inside cooldown spawned another howl');
  assert.ok(howl.rightBefore > .00005, 'distant vocal is inaudible');
  assert.ok(howl.rightBefore > 3 * howl.leftBefore, 'source did not start to the right');
  assert.ok(howl.leftAfter > 3 * howl.rightAfter, 'source did not move left on listener rotation');
  assert.ok(howl.inactive < howl.leftAfter / 250, 'inactive ghost continues calling');
  assert.ok(howl.reactivated < howl.leftAfter / 250, 'an interrupted call resumed after a second shift');
});

test('packaged recordings decode and play in place of procedural effects on the game graph', async () => {
  const rate = 32_000;
  const context = new OfflineAudioContext(2, 10 * rate, rate);
  const timeline = offlineTimeline(context);
  const sound = new HorrorAudio();
  sound.initialize(timeline.graph);
  const folder = new URL('../dist/3d/audio/', import.meta.url);
  const clips = (await readdir(folder)).filter(name => name.endsWith('.m4a'));
  const essential = [
    'creature-alert', 'creature-exhale', 'creature-grab', 'creature-growl', 'creature-howl',
    'door-steel', 'room-boiler', 'room-office', 'room-roof', 'step-carpet', 'step-grate',
    'step-stone', 'mourning-sob-soft', 'mourning-sob-held',
    'eli-catch', 'eli-breath', 'eli-recover', 'archive-mechanism', 'boiler-release',
    'office-ballast', 'roof-rain'
  ];
  for (const name of essential) assert.ok(clips.includes(name + '.m4a'), name + ' is missing');
  for (const clip of clips) {
    const bytes = await readFile(new URL(clip, folder));
    const buffer = await context.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
    // The attack gasp is an intentionally short, dry intake.
    assert.ok(buffer.duration > (clip === 'eli-catch.m4a' ? .45 : .7), clip);
    sound.recordings.set(clip.replace('.m4a', ''), buffer);
  }
  ['room-boiler', 'room-office', 'room-roof'].forEach((file, level) => {
    sound.attachRoomRecording(level, sound.recordings.get(file));
    const source = sound.roomRecordings.get(level).source;
    assert.ok(source.loop && source.loopEnd - source.loopStart > 12);
  });

  const ghost = { x: 10, z: -2, key: 'test', active: true, alert: 0 };
  const scene = [
    [.12, () => sound.cue('howl', ghost)],
    [1.38, () => { ghost.x = 4; ghost.alert = .62; sound.cue('warning', ghost); }],
    [2.05, () => sound.cue('step', { surface: 'grate' })],
    [2.55, () => sound.cue('door', { x: 1, z: -3 })],
    [3.11, () => sound.cue('snarl', ghost)],
    [4.19, () => { ghost.x = -.5; sound.cue('death', ghost); }],
    [5.77, () => sound.update({ level: 1 })],
    [7.53, () => sound.update({ level: 2, night: true })],
  ];
  const rendered = await timeline.render(scene.map(([time, action], index) => [time, () => {
    if (index < 6) sound.update({ ghosts: [ghost], level: 0, night: true });
    action();
  }]));
  assert.equal(sound.vocalBuffers.size, 0, 'recorded monster cues fell through to synthesis');
  let peak = 0;
  for (let channel = 0; channel < 2; channel++) {
    for (const sample of rendered.getChannelData(channel)) {
      assert.ok(Number.isFinite(sample));
      peak = Math.max(peak, Math.abs(sample));
    }
  }
  assert.ok(peak > .12 && peak < .96, `recorded mix peak ${peak} is outside its usable range`);
});

test('room audio ducks under speech and recovers when the line is interrupted', async () => {
  const { room } = await browserAudioMetrics();
  assert.ok(room.started, 'the dialogue source should start');
  assert.ok(room.before > .02, 'the recorded room should be audible');
  assert.ok(room.during < room.before * .5, 'room bed still masks the dialogue');
  assert.ok(room.after > room.before * .9, 'room bed remained ducked after interruption');
});

test('a short voice transient has no repeated tap in any channel', async () => {
  for (const channel of ['stairwell', 'archive', 'intercom', 'gramophone', 'warning']) {
    const rate = 48_000;
    const context = new OfflineAudioContext(2, rate / 4, rate);
    const sound = new HorrorAudio();
    sound.initialize(context);
    sound.roomBus.disconnect();
    sound.wet.disconnect();
    const voice = context.createBuffer(1, rate / 20, rate);
    for (let i = 0; i < 140; i++) {
      voice.getChannelData(0)[i] = Math.sin(Math.PI * i / 140) * Math.sin(i * .31) * .40;
    }
    // Remove the contact and needle sounds to isolate the dry voice.
    sound.noise = () => {};
    sound.tone = () => {};
    sound.playDialogue(voice, channel);
    const rendered = await context.startRendering();
    const left = rendered.getChannelData(0);
    let peak = 0;
    let index = 0;
    for (let i = 0; i < left.length; i++) {
      if (Math.abs(left[i]) <= peak) continue;
      peak = Math.abs(left[i]);
      index = i;
    }
    const tail = left.subarray(index + rate * .015, index + rate * .120)
      .reduce((max, value) => Math.max(max, Math.abs(value)), 0);
    assert.ok(peak > .055, channel + ' voice did not play');
    assert.ok(tail < peak * .005, channel + ' emitted a repeat tap');
  }
});

test('resuming a voice skips its first syllable, the needle and the intercom contact', async () => {
  const rate = 24000;
  for (const channel of ['intercom', 'gramophone']) {
    const context = new OfflineAudioContext(2, rate / 2, rate);
    const sound = new HorrorAudio();
    sound.initialize(context);
    sound.roomBus.disconnect();
    sound.wet.disconnect();
    const buffer = context.createBuffer(1, rate / 2, rate);
    const wave = buffer.getChannelData(0);
    for (let i = 0; i < rate / 25; i++) {
      wave[i] = .4 * Math.sin(.17 * i);
      wave[i + rate * .3] = .4 * Math.sin(.31 * i);
    }
    sound.noise = sound.tone = () => assert.fail('contact cue repeated on resume');
    assert.equal(sound.playDialogue(buffer, channel, null, .5), null);
    assert.ok(sound.playDialogue(buffer, channel, null, .2));
    const samples = (await context.startRendering()).getChannelData(0);
    const peak = (from, to) => samples.subarray(rate * from, rate * to)
      .reduce((m, x) => Math.max(m, Math.abs(x)), 0);
    assert.ok(peak(0, .08) < .001, 'heard the original prefix again');
    assert.ok(peak(.10, .17) > .05, 'missing the remaining syllable');
    assert.ok(peak(.26, .49) < .001, 'audio restarted later in the line');
  }
});

test('the same human sob localizes to opposite ears when the listener turns', async () => {
  const rate = 24_000;
  const context = new OfflineAudioContext(2, 7 * rate, rate);
  let clock = 0;
  const clocked = new Proxy(context, { get(target, key) {
    if (key === 'currentTime') return clock;
    const value = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  }});
  const audio = new HorrorAudio();
  audio.initialize(clocked);
  audio.roomBus.disconnect();
  audio.wet.disconnect();
  audio.scoreBus.gain.value = 0;
  const path = new URL('../dist/3d/audio/mourning-sob-held.m4a', import.meta.url);
  const raw = await readFile(path);
  const sample = await context.decodeAudioData(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength));
  audio.recordings.set('mourning-sob-soft', sample);
  audio.recordings.set('mourning-sob-held', sample);
  const mourner = { x: 3, z: -1, active: true, kind: 'mourning' };
  // Schedule both real cues before offline rendering. Native suspend() registers
  // asynchronously and can lose its second deadline while rendering races ahead.
  for (const [seconds, yaw] of [[.15, 0], [3.22, Math.PI]]) {
    clock = seconds;
    audio.player.yaw = yaw;
    audio.cue('mourning-cry', mourner);
  }
  const rendered = await context.startRendering();
  const power = (channel, start) => rendered.getChannelData(channel)
    .subarray(Math.round(start * rate), Math.round((start + 1.3) * rate))
    .reduce((sum, sample) => sum + sample ** 2, 0);
  assert.ok(power(1, .20) > power(0, .20) * 3, 'first sob did not favor the right ear');
  assert.ok(power(0, 3.27) > power(1, 3.27) * 3, 'the turn did not move the sob to the left ear');
});
