import { BufferAttribute, DynamicDrawUsage, Matrix4, Vector3 } from 'three';
import { ease } from './last-minute.js';

// Two tapered thigh/shin colliders move with each actor's own solved legs.
// Evaluate the skirt from the bind shape, never from the previous display
// frame. A skipped shot or a 144 Hz display must give the same silhouette.
const local = new Matrix4();
const probes = Array.from({ length: 2 }, () => [new Vector3(), new Vector3(), new Vector3()]);
const clamp = (x) => Math.max(0, Math.min(1, x));

export function hem(geometry) {
  const pos = geometry.attributes.position;
  const colors = new Float32Array(3 * pos.count);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i),
      seam = y < -0.479 || y > 0.105;
    const dye =
      (seam ? 0.53 : 1) * (0.939 + 0.05 * Math.cos(12 * Math.atan2(pos.getZ(i) - 0.087, pos.getX(i))));
    colors.fill(dye, i * 3, i * 3 + 3);
  }
  pos.setUsage(DynamicDrawUsage);
  geometry.attributes.normal.setUsage(DynamicDrawUsage);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.userData.bind = pos.array.slice();
  geometry.setAttribute('clothRest', new BufferAttribute(geometry.userData.bind, 3));
  return geometry;
}

function clearance(x, y, z, sign, points) {
  const [hip, knee, ankle] = points;
  const a = y > knee.y ? hip : knee,
    b = y > knee.y ? knee : ankle;
  const t = clamp((a.y - y) / Math.max(0.001, a.y - b.y));
  const cx = a.x + (b.x - a.x) * t,
    cz = a.z + (b.z - a.z) * t;
  const radius = 0.107 - 0.019 * ease(0.04, -0.5, y);
  const offset = Math.abs(x - cx) / radius;
  if (offset >= 1.53) return 0;
  const arc = radius * Math.sqrt(Math.max(0.03, 1 - 0.41 * offset * offset));
  const overlap = sign * (cz - z) + arc + 0.023;
  return Math.max(0, overlap) * (1 - ease(1, 1.53, offset));
}

export function drape(actor, beat, strength) {
  const { coat, hips, sides } = actor;
  local.copy(hips.matrixWorld).invert();
  for (let i = 0; i < 2; i++) {
    const { top, mid, tip } = sides[i].leg;
    top.getWorldPosition(probes[i][0]).applyMatrix4(local);
    mid.getWorldPosition(probes[i][1]).applyMatrix4(local);
    tip.getWorldPosition(probes[i][2]).applyMatrix4(local);
  }
  const g = coat.geometry,
    pos = g.attributes.position,
    rest = g.userData.bind;
  for (let j = 0; j < pos.count; j++) {
    const i = j * 3,
      y = rest[i + 1],
      drop = ease(0.015, -0.49, y),
      spring = drop * strength;
    const along = Math.sin(beat - 0.61 * drop),
      knee = Math.cos(beat - 0.45 * drop) * Math.sign(rest[i]);
    const x = rest[i] - 0.024 * spring * along;
    const z = rest[i + 2] + spring * (0.026 * along + 0.038 * knee + 0.013 * Math.sin(2 * beat - 0.5 + x * 12));
    const side = Math.sign(rest[i + 2] - 0.081);
    const force =
      Math.max(clearance(x, y, z, side, probes[0]), clearance(x, y, z, side, probes[1])) * ease(0.04, -0.12, y);
    pos.setXYZ(j, x, y + spring * (0.011 * along + 0.016 * knee) + force * 0.19, z + side * force);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
}
