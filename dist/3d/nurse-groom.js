import {
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  Float32BufferAttribute,
  Mesh,
  MeshStandardMaterial,
  Vector3
} from './vendor/three.module.js';

// Measured against the outside of the nurse's linen in the GLB bind pose.
// Four stations per lock, in millimetres. The first stays inside the seam.
const locks = [
  [-62, 1712, 129, -78, 1650, 145, -73, 1589, 131, -83, 1547, 142],
  [-65, 1650, 112, -91, 1617, 104, -76, 1556, 107, -89, 1512, 121],
  [60, 1693, 132, 81, 1655, 137, 71, 1620, 119, 77, 1574, 135],
  [70, 1666, 101, 88, 1621, 112, 87, 1562, 94, 76, 1528, 118],
  [-68, 1652, 39, -91, 1604, 29, -92, 1551, 22, -98, 1487, 52],
  [53, 1640, 24, 87, 1592, 5, 76, 1545, 11, 88, 1496, 36],
  [-44, 1653, -3, -77, 1604, -9, -68, 1567, -16, -79, 1523, -13],
  [42, 1643, 5, 71, 1593, -10, 78, 1560, -4, 62, 1526, -16],
  [-36, 1654, -10, -59, 1583, -14, -62, 1530, -41, -78, 1481, -65],
  [30, 1648, -7, 49, 1589, -30, 36, 1545, -52, 45, 1492, -81],
  [-13, 1653, -16, -27, 1580, -34, -17, 1534, -56, -29, 1494, -67],
  [8, 1640, -7, 9, 1591, -38, -2, 1558, -44, 12, 1515, -58]
].map((path) =>
  Array.from({ length: 4 }, (_, i) => new Vector3().fromArray(path, 3 * i).multiplyScalar(0.001))
);

const fibres = [0x241d1b, 0x342720, 0x160f0d, 0x4d392d, 0x29211b, 0x695143, 0x271c18];
const steps = 12;
const sides = 4;

// Tapered, twisted elliptic sections. Opaque geometry stays sorted even when
// viewed through another lock or reflected in a puddle. One batch per head.
function comb() {
  const xyz = [],
    colour = [],
    binding = [],
    indices = [];
  const pigment = new Color(),
    point = new Vector3();
  for (const [lock, path] of locks.entries()) {
    const curve = new CatmullRomCurve3(path);
    for (let j = 0; j < fibres.length; j++) {
      const phase = j * 2.4 + lock * 1.91;
      // Stay on the open spline. Beyond 1 CatmullRomCurve3 wraps to the scalp.
      const length = j ? 0.8 + 0.2 * Math.sin(phase) : 1;
      const clump = j < 3;
      const start = xyz.length / 3;
      for (let k = 0; k <= steps; k++) {
        const t = k / steps,
          u = t * length * 3;
        curve.getPoint(u / 3, point);
        const radius = (clump ? 0.0031 - 0.00063 * j : 0.00054) * (1 - 0.96 * t * t);
        const wave = phase + t * (1.4 + lock * 0.23);
        const spread = (clump ? 0.0035 : 0.0075) * (1 + 0.85 * t);
        const x = point.x + spread * Math.cos(wave) + 0.0024 * Math.sin(lock + t * 7);
        const z = point.z + spread * Math.sin(wave);
        pigment.setHex(fibres[j]).multiplyScalar(0.42 + 0.53 * t);
        for (let side = 0; side < sides; side++) {
          const angle = wave + Math.PI * 0.5 * side;
          xyz.push(x + radius * Math.cos(angle), point.y, z + radius * Math.sin(angle) * 0.72);
          colour.push(pigment.r, pigment.g, pigment.b);
          binding.push(lock * 4 + Math.min(u, 2.9999));
          if (k === 0) continue;
          const i = start + k * sides + side;
          const next = start + k * sides + ((side + 1) % sides);
          indices.push(i - sides, next - sides, i, next - sides, next, i);
        }
      }
    }
  }
  const shape = new BufferGeometry();
  shape.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  shape.setAttribute('color', new Float32BufferAttribute(colour, 3));
  shape.setAttribute('lockIndex', new Float32BufferAttribute(binding, 1));
  shape.setIndex(indices);
  shape.computeVertexNormals();
  shape.computeBoundingSphere();
  shape.boundingSphere.radius += 0.18;
  return shape;
}

