// The register repeats a falling third. The last punch answers it only in
// the complete ending. Transients and the stretched resonances have different
// envelopes. No narration is generated here; speech uses the credited takes.
const parts = {
  opening: [
    [0.29, 'bass', 38, 3.9, 0.088],
    [0.94, 'felt', 69, 2.63, 0.064],
    [2.04, 'felt', 65, 2.45, 0.069],
    [3.16, 'felt', 64, 3.05, 0.076],
    [3.9, 'bow', 45, 3.25, 0.063],
    [4.61, 'felt', 52, 3.2, 0.088],
    [5.32, 'bow', 46, 4.25, 0.055],
    [6.46, 'bass', 33, 3.66, 0.098],
    [7.61, 'bow', 52, 3.55, 0.052],
    [8.51, 'felt', 57, 1.96, 0.085],
    [9.37, 'felt', 60, 2.12, 0.061],
    [10.42, 'bass', 34, 4.22, 0.086],
    [10.63, 'bow', 41, 3.6, 0.079],
    [11.46, 'bow', 53, 2.75, 0.04],
    [12.9, 'felt', 69, 2.25, 0.063],
    [13.62, 'felt', 65, 1.8, 0.052],
    [14.07, 'felt', 64, 1.36, 0.054]
  ],
  normal: [
    [0.14, 'bass', 38, 4.5, 0.091],
    [0.38, 'bow', 45, 3.17, 0.064],
    [1.4, 'felt', 69, 2.25, 0.062],
    [3.56, 'felt', 65, 2.15, 0.062],
    [4.38, 'felt', 64, 2.62, 0.063],
    [4.92, 'bow', 43, 4.5, 0.071],
    [5.84, 'felt', 62, 2.57, 0.058],
    [6.66, 'bass', 34, 4.1, 0.084],
    [8.57, 'felt', 57, 3.25, 0.084],
    [9.25, 'bow', 45, 3.85, 0.074],
    [10.39, 'felt', 65, 2.16, 0.059],
    [11.27, 'felt', 64, 2.29, 0.062]
  ],
  complete: [
    [0.29, 'bass', 40, 4.55, 0.085],
    [0.62, 'bow', 47, 3.82, 0.07],
    [0.88, 'felt', 71, 3, 0.057],
    [1.96, 'felt', 67, 2.84, 0.053],
    [3.07, 'felt', 66, 2.48, 0.059],
    [3.58, 'bow', 43, 4.18, 0.065],
    [5.91, 'felt', 59, 2.55, 0.069],
    [6.6, 'felt', 64, 3, 0.068],
    [6.8, 'bow', 55, 3.36, 0.043],
    [7.62, 'bass', 36, 3.96, 0.078],
    [8.7, 'felt', 67, 2.64, 0.073],
    [9.39, 'felt', 71, 3.04, 0.058],
    [10.44, 'felt', 74, 3.09, 0.056],
    [10.67, 'bow', 50, 3.8, 0.073],
    [11.98, 'felt', 71, 3.27, 0.061],
    [12.7, 'bass', 33, 4.1, 0.083],
    [13.17, 'bow', 52, 3.25, 0.07],
    [14.15, 'felt', 67, 2.3, 0.062],
    [15.08, 'felt', 66, 3.15, 0.068],
    [15.48, 'bow', 47, 4.1, 0.071],
    [16.17, 'felt', 64, 3.35, 0.078],
    [16.29, 'felt', 71, 3.39, 0.049],
    [17.38, 'bass', 40, 3.16, 0.086],
    [17.53, 'bow', 56, 2.93, 0.049],
    [18.14, 'felt', 68, 2.28, 0.064],
    [18.68, 'felt', 76, 2.13, 0.047]
  ]
};

