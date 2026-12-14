import {
  Uint16BufferAttribute,
  Euler,
  Matrix3,
  Matrix4,
  MeshDepthMaterial,
  MeshDistanceMaterial,
  Quaternion,
  RGBADepthPacking,
  Vector3,
  Vector4
} from './vendor/three.module.js';
import { createLockMotion } from './nurse-groom.js';

const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
const smooth = (value) => {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
};
const masks = new WeakMap();
const axes = ['x', 'y', 'z'];

// Analytic damped spring keeps follow-through stable at irregular render rates.
export function advanceSecondarySpring(
  position,
  velocity,
  target,
  dt,
  frequency = 11,
  damping = 0.76,
  result = [0, 0]
) {
  const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
  const decay = Math.exp(-damping * frequency * step);
  const oscillation = frequency * Math.sqrt(1 - damping * damping);
  const sine = Math.sin(oscillation * step),
    cosine = Math.cos(oscillation * step);
  const offset = position - target;
  const coupled = (velocity + damping * frequency * offset) / oscillation;
  result[0] = target + decay * (offset * cosine + coupled * sine);
  result[1] = decay * (velocity * cosine - (damping * frequency * coupled + oscillation * offset) * sine);
  return result;
}

// All uniform meshes use the same metre-scale bind pose. The tailored waist
// pins the upper edge. The seam at sector 7 wraps into sector 0.
function clothMask(geometry) {
  if (masks.has(geometry)) return masks.get(geometry);
  const positions = geometry.getAttribute('position');
  const mask = new Uint16Array(positions.count * 2);
  let count = 0;
  for (let i = 0; i < positions.count; i++) {
    const freedom = smooth((0.966 - positions.getY(i)) / 0.39);
    if (!freedom) continue;
    const angle = Math.atan2(positions.getZ(i), positions.getX(i)) / (2 * Math.PI);
    mask[2 * i] = Math.round(freedom * 65535);
    mask[2 * i + 1] = Math.round(((angle + 1) % 1) * 65535);
    if (freedom > 0.1) count++;
  }
  if (count) geometry.setAttribute('hem', new Uint16BufferAttribute(mask, 2, true));
  masks.set(geometry, count);
  return count;
}

const drape = {
  key: 'twill',
  attributes: `
    attribute vec2 hem;
    uniform vec3 folds[8];
    uniform vec3 thighs[4];

    uniform mat3 thighAxes[2];

    // As a knee passes through the rest position of a fold, the nearest
    // side of its capsule can suddenly flip. Carry the cloth's original
    // outward direction in the thigh frame, including around the corner.
    vec3 liftHem(vec3 point, vec3 hip, vec3 knee, mat3 facing, float side, float layer) {
      vec3 axis = knee - hip;
      float inverse = 1. / max(dot(axis, axis), .001);
      float t = clamp(dot(point - hip, axis) * inverse, 0., 1.);
      vec3 radial = point - mix(hip, knee, t);
      float distanceToLeg = max(.0001, length(radial));
      vec3 toward = radial / distanceToLeg;
      vec3 rest = facing * (position - vec3(side*.1078, .9283, .0206));
      rest -= axis * (dot(axis, rest) * inverse);
      rest /= max(.0001, length(rest));
      vec3 guide = radial + rest * max(0., .087 - dot(radial, rest));
      guide /= max(.0001, length(guide));
      float influence = smoothstep(-.085, .027, side * position.x);
      vec3 direction = mix(toward, guide, influence);
      direction /= max(.0001, length(direction));
      float radius = mix(.130, .090, t * t) + layer;
      float inset = radius - dot(radial, direction);
      float crease = max(.016 - abs(inset), 0.);
      return direction * (max(inset, 0.) + crease * crease / .064);
    }
  `,
  offset: `
    float sector = hem.y * 8.;
    int a = int(mod(floor(sector), 8.));
    int b = int(mod(float(a + 1), 8.));
    vec3 shift = mix(folds[a], folds[b], fract(sector)) * hem.x;
    float freeEdge = smoothstep(0., .12, hem.x);
    if (position.y < 1.067) {
      vec3 p = (modelMatrix * vec4(transformed, 1.)).xyz + shift;
      // The lining and outer twill are different surfaces. Projecting
      // both onto the same cylinder collapses the shell at a bent knee.
      float layer = .007 * smoothstep(-.08, .08, dot(normal.xz, position.xz));
      float gather = 1. - smoothstep(.942, 1.067, position.y);
      shift += gather * (liftHem(p, thighs[0], thighs[1], thighAxes[0], -1., layer)
                       + liftHem(p, thighs[2], thighs[3], thighAxes[1],  1., layer));
    }`
};

