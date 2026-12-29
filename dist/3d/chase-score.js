import { callAt, firstCall } from './annex-calls.js';
import { foldAt } from './transfer-fold.js';

// The same D Phrygian motif accelerates on complete bar lines. The clock runs
// from the chase timer, while instrumentation and the pursuer react to distance.
const SECTION_PULSES = 8 * 16;
let sectionTime = 0;
const TEMPO = [168, 178, 190, 204].map((bpm, index) => {
  const step = 60 / bpm / 4;
  const section = { time: sectionTime, index: index * SECTION_PULSES, step };
  sectionTime += step * SECTION_PULSES;
  return section;
});
const pulseAt = (section, elapsed) => section.index + (elapsed - section.time) / section.step;
const nextPulse = elapsed => Math.ceil(pulseAt(TEMPO.findLast(section => elapsed >= section.time), elapsed));
const timeAt = index => {
  const section = TEMPO[Math.min(TEMPO.length - 1, Math.floor(index / SECTION_PULSES))];
  return section.time + (index - section.index) * section.step;
};
const ROOTS = [38, 38, 39, 36, 38, 43, 39, 33];
const CELLO = [0, null, 0, 7, null, 1, 0, null, 0, 7, null, 3, 1, null, 7, null];
const ANSWER = [12, null, null, 13, null, 7, null, null, 10, null, 8, null, 7, null, null, null];
const WARNINGS = {
  hurdle: [690, 880, 0.066],
  rack: [785, 650, 0.066],
  gap: [740, 485, 0.078],
  bridge: [826, 1150, 0.084],
};
const PITCH = n => 440 * 2 ** ((n - 69) / 12);
const clamp = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : 0;

function level(node, at, target, seconds = .04) {
  ramp(node.gain,target,at,seconds);
}

function envelope(node, at, peak, attack, duration) {
  node.gain.setValueAtTime(.00001, at);
  node.gain.exponentialRampToValueAtTime(Math.max(.00002, peak), at + attack);
  node.gain.exponentialRampToValueAtTime(.00001, at + duration);
}

function periodic(context, harmonics) {
  return context.createPeriodicWave(new Float32Array(harmonics.length), Float32Array.from(harmonics));
}

// The dynamics compressors leave short attack transients and add makeup gain.
// This last, symmetric stage is linear until the remaining headroom is used.
const ceilingCurve = Float32Array.from({ length: 2049 }, (_, i) => {
  const x = i / 1024 - 1;
  const abs = Math.abs(x);
  return abs < .84 ? x : Math.sign(x) * (.84 - .11 * Math.expm1(-((abs - .84) / .11)));
});

export function softPeakCeiling(context) {
  const ceiling = context.createWaveShaper();
  ceiling.curve = ceilingCurve;
  return ceiling;
}

// Never queue overlapping asymptotes on the delay head: native offline
// engines can extrapolate them past the zero crossing, even to infinity.
const automation=new WeakMap();
function ramp(param,target,now,seconds){
  const p=automation.get(param);
  const start=p ? p.value+(p.target-p.value)*clamp((now-p.at)/p.seconds) : param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(start,now);
  param.linearRampToValueAtTime(target,now+seconds);
  automation.set(param,{value:start,target,at:now,seconds});
}

// Keep two independent inserts upstream of ducking and the leave fades. The
// pursuer retains a strong direct HRTF image; warning ticks bypass both inserts.
function foldPath(c, group, input, output, depth, mix) {
  const dry = c.createGain(), wet = c.createGain(), bend = c.createDelay(.08);
  const veil = c.createBiquadFilter(), near = c.createStereoPanner(), far = c.createStereoPanner();
  wet.gain.value = 0;
  bend.delayTime.value = .012;
  veil.type = 'lowpass';
  veil.Q.value = -3;
  depth.connect(bend.delayTime);
  input.connect(dry).connect(output);
  input.connect(bend).connect(veil).connect(wet).connect(near).connect(output);
  group.nodes.push(dry, wet, bend, veil, near, far);
  // Feed forward only. The far wall answers from across the bend, and nothing
  // recorded on a straight can leak into a later turn through these taps.
  far.connect(output);
  for (const [seconds, scale] of [[.143, .30], [.337, .16]]) {
    const tap = c.createDelay(.4), gain = c.createGain();
    tap.delayTime.value = seconds;
    gain.gain.value = scale;
    wet.connect(tap).connect(gain).connect(far);
    group.nodes.push(tap, gain);
  }
  return (now, warp, turn) => {
    ramp(dry.gain,1 - mix * warp,now,.12);
    ramp(wet.gain,mix * warp,now,.12);
    // Stretch on entry, compress on exit. Slew even on a checkpoint jump.
    ramp(bend.delayTime,.012 + .024 * warp,now,.15);
    ramp(veil.frequency,5400 - 4200 * warp,now,.06);
    ramp(near.pan,.82 * turn,now,.05);
    ramp(far.pan,-.68 * turn,now,.09);
  };
}

