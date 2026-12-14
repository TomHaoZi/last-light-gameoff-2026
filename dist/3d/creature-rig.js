import { MathUtils, Quaternion, Vector3 } from 'three';
import { footArc } from './stride.js';

export function fingerJoints(joints, side) {
  const point = (label) => joints.get(label + '.' + side).getWorldPosition(new Vector3());
  const middle = point('finger3-1').sub(point('wrist'));
  const breadth = point('finger5-1').sub(point('finger2-1'));
  const palm = middle
    .cross(breadth)
    .normalize()
    .multiplyScalar(side === 'R' ? 1 : -1);
  const curl = [];
  for (const finger of [2, 3, 4, 5]) {
    for (let link = 1; link <= 3; link++) {
      const label = 'finger' + finger + '-' + link;
      const direction =
        link === 3
          ? point(label).sub(point('finger' + finger + '-2'))
          : point('finger' + finger + '-' + (link + 1)).sub(point(label));
      curl.push({
        bone: joints.get(label + '.' + side),
        axis: direction.cross(palm).normalize(),
        depth: [0.41, 0.68, 0.47][link - 1] * (1 - (finger - 2) * 0.06)
      });
    }
  }
  return curl;
}

// The scan's nearest-body transfer left calf weights on the heel. A hard
// outsole follows the foot. The leather above the welt can still crease.
export function bindSoles(mesh) {
  const { position, skinIndex, skinWeight } = mesh.geometry.attributes;
  const feet = ['foot.R', 'foot.L'].map((id) =>
    mesh.skeleton.bones.findIndex((bone) => (bone.userData.name ?? bone.name) === id)
  );
  if (feet.includes(-1)) return;
  for (let i = 0; i < position.count; i++) {
    const flex = MathUtils.clamp((position.getY(i) - 0.077) / 0.105, 0, 1);
    if (flex === 1) continue;
    const foot = feet[Number(position.getX(i) > 0)];
    if (flex === 0) {
      skinIndex.setXYZW(i, foot, 0, 0, 0);
      skinWeight.setXYZW(i, 1, 0, 0, 0);
      continue;
    }
    let slot = 0;
    for (let j = 0; j < 4; j++) {
      if (skinIndex.getComponent(i, j) === foot) {
        slot = j;
        break;
      }
      if (skinWeight.getComponent(i, j) < skinWeight.getComponent(i, slot)) slot = j;
    }
    skinIndex.setComponent(i, slot, foot);
    for (let j = 0; j < 4; j++) {
      skinWeight.setComponent(i, j, skinWeight.getComponent(i, j) * flex + (j === slot ? 1 - flex : 0));
    }
  }
}

// Shared solve for two-bone chains. Targets and optional pole directions
// are in world space. The previous bend supplies a pole for free reaches.
const a = new Vector3(),
  b = new Vector3(),
  c = new Vector3();
const goal = new Vector3(),
  axis = new Vector3(),
  bend = new Vector3(),
  elbow = new Vector3();
const from = new Vector3(),
  to = new Vector3();
const turn = new Quaternion(),
  world = new Quaternion(),
  parent = new Quaternion();

function redirect(joint, incoming, outgoing) {
  turn.setFromUnitVectors(incoming.normalize(), outgoing.normalize());
  joint.getWorldQuaternion(world);
  joint.parent.getWorldQuaternion(parent).invert();
  joint.quaternion.copy(turn.multiply(world).premultiply(parent));
}

