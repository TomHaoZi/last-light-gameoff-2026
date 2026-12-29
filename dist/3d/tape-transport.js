const LENGTH = 10;
const RATE = 24000;
const TAU = 2 * Math.PI;
const buffers = new WeakMap();
const unit = x => Math.max(0, Math.min(1, x));

// One seekable mono take: resuming partway through a latch or spin-down
// preserves its decay and never re-triggers an earlier contact.
function transportBuffer(context) {
  if (buffers.has(context)) return buffers.get(context);
  const buffer = context.createBuffer(1, RATE * LENGTH, RATE);
  const samples = buffer.getChannelData(0);
  let seed = 0x564853;
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2147483648 - 1;
  };

  // The head makes contact after the carriage locks. Keep the speech band
  // clear: low bearing rumble and a fine hiss that drops out before braking.
  let phase = 0, bearing = 0, prev = 0, older = 0;
  for (let i = 0; i < samples.length; i++) {
    const t = i / RATE;
    const speed = unit((t - .065) / .25) * unit((9.86 - t) / .18);
    const contact = unit((t - .16) / .09) * unit((9.7 - t) / .035);
    const white = noise();
    bearing += .046 * (white - bearing);
    phase += TAU * speed * (81 + .55 * Math.sin(7.3 * t) + .21 * Math.sin(41 * t)) / RATE;
    const roller = .006 * Math.sin(phase) + .0016 * Math.sin(2 * phase + .7);
    samples[i] = speed * (roller + .032 * bearing) + contact * .004 * (white - older);
    older = prev;
    prev = white;
  }

  // A short plastic scrape over the damped knock of the cassette shell.
  function clack(at, duration, bodyHz, level) {
    const start = Math.round(at * RATE);
    const frames = Math.round(duration * RATE);
    let grit = 0;
    for (let i = 0; i < frames; i++) {
      const t = i / RATE, x = i / frames;
      grit += .53 * (noise() - grit);
      const body = Math.sin(TAU * bodyHz * t * (1 - .13 * x));
      const attack = unit(t / .0012);
      samples[start + i] += level * attack * (1 - x) ** 4 * (body * .52 + grit * (1 - x) ** 6);
    }
  }
  clack(0, .13, 168, .112);
  clack(.094, .057, 573, .066);
  clack(9.71, .064, 684, .063);
  clack(9.85, .094, 238, .091);
  buffers.set(context, buffer);
  return buffer;
}

// Offset is elapsed tape time in seconds. Stop on pause/mute, then restart
// from the scene clock rather than letting the transport run under a menu.
export function startTransport(sound, offset = 0) {
  const context = sound?.context;
  if (!context || context.state === 'closed' || !sound.master || sound.paused || sound.muted ||
      !Number.isFinite(offset) || offset >= LENGTH) return () => {};
  offset = Math.max(0, offset);
  const source = context.createBufferSource();
  source.buffer = transportBuffer(context);
  const gain = context.createGain();
  source.connect(gain).connect(sound.master);
  const now = context.currentTime;
  const remaining = LENGTH - offset;
  if (offset > 0) {
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + Math.min(.004, remaining));
  }
  function dispose() {
    source.onended = null;
    source.disconnect();
    gain.disconnect();
  }
  source.onended = dispose;
  source.start(now, offset, remaining);
  return () => {
    if (!source.onended) return;
    source.stop();
    dispose();
  };
}
