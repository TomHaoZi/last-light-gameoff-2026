import { makeMemoryScore } from './3d/film-sound.js';
import { REEL } from './3d/last-minute.js';

const pieces = new Map([
  ['clock', 'opening'],
  ['ending-normal', 'normal'],
  ['ending-complete', 'complete']
]);
export function scored(id) {
  return pieces.has(id);
}

// In Classic, a cut can be advanced by hand. Follow the shot clock instead
// of queuing a whole piece. A skip must not stack the skipped notes or keep
// a previous story playing over a new attempt.
export function classicScore(s) {
  const ctx = s.ctx;
  const voices = makeMemoryScore({
    samples: s.samples,
    context: ctx,
    get muted() {
      return s.muted || !s.focus;
    },
    trackVoice(src, nodes) {
      src.onended = () => {
        src.disconnect();
        for (const n of nodes) n.disconnect();
      };
    },
    noise(at, d, g, f, q, dest) {
      s.noise(at, d, g, f, dest, q);
    },
    tone(at, f, end, d, g, dest) {
      s.tone(f, end, at, d, g, 'sine', dest);
    }
  });
  let kind, position, bus;
  function close(duration) {
    if (!bus) return;
    const last = bus;
    bus = null;
    last.gain.setTargetAtTime(0, ctx.currentTime, duration);
    setTimeout(() => last.disconnect(), duration * 6500 + 100);
  }
  return (scene, playing) => {
    const now = ctx.currentTime;
    const next = pieces.get(scene?.id);
    if (kind !== next || !playing) {
      close(playing ? 0.2 : 0.018);
      kind = next;
      position = playing ? 0 : null;
    }
    if (!kind || !playing) return;
    const t = ((scene.beat + scene.time / (kind === 'opening' ? 3.6 : 4.2)) * REEL[kind]) / scene.beats;
    if (position != null && (t < position || t - position > 0.24)) {
      close(0.051);
      position = t - 0.025;
    }
    const gain = 0.92 * s.volumes.music;
    if (!bus) {
      bus = ctx.createGain();
      bus.gain.value = gain;
      bus.connect(s.guidanceMusic);
    } else if (bus.target !== gain) bus.gain.setTargetAtTime(gain, now, 0.022);
    bus.target = gain;
    if (position != null) voices(kind, position, t, bus);
    position = t;
  };
}

// Small contact sounds are deliberately dry. Long, ringing surfaces stay
// below the line and leave space for the radio and the high piano.
export function cutFoley(a, name, t) {
  switch (name) {
    case 'nib': {
      for (const [delay, f, level] of [
        [0, 2900, 0.046],
        [0.053, 1940, 0.031],
        [0.16, 3410, 0.041]
      ]) {
        a.noise(t + delay, 0.089, level, f, a.sfx, 1.38);
        a.noise(t + delay + 0.012, 0.083, level * 0.66, 1090);
      }
      a.tone(418, 301, t, 0.105, 0.023, 'triangle');
      break;
    }
    case 'ink-line':
      a.noise(t, 0.39, 0.048, 1804, a.sfx, 1.77);
      a.noise(t + 0.052, 0.32, 0.025, 3460);
      a.tone(685, 311, t, 0.18, 0.023, 'triangle');
      break;
    case 'aux-relay':
      a.tick(t, 0.049);
      a.clunk(t + 0.054, 0.106);
      a.tone(72, 61, t + 0.089, 0.63, 0.046);
      a.playFoley('office-ballast', t + 0.12, 0.19, 0.87, 0, 0.69);
      break;
    case 'line-open':
      a.tick(t, 0.061);
      a.noise(t + 0.02, 0.64, 0.043, 2170, a.sfx, 1.34);
      a.tone(391, 388, t + 0.05, 0.59, 0.022, 'triangle');
      break;
    case 'receiver':
      a.stopPhone();
      a.noise(t, 0.166, 0.049, 864);
      a.tone(611, 292, t, 0.161, 0.034, 'triangle');
      a.clunk(t + 0.04, 0.067);
      break;
    case 'slide-box':
      a.noise(t, 0.63, 0.08, 318, a.sfx, 2.08);
      a.noise(t + 0.159, 0.62, 0.056, 1733);
      a.tone(204, 137, t + 0.11, 0.59, 0.033, 'triangle');
      break;
    case 'porcelain':
      a.tick(t, 0.065);
      a.clunk(t + 0.04, 0.072);
      a.tone(805, 803, t + 0.05, 0.62, 0.021);
      break;
    case 'pump':
      a.whirr(t, 0.028, true);
      a.clunk(t, 0.09);
      a.playFoley('archive-mechanism', t + 0.11, 0.24, 0.72, 0, 0.87);
      break;
    case 'latch-slide':
      a.playFoley('archive-mechanism', t, 0.21, 0.91, 0, 0.85);
      a.tone(173, 59, t, 0.77, 0.064);
      a.noise(t + 0.04, 0.69, 0.056, 645);
      break;
    case 'hook':
      a.tick(t, 0.066);
      a.kick(t + 0.032, 0.143);
      a.tone(342, 321, t + 0.05, 0.59, 0.036, 'triangle');
      break;
    case 'iron-hit':
      a.kick(t, 0.119);
      a.noise(t + 0.018, 0.22, 0.071, 904);
      a.tone(171, 158, t + 0.02, 0.57, 0.044, 'triangle');
      a.tone(408, 393, t + 0.08, 0.39, 0.019);
      break;
  }
}
