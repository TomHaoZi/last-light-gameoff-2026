import * as T from 'three';
import { artwork, print } from './cast-finish.js';
import { mill, relief } from './cloth-relief.js';

// The uniform already carries a full skin. Cut the new raised welt and two
// lengths of webbing from that pattern, so they flex with the clavicle and
// neck. All four actors use a single extra geometry and a single shader.
const fittings = new WeakMap();
const { Vector3: V } = T;
const webbing = (u, v) => u > 0.415 && u < 0.525 && v > 0.475 && v < 0.82;

// Keep the MakeHuman source untouched. In these four costumes, replace
// just the flat straps and optionally cut away the upper trousers beneath
// the skirt. Share all the vertex data, including skin and normal maps.
const linings = [new WeakMap(), new WeakMap()];
export function cutUniform(source, skirt) {
  const cache = linings[Number(skirt)];
  if (cache.has(source)) return cache.get(source);
  const g = new T.BufferGeometry(),
    indices = source.index.array,
    keep = [];
  const { uv, position } = source.attributes;
  const y = (i) => position.getY(i);
  const strap = (i) => y(i) > 1.38 && webbing(uv.getX(i), uv.getY(i));
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    if (strap(a) && strap(b) && strap(c)) continue;
    if (skirt && Math.min(y(a), y(b), y(c)) >= 0.506 && Math.max(y(a), y(b), y(c)) <= 1.065) continue;
    keep.push(a, b, c);
  }
  for (const [key, value] of Object.entries(source.attributes)) g.setAttribute(key, value);
  g.setIndex(keep);
  cache.set(source, g);
  return g;
}

// Two fitted edges of the turned neckband, front to back in millimetres.
// Mirror the paper pattern across the centre seam before fitting.
// prettier-ignore
const neckline = [
 [0,1506,86,   0,1487,101],
 [21,1507,84,  27,1489,99],
 [42,1512,78,  51,1494,95],
 [59,1522,71,  68,1504,86],
 [73,1540,51,  85,1529,62],
 [79,1552,31,  92,1545,37],
 [75,1565,6,   92,1560,4],
 [65,1570,-12, 82,1565,-18],
 [47,1572,-24, 57,1560,-37],
 [26,1573,-29, 31,1561,-43],
 [0,1572,-32,  0,1561,-47]
];
function collar() {
  const pattern = neckline.concat(
    neckline
      .slice(1, -1)
      .reverse()
      .map(([x, y, z, a, b, c]) => [-x, y, z, -a, b, c])
  );
  return [0, 3].map(
    (offset) =>
      new T.CatmullRomCurve3(
        pattern.map((p) => new V().fromArray(p, offset).multiplyScalar(0.001)),
        true
      )
  );
}

// Keep the four dominant weights from a smooth local blend of adjacent anchors.
// Nearest-vertex assignment kinks the collar on a turned shoulder.
// Only these joints are animated in the shoulder and neck region of this
// performance. Combine influences whose skinning matrices are identical.
// Otherwise the upper arm can drop from fourth to fifth weight when the
// neckline approaches the shoulder, making a sharp step in a raised strap.
function drivingBones(skeleton) {
  const moving = new Set(['root','spine02','neck02','head','upperarm01.L','upperarm01.R']);
  const index = new Map(skeleton.bones.map((b,i) => [b,i]));
  return skeleton.bones.map(bone => {
    let b = bone;
    while (index.has(b.parent) && !moving.has(b.userData.name ?? b.name)) b = b.parent;
    return index.get(b);
  });
}

function skinAt(attributes, drivers, candidates, point, indices, weights) {
  const { skinIndex, skinWeight } = attributes;
  const joint = new Map();
  for (const { i, p } of candidates) {
    const part = Math.exp(-point.distanceToSquared(p) / 0.00057);
    if (part < 1e-6) continue;
    for (let j = 0; j < 4; j++) {
      const key = drivers[skinIndex.getComponent(i, j)];
      const influence = part * skinWeight.getComponent(i, j);
      joint.set(key, (joint.get(key) ?? 0) + influence);
    }
  }
  const kept = [...joint].sort((a,b) => b[1]-a[1]).slice(0,4);
  const sum = kept.reduce((n, pair) => n + pair[1], 0);
  for (let j = 0; j < 4; j++) {
    indices.push(kept[j]?.[0] ?? 0);
    weights.push((kept[j]?.[1] ?? 0) / sum);
  }
}