export function fitNurseLocks(figure) {
  let skin;
  figure.traverse((part) => {
    if (!skin && part.isSkinnedMesh) skin = part.skeleton;
  });
  const index = skin?.bones.findIndex((bone) => bone.name === 'head');
  if (index == null || index < 0) return;
  const mesh = new Mesh(comb(), new MeshStandardMaterial({ vertexColors: true, roughness: 0.39 }));
  mesh.name = 'Unravelling | temple and nape';
  mesh.material.name = 'Damp hair';
  mesh.matrixAutoUpdate = false;
  mesh.matrix.copy(skin.boneInverses[index]);
  mesh.userData.nurseLod = 0;
  skin.bones[index].add(mesh);
}

// The GPU interpolates between guide stations. The CPU solves only three
// free links per lock, with no per-frame vertex writes or buffer uploads.
export function createLockMotion(mesh) {
  const links = locks.flatMap((path) =>
    path.map((bind, i) => ({
      bind,
      pinned: i === 0,
      tip: new Vector3(),
      previous: new Vector3(),
      start: new Vector3(),
      target: new Vector3(),
      arc: new Vector3(),
      rest: new Vector3(),
      offset: new Vector3()
    }))
  );
  const delta = new Vector3();
  const tick = 1 / 240;
  let carry = 0;
  let lastFrame = 0;
  function move(seconds, reset, reduced) {
    if (!reset && seconds <= 0) return;
    for (const link of links) {
      link.target.copy(link.bind).applyMatrix4(mesh.matrixWorld);
      if (reset) {
        link.rest.copy(link.target);
        link.tip.copy(link.rest);
        link.previous.copy(link.rest);
        link.arc.set(0, 0, 0);
      } else if (lastFrame) {
        // Reconstruct the small arc through three successive positions. Bound
        // the midpoint correction to 3 mm on a sharp reversal or a hitch.
        delta.subVectors(link.target, link.rest);
        link.arc
          .subVectors(link.rest, link.start)
          .multiplyScalar(seconds / lastFrame)
          .sub(delta)
          .multiplyScalar(seconds / (lastFrame + seconds))
          .clampLength(0, 0.012);
      }
      link.start.copy(link.rest);
    }
    lastFrame = seconds;
    if (reset) carry = 0;
    // Keep a fixed clock for the constraints. A monitor running at 144 Hz
    // used to solve each 1/144 s frame as two ticks at 288 Hz. That changed
    // the balance of drag and inertia as well as the bend at the last link.
    const elapsed = carry + seconds;
    const count = Math.floor(elapsed / tick + 1e-8);
    for (let i = 1; i <= count; i++) {
      const u = Math.min(1, (i * tick - carry) / seconds);
      solve(tick, u, reduced, false);
    }
    carry = Math.max(0, elapsed - count * tick);
    // At a fractional display time, project a copy straight into the
    // output buffers. Never feed the prediction back into Verlet history.
    const preview = carry > 1e-10;
    if (preview) solve(carry, 1, reduced, true);
    for (const link of links) {
      if (link.pinned) link.offset.set(0, 0, 0);
      else link.offset.subVectors(preview ? link.offset : link.tip, link.target);
    }
  }

  function solve(dt, u, reduced, preview) {
    const inertia = Math.exp(-dt * (reduced ? 30 : 13)) * (dt / tick);
    let root;
    for (let j = 0; j < links.length; j++) {
      const link = links[j];
      const { previous, start, target, rest, pinned, arc } = link;
      if (u >= 1) rest.copy(target);
      else rest.lerpVectors(start, target, u).addScaledVector(arc, u * (1 - u));
      const tip = preview ? link.offset.copy(link.tip) : link.tip;
      if (pinned) {
        root = tip.copy(rest);
        continue;
      }
      const length = rest.distanceTo(links[j - 1].rest);
      const pull = (4 - (j % 4)) * (reduced ? 460 : 244);
      delta.subVectors(tip, previous).multiplyScalar(inertia);
      if (!preview) previous.copy(tip);
      tip.add(delta).lerp(rest, pull * dt * dt);
      tip.y -= 5.8 * dt * dt;
      delta.subVectors(tip, rest).clampLength(0, length * (j % 4) * 0.58);
      tip.copy(rest).add(delta).sub(root).setLength(length).add(root);
      root = tip;
    }
  }

  return { move, values: links.map((link) => link.offset) };
}
