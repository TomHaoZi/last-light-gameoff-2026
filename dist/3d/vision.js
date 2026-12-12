const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

/**
 * Presentation-only injury feedback. Do not soften the scene when the player
 * runs, changes phase, rides the lift or loses integrity: the centre of the
 * image stays as sharp as the rendered world. Only a real hit adds blood to
 * the edges; a small stain remains until the player heals at a lamp.
 */
export function visionState({ hp = 3, hitTime = 0, reduced = false } = {}) {
  const health = clamp(Number.isFinite(hp) ? hp : 3, 0, 3);
  const impact = clamp(Number.isFinite(hitTime) ? hitTime / .78 : 0);
  const lowHealth = 1 - health / 3;
  return {
    bloodEdge: clamp(lowHealth * .39 + impact * (reduced ? .42 : .60)),
    impact: reduced ? 0 : impact,
    lowHealth,
  };
}

/** Audio-only heartbeat envelope; it never distorts the picture. */
export function heartbeat(lowHealth = 0, time = 0) {
  const low = clamp(lowHealth);
  if (low <= .001) return 0;
  const wave = .5 - .5 * Math.cos(time * (3.3 + low * 3.4));
  return low * Math.pow(wave, 2.4);
}
