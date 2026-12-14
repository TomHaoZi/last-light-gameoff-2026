const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// A cycle is two footfalls. The Archive's short drag and long step span
// 1.62 + 2.34 metres. Lengthen the stride at speed instead of spinning the
// limbs faster on every metre of a charge or an offscreen correction.
export function strideLength(speed) {
  const patrol = 0.8 + 0.228 * speed;
  const rush = Math.min(3.96, 1.27 + 0.288 * speed);
  return Math.max(speed / 2.78, mix(patrol, rush, smooth(1.7, 3.8, speed)));
}

export function strideAngle(metres, seconds) {
  if (!(seconds > 0 && metres > 0)) return 0;
  return (2 * Math.PI * metres) / strideLength(metres / seconds);
}

function contactSpan(speed, length) {
  return mix(0.252, 0.245 / length, smooth(1.72, 3.15, speed));
}

// Map both editions' sole plants to monotonically increasing footfalls.
// Audio may skip a contact at low FPS but never replays a backlog.
export function stepIndex(phase, speed) {
  return Math.floor(phase / Math.PI + 2 * contactSpan(speed, Math.min(4.1, strideLength(speed))));
}

// Move backwards at ground speed through stance. Match that tangent at
// both ends of the cubic recovery, with a higher lift just after toe-off.
export function footArc(phase, speed, out) {
  const length = Math.min(4.1, strideLength(speed));
  // Patrol has double support. Flight starts only as the pace breaks into a run.
  const span = contactSpan(speed, length);
  const cycle = phase - Math.floor(phase);
  out.stance = cycle <= span || cycle >= 1 - span;
  if (out.stance) {
    out.forward = (cycle > 0.5 ? 1 - cycle : -cycle) * length;
    out.lift = 0;
  } else {
    const t = (cycle - span) / (1 - 2 * span);
    const tangent = t * (1 - t) * (1 - 2 * t);
    out.forward = length * (span * (2 * t * t * (3 - 2 * t) - 1) - (1 - 2 * span) * tangent);
    out.lift = (0.085 + 0.25 * smooth(1, 8, speed)) * Math.sin(t * Math.PI) ** 2 * (1.36 - 0.72 * t);
  }
  return out;
}
