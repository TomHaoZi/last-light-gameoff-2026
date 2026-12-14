import * as T from 'three';
import { gate, articulation } from './last-minute.js';
import { randomStream } from './cast-finish.js';

// Samples taken on the upper lid of the service worker, in millimetres.
// The outer corner moves less than the centre. Match that falloff or the
// tips will separate from the skin when the actor blinks.
const rim = [
  [20.3, 1681.9, 144.4, 0.225],
  [23.5, 1682.7, 145, 0.603],
  [27.2, 1683.7, 145.8, 0.833],
  [31.2, 1684, 146.3, 0.922],
  [35, 1683.6, 145.8, 0.937],
  [38.4, 1682.9, 144.7, 0.952],
  [41.4, 1682.3, 143, 0.831],
  [43.3, 1681.6, 141.2, 0.619],
  [44.6, 1680.8, 138.8, 0.357]
];
const fitted = new WeakMap();
const hair = new T.MeshStandardMaterial({
  color: 0x281915,
  roughness: 0.82,
  transparent: true,
  opacity: 0.68,
  depthWrite: false,
  side: T.DoubleSide,
  forceSinglePass: true
});

function strands(skeleton, joints) {
  const random = randomStream(151);
  const points = [],
    bones = [],
    weights = [],
    faces = [];
  const head = skeleton.bones.indexOf(joints.get('head'));
  for (const dir of [1, -1]) {
    const side = dir > 0 ? 'L' : 'R';
    const lid = skeleton.bones.indexOf(joints.get('orbicularis03.' + side));
    const corner = skeleton.bones.indexOf(joints.get('orbicularis04.' + side));
    for (let i = 0; i < 49; i++) {
      const u = (i + 0.18 + 0.58 * random()) / 49;
      const s = u * (rim.length - 1),
        index = Math.floor(s);
      const [x, y, z, weight] = rim[index].map((value, k) =>
        T.MathUtils.lerp(value, rim[index + 1][k], s - index)
      );
      const lower = 0.18 * Math.max(0, s - 7);
      const length = (0.73 + random() * 0.41) * (0.55 + 0.52 * Math.sin(Math.PI * u));
      const lean = 2.8 * u - 0.4 + random() * 0.57;
      const curl = 1.02 + 1.17 * random();
      for (let j = 0; j <= 4; j++) {
        const t = j / 4;
        const offset = points.length / 3;
        const r = 0.174 * (1 - 0.88 * t);
        for (const side of [-1, 1]) {
          points.push(
            dir * (x + lean * t * length + side * r) * 0.001,
            (y + 0.7 + length * t * (curl * t - 0.34) + side * r * 0.28) * 0.001,
            (z - 0.54 + length * t * (5.11 - 0.79 * t)) * 0.001
          );
          bones.push(lid, head, corner, 0);
          weights.push(weight, 1 - weight - lower, lower, 0);
        }
        if (j) faces.push(offset - 2, offset - 1, offset, offset, offset - 1, offset + 1);
      }
    }
  }
  const geometry = new T.BufferGeometry().setIndex(faces);
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geometry.setAttribute('skinIndex', new T.Uint16BufferAttribute(bones, 4));
  geometry.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  geometry.computeVertexNormals();
  return geometry;
}

export function attachLashes(skin, joints) {
  const strip = skin.clone(false);
  if (!fitted.has(skin.geometry)) fitted.set(skin.geometry, strands(skin.skeleton, joints));
  strip.name = 'Lid fringe';
  strip.material = hair;
  strip.geometry = fitted.get(skin.geometry);
  strip.castShadow = false;
  skin.parent.add(strip);
  return strip;
}