export function tailor(source, skeleton) {
  if (fittings.has(source)) return fittings.get(source);
  const drivers = drivingBones(skeleton);
  const attributes = source.attributes,
    { uv, position } = attributes;
  const bibs = [[], []],
    neck = [];
  for (let i = 0; i < position.count; i++) {
    const p = new V().fromBufferAttribute(position, i);
    const u = uv.getX(i),
      v = uv.getY(i);
    if (p.y > 1.38 && webbing(u, v)) bibs[Number(p.x > 0)].push({ i, p, v });
    if (p.y > 1.46 && Math.abs(p.x) < 0.1 && v < 0.33) neck.push({ i, p, v });
  }
  const xyz = [],
    seam = [],
    tri = [],
    indices = [],
    weights = [];
  // Duplex edge roll, twill top face, a slightly sunk outer binding.
  const profile = [
    [0, -0.0037],
    [0.013, -0.0005],
    [0.034, 0.00125],
    [0.079, 0.0022],
    [0.17, 0.0025],
    [0.5, 0.0031],
    [0.83, 0.0025],
    [0.921, 0.0022],
    [0.966, 0.00125],
    [0.987, -0.0005],
    [1, -0.0037]
  ];
  const N = profile.length;
  function tape([left, right], anchors, count, rib) {
    let metres = 0;
    const last = left.getPoint(0);
    for (let j = 0; j <= count; j++) {
      const t = j / count,
        l = left.getPoint(t),
        r = right.getPoint(t);
      metres += last.distanceTo(l);
      last.copy(l);
      const tangent = left.getTangent(t).add(right.getTangent(t));
      const normal = r.clone().sub(l).cross(tangent).normalize();
      for (let k = 0; k < N; k++) {
        const [s, rise] = profile[k];
        const p = l
          .clone()
          .lerp(r, s)
          .addScaledVector(normal, rise + (rib ? 0.0005 : 0.0013));
        if (k === 0 && rib) {
          // Turn the back of the collar under the neckline so a head
          // turn cannot show daylight between the cotton and the nape.
          p.set(0.64 * p.x, p.y - 0.016, 0.026 + 0.61 * (p.z - 0.026));
        } else if (!rib) {
          // Seat the binding into the cloth along its local normal, including
          // where the strap turns vertically down the back of the shoulder.
          const edge = k === 0 || k === N - 1;
          const tuck = (edge ? 0.014 : 0.0028) * T.MathUtils.smoothstep(p.y, 1.398, 1.467);
          p.addScaledVector(normal, -tuck);
        } else if (k === N - 1) {
          p.y -= 0.016 * T.MathUtils.smoothstep(p.y, 1.47, 1.54);
        }
        const id = xyz.length / 3;
        skinAt(attributes, drivers, anchors, p, indices, weights);
        xyz.push(p.x, p.y, p.z);
        seam.push(s, metres, rib);
        if (j && k) tri.push(id - N - 1, id - N, id - 1, id - N, id, id - 1);
      }
    }
  }
  if (neck.length > 1) tape(collar(), neck, 72, 1);
  for (const [side, piece] of bibs.entries()) {
    // The MakeHuman suspenders are two UV islands with five columns.
    // Read the actual edge vertices. No dependency on GLB vertex order.
    if (piece.length !== 80) continue;
    piece.sort((a, b) => (side ? 1 : -1) * (a.v - b.v));
    const curves = [[], []];
    for (let i = 0; i < piece.length; i += 5) {
      const row = piece.slice(i, i + 5).sort((a, b) => a.p.x - b.p.x);
      curves[0].push(row[0].p);
      curves[1].push(row.at(-1).p);
    }
    // Fair the width and centre independently. The original pattern has a
    // 16 mm sideways jump at the front shoulder and narrows abruptly there.
    // Preserve its depth and rise, and pin both ends to the original buckles.
    const centre = curves[0].map((p,i) => .5 * (p.x + curves[1][i].x));
    const widths = curves[0].map((p,i) => .5 * (curves[1][i].x - p.x));
    const fair = (a,i) => .24*a[i-1] + .52*a[i] + .24*a[i+1];
    for (let i = 1; i < centre.length - 1; i++) {
      const mid = fair(centre,i);
      const half = .58 * fair(widths,i) + .42 * widths[i];
      // Preserve the original sample positions for the skin-weight lookup.
      curves[0][i] = curves[0][i].clone().setX(mid-half);
      curves[1][i] = curves[1][i].clone().setX(mid+half);
    }
    tape(
      curves.map((p) => new T.CatmullRomCurve3(p)),
      piece,
      55,
      0
    );
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute('stitch', new T.Float32BufferAttribute(seam, 3));
  g.setAttribute('skinWeight', new T.Float32BufferAttribute(weights, 4));
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(indices, 4));
  g.setIndex(tri);
  g.computeVertexNormals();
  fittings.set(source, g);
  return g;
}

