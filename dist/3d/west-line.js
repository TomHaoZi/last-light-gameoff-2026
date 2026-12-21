// WEST LINE / 西楼占线 — original two-extension study for LAST LIGHT.
// Pitch is in cents, shared by the resonators, not by the room or voices.
// A loose capstan slowly settles on a new centre when the shift changes.
export const PERIOD = 128;
const hz = n => 440 * 2 ** ((n - 69) / 12);
const roots = [38, 43, 41];
const ground = [0, 0, -2, 3, 0, -5, -2, 0, 0, 5, 3, -2, -5, 0, 1, 0];
// Each eight-second line leaves a space where the other extension might answer.
const phrases = [
  [[1,19],[5,26],[8,25]], [[4,14],[12,19]], [[3,22],[6,21],[14,14]], [],
  [[0,19],[3,26],[11,13]], [[8,17]], [[2,26],[7,25],[10,20]], [[4,14]],
  [[1,31],[7,26]], [[3,19],[4,21],[10,13]], [], [[5,24],[9,25]],
  [[2,17],[10,26]], [[0,19],[3,26],[7,25],[13,14]], [[6,18]], [[1,19],[9,12]]
];

// Keep an explicit, bounded envelope so rapid reversals retain the pitch at
// the cut. Never depend on a future AudioParam.value in an offline render.
function glide(param) {
  let from = param.value, to = from, start = 0, duration = 1;
  return (target, now, seconds) => {
    const u = Math.min(1, Math.max(0, (now - start) / duration));
    from += (to - from) * u;
    start = now;
    duration = seconds;
    to = target;
    param.cancelScheduledValues(now);
    param.setValueAtTime(from, now);
    param.linearRampToValueAtTime(to, now + duration);
  };
}

export class WestLine {
  constructor(c, destination) {
    this.ctx = c;
    this.out = c.createGain();
    this.out.gain.value = 0;
    this.out.connect(destination);
    this.colour = c.createBiquadFilter();
    this.colour.type = 'lowpass';
    this.colour.frequency.value = 1700;
    this.colour.Q.value = -.5;
    this.colour.connect(this.out);
    // Short, progressively darker reflections, no feedback loop.
    for (const [seconds, gain, pan] of [[.391,.24,-.57],[.847,.13,.61]]) {
      const tap = c.createDelay(1), level = c.createGain(), place = c.createStereoPanner();
      const filter = c.createBiquadFilter();
      filter.frequency.value = seconds < .5 ? 890 : 540;
      tap.delayTime.value = seconds;
      level.gain.value = gain;
      place.pan.value = pan;
      this.colour.connect(tap).connect(filter).connect(level).connect(place).connect(this.out);
    }
    this.pitch = c.createConstantSource();
    this.pitch.offset.value = 0;
    this.pitch.start();
    this.wow = c.createGain();
    this.wow.gain.value = 5;
    const drift = c.createOscillator();
    drift.frequency.value = .137;
    drift.connect(this.wow);
    drift.start();
    this.levelTo = glide(this.out.gain);
    this.pitchTo = glide(this.pitch.offset);
    this.wowTo = glide(this.wow.gain);
    this.filterTo = glide(this.colour.frequency);
    this.step = 0;
    this.next = 0;
  }

  // One resonant partial. The pitch slope and decay are independent; notes
  // already ringing bend with the building instead of being retriggered.
  partial(at, frequency, bend, length, attack, amplitude, pan, wave = 'sine') {
    const c = this.ctx, voice = c.createOscillator(), env = c.createGain(), position = c.createStereoPanner();
    voice.type = wave;
    voice.frequency.setValueAtTime(frequency, at);
    voice.frequency.exponentialRampToValueAtTime(frequency * 2 ** (bend / 1200), at + length);
    this.pitch.connect(voice.detune);
    this.wow.connect(voice.detune);
    position.pan.value = pan;
    env.gain.setValueAtTime(0, at);
    env.gain.linearRampToValueAtTime(amplitude, at + attack);
    env.gain.exponentialRampToValueAtTime(.00001, at + length);
    voice.connect(env).connect(position).connect(this.colour);
    voice.onended = () => {
      this.pitch.disconnect(voice.detune);
      this.wow.disconnect(voice.detune);
      voice.disconnect(); env.disconnect(); position.disconnect();
    };
    voice.start(at);
    voice.stop(at + length + .03);
  }

  update({ level = 0, night = false, archive = false, tension = 0, active = true, cab = false }) {
    const now = this.ctx.currentTime;
    const volume = active ? (cab ? .24 : archive ? .54 : 1) * (1 - .52 * Math.min(1, Math.max(0, tension))) : 0;
    if (this.volume === undefined || Math.abs(this.volume - volume) > .025 || (!volume && this.volume)) {
      this.levelTo(volume, now, active ? .45 : .095);
      this.volume = volume;
    }
    if (!active) { this.playing = false; return; }
    if (this.night !== night || this.archive !== archive) {
      this.night = night;
      this.archive = archive;
      this.pitchTo(archive ? -470 : night ? -320 : 0, now, night ? 2.1 : 2.8);
      this.wowTo(night ? 19 : 5, now, .94);
      this.filterTo(archive ? 540 : night ? 970 : 1700, now, .85);
    }
    if (!this.playing || this.level !== level || this.next < now - .25) {
      this.level = level;
      this.playing = true;
      this.next = now + .03;
      // Resume on a downbeat. Do not replay missed notes after a suspended tab.
      this.step = (Math.ceil(this.step / 16) * 16) % (PERIOD * 2);
    }
    if (this.next > now + .12) return;
    const at = Math.max(now + .008, this.next);
    const line = Math.floor(this.step / 16), beat = this.step % 16;
    const root = (roots[level] ?? roots[0]) + ground[line];
    const side = line % 2 ? -1 : 1;
    if (beat % 8 === 0) {
      const f = hz(root);
      this.partial(at, f, -34, 9.7, 2.4, .037, -.17);
      this.partial(at + .11, f * 2.008, -67, 8.1, 1.81, .019, .23, 'triangle');
      this.partial(at + .4, f * (night ? 1.47 : 1.501), night ? -143 : -25, 8.3, 2.55, .016, .32 * side);
    }
    const note = phrases[line].find(([slot]) => slot === beat);
    if (note) {
      const f = hz(root + note[1]);
      const decay = level === 2 ? 6.2 : 4.6;
      this.partial(at, f, night ? -119 : -38, decay, .045, .023, side * .27);
      this.partial(at + .024, f * 1.006, -84, decay * .89, .31, .013, -side * .34);
      this.partial(at, f * (level === 0 ? 2.71 : 2.096), -182, 1.94, .017, .006, side * .18);
    }
    this.next = at + .5;
    this.step = (this.step + 1) % (PERIOD * 2);
  }
}