// Both editions use the same performance with different editorial timing.
// An edition supplies its own destination, volume settings and voice cleanup.
export function makeMemoryScore(sound) {
  const waves = new Map();
  function wave(voice) {
    if (!waves.has(voice)) {
      const spectrum =
        voice === 'felt'
          ? [0, 1, 0.44, 0.124, 0.078, 0.045, 0.037, 0.016, 0.007]
          : voice === 'bow'
            ? [0, 0.78, 1, 0.83, 0.28, 0.176, 0.14, 0.17, 0.128, 0.1, 0.04, 0.029, 0.032, 0.017, 0.011]
            : [0, 1, 0.64, 0.287, 0.096, 0.08, 0.05, 0.032];
      waves.set(
        voice,
        sound.context.createPeriodicWave(new Float32Array(spectrum.length), new Float32Array(spectrum))
      );
    }
    return waves.get(voice);
  }
  return function score(kind, from, to, music) {
    if (!music || sound.paused || sound.muted) return;
    const ctx = sound.context,
      at = ctx.currentTime + 0.006;
    for (const [stamp, voice, note, duration, amplitude] of parts[kind]) {
      if (stamp <= from || stamp > to) continue;
      const pitch = 440 * 2 ** ((note - 69) / 12),
        attack = voice === 'felt' ? 0.009 : voice === 'bow' ? 0.48 : 0.24;
      const end = at + duration;
      const live = sound.samples?.instrument(voice, note, at, duration, amplitude, music);
      const body = live ? (voice === 'felt' ? .31 : voice === 'bow' ? .45 : .87) : 1;
      // Stereo pairs have slightly different intonation and bow pressure.
      for (const side of [-1, 1]) {
        const src = ctx.createOscillator(),
          volume = ctx.createGain(),
          panner = ctx.createStereoPanner();
        src.setPeriodicWave(wave(voice));
        panner.pan.value = side * (voice === 'bass' ? 0.08 : voice === 'bow' ? 0.48 : 0.23);
        const hz = pitch * 2 ** ((side * (voice === 'felt' ? 1.83 : 4.95)) / 1200);
        src.frequency.setValueAtTime(hz * (voice === 'felt' ? 1.005 : 0.987), at);
        src.frequency.linearRampToValueAtTime(hz, at + attack * 1.06);
        if (voice === 'bow')
          for (let j = 0; j < 18; j++) {
            src.frequency.linearRampToValueAtTime(
              hz * (1 + 0.0027 * Math.sin(j * 2.2 + side)),
              at + attack * 1.1 + j * 0.117
            );
          }
        const level = amplitude * body * (side > 0 ? 0.56 : 0.66);
        volume.gain.setValueAtTime(0.00001, at);
        volume.gain.linearRampToValueAtTime(level, at + attack);
        volume.gain.exponentialRampToValueAtTime(
          level * (voice === 'felt' ? 0.23 : 0.74),
          at + duration * 0.57
        );
        volume.gain.exponentialRampToValueAtTime(0.00005, end);
        src.connect(volume).connect(panner).connect(music);
        sound.trackVoice(src, [volume, panner]);
        src.start(at);
        src.stop(end + 0.03);
      }
      if (voice === 'felt' && !live) {
        sound.noise(at, 0.065, 0.044, 1942, 1.36, music, 0.004, 782);
        sound.tone(at + 0.012, pitch * 3.01, pitch * 2.998, duration * 0.44, amplitude * 0.17, music);
      }
    }
  };
}

// Fixed slices of the seeded noise bed keep the same creases on replay,
// without advancing the random stream used by other cues.
function carbonPull(sound) {
  const rate = sound.context.sampleRate;
  const buffer = sound.context.createBuffer(1, Math.ceil(rate * 0.32), rate);
  const out = buffer.getChannelData(0), grain = sound.noiseBuffer.getChannelData(0);
  function rub(start, attack, length, level, low, high) {
    const offset = Math.round(start * rate);
    const slow = 1 - Math.exp(-2 * Math.PI * low / rate);
    const fast = 1 - Math.exp(-2 * Math.PI * high / rate);
    let body = 0, edge = 0;
    for (let i = 0; i < length * rate; i++) {
      const t = i / rate, sample = grain[offset * 3 + i];
      body += slow * (sample - body);
      edge += fast * (sample - edge);
      const pressure = t < attack ? t / attack : ((length - t) / (length - attack)) ** 2;
      out[offset + i] += (edge - body) * pressure * level;
    }
  }
  // Drag on rubber, two spots lifting free, then the edge curls back on itself.
  rub(0, 0.083, 0.247, 0.073, 190, 1530);
  rub(0.034, 0.004, 0.044, 0.048, 1380, 5360);
  rub(0.109, 0.007, 0.069, 0.056, 1030, 4620);
  rub(0.153, 0.036, 0.16, 0.058, 470, 2660);
  rub(0.214, 0.003, 0.058, 0.034, 1560, 5920);
  return buffer;
}

