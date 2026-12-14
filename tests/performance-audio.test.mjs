import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import { Performances, STRIPS, leader } from '../dist/3d/performances.js';
import { FOLEY, ORCHESTRA } from '../dist/3d/strip-index.js';
import { articulation, speechMarks } from '../dist/3d/last-minute.js';

async function recordings(c) {
  const files = new Map();
  for (const name of STRIPS) {
    const bytes = await readFile(new URL('../dist/3d/audio/' + name + '.m4a', import.meta.url));
    files.set(name, await c.decodeAudioData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length)));
  }
  return files;
}

test('every in-point lands on its own audible performance with intact guards after AAC decoding', async () => {
  for (const hz of [44100, 48000]) {
    const c = new OfflineAudioContext(2, hz, hz);
    const files = await recordings(c);
    for (const [name, table] of [[STRIPS[0], FOLEY], [STRIPS[1], ORCHESTRA]]) {
      const buffer = files.get(name);
      const samples = buffer.getChannelData(0);
      const [total, rate] = table.total;
      const priming = leader(buffer, rate);
      assert.ok(buffer.duration - priming >= total / rate - .003);
      let end = 0;
      for (const [cut, [start, size]] of Object.entries(table)) {
        if (cut === 'total') continue;
        assert.ok((start - end) / rate > .055, cut);
        const seek = s => Math.round((s / rate + priming) * hz);
        const a = seek(start);
        const b = seek(start + size);
        let quiet = 0, power = 0;
        for (let i = a - Math.round(.042 * hz); i < a - .016 * hz; i++)
          quiet = Math.max(quiet, Math.abs(samples[i]));
        for (let i = a; i < b; i++) power += samples[i] ** 2;
        assert.ok(quiet < .004, cut + ' guard ' + quiet);
        assert.ok(Math.sqrt(power / (b - a)) > .017, cut + ' missing');
        end = start + size;
      }
    }
  }
});

test('strip playback respects pitch, release and stereo placement without reading the next cut', async () => {
  const hz = 24000;
  const c = new OfflineAudioContext(2, hz * 3, hz);
  const sounds = new Performances(c, await recordings(c));
  const start = .07, rate = 1.37;
  const duration = FOLEY.bolt3[1] / FOLEY.total[1] / rate;
  sounds.play('bolt3', start, c.destination, .36, { rate, pan: -.72 });
  sounds.instrument('felt', 62, 1.5, .49, .065, c.destination);
  const rendered = await c.startRendering();
  function power(t, to, channel = 0) {
    const data = rendered.getChannelData(channel);
    let result = 0;
    for (let i = Math.floor(t * hz); i < Math.ceil(to * hz); i++) result += data[i] ** 2;
    return result;
  }
  assert.equal(power(0, .059), 0);
  assert.ok(power(.08, .65) > power(.08, .65, 1) * 5 && power(.08, .65, 1) > .005);
  assert.equal(power(start + duration + .006, 1.49), 0);
  assert.ok(power(1.5, 1.98) > .01);
  assert.equal(power(2, 3), 0);
});

test('every repeated gesture alternates takes and an absent strip is silent', () => {
  const s = new Performances(null, new Map());
  for (const group of ['keys','bolt','boot','wet','weep','coat','sleeve','rasp','plate','strap','pawl']) {
    let last;
    for (let i = 0; i < 32; i++) {
      const next = s.take(group);
      assert.ok(FOLEY[next]);
      assert.notEqual(next, last);
      last = next;
    }
  }
  assert.equal(s.instrument('felt', 60, 0, 1, .2, {}), undefined);
  assert.equal(s.cryAt(0, {}), undefined);
  assert.equal(s.active, 0);
});

test('Gary closes his mouth for the stop, opens on the vowel and listens to the offscreen reply', () => {
  const pose = (shot, offset) => articulation({
    intro: shot === 'opening', complete: shot === 'complete', time: speechMarks[shot] + offset
  });
  assert.ok(pose('opening', .52) > .92);
  assert.ok(pose('opening', .843) < .04);
  assert.ok(pose('opening', 1.07) > .7);
  assert.ok(pose('normal', 1.07) > .7);
  for (let frame = 0; frame < 300; frame++) assert.equal(pose('complete', frame / 120), 0);
});
