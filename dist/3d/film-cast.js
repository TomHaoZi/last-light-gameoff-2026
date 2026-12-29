// One fitting per actor. The worker rig and the accessories stay shared,
// while face materials, skin transforms and costume cuts belong to the actor.
import * as T from 'three';
import { borrowWorkerForFilm } from './creature.js';
import { bindTrim, cutUniform, dyeUniform } from './workwear.js';
import { hem } from './film-drape.js';
import { dress } from './cloth-relief.js';
import { fingerJoints } from './creature-rig.js';
import { attachLashes, expression, fitEyes } from './film-portrait.js';
import { livingSkin } from './film-skin.js';
import { limb, forearmRoll, palmBasis } from './film-rig.js';

const V = T.Vector3;
const { PI, sin, cos } = Math;

function fabric(colour, roughness = 0.86) {
  return new T.MeshStandardMaterial({ color: colour, roughness, metalness: 0.04 });
}
function attach(g, geo, mat, x, y, z) {
  const mesh = new T.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.castShadow = mesh.receiveShadow = true;
  g.add(mesh);
  return mesh;
}
function fittedRing(layers, folds = 0) {
  const n = 48,
    points = [],
    indices = [];
  layers.forEach(([h, w, depth, cx, cz], i) => {
    for (let j = 0; j < n; j++) {
      const theta = (j * 2 * PI) / n;
      const pleat = 1 + folds * (0.7 + 0.3 * cos(3 * theta)) * sin(12 * theta + 0.41 * i);
      points.push(cx + w * cos(theta) * pleat, h, cz + depth * sin(theta) * pleat);
      if (i) {
        const r = n * (i - 1) + j,
          s = n * (i - 1) + ((j + 1) % n);
        if (h < layers[i - 1][0]) indices.push(r, s, r + n, s, s + n, r + n);
        else indices.push(r, r + n, s, s, r + n, s + n);
      }
    }
  });
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
export async function castMember(scene, index, kit) {
  const model = await borrowWorkerForFilm();
  const gary = index === 0,
    group = new T.Group(),
    joints = new Map();
  group.name = ['Gary', 'Records clerk', 'Her sister', 'Evacuee'][index];
  scene.add(group);
  group.add(model);
  const height = [1.025, 0.948, 0.916, 1.007][index];
  group.scale.set(gary ? 1 : 0.866, height, height);
  const cloth = fabric([0x4c6570, 0x78807a, 0x703832, 0x405452][index]);
  const face = fabric([0xc0876c, 0xc79473, 0xb57058, 0x925c44][index], 0.588);
  const enamel = fabric(0x604a40, 0.6);
  const tension = new T.Vector2();
  const shoes = fabric(0x16191a);
  const trim = fabric(0x877a5a, 0.57);
  let uniform, skin;
  const unused = [];
  model.traverse((o) => {
    if (o.isBone) joints.set(o.userData.name ?? o.name, o);
    if (!o.isMesh) return;
    const m = o.material.name;
    o.visible =
      o.userData.workerLod !== 1 &&
      ['Weathered skin', 'Uniform boiler', 'Service boots', 'Eyes', 'Teeth'].includes(m);
    if (!o.visible) {
      unused.push(o);
      return;
    }
    if (m === 'Uniform boiler') {
      uniform = o;
      dyeUniform(o.material, cloth, index);
    }
    if (m === 'Weathered skin') {
      skin = o;
      livingSkin(o, face, index, tension);
    }
    if (m === 'Eyes') fitEyes(o);
    else
      o.material =
        m === 'Teeth' ? enamel : m === 'Service boots' ? shoes : m === 'Uniform boiler' ? cloth : face;
    // The portrait wardrobe replaces the game materials, not the local
    // contact values baked into the worker's fingers, cloth and boots.
    if (m !== 'Eyes' && o.geometry.hasAttribute('color')) o.material.vertexColors = true;
    o.frustumCulled = false;
    o.castShadow = true;
    o.receiveShadow = true;
  });
  // compileAsync visits invisible descendants too. Detach only this clone's
  // unused wardrobe and detail levels; leave the shared template intact.
  for (const o of unused) o.removeFromParent();
  attachLashes(skin, joints);
  if (uniform) {
    bindTrim(uniform, cloth.color);
    uniform.geometry = cutUniform(uniform.geometry, index === 1 || index === 2);
  }
  const head = joints.get('head'),
    hips = joints.get('root'),
    torso = joints.get('spine02'),
    neck = joints.get('neck02');
  const rest = hips.position.clone();
  const crown = kit.getObjectByName('CombedHair').clone();
  head.add(crown);
  if (gary) crown.scale.y = 0.93;
  // Close the dark cavity behind the incisors even against exterior daylight.
  const palate = attach(head, new T.SphereGeometry(1, 20, 12), fabric(0x321b19), 0, -0.037, 0.05);
  palate.name = 'Soft palate';
  palate.scale.set(gary ? 0.038 : 0.03, 0.026, 0.031);
  const belt = fabric(index === 1 ? 0x604539 : 0x291f19, 0.74);
  // Waist centre sits forward of the root bone. Roll the edges back into
  // the shirt so the belt stays fitted from the side, including at the cut.
  if (gary || index === 3) {
    attach(
      hips,
      fittedRing([
        [0.039, 0.17, 0.126, 0, 0.101],
        [0.043, 0.187, 0.143, 0, 0.101],
        [0.082, 0.181, 0.144, 0, 0.101],
        [0.085, 0.17, 0.133, 0, 0.101]
      ]),
      belt,
      0,
      0,
      0
    );
    attach(hips, new T.BoxGeometry(0.065, 0.042, 0.015), trim, 0, 0.066, 0.247);
  }
  let coat, tail;
  if (gary) {
    head.add(kit.getObjectByName('GaryCap').clone());
  } else if (index < 3) {
    head.scale.set(index === 1 ? 1.047 : 1.093, index === 1 ? 0.92 : 0.893, 0.965);
    const lightCloth = fabric(index === 1 ? 0xd8d1b9 : 0x713536);
    lightCloth.vertexColors = true;
    dress(lightCloth, 0);
    coat = attach(
      hips,
      hem(
        fittedRing(
          [
            [0.134, 0.145, 0.114, 0, 0.103],
            [0.119, 0.161, 0.126, 0, 0.103],
            [0.108, 0.176, 0.141, 0, 0.103],
            [0.039, 0.192, 0.155, 0, 0.101],
            [0.013, 0.201, 0.167, 0, 0.097],
            [-0.053, 0.24, 0.213, 0, 0.085],
            [-0.116, 0.257, 0.23, 0, 0.081],
            [-0.178, 0.27, 0.247, 0, 0.075],
            [-0.231, 0.28, 0.272, 0, 0.074],
            [-0.277, 0.294, 0.298, 0, 0.073],
            [-0.318, 0.302, 0.308, 0, 0.073],
            [-0.362, 0.311, 0.327, 0, 0.069],
            [-0.409, 0.322, 0.345, 0, 0.066],
            [-0.452, 0.338, 0.368, 0, 0.066],
            [-0.476, 0.349, 0.38, 0, 0.065],
            [-0.484, 0.352, 0.38, 0, 0.065],
            [-0.502, 0.356, 0.382, 0, 0.065]
          ],
          0.057
        )
      ),
      lightCloth,
      0,
      0,
      0
    );
    attach(
      hips,
      fittedRing([
        [0.102, 0.164, 0.136, 0, 0.103],
        [0.108, 0.19, 0.154, 0, 0.103],
        [0.144, 0.183, 0.149, 0, 0.103],
        [0.152, 0.142, 0.112, 0, 0.102]
      ]),
      belt,
      0,
      0,
      0
    );
    if (index === 1) {
      head.add(kit.getObjectByName('CountingCap').clone());
    } else {
      head.add(kit.getObjectByName('KeeperFrames').clone());
      tail = kit.getObjectByName('LooseTie').clone();
      tail.position.set(0, 0.054, -0.136);
      head.add(tail);
    }
  }
  // Three sorts skinned surfaces by their sphere even with culling off.
  // The full stride, reach and wave fit within 1.027 m of this point in
  // rig space. Give each part the whole performance, so the first draw
  // never has to skin all its vertices to measure one transient pose.
  group.traverse((part) => {
    if (part.isSkinnedMesh) part.boundingSphere = new T.Sphere(new V(0, 0.9, 0), 1.15);
  });
  group.updateMatrixWorld(true);
  const sides = ['R', 'L'].map((side, i) => {
    const s = i ? 1 : -1;
    const at = (name) => joints.get(name + '.' + side).getWorldPosition(new V());
    const span = at('finger3-1').distanceTo(at('wrist'));
    const initial = palmBasis(
      at('finger3-1').sub(at('wrist')),
      at('finger5-1').sub(at('finger2-1'))
    ).invert();
    const relaxed = palmBasis(new V(-0.013 * s, -0.105, 0.013), new V(0.02 * s, 0.01, -0.1)).multiply(
      initial
    );
    const lead = new V(0.032 * s, -0.094, -0.045 * s);
    const joined = palmBasis(lead.clone(), new V(0.089, 0.021 * s, -0.018)).multiply(initial);
    const arm = limb(joints, side, ['upperarm01', 'lowerarm01', 'wrist']);
    return {
      s,
      relaxed,
      joined,
      offset: lead.setLength(span),
      thumb: joints.get('finger1-1.' + side),
      thumbAxis: at('finger3-1').sub(at('wrist')).normalize(),
      leg: limb(joints, side, ['upperleg01', 'lowerleg01', 'foot']),
      arm,
      roll: forearmRoll(arm),
      fingers: fingerJoints(joints, side),
      knuckle: joints.get('finger3-1.' + side)
    };
  });
  return {
    group,
    model,
    sides,
    torso,
    hips,
    neck,
    head,
    rest,
    index,
    height,
    coat,
    tail,
    express: expression(joints, index, tension)
  };
}