let eyes;
function iris() {
  if (eyes) return eyes;
  const atlas = document.createElement('canvas');
  atlas.width = atlas.height = 512;
  const c = atlas.getContext('2d'),
    rand = randomStream(34);
  c.fillStyle = '#ba9882';
  c.fillRect(0, 0, 512, 512);
  {
    const x = 0.5,
      y = 0.5;
    c.save();
    c.translate(x * 512, y * 512);
    const bed = c.createRadialGradient(0, 0, 0, 0, 0, 154);
    for (const [f, col] of [
      [0, '#d9d4c9'],
      [0.6, '#bbb0a5'],
      [0.79, '#ad8e85'],
      [1, '#8c6359']
    ])
      bed.addColorStop(f, col);
    c.fillStyle = bed;
    c.beginPath();
    c.arc(0, 0, 154, 0, Math.PI * 2);
    c.fill();
    // Broken capillary arcs stay in the sclera, under the iris layer.
    for (let i = 0; i < 29; i++) {
      c.rotate(0.219 + rand() * 0.058);
      c.beginPath();
      c.moveTo(146, 0);
      const y = 14 * rand() - 7;
      c.bezierCurveTo(123, y, 116, -y, 108, 1.23 * y);
      c.quadraticCurveTo(102, y * 1.38, 62 + rand() * 37, y * 0.52);
      c.lineWidth = 0.37 + rand() * 0.83;
      c.strokeStyle = i % 3 ? '#a14d452a' : '#93412c47';
      c.stroke();
    }
    const disc = c.createRadialGradient(0, 0, 0, 0, 0, 57);
    for (const [f, col] of [
      [0, '#110e0c'],
      [0.5, '#1c100a'],
      [0.55, '#a57342'],
      [0.82, '#785231'],
      [0.94, '#352315'],
      [1, '#211815']
    ])
      disc.addColorStop(f, col);
    c.fillStyle = disc;
    c.beginPath();
    c.arc(0, 0, 57, 0, Math.PI * 2);
    c.fill();
    for (let n = 0; n < 182; n++) {
      c.rotate(0.035);
      c.beginPath();
      c.moveTo(28 + rand() * 8, 0);
      c.lineTo(51 + rand() * 4, rand() * 2);
      c.strokeStyle = n % 3 ? '#daa16842' : '#150f0887';
      c.stroke();
    }
    c.restore();
    // The tarsal edge casts a soft shadow on the white of the eye.
    const upper = c.createLinearGradient(0, 194, 0, 306);
    upper.addColorStop(0, '#201210e3');
    upper.addColorStop(0.44, '#30151363');
    upper.addColorStop(0.68, '#35171016');
    upper.addColorStop(1, '#30100e3d');
    c.fillStyle = upper;
    c.fillRect(0, 0, 512, 512);
  }
  const tex = new T.CanvasTexture(atlas);
  tex.flipY = false;
  tex.colorSpace = T.SRGBColorSpace;
  eyes = new T.MeshStandardMaterial({ map: tex, roughness: 0.245, metalness: 0 });
  // A thin tear film reflects the actual practical lights. The small
  // highlights cross the iris during a glance rather than turning with it.
  eyes.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `#if NUM_POINT_LIGHTS > 0
        vec3 reflection=reflect(-normalize(vViewPosition),normal);
        vec3 glint=vec3(0.);
        for(int i=0;i<NUM_POINT_LIGHTS;i++) {
          vec3 offset=pointLights[i].position+vViewPosition;
          float d2=dot(offset,offset);
          float angle=max(0.,1.-dot(offset*inversesqrt(max(.001,d2)),reflection));
          float aperture=.0036+fwidth(angle)*.58;
          glint+=pointLights[i].color*(exp(-angle/aperture)/(.68+d2));
        }
        outgoingLight+=min(glint*.40,vec3(.96));
      #endif
      #include <opaque_fragment>`
    );
  };
  eyes.customProgramCacheKey = () => 'cast-cornea';
  return eyes;
}

// The worker has an inner iris and a second, formerly opaque corneal shell.
// Give the *outside* a continuous projection with a single clear highlight.
const projections = new WeakMap();
export function fitEyes(mesh) {
  const source = mesh.geometry;
  mesh.material = iris();
  if (projections.has(source)) {
    mesh.geometry = projections.get(source);
    return;
  }
  const geo = source.clone();
  const { position: p, uv } = geo.attributes;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) - Math.sign(p.getX(i)) * 0.0305;
    uv.setXY(i, 0.5 + x / 0.052, 0.5 - (p.getY(i) - 1.6819) / 0.052);
  }
  projections.set(source, geo);
  mesh.geometry = geo;
}

