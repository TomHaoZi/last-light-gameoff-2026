import { FOLEY, ORCHESTRA } from './strip-index.js';

export const STRIPS = ['contact-strip', 'west-strings'];
const buffers = new WeakMap();
const piano = ['low', 'wood', 'ivory', 'felt', 'hammer', 'top'];
const cello = ['lowC', 'middleC', 'highC'];
const counts = { sleeve: 4, coat: 3, strap: 2, keys: 3, paper: 2, pawl: 5,
  bolt: 5, boot: 6, plate: 4, wet: 4, rasp: 4, weep: 4 };

// Some decoders respect the MP4 edit list. Others return all the AAC frames,
// including priming at the head and padding at the tail. The 58 ms leader
// precedes a sharp attack on both strips. Measure once, in decoded seconds.
export function leader(buffer, rate) {
  if (buffers.has(buffer)) return buffers.get(buffer);
  const data = buffer.getChannelData(0);
  const end = Math.min(data.length, Math.ceil(buffer.sampleRate * .155));
  let i = 0;
  while (i < end && Math.abs(data[i]) < .004) i++;
  const delay = i === end ? 0 : i / buffer.sampleRate - .058;
  const offset = Math.max(0, Math.min(2, Math.round(delay * rate / 1024))) * 1024 / rate;
  buffers.set(buffer, offset);
  return offset;
}

// Every new voice is a child of the existing room, shot, creature or pursuit
// bus. Closing that bus also silences the tail of any recorded performance.
export class Performances {
  constructor(ctx, recordings, random = Math.random) {
    this.ctx = ctx;
    this.recordings = recordings;
    this.random = random;
    this.last = new Map();
    this.active = 0;
    this.foot = 0;
    this.cry = 0;
  }

  take(group) {
    const size = counts[group];
    if (!size) return group;
    const last = this.last.get(group);
    let index = Math.floor(this.random() * (last == null ? size : size - 1));
    if (index >= last) index++;
    this.last.set(group, index);
    return group + index;
  }

  play(group, at, bus, level, { rate = 1, duration = Infinity, attack = .004,
    release = .034, pan = 0, slots } = {}) {
    if (!bus || this.active >= 24 || !(level > 0 && rate > 0)) return;
    const notes = group in ORCHESTRA;
    const buffer = this.recordings.get(STRIPS[+notes]);
    if (!buffer) return;
    const table = notes ? ORCHESTRA : FOLEY;
    const cut = table[this.take(group)];
    if (!cut || cut === table.total) return;
    const hz = table.total[1];
    const start = leader(buffer, hz) + cut[0] / hz;
    const length = Math.min(duration, cut[1] / hz / rate, (buffer.duration - start) / rate);
    if (!(length > .015)) return;
    const source = this.ctx.createBufferSource();
    const gain = this.ctx.createGain();
    const side = pan && this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    source.buffer = buffer;
    source.playbackRate.value = rate;
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + Math.min(attack, length * .35));
    gain.gain.setValueAtTime(level, at + length - Math.min(length * .58, release));
    gain.gain.linearRampToValueAtTime(0, at + length);
    source.connect(gain);
    if (side) {
      side.pan.value = pan;
      gain.connect(side).connect(bus);
    } else gain.connect(bus);
    const slot = { source, gain };
    slots?.add(slot);
    this.active++;
    source.onended = () => {
      this.active--;
      slots?.delete(slot);
      source.disconnect();
      gain.disconnect();
      side?.disconnect();
    };
    source.start(at, start, length * rate);
    return slot;
  }

  // Keep the original low register under the recorded bridge, finger and
  // hammer transients. A bass note doubles the bowed line an octave up.
  instrument(voice, note, at, duration, amplitude, bus) {
    const felt = voice === 'felt';
    const pitch = voice === 'bass' ? note + 12 : note;
    const distance = name => Math.abs(ORCHESTRA[name][2] - pitch);
    const take = (felt ? piano : cello).reduce((a, b) => distance(a) < distance(b) ? a : b);
    const rate = 2 ** ((pitch - ORCHESTRA[take][2]) / 12);
    return this.play(take, at, bus, amplitude * (felt ? 3.3 : voice === 'bow' ? 2.6 : 1.35), {
      rate, duration, pan: felt ? (pitch - 64) * .012 : -.24,
      attack: felt ? .003 : .19, release: duration * (felt ? .45 : .42)
    });
  }

  footfall(surface, roof, at, bus, pace = 1) {
    const side = this.foot++ % 2 ? .085 : -.085;
    const metal = surface === 'metal' || surface === 'grate';
    const soft = surface === 'carpet';
    const weight = pace * (.9 + this.random() * .2);
    const rate = (.92 + this.random() * .16) * (pace > 1 ? 1.06 : 1);
    const gain = soft ? .044 : metal ? .172 : .192;
    this.play(metal ? 'plate' : 'boot', at, bus, gain * weight, { pan: side, rate });
    if (roof && !metal && !soft)
      this.play('wet', at + .031, bus, .102 * weight, { pan: side, rate: rate * 1.12 });
    if (this.foot % 3 === 1)
      this.play('sleeve', at + .074, bus, .042 * weight, { pan: -side, rate });
  }

  cryAt(at, bus, slots) {
    if (!this.recordings.has(STRIPS[0])) return;
    const index = this.cry++ % 5;
    if (index === 0 || index === 3) return; // leave two gaps for the shorter breaths
    const air = index === 2;
    return this.play(air ? 'rasp' : 'weep', at, bus, air ? .46 : .63, {
      rate: (air ? .93 : .85) + this.random() * .08, attack: .06,
      duration: 2.46, release: .38, slots
    });
  }

  gesture(name, at, bus, weight = 1) {
    const cue = (take, level, delay = 0, rate = 1) =>
      this.play(take, at + delay, bus, level * weight, { rate: rate * (.96 + this.random() * .08) });
    switch (name) {
      case 'shift': cue('pawl', .27, .028, 1.3); break;
      case 'land': cue('strap', .132, .042); cue('keys', .085, .106, .94); break;
      case 'jump': cue('coat', .19, .014); break;
      case 'valve': cue('pawl', .31); cue('bleed', .15, .09); break;
      case 'clock-key': case 'pickup': cue('keys', .21); break;
      case 'clock-trip': case 'relay': case 'aux-relay': cue('clip', .21); break;
      case 'ending-latch': case 'handle': case 'bolt': case 'room-door': cue('bolt', .26); break;
      case 'door': case 'lift-stop': case 'stamp': cue('hasp', .21); break;
      case 'page': case 'feed': case 'evidence': case 'ending-page': cue('paper', .17); break;
      case 'grip': case 'mourning-bind': cue('strap', .26); cue('coat', .14, .156, .87); break;
      case 'mourning-rush': case 'roof-swing': cue('coat', .18, .018, 1.27); break;
      case 'mourning-drag': case 'mourning-scrape': cue('sleeve', .12, .013, .79); break;
      case 'death': case 'hurt': case 'hit': cue('strap', .235, .027, .84); break;
      case 'clock-step': case 'step': cue('boot', .14); break;
      case 'stop': case 'slide-box': case 'pail': case 'release': cue('sleeve', .16, .03, .93); break;
    }
  }
}