export function memoryMixer(sound) {
  let stem, close, far, music, left, right, carbon;
  const voices = makeMemoryScore(sound);
  function open() {
    const ctx = sound.context;
    if (!ctx || stem) return;
    stem = ctx.createGain();
    stem.gain.value = 0.86;
    stem.connect(sound.closeBus);
    far = ctx.createGain();
    far.gain.value = 0.45;
    far.connect(sound.worldBus);
    close = ctx.createGain();
    close.connect(stem);
    const pan = (x) => {
      const p = ctx.createStereoPanner();
      p.pan.value = x;
      p.connect(stem);
      return p;
    };
    left = pan(-0.37);
    right = pan(0.34);
    music = ctx.createGain();
    music.gain.value = 0.91;
    music.connect(sound.dialogueMusic);
  }
  function score(kind, from, to) {
    open();
    if (stem) voices(kind, from, to, music);
  }
  function play(name, kind) {
    open();
    if (!stem || sound.paused || sound.muted) return;
    const at = sound.context.currentTime + 0.006;
    sound.samples?.gesture(name, at, close);
    const tone = (delay, a, b, d, g, bus = close, attack = 0.005, type = 'sine') =>
      sound.tone(at + delay, a, b, d, g, bus, type, attack);
    const noise = (delay, d, g, a, b, q = 0.83, bus = close, attack = 0.006) =>
      sound.noise(at + delay, d, g, a, q, bus, attack, b);
    const ring = (delay, f, g, d, bus = close) => sound.bell(at + delay, f, g, bus, d);
    const chord = (notes, gain, duration) => {
      notes.forEach((note, i) => {
        const f = 440 * 2 ** ((note - 69) / 12);
        tone(i * 0.19, f * 1.002, f, duration, gain / (i + 1), music, 0.31);
        tone(i * 0.19, f * 0.995, f * 0.997, duration * 0.88, (gain * 0.57) / (i + 1), music, 0.47, 'triangle');
      });
    };
    switch (name) {
      case 'weather':
        sound.playRecording('roof-rain', at, far, 0.118, 0.91, 0.24, 3.8);
        noise(0, 2.17, 0.054, 1830, 414, 0.71, left, 0.33);
        noise(0.08, 2.04, 0.053, 343, 145, 0.65, right, 0.38);
        chord(kind === 'complete' ? [40, 47, 54] : [38, 45, 52], 0.059, 4.5);
        break;
      case 'tooth':
        tone(0, 970, 177, 0.071, 0.098, left);
        noise(0.003, 0.081, 0.22, 3100, 1280, 2.8, left);
        tone(0.022, 518, 501, 0.174, 0.058, right);
        break;
      case 'drop':
        // Spring catch, then the two resonances of the brass annunciator.
        noise(0, .045, .09, 2400, 710, 1.8, close);
        ring(.04, 746, .036, .79, left);
        ring(.117, 941, .026, .66, right);
        break;
      case 'glass':
        // A muffled flat palm, two modes of the pane, then the catch
        // chattering as his fingers slip. Heard through the street rain.
        noise(0, 0.083, 0.15, 610, 126, 1.18, far, 0.004);
        tone(0.003, 148, 87, 0.24, 0.127, far);
        tone(0.007, 319, 312, 0.37, 0.056, left);
        tone(0.013, 716, 709, 0.23, 0.019, far);
        noise(0.064, 0.086, 0.056, 2530, 1406, 2.37, left);
        noise(0.147, 0.053, 0.037, 2370, 1334, 2.38, left);
        break;
      case 'stall':
        noise(0.01, 0.45, 0.13, 617, 211, 6.3, left, 0.079);
        tone(0, 93, 39, 0.56, 0.09, close, 0.081);
        ring(0.08, 392, 0.024, 1.45, right);
        chord([38, 44, 55], 0.047, 3.29);
        break;
      case 'feed':
        noise(0.01, 0.37, 0.18, 4431, 721, 0.94, left, 0.071);
        for (let i = 0; i < 6; i++) tone(i * 0.057, 363 - i * 12, 132, 0.047, 0.035, close);
        break;
      case 'carbon': {
        const missed = kind === 'normal';
        carbon ??= carbonPull(sound);
        sound.startVoice(carbon, at, close, missed ? 0.58 : 1);
        // The missed stroke only brushes the stop. Red jams against it;
        // green clears it and leaves the brass free to vibrate.
        tone(0.218, 613, 174, 0.034, missed ? 0.011 : 0.024, left, 0.001, 'triangle');
        if (missed) break;
        tone(0.219, 1837, 1682, 0.028, 0.009, left, 0.001);
        if (kind === 'opening') {
          tone(0.254, 422, 156, 0.046, 0.018, left, 0.002, 'triangle');
        } else {
          tone(0.295, 846, 813, 0.138, 0.014, right, 0.002);
          tone(0.296, 2273, 2251, 0.062, 0.006, right, 0.001);
        }
        break;
      }
      case 'stamp':
        tone(0, 155, 42, 0.216, 0.24);
        noise(0.002, 0.13, 0.23, 1612, 550, 1.9);
        tone(0.057, 423, 279, 0.13, 0.05, left);
        noise(0.074, 0.061, 0.17, 3914, 2752, 2, right);
        ring(0.145, kind === 'complete' ? 554.37 : 369.99, 0.041, 0.91, far);
        break;
      case 'alarm':
        for (let i = 0; i < 3; i++) {
          const d = i * 0.98;
          tone(d, 469, 571, 0.56, 0.055, far, 0.17, 'triangle');
          tone(d, 699, 857, 0.61, 0.021, far, 0.21);
        }
        chord([33, 40, 46], 0.086, 4.02);
        break;
      case 'bolt':
        sound.playRecording('door-steel', at, far, 0.46, 0.87, 0, 1.01);
        noise(0.003, 0.16, 0.24, 1223, 270, 1.31, right);
        tone(0.047, 142, 38, 0.28, 0.18);
        break;
      case 'step':
        sound.playRecording('step-stone', at, far, 0.44, 0.91 + 0.17 * sound.random(), 0.45, 0.34);
        tone(0, 89, 41, 0.145, 0.081);
        noise(0.01, 0.175, 0.081, 1476, 520, 0.83, right);
        break;
      case 'creak':
        noise(0, 1.34, 0.138, 454, 981, 6.6, far, 0.17);
        tone(0.09, 221, 337, 0.94, 0.023, right, 0.15, 'triangle');
        tone(0.17, 453, 653, 1.02, 0.008, far, 0.19);
        break;
      case 'stop':
        sound.playRecording('door-steel', at, left, 0.26, 0.76, 0.38, 0.61);
        tone(0, 187, 47, 0.241, 0.178);
        noise(0.016, 0.35, 0.12, 1707, 384, 0.83, left);
        break;
      case 'breath':
        sound.playRecording('eli-breath', at, right, 0.2, 0.89, 0.26, 1.1);
        noise(0.09, 0.78, 0.058, 915, 321, 0.98, close, 0.21);
        break;
      case 'grip':
        noise(0, 0.19, 0.128, 971, 373, 2.62, left);
        tone(0.023, 312, 186, 0.168, 0.029, close, 0.031, 'triangle');
        break;
      case 'pail':
        ring(0.006, 739.99, 0.029, 1.24, left);
        ring(0.154, 622.25, 0.027, 1.79, right);
        noise(0.021, 0.132, 0.106, 2131, 1398, 2.2);
        chord([39, 46, 53], 0.035, 3.51);
        break;
      case 'relay':
        noise(0.003, 0.106, 0.21, 1933, 572, 1.77);
        tone(0.018, 112, 32, 0.45, 0.136);
        ring(0.091, 277.18, 0.031, 1.45, left);
        break;
      case 'release':
        chord([40, 47, 56, 59], 0.067, 2.16);
        ring(0.12, 659.25, 0.028, 1.81, right);
        ring(0.62, 739.99, 0.028, 1.53, left);
        ring(0.85, 830.61, 0.024, 1.41, close);
        break;
    }
  }
  function closeMix(tail = false) {
    if (!stem) return;
    for (const bus of [stem, far, music]) {
      bus.gain.setTargetAtTime(0, sound.context.currentTime, tail ? 0.31 : 0.015);
      setTimeout(() => bus.disconnect(), tail ? 2210 : 135);
    }
    stem = close = far = music = left = right = null;
  }
  return { play, score, close: closeMix };
}