function foldRig(c, group, direct, now) {
  function sustain(hz, type = 'sine') {
    const source = c.createOscillator();
    source.frequency.value = hz;
    source.type = type;
    group.sources.add(source);
    source.onended = () => { group.sources.delete(source); source.disconnect(); };
    source.start(now);
    return source;
  }
  const flutter = sustain(2), depth = c.createGain();
  depth.gain.value = 0;
  flutter.connect(depth);
  const music = foldPath(c, group, group.band, group.score, depth, .62);
  const creature = foldPath(c, group, direct, group.fx, depth, .16);
  // Two shafts beating against each other, still audible with music disabled.
  const shaft = sustain(148, 'triangle'), rim = sustain(196);
  const hum = c.createGain(), air = c.createGain(), pan = c.createStereoPanner();
  hum.gain.value = .018;
  air.gain.value = 0;
  shaft.connect(hum); rim.connect(hum);
  hum.connect(air).connect(pan).connect(group.fx);
  group.nodes.push(depth, hum, air, pan);
  return { air, marked: new Set(), update(time, { warp, side, index, rotation }) {
    const turn = warp * (side*.86 + .14*Math.sin(rotation));
    music(time, warp, turn);
    creature(time, warp, turn);
    // The moving read head also pitch-bends already sounding samples. At full
    // depth the 5 ms flutter adds ~6–11% speed variation, never a tape stop.
    ramp(flutter.frequency,2 + .3 * Math.max(0, index),time,.10);
    ramp(depth.gain,.005 * warp,time,.08);
    ramp(shaft.frequency,148 - 62 * warp,time,.08);
    ramp(rim.frequency,196 - (106 - 3 * side) * warp,time,.12);
    ramp(air.gain,warp * warp,time,.14);
    ramp(pan.pan,.68 * turn,time,.05);
  } };
}

export class ChaseScore {
  constructor(context, { music, effects, noise, spatial = false, recording, samples }) {
    this.context = context;
    this.music = music;
    this.effects = effects;
    this.noise = noise;
    this.spatial = spatial;
    this.recording = recording;
    this.samples = samples;
    // Precompute modest band-limited wave tables during audio unlock. The chase
    // never renders its vocal folds or strings in the game's animation callback.
    this.bow = periodic(context, [0, 1, .56, .23, .32, .105, .18, .04, .085, .07, .025]);
    this.reed = periodic(context, [0, 1, .13, .31, .06, .16, .04, .095, .02]);
    this.folds = periodic(context, [0, .54, 1, .38, .58, .17, .34, .093, .21, .072, .12, .036, .063]);
    this.live = null;
  }