// Lead a head turn with the eyes, then let the brow and mouth catch up.
// The beats are absolute, including partial blinks across a cut or replay.
export function expression(joints, index, tension = new T.Vector2()) {
  const jaw = joints.get('jaw');
  const sides = ['L', 'R'].map((side, i) => {
    const bone = (name) => joints.get(name + '.' + side);
    const brow = bone('oculi01'),
      lip = bone('oris03'),
      cheek = bone('levator05');
    return {
      dir: i ? -1 : 1,
      brow,
      lip,
      cheek,
      eye: bone('eye'),
      eyeZ: bone('eye').position.z,
      upper: bone('orbicularis03'),
      lower: bone('orbicularis04'),
      browY: brow.position.y,
      lipY: lip.position.y,
      cheekY: cheek.position.y
    };
  });
  return (frame, glance, bend, breath) => {
    const { time: t, intro } = frame;
    const gary = index === 0;
    const voice = gary ? articulation(frame) : 0;
    const concern = intro && gary ? gate(t, 7.66, 8.28, 9.14, 10.34) : 0;
    const recognition = index === 1 || index === 2 ? gate(t, 4.21, 4.73, 5.08, 5.84) : 0;
    const lift = gary && !intro ? gate(t, 8.65, 9.38, 10.52, 11.57) : recognition;
    const nod = gary && !intro ? gate(t, 9.12, 9.47, 9.56, 10.16) : 0;
    const listen = gary && intro ? gate(t, 7.64, 7.8, 8.46, 9.64) : 0;
    const release = gary && !intro ? gate(t, 8.47, 8.76, 9.26, 9.9) : 0;
    const settle = gary && !intro ? gate(t, 8.18, 8.48, 8.77, 9.18) : 0;
    const at = gary ? (intro ? 8.93 : 9.55) : index === 1 ? 3.78 : 5.26;
    // The eyes find the release bar a beat before the turn. The startled
    // intake breaks the lip seal, and the jaw settles after the change of mind.
    const findBar = gary && intro ? gate(t, 8.64, 8.725, 8.97, 9.34) : 0;
    const inhale = gary && intro ? gate(t, 8.26, 8.53, 8.75, 9.36) : 0;
    tension.set(0.63 * concern + 0.37 * inhale + .28 * voice, lift);
    jaw.rotation.x =
      -0.035 + 0.064 * concern + 0.009 * breath + 0.037 * release + 0.017 * Number(!gary) + 0.032 * inhale + .189 * voice;
    for (const side of sides) {
      const { dir } = side;
      const phase = t - at + 0.003 * dir;
      const blink = gate(phase, -0.081, -0.012, 0.024, 0.15);
      // The open eyelid follows the expression. At full closure both
      // lids meet even under a raised eyebrow, with the inner rim leading.
      const upper = 0.029 * lift + 0.073 * settle - 0.086 * concern;
      side.upper.rotation.x = upper + (0.493 - upper) * blink;
      side.eye.position.z = side.eyeZ - 0.00095 * blink;
      side.upper.rotation.z = 0.1 * dir * blink;
      side.lower.rotation.x = -0.122 * blink - 0.058 * lift;
      side.brow.position.y =
        side.browY + 0.0057 * concern + 0.0015 * dir * listen - 0.0023 * settle + 0.0011 * lift;
      side.cheek.position.y = side.cheekY + 0.0031 * lift;
      side.lip.position.y = side.lipY - 0.0019 * concern + (0.0046 + 0.00074 * dir) * lift
        - (.0029 + dir * .00039) * voice;
      side.eye.rotation.set(
        0.061 + 0.173 * bend + 0.061 * settle - 0.056 * release - 0.063 * concern - 0.09 * nod - 0.025 * lift,
        (gary ? 0.083 : 0.51) * glance +
          0.079 * listen -
          0.254 * findBar -
          0.035 * release +
          (gary ? 0.095 * lift : 0) -
          dir * 0.029,
        0
      );
    }
    return nod;
  };
}
