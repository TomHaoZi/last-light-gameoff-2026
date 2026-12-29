import { bindSoles } from './creature-rig.js';
import {
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  SkinnedMesh,
  Uint8BufferAttribute,
  Uint16BufferAttribute,
  Vector3
} from './vendor/three.module.js';

// Cross sections in millimetres, fitted in Blender to the original skin and
// the outside of the two sleeves. The lower ring tucks under the button strip.
// [half span, front / shoulder / back heights, front and back extents]
const sections = [
  [159, 1342, 1355, 1351, 147, -47],
  [174, 1363, 1386, 1374, 163, -58],
  [182, 1384, 1454, 1411, 162, -67],
  [187, 1398, 1478, 1423, 160, -77],
  [196, 1415, 1494, 1436, 153, -79],
  [191, 1433, 1505, 1454, 138, -75],
  [171, 1453, 1511, 1472, 121, -68],
  [138, 1473, 1516, 1490, 109, -60],
  [103, 1494, 1526, 1506, 97, -51],
  [81, 1504, 1532, 1516, 92, -44],
  [72, 1503, 1526, 1515, 83, -34]
];

const saturate = (x) => Math.min(1, Math.max(0, x));
const signed = (x, power) => Math.sign(x) * Math.abs(x) ** power;

function yokeGeometry(skeleton, lining) {
  const ids = new Map(skeleton.bones.map((bone, index) => [bone.userData.name ?? bone.name, index]));
  const xyz = [],
    uv = [],
    faces = [],
    colors = [],
    joints = [],
    weights = [];
  const pigment = new Color();

  // The seam midway across the deltoid must share the sleeve's weights.
  // Across the chest the same row transfers from ribs to clavicles.
  function bind(x, y, z) {
    const side = x < 0 ? '.R' : '.L';
    const arm = saturate((Math.abs(x) - 64) / 106) * (0.63 + 0.37 * saturate((z + 30) / 75));
    const upper = saturate((y - 1398) / 97);
    const collar = saturate(Math.abs(x) / 95) * upper;
    const a = 0.58 * arm * (0.16 + 0.84 * saturate((y - 1364) / 91));
    const b = 0.235 * arm + 0.086 * collar * (1 - arm);
    const c = 0.18 * collar * (1 - 0.29 * arm);
    const spine = 1 - a - b - c;
    if (arm < 0.06) {
      const h = saturate((y - 1415) / 78 + (0.35 - z / 440));
      const neck = 0.19 * saturate((y - 1488) / 41);
      joints.push(ids.get('spine02'), ids.get('spine01'), ids.get('clavicle' + side), ids.get('neck02'));
      weights.push((1 - h) * (1 - c - neck), h * (1 - c - neck), c, neck);
    } else {
      joints.push(
        ids.get('upperarm01' + side),
        ids.get('shoulder01' + side),
        ids.get('clavicle' + side),
        ids.get('spine01')
      );
      weights.push(a, b, c, spine);
    }
  }

  // Replace each binding quad with a tapered thread ridge. Its four edges
  // stay welded to the cloth, so the stitches cannot float above a moving fold.
  function stitch(b, a) {
    const left = new Vector3().fromArray(xyz, b * 3);
    const right = new Vector3().fromArray(xyz, (b + 1) * 3);
    const across = new Vector3().fromArray(xyz, a * 3).sub(left);
    left.addScaledVector(across, 0.5);
    right.lerp(new Vector3().fromArray(xyz, (a + 1) * 3), 0.5);
    const lift = new Vector3().subVectors(right, left).cross(across).setLength(0.00085);
    const p = xyz.length / 3, q = p + 1;
    for (const t of [0.18, 0.82]) {
      const { x, y, z } = new Vector3().lerpVectors(left, right, t).add(lift);
      xyz.push(x, y, z);
      uv.push(0.5 + x / 0.65, 0.23 + (y - 1.39) / 0.93);
      colors.push(247, 231, 204);
      bind(x * 1000, y * 1000, z * 1000);
    }
    faces.push(b, b + 1, q, b, q, p, b, p, a, a, p, q, a, q, a + 1, a + 1, q, b + 1);
  }

  let previousRow;
  function row(section, ring, shade, flare = 0, stitched = false) {
    const [width, front, shoulder, back, brim, rear] = section;
    const segments = 64,
      base = xyz.length / 3;
    for (let i = 0; i <= segments; i++) {
      const t = (i / segments) * Math.PI * 2,
        c = Math.cos(t),
        s = Math.sin(t);
      const u = signed(s, 0.82);
      const x = (width + flare) * u;
      const fold = Math.sin(14 * t + ring * 0.45) + 0.44 * Math.sin(26 * t - ring * 0.31);
      const side = Math.abs(u) ** 2.7;
      const ridge = saturate((Math.abs(x) - 52) / 24) * saturate((193 - Math.abs(x)) / 57);
      const crown = 11 * ridge * saturate((0.16 - c) / 0.34);
      const y = (c > 0 ? front : back) * (1 - side) + shoulder * side + 1.1 * fold + crown;
      const z = 25 + signed(c, 0.64) * ((c > 0 ? brim - 25 : 25 - rear) + flare + 1.4 * fold);
      xyz.push(x * 0.001, y * 0.001, z * 0.001);
      uv.push(0.5 + x / 650, 0.23 + (y - 1390) / 930);
      pigment.setHex(0xfffaf1).multiplyScalar(shade * (0.94 + 0.04 * fold));
      colors.push(...pigment.toArray().map((v) => Math.round(v * 255)));
      bind(x, y, z);
    }
    if (ring) {
      for (let i = 0; i < segments; i++) {
        const a = base + i,
          b = previousRow + i;
        if (stitched) stitch(b, a);
        else faces.push(b, b + 1, a, b + 1, a + 1, a);
      }
    }
    previousRow = base;
  }

  sections.forEach((section, i) => row(section, i, i === 0 || i === sections.length - 1 ? 0.39 : 0.91));
  // Turned collar with a narrow welt, a shadow beneath and a real return.
  row([113, 1460, 1508, 1486, 123, -69], 0, 0.42);
  row([115, 1463, 1512, 1489, 126, -71], 1, 0.74, 1);
  row([113, 1466, 1515, 1492, 124, -70], 2, 0.97, 1);
  row([111, 1467, 1516, 1493, 124, -69], 3, 0.61);
  row([107, 1470, 1518, 1496, 122, -67], 4, 0.98);
  // A recessed stitch channel just inside the welt, following the same folds.
  row([104.5, 1472.6, 1519.2, 1497.9, 120, -65.4], 4.12, 0.55);
  row([102.4, 1474.8, 1520.2, 1499.5, 118.3, -64.1], 4.22, 0.58, 0, true);
  row([100.7, 1476.6, 1521, 1500.8, 116.9, -63.1], 4.3, 0.93);
  row([86, 1492, 1528, 1512, 105, -54], 5, 0.91);
  row([74, 1507, 1532, 1521, 94, -46], 6, 0.85);
  row([64, 1504, 1523, 1516, 80, -32], 7, 0.47);

  // Carry the hidden sleeve gussets in the same draw as the collar.
  // Their boundary weights match the shoulder exactly, even at full reach.
  if (lining) {
    const { position, skinIndex, skinWeight } = lining.attributes;
    const remap = new Map();
    for (const i of lining.indices) {
      if (!remap.has(i)) {
        remap.set(i, xyz.length / 3);
        const x = position.getX(i),
          y = position.getY(i);
        xyz.push(x, y, position.getZ(i));
        uv.push(0.5 + x / 0.65, 0.23 + (y - 1.39) / 0.93);
        colors.push(154, 146, 134);
        for (let k = 0; k < 4; k++) {
          joints.push(skinIndex.getComponent(i, k));
          weights.push(skinWeight.getComponent(i, k));
        }
      }
      faces.push(remap.get(i));
    }
  }

  if (joints.includes(undefined)) throw new Error('Unbound shoulder seam');
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setAttribute('color', new Uint8BufferAttribute(colors, 3, true));
  geometry.setAttribute('skinIndex', new Uint16BufferAttribute(joints, 4));
  geometry.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}

