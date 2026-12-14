import { footArc } from './3d/stride.js';
import { cryWeight } from './3d/annex-calls.js';
import { ANNEX_REACH } from './backrooms.js';
import { BLACK, BLOOD, BRASS, line } from './period-pixel.js';

// Side-on worker, in native pixels. x=0 is the pelvis, y=0 is the sole.
const linen = ['#e5dfbd', '#aeb89f', '#778984', '#38494b'];
const coat = ['#8aafad', '#53777e', '#364f61', '#162836'];
const boots = ['#b09266', '#74614c', '#423f38', '#211f23'];
const recess = [coat[1], coat[2], coat[3], BLACK];
const soles = [{}, {}];

function limb(a, x, y, u, v, width, ramp) {
  const r = width >> 1;
  line(a, x - r, y - r, u - r, v - r, ramp[3], width);
  line(a, x - r, y - r, u - r, v - r, ramp[2], width - 1);
  line(a, x - r, y - r, u - r, v - r, ramp[1], width - 2);
  line(a, x - r, y - r, (x + u) / 2 - r, (y + v) / 2 - r, ramp[0]);
}

function leg(a, c, hip, near) {
  const foot = footArc(c.stride / (2 * Math.PI) + (near ? 0 : 0.5), c.speed, soles[+near]);
  // Scissor in flight. The front shin extends well before the heel lands.
  const tuck = c.vault;
  const forward = near ? 2 + 16 * c.flight : -22 + 11 * c.flight;
  const lift = near ? 19 - 13 * c.flight : 6 + 11 * c.flight;
  const x = (c.active ? foot.forward * 20 : near ? -4 : 6) * (1 - tuck) + forward * tuck;
  const y = -3 - foot.lift * 23 * (1 - tuck) - lift * tuck;
  const cloth = near ? coat : recess;
  // Bend the knee towards the exit as the heel recovers under the coat.
  const length = Math.max(0.01, Math.hypot(x, y - hip));
  const bend = Math.sqrt(Math.max(0, 11.45 ** 2 - (length * length) / 4)) / length;
  const knee = x / 2 + (y - hip) * bend;
  const h = (hip + y) / 2 - x * bend;
  limb(a, 0, hip, knee, h, 7, cloth);
  limb(a, knee, h, x, y - 2, 5, cloth);
  const tip = Math.round(Math.min(4, -y - 3) * Math.max(0, Math.min(1, -x / 6)));
  a.rect(x - 2, y - 3, 5, 5, boots[3]);
  a.rect(x - 2, y - 3, 4, 4, boots[near ? 1 : 2]);
  line(a, x - 2, y, x + 3, y + tip, boots[3], 3);
  line(a, x - 2, y, x + 3, y + tip, boots[2], 2);
  a.line(x, y - 1, 3, boots[near ? 0 : 1]);
}

function coatTails(a, y, t, lift) {
  // Overlapping panels trail a different distance behind the belt.
  for (let i = 0; i < 3; i++) {
    const dx = -16 + i * 5;
    const dy = y + 6 + i * 2 - lift * 4 + Math.sin(t - i * 0.68) * (2 + i);
    limb(a, i * 2 - 3, y - 1, dx, dy, 6 - i, i === 1 ? coat : recess);
    a.rect(dx - 3, dy, 5, 2, coat[3]);
    a.rect(dx - 1, dy - 1, 3, 1, coat[1]);
  }
}