  enter(now, elapsed) {
    const c = this.context;
    const score = c.createGain(), fx = c.createGain(), voice = c.createGain();
    const colour = c.createBiquadFilter();
    colour.type = 'lowpass';
    const emitter = this.spatial ? c.createPanner() : c.createStereoPanner();
    if (this.spatial) {
      // All other game audio has its own stereo renderer. Express this one HRTF
      // emitter in listener space so a player can turn and hear it move in front.
      emitter.panningModel = 'HRTF';
      emitter.rolloffFactor = 0;
    }
    const lowStrings = c.createStereoPanner(), violas = c.createStereoPanner(), rims = c.createStereoPanner();
    lowStrings.pan.value = -.24; violas.pan.value = .37; rims.pan.value = .18;
    const band = c.createGain(), duck = c.createGain();
    for (const stem of [lowStrings, violas, rims]) stem.connect(band);
    // A scheduled warning release must never override a pause/exit fade.
    score.connect(duck).connect(this.music);
    fx.connect(this.effects);
    const earBalance = this.spatial ? c.createStereoPanner() : null;
    const direct = earBalance ?? emitter;
    voice.connect(colour).connect(emitter);
    if (earBalance) emitter.connect(earBalance);
    const echo = c.createDelay(.2), echoGain = c.createGain();
    // One narrow corridor reflection, short enough to fuse with the attack.
    echo.delayTime.value = .037;
    echoGain.gain.value = .105;
    direct.connect(echo).connect(echoGain).connect(fx);
    score.gain.value = 0;
    level(score, now, 1, .1);
    const section = { score, duck, band, lowStrings, violas, rims, fx, voice, colour, emitter, earBalance, sources: new Set(),
      nodes: [score, duck, band, lowStrings, violas, rims, fx, voice, colour, emitter, echo, echoGain].concat(earBalance ?? []),
      next: nextPulse(elapsed), lastElapsed: elapsed, lastPosition: -Infinity,
      lastCall: callAt(elapsed), footfall: null, airborne: null, obstacle: null,
      duckUntil: -Infinity, duckDepth: 1 };
    section.fold = foldRig(c, section, direct, now);
    this.live = section;
    return section;
  }

  leave(now = this.context.currentTime) {
    const section = this.live;
    if (!section) return;
    this.live = null;
    for (const node of [section.score, section.fx]) {
      node.gain.cancelScheduledValues(now);
      level(node, now, 0, .045);
    }
    for (const source of section.sources) source.stop(now + .065);
    const cleanup = this.context.createConstantSource();
    cleanup.offset.value = 0;
    cleanup.connect(section.fx);
    cleanup.onended = () => { cleanup.disconnect(); section.nodes.forEach(node => node.disconnect()); };
    cleanup.start(now);
    cleanup.stop(now + .09);
  }

  play(source, nodes, at, duration, offset = 0) {
    const group = this.live;
    group.sources.add(source);
    source.onended = () => {
      group.sources.delete(source);
      source.disconnect();
      nodes.forEach(node => node.disconnect());
    };
    if (source.buffer) source.start(at, offset); else source.start(at);
    source.stop(at + duration + .01);
  }

  note(at, hz, endHz, duration, volume, bus, shape = 'sine', attack = .007) {
    const c = this.context, source = c.createOscillator(), gain = c.createGain();
    if (typeof shape === 'string') source.type = shape; else source.setPeriodicWave(shape);
    source.frequency.setValueAtTime(hz, at);
    if (hz !== endHz) source.frequency.exponentialRampToValueAtTime(endHz, at + duration);
    envelope(gain, at, volume, attack, duration);
    source.connect(gain).connect(bus);
    this.play(source, [gain], at, duration);
  }

  scrape(at, duration, volume, from, to, bus, offset = .13) {
    const c = this.context, source = c.createBufferSource(), gain = c.createGain(), filter = c.createBiquadFilter();
    source.buffer = this.noise;
    source.loop = true;
    filter.type = 'bandpass';
    filter.Q.value = .95;
    filter.frequency.setValueAtTime(from, at);
    filter.frequency.exponentialRampToValueAtTime(to, at + duration);
    envelope(gain, at, volume, .006, duration);
    source.connect(filter).connect(gain).connect(bus);
    this.play(source, [filter, gain], at, duration, offset % this.noise.duration);
  }

  // Keep the same score grid at every tempo. Each down-bow has space for its
  // own attack, but the open cello strings can ring across the next beat.
  orchestra(take, at, bus, level, pitch, duration) {
    return this.samples?.play(take, at, bus, level, {
      rate: 2 ** ((pitch - (take === 'heel' ? 36 : 50)) / 12), duration,
      attack: take === 'tremolo' ? .19 : .003,
      release: take === 'tremolo' ? .42 : duration * .33
    });
  }