export function reachToward(root, mid, end, target, strength, pole = null) {
  if (!root || !mid || !end || strength <= 0.01) return;
  root.getWorldPosition(a);
  mid.getWorldPosition(b);
  end.getWorldPosition(c);
  const upper = a.distanceTo(b),
    lower = b.distanceTo(c);
  goal.copy(c).lerp(target, MathUtils.clamp(strength, 0, 1));
  axis.subVectors(goal, a);
  const distance = axis.length();
  if (distance < 0.03 || upper < 0.03 || lower < 0.03) return;
  axis.multiplyScalar(1 / distance);
  const length = MathUtils.clamp(distance, Math.abs(upper - lower) + 0.002, upper + lower - 0.003);
  goal.copy(a).addScaledVector(axis, length);
  if (pole) bend.copy(pole);
  else bend.subVectors(b, a);
  bend.addScaledVector(axis, -bend.dot(axis));
  if (bend.lengthSq() < 1e-6) {
    if (Math.abs(axis.z) < 0.98) bend.set(0, 0, 1);
    else bend.set(1, 0, 0);
    bend.addScaledVector(axis, -bend.dot(axis));
  }
  bend.normalize();
  const axial = (upper * upper - lower * lower + length * length) / (2 * length);
  const offset = Math.sqrt(Math.max(0, upper * upper - axial * axial));
  elbow.copy(a).addScaledVector(axis, axial).addScaledVector(bend, offset);
  redirect(root, from.subVectors(b, a), to.subVectors(elbow, a));
  mid.getWorldPosition(b);
  end.getWorldPosition(c);
  redirect(mid, from.subVectors(c, b), to.subVectors(goal, b));
  mid.updateWorldMatrix(true, false);
}

const facing = new Quaternion();
const pole = new Vector3(),
  pitch = new Quaternion(),
  across = new Vector3(1, 0, 0);

// Sample the boot in the bind pose, before attaching it to a scaled actor.
export function groundFoot(hip, knee, ankle, lateral, height) {
  return {
    hip,
    knee,
    ankle,
    lateral,
    height,
    rest: ankle.getWorldQuaternion(new Quaternion()),
    forward: 0,
    lift: 0,
    stance: true,
    running: false,
    blend: 1,
    target: new Vector3(),
    anchor: new Vector3(),
    orientation: new Quaternion()
  };
}

export function stepFoot(foot, group, phase, speed, dt, vault = 0, support = 1) {
  const { hip, knee, ankle, lateral, height, target, anchor, orientation } = foot;
  const moving = speed > 0.08,
    side = Math.sign(lateral);
  if (foot.running !== moving) {
    foot.startReach = foot.forward;
    foot.startLift = foot.lift;
    foot.running = moving;
    foot.blend = 0;
  }
  if (moving) footArc(phase, speed, foot);
  else {
    foot.forward = side * 0.041;
    foot.lift = 0;
    foot.stance = true;
  }
  if (foot.blend < 1) {
    foot.blend = Math.min(1, foot.blend + dt * (moving ? 11 : 6));
    const blend = MathUtils.smoothstep(foot.blend, 0, 1);
    foot.forward = MathUtils.lerp(foot.startReach, foot.forward, blend);
    foot.lift = MathUtils.lerp(foot.startLift, foot.lift, blend);
  }

  // A shelf vault scissors the legs. Tuck the leading knee higher as the
  // rear boot trails, then meet the running stride again at touchdown.
  const reach = MathUtils.lerp(foot.forward, side > 0 ? 0.34 : -0.38, vault);
  const lift = MathUtils.lerp(foot.lift, side > 0 ? 0.435 : 0.235, vault);
  target.set(lateral, height + lift, reach / group.scale.z).applyMatrix4(group.matrixWorld);
  group.getWorldQuaternion(facing);
  foot.stance &&= !vault && foot.blend === 1 && support === 1;
  if (foot.stance && !foot.locked) {
    anchor.copy(target);
    orientation.copy(facing);
  }
  // Keep the heel in world space through a turn and release through the
  // first few centimetres of toe-off. Limit the reach after a sudden warp.
  if (foot.locked && foot.blend === 1) {
    const drift = anchor.distanceTo(target);
    const hold = (1 - MathUtils.smoothstep(lift, 0, 0.044)) * (1 - MathUtils.smoothstep(drift, 0.045, 0.16));
    target.lerp(anchor, hold);
    facing.slerp(orientation, hold);
  }
  foot.locked = foot.stance;
  pole.set(side * 0.13, 0, 1).transformDirection(group.matrixWorld);
  reachToward(hip, knee, ankle, target, support, pole);
  // Roll onto the toe as the heel leaves the ground. Keep the toes clear.
  const roll = MathUtils.clamp(0.42 - 1.19 * reach, -0.32, 0.95);
  pitch.setFromAxisAngle(across, roll * MathUtils.smoothstep(lift, 0, 0.23));
  ankle.parent.getWorldQuaternion(parent).invert();
  turn.copy(parent).multiply(facing).multiply(pitch).multiply(foot.rest);
  ankle.quaternion.slerp(turn, support);
}
