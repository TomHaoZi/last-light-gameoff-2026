import assert from 'node:assert/strict';
import test from 'node:test';
import { OfflineAudioContext } from 'node-web-audio-api';
import { ChaseScore } from '../dist/3d/chase-score.js';
import { foldAt } from '../dist/3d/transfer-fold.js';

const rate = 24_000;
const crests = [.108, .283, .424, .603, .756, .894];
const turns = [-1, 1].map(side => crests.find(p => foldAt(p).side === side));

// Drive real AudioParams on an offline timeline, not a wall-clock timer. Leave
// the other bus disconnected so that a new effect cannot mask a routing bug.
async function render(spatial, progress, bus, warning = false) {
  const c = new OfflineAudioContext(2, rate * 3, rate);
  let clock = 0;
  const context = new Proxy(c, { get(target, key) {
    if (key === 'currentTime') return clock;
    const value = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  } });
  const music = c.createGain(), effects = c.createGain();
  (bus === 'music' ? music : effects).connect(c.destination);
  const score = new ChaseScore(context, { music, effects, spatial, noise: c.createBuffer(1, rate, rate) });
  score.beat = score.roar = () => {}; // Isolate the inserts from the score and scheduled calls.
  const frame = (at, p) => {
    clock = at;
    score.update({ progress: p, elapsed: at, danger: .3 });
  };
  frame(0, 0);
  const group = score.live;
  // This probe is already sounding before entry. A separately synthesized
  // ambience alone cannot produce sidebands on the isolated music output.
  for (const [start, stop] of [[0, 1.1], [1.7, 2.8]]) {
    const probe = c.createOscillator(), gain = c.createGain();
    probe.frequency.value = 440;
    gain.gain.value = .1;
    probe.connect(gain).connect(group.band);
    probe.start(start); probe.stop(stop);
  }
  frame(.4, progress);
  if (warning) {
    // Silence only the shaft/relay output. Subtracting two independent
    // offline oscillator renders also measures differences between engines.
    // The moving delay heads and both foley inserts must stay connected.
    group.fold.air.disconnect();
    score.warn(.93, 'gap');
  }
  frame(1.6, 0);
  clock = 2.5;
  score.update(null);
  // Offline rendering and the JS `ended` notifications cross different native
  // queues. Wait for the actual callbacks, still checking sample silence below.
  const ended = [...group.sources].map(source => new Promise(resolve =>
    source.addEventListener('ended', resolve, { once:true })));
  const out = await c.startRendering();
  if (group.sources.size) {
    let timeout;
    try {
      await Promise.race([Promise.all(ended),new Promise(resolve=>{timeout=setTimeout(resolve,250);})]);
    } finally { clearTimeout(timeout); }
  }
  assert.equal(group.sources.size, 0, 'including flutter and both shaft oscillators');
  const channels = [out.getChannelData(0), out.getChannelData(1)];
  for (const data of channels) {
    assert.ok(data.every(v => Number.isFinite(v) && Math.abs(v) < .5), 'bounded pre-master signal');
    assert.ok(data.subarray(rate * 2.7).every(v => Math.abs(v) < 1e-6), 'no orphaned voices');
  }
  return channels;
}

function rms(data, from, to, reference, shift = 0) {
  const start = Math.round(rate * from), end = Math.round(rate * to);
  let energy = 0;
  for (let i = start; i < end; i++) energy += (data[i] - (reference ? reference[i - shift] : 0)) ** 2;
  return Math.sqrt(energy / (end - start));
}

for (const spatial of [false, true]) {
  test(`fold bends sustained audio, trails across the turn and recenters (spatial=${spatial})`, async () => {
    for (const progress of turns) {
      assert.ok(progress, 'the shared route needs both turn directions');
      const out = await render(spatial, progress, 'music');
      const near = Number(foldAt(progress).side > 0);
      const a = out[near], b = out[1 - near];
      assert.ok(rms(a, .7, 1.08) > 1.15 * rms(b, .7, 1.08), 'bend follows route side');
      // 600 samples = exactly 11 periods. An unbent 440 Hz probe cancels.
      assert.ok(rms(a, .2, .36, a, 600) < .001);
      assert.ok(rms(a, .68, 1.08, a, 600) > .008, 'pitch is moving, not just panned');
      assert.ok(rms(b, 1.32, 1.43) > .002, 'far wall still answers after probe stops');
      assert.ok(rms(b, 1.51, 1.58) < 1e-6, 'finite tail without feedback');
      assert.ok(rms(a, 2.2, 2.45) > .06 && rms(a, 2.2, 2.45, b) < .001);
      assert.ok(rms(a, 2.2, 2.45, a, 600) < .001, 'straight pitch returns');
    }
  });

  test(`music-off fold, isolated warning and quiet exit (spatial=${spatial})`, async () => {
    const bed = await render(spatial, turns[1], 'effects');
    const cue = await render(spatial, turns[1], 'effects', true);
    const straight = await render(spatial, 0, 'effects', true);
    assert.ok(rms(bed[1], .7, 1.4) > .005, 'SFX can carry the fold alone');
    assert.ok(rms(straight[0], .6, .9) < 1e-6, 'no music bleed');
    for (const ch of [0, 1]) {
      const isolated = cue[ch];
      assert.ok(rms(isolated,.9,1.5,cue[1-ch])<1e-5,'warning stays centered');
      assert.ok(rms(isolated, .93, 1.1) > .003);
      assert.ok(rms(isolated, .9, 1.5, straight[ch]) < 1e-5, 'gap cue stays dry, centered and unpitched');
      assert.ok(rms(bed[ch], 2.2, 2.45) < 1e-5, 'air closes on the straight');
    }
  });
}

test('the hidden lift relay counts each crest once, even when stopped on the apex', async () => {
  const c = new OfflineAudioContext(2, rate, rate);
  const score = new ChaseScore(c, { music: c.createGain(), effects: c.createGain(), noise: c.createBuffer(1, rate, rate) });
  score.enter(0, 0);
  let knocks = 0;
  score.note = () => { knocks++; };
  score.scrape = () => {};
  for (const [index, progress] of crests.entries()) {
    assert.equal(foldAt(progress).index, index);
    const before = knocks;
    for (const dt of [0, .04, .08]) score.turn(index * .1 + dt, progress);
    assert.equal(knocks - before, index + 1);
  }
  score.leave(.63);
  await c.startRendering();
});