// Leave the neckline intact. Recess the covered shoulder under both moving
// layers, fading to zero at the sleeve and the exposed back of the neck.
function underlap(geometry, detailed) {
  const { index, attributes } = geometry;
  const { position } = attributes;
  const lining = [],
    skin = [];
  for (let i = 0; i < position.count; i++) {
    const x = Math.abs(position.getX(i)),
      y = position.getY(i),
      z = position.getZ(i);
    if (y < 1.34 || y > 1.561 || x < 0.047 || x > 0.231) continue;
    const seam = saturate((x - 0.047) / 0.03) * saturate((0.231 - x) / 0.042);
    const inset = seam * saturate((y - 1.34) / 0.09) * saturate((1.561 - y) / 0.022);
    position.setY(i, y - inset * 0.034);
    position.setZ(i, z + inset * (0.024 - z) * 0.19);
  }
  // Transfer covered triangles instead of stacking coincident surfaces.
  // The long-distance silhouette uses this same inset, cut inside the seam.
  const inset = detailed ? 0 : 0.019;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    const x = Math.abs(position.getX(a) + position.getX(b) + position.getX(c)) / 3;
    const y = (position.getY(a) + position.getY(b) + position.getY(c)) / 3;
    const throat = 1.486 + 0.049 * saturate((x - 0.068) / 0.049);
    const covered = x > 0.058 + inset && x < 0.246 - inset && y > 1.32 + inset && y < throat - inset;
    (covered ? lining : skin).push(a, b, c);
  }
  geometry.setIndex(skin);
  return { attributes, indices: lining };
}

export function tailorNurse(figure) {
  let coat, lining;
  figure.traverse((mesh) => {
    if (!mesh.isSkinnedMesh) return;
    if (mesh.material.name === 'Mineral skin') {
      const detailed = !mesh.userData.nurseLod;
      const band = underlap(mesh.geometry, detailed);
      if (detailed) lining = band;
    }
    if (/Worn ward shoes|Shift \| (Hardware|Enamel)/.test(mesh.material.name)) bindSoles(mesh);
    if (mesh.material?.name === 'Uniform dye | woven twill' && !mesh.userData.nurseLod) coat = mesh;
    // Retire the two rigid lapel cards and their piping under this collar.
    if (!/Uniform dye \| (piping|folded)/.test(mesh.material?.name)) return;
    const {
      index,
      attributes: { position }
    } = mesh.geometry;
    const keep = [];
    for (let i = 0; i < index.count; i += 3) {
      const v = index.getX(i);
      if (position.getY(v) > 1.397 && Math.abs(position.getX(v)) < 0.13 && position.getZ(v) > 0.088) continue;
      keep.push(v, index.getX(i + 1), index.getX(i + 2));
    }
    mesh.geometry.setIndex(keep);
  });
  if (!coat?.isSkinnedMesh) return;
  const fabric = coat.material.clone();
  fabric.vertexColors = true;
  const yoke = new SkinnedMesh(yokeGeometry(coat.skeleton, lining), fabric);
  yoke.name = 'Rounds | shoulder yoke and rolled collar';
  yoke.bind(coat.skeleton, coat.bindMatrix);
  coat.parent.add(yoke);
}