function head(a, x, y, jaw, swing) {
  // Cloth edges, a single recessed eye, torn cheek and an articulated jaw.
  a.rect(x - 5, y - 7, 11, 10, BLACK);
  a.rect(x - 3, y - 9, 7, 3, linen[2]);
  a.rect(x - 5, y - 7, 10, 6, linen[1]);
  a.rect(x - 6, y - 5, 4, 7, linen[2]);
  a.line(x - 3, y - 8, 6, linen[0]);
  a.line(x - 5, y - 6, 8, linen[0]);
  a.rect(x - 3, y - 4, 7, 2, linen[2]);
  a.rect(x + 1, y - 4, 5, 3, BLOOD[3]);
  a.rect(x + 3, y - 3, 3, 1, BRASS[0]);
  a.rect(x + 4, y - 1, 3, 2, linen[1]);
  a.rect(x - 1, y - 1, 3, 5, BLOOD[2]);
  a.rect(x - 3, y - 2, 2, 3, BLOOD[1]);
  a.rect(x + 1, y + 1, 5, 4 + jaw, BLOOD[3]);
  a.line(x + 2, y + 1, 4, linen[0]);
  if (jaw > 1) a.line(x + 2, y + 2 + jaw, 3, BLOOD[1]);
  a.line(x + 2, y + 3 + jaw, 4, linen[1]);
  a.line(x + 1, y + 4 + jaw, 4, linen[3]);
  line(a, x - 5, y - 4, x - 13, y - 2 + swing, BLACK, 2);
  line(a, x - 6, y - 5, x - 10, y - 3 + swing, linen[1]);
  line(a, x - 5, y - 2, x - 16, y + 4 - swing, coat[3]);
}

export function drawPursuer(a, c, reduced) {
  const beat = c.stride,
    swing = Math.sin(beat);
  const call = cryWeight(c.elapsed);
  const air = c.vault;
  const pitch = air * (2 * c.flight - 1);
  const snap = reduced ? 0 : call;
  const hip = -24 + Math.round(4 * c.bend - 2 * swing ** 2 - 2 * air);
  const shoulder = hip - 14 + Math.round(air + c.bend - snap * 2);
  const reach = Math.round(20 - (1 - c.danger) * (1 + swing) + air);
  const wrist = shoulder + 6 + Math.round(Math.sin(beat - 0.4) * 2 - c.danger * 7 + pitch * 12);
  a.c.save();
  a.c.translate(Math.round(c.ghostX - a.cam - ANNEX_REACH), Math.round(c.ghostY));
  if (c.vault === 0) a.line(-8, 0, 17, coat[3]);
  leg(a, c, hip, false);
  limb(a, 5, shoulder, 11, shoulder + 8, 6, recess);
  limb(a, 11, shoulder + 8, reach - 5, wrist, 5, linen);
  a.rect(reach - 6, wrist - 2, 4, 5, linen[2]);
  a.line(reach - 3, wrist - 2, 3, linen[0]);
  a.line(reach - 3, wrist, 4, linen[1]);
  a.line(reach - 3, wrist + 2, 2, BLOOD[1]);
  leg(a, c, hip, true);
  coatTails(a, hip - 1, beat * 2 - 0.7, air + pitch * 2.6);
  limb(a, 0, hip - 2, 5, shoulder + 1, 13, coat);
  a.rect(-5, hip - 5, 12, 3, boots[3]);
  a.line(-5, hip - 5, 9, boots[1]);
  a.rect(3, hip - 5, 3, 2, BRASS[1]);
  line(a, 6, shoulder, 8, hip - 6, coat[3]);
  limb(a, 5, shoulder, 8, shoulder - 5, 7, linen);
  const badge = 7 + Math.round(Math.sin(beat - 0.5) * 2 + pitch * 4);
  line(a, 5, shoulder, badge, shoulder + 9, BRASS[2]);
  a.rect(badge - 1, shoulder + 8, 4, 5, BLACK);
  a.rect(badge - 1, shoulder + 8, 3, 4, linen[0]);
  a.line(badge - 1, shoulder + 9, 3, BLOOD[1]);
  head(a, 9 - Math.round(snap * 2), shoulder - 7, Math.round(4 * call), Math.round(swing * 2));

  const elbow = -4 - swing * 4 - air * 2;
  const hand = -3 - swing * 10 - air * 5 + pitch * 6;
  const low = shoulder + 16 - swing * 2 - air * 5 - 5 * swing ** 2;
  limb(a, 1, shoulder + 1, elbow, shoulder + 9, 7, coat);
  limb(a, elbow, shoulder + 9, hand, low, 5, linen);
  a.rect(hand - 2, low, 5, 4, linen[3]);
  a.rect(hand - 2, low, 4, 3, linen[1]);
  a.rect(hand - 3, low + 2, 2, 4, BLOOD[2]);
  a.line(hand, low + 3, 3, linen[2]);
  a.c.restore();
}
