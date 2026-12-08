import {
  Float32BufferAttribute, Matrix4, MeshDepthMaterial, MeshDistanceMaterial,
  RGBADepthPacking, Vector3, Vector4
} from './vendor/three.module.js';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = value => { const t = clamp(value, 0, 1); return t * t * (3 - 2 * t); };
const masks = new WeakMap();
const axes = ['x', 'y', 'z'];

// Analytic damped spring keeps follow-through stable at irregular render rates.
export function advanceSecondarySpring(position, velocity, target, dt, frequency = 11, damping = .76, result = [0, 0]) {
  const step = clamp(Number.isFinite(dt) ? dt : 0, 0, .1);
  const decay = Math.exp(-damping * frequency * step);
  const oscillation = frequency * Math.sqrt(1 - damping * damping);
  const sine = Math.sin(oscillation * step), cosine = Math.cos(oscillation * step);
  const offset = position - target;
  const coupled = (velocity + damping * frequency * offset) / oscillation;
  result[0] = target + decay * (offset * cosine + coupled * sine);
  result[1] = decay * (velocity * cosine - (damping * frequency * coupled + oscillation * offset) * sine);
  return result;
}

function clothMask(mesh, nurse = false) {
  if (masks.has(mesh.geometry)) return masks.get(mesh.geometry);
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position');
  const uv = geometry.getAttribute('uv');
  const skin = geometry.getAttribute('skinIndex');
  const weights = geometry.getAttribute('skinWeight');
  const feet = new Set(mesh.skeleton.bones.flatMap((bone, index) => /foot|toebase/i.test(bone.name) ? [index] : []));
  const image = mesh.material.map?.image;
  let pixels = null, width = 0, height = 0;
  if (image && !nurse && typeof document !== 'undefined') {
    const canvas = document.createElement('canvas');
    canvas.width = width = image.width;
    canvas.height = height = image.height;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0);
    pixels = context.getImageData(0, 0, width, height).data;
  }
  const values = new Float32Array(positions.count * 4);
  let clothVertices = 0, hairVertices = 0;
  for (let index = 0; index < positions.count; index++) {
    const x = positions.getX(index), y = positions.getY(index), z = positions.getZ(index);
    // Waist stays pinned. Hem freedom grows progressively over the actual dress.
    let footWeight = 0;
    if (skin && weights) {
      for (let slot = 0; slot < 4; slot++) {
        if (feet.has(skin.getComponent(index, slot))) footWeight += weights.getComponent(index, slot);
      }
    }
    const isNurseCloth = nurse && /Uniform dye|twill|placket|stitch/i.test(mesh.material.name);
    const hem = (nurse ? (isNurseCloth ? smooth((1.15 - y) / .55) : 0) : smooth((.08 - y) / .98)) * (1 - smooth(footWeight));
    let darkness = 0;
    if (pixels && uv) {
      const u = clamp(Math.round(uv.getX(index) * (width - 1)), 0, width - 1);
      const v = clamp(Math.round(uv.getY(index) * (height - 1)), 0, height - 1);
      const offset = (v * width + u) * 4;
      darkness = 1 - smooth((Math.max(pixels[offset], pixels[offset + 1], pixels[offset + 2]) - 22) / 42);
    }
    // UV colour isolates the existing dark locks, keeping face and red dress rigid at their roots.
    const faceIsland = uv && uv.getX(index) > .72 && uv.getX(index) < .82 && uv.getY(index) > .74 && uv.getY(index) < .89;
    const hair = (faceIsland ? 0 : darkness) * smooth((.94 - y) / .24) * smooth((y - .24) / .12) * (1 - smooth((Math.abs(x) - .17) / .065));
    values.set([hem, hair, ((Math.atan2(z, x) / (2 * Math.PI) + 1) % 1) * 8,
      clamp((x + .2) / .4, 0, .9999) * 4], index * 4);
    if (hem > .1) clothVertices++;
    if (hair > .1) hairVertices++;
  }
  geometry.setAttribute('secondaryMask', new Float32BufferAttribute(values, 4));
  const result = { clothVertices, hairVertices };
  masks.set(geometry, result);
  return result;
}

const declarations = `
attribute vec4 secondaryMask;
uniform vec3 secondaryCloth[8];
uniform vec3 secondaryHair[4];
uniform mat4 secondaryInverse;
uniform vec4 secondaryContact;
uniform float secondaryContactActive;
uniform float secondaryCeiling;
`;
const deformation = `
float clothIndex = secondaryMask.z;
int clothA = int(floor(clothIndex));
int clothB = int(mod(float(clothA + 1), 8.0));
float hairIndex = secondaryMask.w;
int hairA = int(floor(hairIndex));
int hairB = min(hairA + 1, 3);
vec3 secondaryOffset = mix(secondaryCloth[clothA], secondaryCloth[clothB], fract(clothIndex)) * secondaryMask.x;
secondaryOffset += mix(secondaryHair[hairA], secondaryHair[hairB], fract(hairIndex)) * secondaryMask.y;
float secondaryFree = smoothstep(0.0, 0.12, max(secondaryMask.x, secondaryMask.y));
vec3 secondaryWorld = (modelMatrix * vec4(transformed, 1.0)).xyz + secondaryOffset;
float secondaryDepth = dot(secondaryWorld, secondaryContact.xyz) - secondaryContact.w;
secondaryOffset += secondaryContact.xyz * clamp(0.018 - secondaryDepth, 0.0, 0.35) * secondaryFree * secondaryContactActive;
secondaryWorld = (modelMatrix * vec4(transformed, 1.0)).xyz + secondaryOffset;
secondaryOffset.y += clamp(0.018 - secondaryWorld.y, 0.0, 0.35) * secondaryFree;
secondaryOffset.y -= clamp(secondaryWorld.y - secondaryCeiling, 0.0, 0.35) * secondaryFree;
transformed += (secondaryInverse * vec4(secondaryOffset, 0.0)).xyz;
#include <project_vertex>
`;