  beat(index, at, progress, danger) {
    const { band: score, lowStrings, violas, rims } = this.live;
    const bar = Math.floor(index / 16), pulse = index % 16;
    const root = ROOTS[bar % ROOTS.length];
    const rise = progress > .21, high = progress > .49, final = progress > .76;
    const breath = bar % 8 === 7 && pulse >= 12 && !final;
    // Stable low accents introduce the run. Tighter rim rolls and broken
    // drum patterns take over as the corridor starts demanding combinations.
    const roll = final && bar % 2 === 1;
    if (pulse === 0 || pulse === 6 || (pulse === 10 && rise) || (pulse === 14 && final)) {
      const head = this.orchestra('heel', at, score, pulse === 0 ? .36 : .21, pulse === 0 ? 36 : 39, .47);
      this.note(at, 125, 38, .18, (pulse === 0 ? .27 : .16) * (head ? .66 : 1), score);
      this.scrape(at + .003, .062, .104, 1850, 420, score, index * .07);
    }
    if (pulse === 8 || (high && pulse === 14 && !breath)) {
      this.scrape(at, .20, .17, 2400, 590, rims, index * .13);
      this.note(at + .011, 316, 169, .13, .065, rims, this.reed);
    }
    const bowNote = CELLO[pulse];
    if (bowNote !== null && !breath && (rise || pulse % 2 === 0 || pulse === 3)) {
      const pitch = PITCH(root + bowNote);
      const detached = rise || pulse % 4 === 0;
      const attack = this.orchestra(detached ? 'spiccato' : 'pluck', at + .003, lowStrings,
        pulse % 4 ? .152 : .218, root + bowNote + 12, detached ? .204 : .36);
      this.note(at + .006, pitch * .986, pitch, final ? .17 : .21,
        (pulse % 4 ? .077 : .115) * (attack ? .63 : 1), lowStrings, this.bow, .016);
      if (high && pulse % 4 === 0) this.note(at + .012, pitch * 1.995, pitch * 2.003, .21, .046, violas, this.reed, .032);
    }
    if (pulse === 0) {
      if (bar % (high ? 2 : 4) === 1)
        this.orchestra('tremolo', at + .027, violas, .123 + danger * .064, root + 19, 1.56);
      this.note(at, PITCH(root - 12), PITCH(root - 12), .78, .14, score, 'sine', .065);
      if (rise && bar % 2 === 0) {
        const note = PITCH(root + (bar % 4 ? 19 : 13));
        this.note(at, note, note * .993, 1.83, .078, violas, this.bow, .29);
        this.note(at + .023, note * 1.009, note * 1.002, 1.67, .049, lowStrings, 'triangle', .34);
      }
    }
    if (high && (pulse % 4 === 2 || final && pulse % 2 === 1 || roll && pulse > 11) && !breath) {
      this.scrape(at, .045 + danger * .027, roll ? .042 : .05, 4800 + (pulse % 3) * 430, 2100, rims, index * .17);
    }
    const answer = ANSWER[pulse];
    if ((final || high && bar % 2 === 1) && answer !== null) {
      const pitch = PITCH(root + 12 + answer);
      this.note(at, pitch * 1.013, pitch, .26, .058, violas, this.reed, .021);
      this.note(at + .071, pitch * 1.503, pitch * 1.496, .18, .025, lowStrings, 'triangle');
    } else if (roll && (pulse === 7 || pulse === 13)) {
      const pitch = PITCH(root + (pulse === 7 ? 24 : 25));
      this.note(at, pitch * .98, pitch, .19, .042, violas, this.bow, .012);
    }
  }

  duck(at, depth, duration) {
    const group = this.live;
    const gain = group.duck.gain;
    // An overlapping obstacle tick must not cancel a stronger cry's duck.
    const until = at + duration;
    if (at < group.duckUntil) {
      depth = Math.min(depth, group.duckDepth);
      duration = Math.max(until, group.duckUntil) - at;
    }
    const start=group.duckDepth+(1-group.duckDepth)*clamp((at-group.duckUntil)/.18);
    group.duckDepth = depth;
    group.duckUntil = at + duration;
    gain.cancelScheduledValues(at);
    gain.linearRampToValueAtTime(start,at);
    gain.linearRampToValueAtTime(depth,at+.03);
    gain.setValueAtTime(depth,group.duckUntil);
    gain.linearRampToValueAtTime(1,group.duckUntil+.18);
  }

  finalPhrase(at) {
    const { lowStrings, violas, rims } = this.live;
    // The green fire door comes into view. The top voice finally gives the
    // ostinato its tonic, answered a fifth below by the lower strings.
    for (const [offset, note, length] of [[0,77,.30],[.22,76,.26],[.44,75,.30],[.66,74,.91]]) {
      const pitch = PITCH(note);
      this.note(at + offset, pitch * .995, pitch, length, .086, violas, this.bow, .042);
      this.note(at + offset + .037, pitch * .667, pitch * .668, length, .052, lowStrings, this.reed, .051);
    }
    this.scrape(at, .88, .1, 510, 3850, rims);
  }