const thread = /* glsl */ `
varying vec3 threadUV;
float fibres(float x) {
  return sin(6.283185*x)*(1.-smoothstep(.12,.55,fwidth(x)));
}
vec3 webbing(vec3 cloth) {
  float s=threadUV.x,t=threadUV.y,rib=threadUV.z;
  float edge=min(s,1.-s);
  float stitches=abs(edge-.148);
  float aa=.008+fwidth(s)*.65;
  float row=1.-smoothstep(.012,.021+aa,stitches);
  float yarn=.68+.32*fibres(213.*t);
  float grain=.108*fibres(34.*s+622.*t)+.062*fibres(22.*s-779.*t);
  vec3 dyed=mix(cloth*.55,vec3(.238,.168,.101),rib);
  dyed*=.66+.36*smoothstep(.013,.117,edge)+grain+.17*rib*fibres(t*598.);
  dyed*=1.-.35*(1.-smoothstep(.014,.044+aa,stitches));
  return mix(dyed,vec3(.403,.295,.167),row*yarn*.78/(1.+aa*31.));
}
`;
export function bindTrim(mesh, colour) {
  const band = mesh.clone(false);
  band.name = 'Folded rib and suspender webbing';
  band.geometry = tailor(mesh.geometry, mesh.skeleton);
  band.frustumCulled = false;
  const material = (band.material = new T.MeshStandardMaterial({
    color: colour, roughness: .88, side: T.DoubleSide, shadowSide: T.FrontSide
  }));
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 stitch; varying vec3 threadUV;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nthreadUV=stitch;');
    shader.fragmentShader =
      relief + thread +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float edge=min(threadUV.x,1.-threadUV.x);
        float occlusion=smoothstep(.002,.115,edge);
        float roll=(.72+.28*fibres(threadUV.y*213.))*
          (1.-smoothstep(.011,.05,abs(edge-.148)));
        float reliefM=.00013*roll+.000025*fibres(threadUV.x*34.+threadUV.y*622.);
        diffuseColor.rgb=webbing(diffuseColor.rgb);`
      ).replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal=surfaceHeight(normal,-vViewPosition,reliefM);'
      ).replace(
        '#include <opaque_fragment>',
        `// The returned seam sits against cotton, out of direct window light.
        outgoingLight=(outgoingLight-totalSpecular*(.984-.40*occlusion))*(.55+.45*occlusion);
        #include <opaque_fragment>`
      );
  };
  material.customProgramCacheKey = () => 'cast-tailoring';
  mesh.parent.add(band);
}
// Make the washed cotton respond to the position of the shoulder seams.
// The phase is in the bind pose, so folds do not swim across a bent chest.
const cotton = /* glsl */ `
varying vec3 cut;
uniform vec3 undershirt;
uniform sampler2D embroidery;
uniform float nameTape;
vec3 workwear(vec3 cloth,vec3 dye,vec2 uv,out float rise,out float nap) {
  vec3 p=cut-vec3(0.,1.506,.018);
  float lengthwise=dot(dye,vec3(.29,.54,.17));
  vec3 bib=cloth*(.34+1.37*lengthwise);
  float tee=step(.32,uv.x)*step(uv.x,.69)*step(uv.y,.332)*step(-.396,p.y);
  float x=abs(p.x);
  float radius=length(vec2(p.x,1.17*p.z));
  float shoulder=length(vec2(x-.179,p.y+.042));
  float collar=smoothstep(.067,.135,radius);
  float wide=twill((x-.123-.58*p.y)*91.+twill(p.y*53.)-.8*twill(37.*p.x));
  float pulled=twill((p.y-.71*x)*161.+sin(43.*p.z)+2.7*wide);
  float tension=(.149+.072*wide)*exp(-8.5*shoulder)+.028;
  float fibre=herringbone(1000.*vec2(p.x+.39*p.z,p.y+.21*p.z));
  float press=1.-.17*(1.-smoothstep(.0,.016,abs(x-.098+.196*min(p.y,0.))));
  float slub=twill(p.y*792.+23.*wide);
  float grain=.091*fibre+.029*slub;
  float fold=.81+.45*lengthwise+(.39*wide+.61*pulled)*tension+grain;
  float stitch=x-.203+.15*p.y-.084*p.z;
  float seam=1.-.44*exp(-abs(stitch)*478.);
  float rolled=piping(stitch+.003,.0014)+piping(stitch+.007,.0014);
  float threads=rolled*(.81+.19*twill(1586.*p.y));
  rise=.000067*fibre+.000060*slub+.00062*threads+.00062*tension*pulled;
  nap=.075*fibre-.053*threads;
  float work=1.-.31*exp(-abs(radius-.105)*105.)*smoothstep(-.053,.005,p.y);
  vec3 flax=undershirt*fold*press*mix(.55,1.,collar)*mix(seam,1.,smoothstep(-.033,.02,p.y));
  vec2 tape=(cut.xy-vec2(.022,1.422))/vec2(.083,.027)+.5;
  vec4 badge=texture2D(embroidery,tape);
  flax=mix(flax,badge.rgb*(fold+grain),badge.a*nameTape*step(.09,cut.z));
  bib*=.98+.19*fibre+.09*slub+.037*pulled;
  flax*=work;
  return mix(bib,flax,tee)+threads*vec3(.117,.081,.052);
}
`;