function tresses(count) {
  return {
    key: 'hair-' + count,
    attributes: 'attribute float lockIndex; uniform vec3 guides[' + count + '];',
    offset: `
      int a = int(floor(lockIndex));
      vec3 shift = mix(guides[a], guides[a+1], fract(lockIndex));
      float freeEdge = smoothstep(0., .6, mod(lockIndex, 4.));`
  };
}

const declarations = `
uniform mat4 secondaryInverse;
uniform vec4 contactPlane;
uniform float ceilingHeight;
`;
const resolveContact = `
vec3 worldTip = (modelMatrix * vec4(transformed, 1.)).xyz + shift;
float depth = dot(worldTip, contactPlane.xyz) - contactPlane.w;
vec3 correction = contactPlane.xyz * clamp(.008 - depth, 0., .35) * freeEdge;
float height = worldTip.y + correction.y;
correction.y += (clamp(height, .008, ceilingHeight) - height) * freeEdge;
transformed += (secondaryInverse * vec4(shift + correction, 0.)).xyz;
#include <project_vertex>
`;

function installShader(material, uniforms, deformation) {
  const previous = material.onBeforeCompile;
  const baseKey = material.customProgramCacheKey();
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader =
      deformation.attributes +
      declarations +
      shader.vertexShader.replace('#include <project_vertex>', deformation.offset + resolveContact);
  };
  material.customProgramCacheKey = () => baseKey + '|rounds:' + deformation.key;
  material.needsUpdate = true;
}

function bindPasses(mesh, uniforms, deformation) {
  const { map, alphaTest, side } = mesh.material;
  const depth = new MeshDepthMaterial({ map, alphaTest, side, depthPacking: RGBADepthPacking });
  const distance = new MeshDistanceMaterial({ map, alphaTest, side });
  mesh.customDepthMaterial = depth;
  mesh.customDistanceMaterial = distance;
  for (const material of [mesh.material, depth, distance]) installShader(material, uniforms, deformation);
  mesh.material.addEventListener('dispose', () => {
    depth.dispose();
    distance.dispose();
  });
}

const vectors = (count) => Array.from({ length: count }, () => new Vector3());

// The dial and its three links share one hinge at the brooch. At a
// five-centimetre arm, sqrt(g/L) is roughly 14 radians per second.
function hangingWatch(figure) {
  const pin = figure.getObjectByName('RoundsFob');
  if (!pin) return null;
  return {
    pin,
    rest: pin.quaternion.clone(),
    rotation: new Euler(0, 0, 0, 'ZXY'),
    frame: new Quaternion(),
    load: new Vector3(),
    speed: new Vector3()
  };
}

function settleWatch(state, step, reset, reduced) {
  if (!state.watch || (step === 0 && !reset)) return;
  const { pin, rest, rotation, frame, load, speed } = state.watch;
  // Express gravity and inertia in the quiet frame of the pin, never in
  // the swinging dial's own axes. The back of the case rests on the cloth.
  pin.parent.getWorldQuaternion(frame).multiply(rest).invert();
  load.set(0, -9.81, 0).addScaledVector(state.acceleration, -.52).applyQuaternion(frame);
  const range = reduced ? .43 : 1;
  const side = clamp(.085 * load.x, -.44, .44) * range;
  const tilt = -.063 - clamp(.072 * load.z, 0, .55) * range;
  if (reset) {
    rotation.set(tilt, 0, side);
    speed.set(0, 0, 0);
  } else {
    const next = advanceSecondarySpring(rotation.z, speed.z, side, step, 14, .54, state.springResult);
    rotation.z = next[0];
    speed.z = next[1];
    advanceSecondarySpring(rotation.x, speed.x, tilt, step, 17, .71, next);
    rotation.x = Math.min(-.06, next[0]);
    speed.x = next[0] > -.06 ? 0 : next[1];
  }
  pin.quaternion.setFromEuler(rotation).premultiply(rest);
  pin.updateWorldMatrix(false, false);
}