  position(state, listener, now) {
    const { emitter, voice, colour, earBalance } = this.live;
    const near = clamp(state.danger);
    colour.frequency.setTargetAtTime(1050 + 5900 * near, now, .055);
    level(voice, now, .54 + .53 * near, .086);
    if (!this.spatial) {
      // In the side view the escape is east; the runner hears the creature on the left.
      emitter.pan.setTargetAtTime(-.76 + .32 * near, now, .04);
    } else if (listener && state.threat) {
      const dx = state.threat.x - listener.x, dz = state.threat.z - listener.z;
      const cs = Math.cos(listener.yaw), sn = Math.sin(listener.yaw);
      const side = dx * cs + dz * sn;
      emitter.positionX.setTargetAtTime(side, now, .035);
      // Preserve lateral readability for bass-heavy calls even where the HRTF
      // has little interaural level difference at their fundamental.
      earBalance.pan.setTargetAtTime(.28 * side / Math.max(.4, Math.hypot(dx, dz)), now, .04);
      emitter.positionY.setTargetAtTime(.17 + (state.threat.y || 0) - (listener.y || 0), now, .035);
      emitter.positionZ.setTargetAtTime(-dx * sn + dz * cs, now, .035);
    }
  }

  stepBehind(at, index, danger) {
    const { voice } = this.live;
    this.samples?.play(index % 2 ? 'boot' : 'plate', at, voice, .113 + danger * .201,
      { rate: index % 2 ? .71 : .83, duration: .29, release: .085 });
    // Long and short strides alternate. Only the creature bus sends the footfall
    // through rear panning and distance coloration, apart from the player's feet.
    this.note(at, index % 2 ? 93 : 112, 42, .087, .024 + danger * .047, voice, 'triangle');
    this.scrape(at + .015, .088, .052 + danger * .036, 790, 370, voice, .21 * index);
  }

  warn(at, type) {
    const { fx } = this.live;
    const [first, second, volume] = WARNINGS[type] ?? WARNINGS.hurdle;
    this.duck(at, .79, .15);
    this.note(at, first, first * .84, .097, volume, fx, this.reed);
    this.note(at + .052, second, second * .92, .106, volume * .9, fx, 'triangle');
    this.scrape(at + .045, .045, volume * .77, 2520, 1540, fx);
  }

  roar(at, kind, proximity, take = firstCall(kind)) {
    const { voice } = this.live, c = this.context;
    const duration = take.duration;
    const sample = this.recording?.(take.file);
    const clip = sample?.duration > take.offset + .12 ? sample : null;
    if (clip) {
      const source = c.createBufferSource(), gain = c.createGain();
      source.buffer = clip;
      const speed = take.rate * (.975 + .055 * proximity);
      source.playbackRate.value = speed;
      const length = Math.min((clip.duration - take.offset) / speed, duration);
      const strength = (this.spatial ? .62 : .47) * (.94 + .12 * proximity);
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(strength, at + .025);
      gain.gain.setValueAtTime(strength, at + length * .78);
      gain.gain.linearRampToValueAtTime(0, at + length);
      source.connect(gain).connect(voice);
      this.play(source, [gain], at, length, take.offset);
    }
    // False-fold excitation splits into three shifting mouth resonances. The
    // rasp and breath are independent, leaving an intake before the voiced cry.
    this.duck(at, kind === 'scream' ? .61 : .71, .46);
    this.scrape(at, .31, .29, 1560, 650, voice);
    const onset = at + Math.min(.1, .4 * take.peak);
    const throat = c.createOscillator(), vocal = c.createGain();
    throat.setPeriodicWave(this.folds);
    const apex = (kind === 'scream' ? 208 : kind === 'howl' ? 148 : 78) * take.rate;
    throat.frequency.setValueAtTime(apex * .59, onset);
    throat.frequency.exponentialRampToValueAtTime(apex, at + take.peak);
    throat.frequency.exponentialRampToValueAtTime(apex * .46, onset + duration);
    const effects = [vocal];
    const tremor = c.createOscillator(), depth = c.createGain();
    tremor.frequency.value = 32 + proximity * 11;
    depth.gain.value = 6.5;
    tremor.connect(depth).connect(throat.frequency);
    this.play(tremor, [depth], onset, duration);
    envelope(vocal, onset, clip ? .34 : .81, at + take.peak - onset, duration);
    throat.connect(vocal);
    for (const [closed, open, amplitude, q] of [[400, 750, 1.15, 3], [1070, 1510, .76, 4], [2290, 2770, .38, 5]]) {
      const mouth = c.createBiquadFilter(), band = c.createGain();
      mouth.type = 'bandpass'; mouth.Q.value = q; band.gain.value = amplitude;
      mouth.frequency.setValueAtTime(closed, onset);
      mouth.frequency.exponentialRampToValueAtTime(open, onset + duration * .32);
      mouth.frequency.exponentialRampToValueAtTime(closed * .82, onset + duration);
      vocal.connect(mouth).connect(band).connect(voice);
      effects.push(mouth, band);
    }
    this.play(throat, effects, onset, duration);
    this.scrape(onset + duration * .29, duration * .6, .25, 2870, 990, voice, .73);
    this.note(onset + .035, 53, 31, duration * .75, .14, voice, 'triangle', .09);
  }

