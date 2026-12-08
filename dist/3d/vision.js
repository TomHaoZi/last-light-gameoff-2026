const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

/**
 * Presentation-only vision model. It never feeds back into movement, damage or
 * saves; it only drives the lens blur, low-health tint and heartbeat vignette.
 */
export function visionState({ hp = 3, stamina = 1, tension = 0, shift = 0, liftMotion = 0, sprint = false, reduced = false, threatDistance = Infinity } = {}) {
  const health = clamp(Number.isFinite(hp) ? hp : 3, 0, 3);
  const lowHealth = 1 - health / 3;
  const fatigue = 1 - clamp(Number.isFinite(stamina) ? stamina : 1, 0, 1);
  const danger = clamp(Number.isFinite(tension) ? tension : 0, 0, 1);
  const phase = clamp(Number.isFinite(shift) ? shift : 0, 0, 1);
  const ride = clamp(Number.isFinite(liftMotion) ? liftMotion : 0, 0, 1);
  const blur = clamp(
    lowHealth * .64 + danger * .28 + fatigue * .16 + phase * .20 + ride * .12 + (sprint ? .08 : 0),
    0, 1
  );
  // A slower, deeper pulse once integrity is actually missing.
  return {
    lowHealth,
    fatigue,
    danger,
    blur: reduced ? blur * .38 : blur,
    pulse: reduced ? 0 : lowHealth,
    // No continuous film grain. Interference is a quiet, bounded threat cue
    // requiring both an alerted creature and actual close proximity.
    grain: reduced ? 0 : clamp((danger - .45) / .55) * clamp((6 - threatDistance) / 4),
  };
}

/** Bounded 0..1 heartbeat envelope used by the post shader and HUD. */
export function heartbeat(lowHealth = 0, time = 0) {
  const low = clamp(lowHealth);
  if (low <= .001) return 0;
  const wave = .5 - .5 * Math.cos(time * (3.3 + low * 3.4));
  return low * Math.pow(wave, 2.4);
}