export function installCrimsonSecondaryMotion(actor) {
  if (!actor.nurse || actor.secondaryMotion || !actor.pose?.figure) return;
  const systems = [],
    folds = vectors(8),
    thighs = vectors(4),
    thighAxes = [new Matrix3(), new Matrix3()];
  const contactPlane = { value: new Vector4(0, 0, 0, 0) };
  const ceilingHeight = { value: 10000 };
  actor.pose.figure.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const isHair = mesh.geometry.hasAttribute('lockIndex');
    const clothVertices = mesh.material.name.startsWith('Uniform dye |') ? clothMask(mesh.geometry) : 0;
    if (!isHair && !clothVertices) return;
    const locks = isHair ? createLockMotion(mesh) : null;
    const values = locks ? locks.values : folds;
    const inverse = new Matrix4();
    const uniforms = { contactPlane, ceilingHeight, secondaryInverse: { value: inverse } };
    uniforms[isHair ? 'guides' : 'folds'] = { value: values };
    if (!isHair) {
      uniforms.thighs = { value: thighs };
      uniforms.thighAxes = { value: thighAxes };
    }
    bindPasses(mesh, uniforms, isHair ? tresses(values.length) : drape);
    const counts = { clothVertices, hairVertices: isHair ? mesh.geometry.getAttribute('position').count : 0 };
    systems.push({ mesh, counts, inverse, values, locks, active: false });
  });
  actor.secondaryMotion = {
    watch: hangingWatch(actor.pose.figure),
    systems,
    contactPlane,
    ceilingHeight,
    folds,
    thighs,
    thighAxes,
    velocities: vectors(8),
    previous: new Vector3(),
    previousVelocity: new Vector3(),
    position: new Vector3(),
    velocity: new Vector3(),
    acceleration: new Vector3(),
    down: new Vector3(),
    target: new Vector3(),
    tangent: new Vector3(),
    initialized: false,
    springResult: [0, 0]
  };
}

export function updateCrimsonSecondaryMotion(
  actor,
  { dt = 0, time = 0, reduced = false, surfaceContact, ceiling = 10000 } = {}
) {
  const s = actor.secondaryMotion;
  if (!s?.systems.length) return;
  actor.group.getWorldPosition(s.position);
  if (dt === 0 && s.initialized && s.position.distanceToSquared(s.previous) < 1e-12) return;
  actor.body.group.updateWorldMatrix(true, true);
  const step = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1);
  const reset = !s.initialized || s.position.distanceToSquared(s.previous) > 4 || dt > 0.25;
  if (reset || step === 0) s.velocity.set(0, 0, 0);
  else s.velocity.subVectors(s.position, s.previous).divideScalar(step);
  s.acceleration
    .subVectors(s.velocity, s.previousVelocity)
    .multiplyScalar(step > 0 ? 1 / step : 0)
    .clampLength(0, 28);
  if (reset) s.acceleration.set(0, 0, 0);
  settleWatch(s, step, reset, reduced);
  s.previous.copy(s.position);
  s.previousVelocity.copy(s.velocity);
  s.initialized = true;
  const plane = s.contactPlane.value;
  if (surfaceContact) plane.fromArray(surfaceContact.normal).setW(surfaceContact.offset);
  else plane.set(0, 0, 0, 0);
  s.tangent.set(-plane.z, 0, plane.x);
  if (s.tangent.lengthSq() < 0.1) s.tangent.set(1, 0, 0);
  s.ceilingHeight.value = ceiling - 0.008;
  for (let i = 0; i < 2; i++) {
    const { hip, knee } = actor.pose.legs[i];
    s.thighAxes[i].setFromMatrix4(hip.object.matrixWorld);
    s.thighs[2 * i].setFromMatrixPosition(hip.object.matrixWorld);
    s.thighs[2 * i + 1].setFromMatrixPosition(knee.object.matrixWorld);
  }
  for (const system of s.systems) {
    if (!system.mesh.visible) {
      system.active = false;
      continue;
    }
    system.inverse.copy(system.mesh.matrixWorld).invert();
    system.locks?.move(step, reset || !system.active, reduced);
    system.active = true;
  }

  // The eight folds are shared by the whole outfit. Seams follow the cloth
  // exactly, including on the first frame of a distance transition.
  s.down.set(0, -1, 0).transformDirection(actor.pose.figure.matrixWorld);
  for (let i = 0; i < s.folds.length; i++) {
    const spread = Math.cos((i * Math.PI) / 4);
    s.target.set(-s.down.x, -1 - s.down.y, -s.down.z).multiplyScalar(0.102);
    s.target.addScaledVector(s.acceleration, -0.0013);
    s.target.addScaledVector(s.velocity, -0.0045);
    if (surfaceContact) s.target.addScaledVector(s.tangent, spread * 0.041);
    if (!reduced) s.target.x += Math.sin(time * 2.4 + i * 1.7) * 0.004;
    s.target.clampLength(0, 0.144);
    const position = s.folds[i],
      velocity = s.velocities[i];
    if (reset) {
      position.copy(s.target);
      velocity.set(0, 0, 0);
      continue;
    }
    for (const axis of axes) {
      const next = advanceSecondarySpring(
        position[axis],
        velocity[axis],
        s.target[axis],
        step,
        12,
        reduced ? 0.95 : 0.76,
        s.springResult
      );
      position[axis] = next[0];
      velocity[axis] = next[1];
    }
  }
}