  turn(now, progress) {
    const rig = this.live.fold;
    const shape = foldAt(progress);
    if (shape.warp === 0 && !rig.bending) return;
    rig.bending = shape.warp > 0;
    rig.update(now, shape);
    // The lift relay behind the wall counts which fold we are crossing. No
    // retrigger on a stationary frame or a second pass through the same crest.
    const { index, warp } = shape;
    if (index < 0 || warp < .83 || rig.marked.has(index)) return;
    rig.marked.add(index);
    for (let i = 0; i <= index; ++i) {
      const at = now + .012 + i * .119 + Math.floor(i / 3) * .069;
      this.scrape(at, .055, .074, 2280, 540, rig.air, .17 * i);
      this.note(at + .005, 376, 157, .132, .046, rig.air, this.reed, .004);
    }
  }

  update(state, listener = null) {
    const now = this.context.currentTime;
    if (!state || !Number.isFinite(state.elapsed)) { this.leave(now); return; }
    const elapsed = Math.max(0, state.elapsed);
    if (this.live && elapsed + .20 < this.live.lastElapsed) this.leave(now);
    const group = this.live ?? this.enter(now, elapsed);
    const progress = clamp(state.progress), danger = clamp(state.danger);
    group.lastElapsed = elapsed;
    // A sudden rush and an airborne footfall gap belong to the pursuer,
    // not to the player's jump or to the musical downbeat.
    const { airborne = false, footfall = 0 } = state;
    const planted = group.footfall !== null && footfall > group.footfall;
    if (airborne && group.airborne === false) this.scrape(now+.01,.15,.12,1840,690,group.voice);
    if (!airborne && (group.airborne || planted)) this.stepBehind(now+.01, footfall, danger);
    group.footfall = footfall;
    group.airborne = airborne;
    if (danger > .72 && !group.encroaching) {
      this.scrape(now+.012,.36,.20,1220,455,group.voice);
      this.note(now+.08,132,59,.37,.095,group.voice,this.folds,.045);
      group.encroaching = true;
    } else if (danger < .54) group.encroaching = false;
    if (now - group.lastPosition >= .040) {
      this.position(state, listener, now);
      this.turn(now, progress);
      group.lastPosition = now;
    }
    // A slow frame, browser suspension or restored run never queues a backlog.
    group.next = Math.max(group.next, nextPulse(Math.max(0, elapsed - .02)));
    while (timeAt(group.next) < elapsed + .115) {
      this.beat(group.next, now + .009 + Math.max(0, timeAt(group.next) - elapsed), progress, danger);
      group.next++;
    }
    if (progress >= .95 && !group.cadence) { this.finalPhrase(now + .025); group.cadence = true; }
    const call = callAt(elapsed);
    if (call && call !== group.lastCall) {
      group.lastCall = call;
      if (elapsed - call.at < .18) this.roar(now + .012, call.kind, danger, call);
    }
    if (state.obstacle != null && group.obstacle !== state.obstacle) {
      group.obstacle = state.obstacle;
      // The cue bus is centered ahead; the creature remains separately spatialized.
      this.warn(now + .02, state.obstacleType);
    }
  }
}