function installShader(material, uniforms) {
  const previous = material.onBeforeCompile;
  const previousKey = material.customProgramCacheKey.bind(material);
  const baseKey = previousKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = declarations + shader.vertexShader.replace('#include <project_vertex>', deformation);
  };
  material.customProgramCacheKey = () => baseKey + '|last-light-secondary-v1';
  material.needsUpdate = true;
}

export function installCrimsonSecondaryMotion(actor) {
  if ((!actor.crimson && !actor.nurse) || actor.secondaryMotion || !actor.pose?.figure) return;
  const systems = [];
  actor.pose.figure.traverse(mesh => {
    if (!mesh.isSkinnedMesh) return;
    const counts = clothMask(mesh, actor.nurse);
    const uniforms = {
      secondaryCloth: { value: Array.from({ length: 8 }, () => new Vector3()) },
      secondaryHair: { value: Array.from({ length: 4 }, () => new Vector3()) },
      secondaryInverse: { value: new Matrix4() },
      secondaryContact: { value: new Vector4(0, 1, 0, 0) },
      secondaryContactActive: { value: 0 },
      secondaryCeiling: { value: 10000 }
    };
    installShader(mesh.material, uniforms);
    const shadowOptions = { map: mesh.material.map, alphaTest: mesh.material.alphaTest, side: mesh.material.side };
    mesh.customDepthMaterial = new MeshDepthMaterial({ ...shadowOptions, depthPacking: RGBADepthPacking });
    mesh.customDistanceMaterial = new MeshDistanceMaterial(shadowOptions);
    installShader(mesh.customDepthMaterial, uniforms);
    installShader(mesh.customDistanceMaterial, uniforms);
    mesh.material.addEventListener('dispose', () => {
      mesh.customDepthMaterial.dispose();
      mesh.customDistanceMaterial.dispose();
    });
    systems.push({ mesh, uniforms, counts, values: [...uniforms.secondaryCloth.value, ...uniforms.secondaryHair.value], velocities: Array.from({ length: 12 }, () => new Vector3()) });
  });
  actor.secondaryMotion = {
    systems, previous: new Vector3(), previousVelocity: new Vector3(),
    position: new Vector3(), velocity: new Vector3(), acceleration: new Vector3(),
    down: new Vector3(), target: new Vector3(), normal: new Vector3(), tangent: new Vector3(),
    initialized: false, springResult: [0, 0]
  };
}

export function updateCrimsonSecondaryMotion(actor, { dt = 0, time = 0, reduced = false, surfaceContact, ceiling = 10000 } = {}) {
  installCrimsonSecondaryMotion(actor);
  const state = actor.secondaryMotion;
  if (!state?.systems.length) return;
  actor.body.group.updateWorldMatrix(true, true);
  actor.group.getWorldPosition(state.position);
  const step = clamp(Number.isFinite(dt) ? dt : 0, 0, .1);
  const displacement = state.position.distanceTo(state.previous);
  const reset = !state.initialized || displacement > 2 || dt > .25;
  if (reset || step === 0) state.velocity.set(0, 0, 0);
  else state.velocity.subVectors(state.position, state.previous).divideScalar(step);
  state.acceleration.subVectors(state.velocity, state.previousVelocity).multiplyScalar(step > 0 ? 1 / step : 0).clampLength(0, 28);
  if (reset) state.acceleration.set(0, 0, 0);
  state.previous.copy(state.position);
  state.previousVelocity.copy(state.velocity);
  state.initialized = true;
  state.normal.fromArray(surfaceContact?.normal ?? [0, 1, 0]);
  state.tangent.set(-state.normal.z, 0, state.normal.x);
  if (state.tangent.lengthSq() < .1) state.tangent.set(1, 0, 0);
  for (const system of state.systems) {
    const { mesh, uniforms, velocities, values } = system;
    uniforms.secondaryInverse.value.copy(mesh.matrixWorld).invert();
    uniforms.secondaryContact.value.set(state.normal.x, state.normal.y, state.normal.z, surfaceContact?.offset ?? 0);
    uniforms.secondaryContactActive.value = surfaceContact ? 1 : 0;
    uniforms.secondaryCeiling.value = ceiling - .018;
    state.down.set(0, -1, 0).transformDirection(mesh.matrixWorld);
    for (let index = 0; index < values.length; index++) {
      const hair = index >= 8;
      const angle = (index % 8) / 8 * Math.PI * 2;
      const spread = hair ? (index - 9.5) / 1.5 : Math.cos(angle);
      const length = hair ? .17 : .22;
      state.target.set(-state.down.x, -1 - state.down.y, -state.down.z).multiplyScalar(length);
      state.target.addScaledVector(state.acceleration, hair ? -.0025 : -.0017);
      state.target.addScaledVector(state.velocity, hair ? -.009 : -.006);
      if (surfaceContact) state.target.addScaledVector(state.tangent, spread * (hair ? .055 : .075));
      if (!reduced) state.target.x += Math.sin(time * (hair ? 3.1 : 2.4) + index * 1.7) * (hair ? .006 : .004);
      state.target.clampLength(0, hair ? .28 : .34);
      const position = values[index], velocity = velocities[index];
      if (reset) { position.copy(state.target); velocity.set(0, 0, 0); continue; }
      for (const axis of axes) {
        const next = advanceSecondarySpring(position[axis], velocity[axis], state.target[axis], step, hair ? 9 : 12, reduced ? .95 : .76, state.springResult);
        position[axis] = next[0];
        velocity[axis] = next[1];
      }
    }
  }
}