// The name follows the knit through a shoulder turn. A rigid badge attached
// to the chest bone would disappear into the shirt when Gary bends over.
let embroidery;
function wovenName() {
  return (embroidery ??= artwork(384, 128, (c, w, h) => {
    c.beginPath();
    if (c.roundRect) c.roundRect(12, 8, w - 24, h - 16, 23);
    else c.rect(12, 8, w - 24, h - 16);
    c.fillStyle = '#192730';
    c.fill();
    c.lineWidth = 7;
    c.strokeStyle = '#ac7546';
    c.stroke();
    c.setLineDash([5, 4]);
    c.lineWidth = 2;
    c.strokeStyle = '#fddbaa';
    c.stroke();
    print(c, 'G A R Y', w / 2, h / 2 + 4, 73, '#f2d6a1', 'Georgia');
  }));
}

export function dyeUniform(original, cloth, index) {
  const tape = wovenName();
  cloth.normalMap = original.normalMap;
  cloth.normalScale.setScalar(0.75);
  cloth.map = original.map;
  cloth.onBeforeCompile = (shader) => {
    shader.uniforms.undershirt = { value: new T.Color([0xad997b, 0xb5b19e, 0xb6a590, 0x959a84][index]) };
    shader.uniforms.embroidery = { value: tape };
    shader.uniforms.nameTape = { value: Number(index === 0) };
    shader.vertexShader =
      'varying vec3 cut;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncut=position;');
    shader.fragmentShader =
      relief + mill + cotton +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `float liftM,nap;
         diffuseColor.rgb=workwear(diffuseColor.rgb,texture2D(map,vMapUv).rgb,vMapUv,liftM,nap);`
      ).replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+nap,.54,.98);'
      ).replace(
        '#include <normal_fragment_maps>',
        '#include <normal_fragment_maps>\nnormal=surfaceHeight(normal,-vViewPosition,liftM);'
      );
  };
  cloth.customProgramCacheKey = () => 'cast-workwear';
}
