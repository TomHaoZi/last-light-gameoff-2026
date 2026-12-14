// The pursuer has one voice. Both silhouettes, the 3D jaw and the mixer read
// the same marks in chase seconds, so muting never changes the performance.
// Offset is time in the source take. Duration and peak are in playback seconds.
function mark(at, kind, take, offset, rate, duration, peak) {
  return { at, kind, file: 'creature-' + take, offset, rate, duration, peak };
}

const calls = [
  mark(0.43, 'howl', 'howl', 0.07, 0.86, 1.93, 0.41),
  mark(4.82, 'snarl', 'growl', 0.72, 1.02, 1.04, 0.43),
  // First the short bark. The second cry starts in the catch of breath.
  // Only in the last aisle do we hear both syllables together.
  mark(8.91, 'scream', 'grab', 0.018, 0.93, 1.44, 0.23),
  mark(13.31, 'snarl', 'exhale', 0, 0.78, 0.88, 0.28),
  mark(17.03, 'howl', 'howl', 1.31, 0.92, 1.92, 0.55),
  mark(21.06, 'scream', 'alert', 0.452, 0.87, 1.84, 0.25),
  mark(25.29, 'snarl', 'growl', 1.56, 0.91, 0.99, 0.5),
  mark(28.72, 'howl', 'howl', 0.33, 1.08, 1.41, 0.34),
  mark(32.43, 'snarl', 'growl', 0.03, 0.79, 1.1, 0.26),
  mark(35.54, 'snarl', 'exhale', 0.045, 1.06, 0.62, 0.14),
  mark(38.91, 'scream', 'alert', 0, 1.02, 1.94, 0.22),
  mark(42.66, 'snarl', 'grab', 0.47, 0.84, 1.08, 0.23)
];

export const PURSUIT_TAKES = [...new Set(calls.map((call) => call.file))];
export const callAt = (elapsed) => calls.findLast((call) => call.at <= elapsed);
export const firstCall = (kind) => calls.find((call) => call.kind === kind);

function swell(t) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export function cryWeight(elapsed) {
  const call = callAt(elapsed);
  if (!call) return 0;
  const time = elapsed - call.at;
  if (time >= call.duration) return 0;
  const jaw = swell(time / call.peak) * swell((call.duration - time) / (call.duration - call.peak));
  if (call.kind === 'snarl') return jaw * 0.54;
  if (call.kind === 'howl') return jaw * 0.81;
  const breath = call.offset ? 0 : swell(1 - Math.abs(time - 0.435) / 0.18);
  return jaw * (1 - 0.76 * breath);
}
