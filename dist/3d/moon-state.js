const clamp = (value, min = 0, max = 1) => Math.max(min, Math.min(max, value));

// The moon hangs to the west of the rooftop exit in the authored sky. Keep the
// direction and the shader halo in one place so the disc and the glow agree.
export const MOON_DIRECTION = Object.freeze({ x: .28, y: .33, z: -.75, length: Math.hypot(.28, .33, .75) });

/**
 * Pure presentation values for the sky. `blood` is stronger on the rooftop and
 * deepens as the final handover is completed; the disc itself only exists at
 * night and fades in with the same clock as the rest of the phase blend.
 */
export function moonState(night = 0, blood = 0, time = 0, reduced = false) {
  const n = clamp(night);
  const b = clamp(blood);
  const breath = reduced ? 1 : .955 + .045 * Math.sin(time * .61);
  const r = .80 + .20 * b;
  const g = .84 - .70 * b;
  const blue = .94 - .80 * b;
  return {
    opacity: n,
    blood: b,
    core: [r * breath, g * breath, blue * breath],
    haloOpacity: n * (.10 + .58 * b) * breath,
    haloScale: (12.5 + 9.5 * b) * (reduced ? 1 : 1 + .02 * Math.sin(time * .33)),
    discScale: 1 + b * .16,
  };
}
