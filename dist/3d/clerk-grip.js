import { MathUtils, Matrix4, Quaternion, Vector3 } from 'three';
import { reachToward } from './creature-rig.js';
import { ARCHIVE_CEILING } from './clerk-surfaces.js';

const basis = new Matrix4();
const orientation = new Quaternion();
const inverseParent = new Quaternion();
const right = new Vector3(),
  up = new Vector3(),
  forward = new Vector3();
const normal = new Vector3(),
  tangent = new Vector3(),
  across = new Vector3();
const pelvis = new Vector3(),
  target = new Vector3(),
  palm = new Vector3();

const pole = new Vector3(),
  eye = new Vector3(),
  worldUp = new Vector3(0, 1, 0);
const midRotation = new Quaternion(),
  rootRotation = new Quaternion();

function frameFromPad(out, along) {
  right.crossVectors(out, along).normalize();
  up.crossVectors(along, right);
  return orientation.setFromRotationMatrix(basis.makeBasis(right, up, along));
}

// Calibrate from the actual knuckles. Wrist roll isn't symmetric on this rig.
// Keep the local basis and the last support point on the individual actor.
export function bindClerkContacts(pose) {
  for (const arm of pose.arms) {
    const { wrist, fingers, side } = arm;
    const origin = wrist.object.getWorldPosition(target);
    const direction = fingers[3].object.getWorldPosition(forward).sub(origin).normalize();
    const span = fingers[9].object.getWorldPosition(tangent).sub(fingers[0].object.getWorldPosition(right));
    const back = palm.crossVectors(direction, span).multiplyScalar(side);
    wrist.toPad = frameFromPad(back, direction)
      .invert()
      .clone()
      .multiply(wrist.object.getWorldQuaternion(inverseParent));
    wrist.support = new Vector3();
  }
  for (const { ankle } of pose.legs) {
    ankle.toPad = ankle.frame ?? ankle.object.getWorldQuaternion(new Quaternion());
    ankle.support = new Vector3();
  }
}

// Solve the full pose before blending rotations. Interpolating just the
// target would snap the elbow or knee onto its pole in a single frame.
function solveLimb(root, mid, end, point, bend, weight) {
  rootRotation.copy(root.object.quaternion);
  midRotation.copy(mid.object.quaternion);
  reachToward(root.object, mid.object, end.object, point, 1, bend);
  root.object.quaternion.slerp(rootRotation, 1 - weight);
  mid.object.quaternion.slerp(midRotation, 1 - weight);
}

function rollPad(end, weight) {
  const aim = frameFromPad(normal, forward).multiply(end.toPad);
  end.object.parent.getWorldQuaternion(inverseParent).invert();
  end.object.quaternion.slerp(aim.premultiply(inverseParent), weight);
  end.object.updateWorldMatrix(false, true);
}

// Smooth positive part with a short parabolic turn at the join.
function roundEdge(x, r) {
  if (x <= -r) return 0;
  if (x >= r) return x;
  return (x + r) ** 2 / (4 * r);
}

// Unroll the two solid planes along the path. A hand can already be on
// the ceiling while its opposite boot is still pushing off the wall.
function cornerGrip(contact, along, side, pad, hand) {
  const { wall } = contact;
  normal.fromArray(wall.normal);
  const depth = pelvis.dot(normal) - wall.offset;
  const [x, y, z] = contact.normal;
  const turn = -y,
    rise = x * normal.x + z * normal.z;
  const high = (pelvis.y - ARCHIVE_CEILING) * rise;
  const stride = high + turn * depth + along + (hand ? 0.204 * turn * rise : 0);
  const bend = hand ? 0.25 : 0.3;
  const out = pad + roundEdge(stride - pad, bend);
  const down = pad + roundEdge(-stride - pad, bend);
  target
    .copy(pelvis)
    .addScaledVector(across, side)
    .addScaledVector(normal, out - depth);
  target.y = ARCHIVE_CEILING - down;
  const angle = (MathUtils.smoothstep(stride, -bend, bend) * Math.PI) / 2;
  normal.multiplyScalar(Math.cos(angle)).setY(-Math.sin(angle));
}

function plant(root, mid, end, state, side, hand, grip, dt, first, contact) {
  const { stance, lift, stroke } = state;
  const along = (hand ? 0.728 : -0.24) - 0.32 * stroke;
  const width = side * ((hand ? 0.299 : 0.37) + 0.055 * lift);
  const pad = hand ? 0.065 + 0.082 * lift : 0.117 + 0.093 * lift;
  if (contact.wall) {
    cornerGrip(contact, along, width, pad, hand);
  } else {
    normal.fromArray(contact.normal);
    target.copy(pelvis).addScaledVector(across, width).addScaledVector(tangent, along);
    target.addScaledVector(normal, contact.offset + pad - target.dot(normal));
  }

  const point = end.support;
  if (first) point.copy(target);
  if (contact.wall) {
    // At the corner the support path bends faster than a real limb can.
    // Limit reach in metres per second, independent of refresh rate.
    const step = (hand ? 8 : 7) * dt;
    const gap = point.distanceTo(target);
    if (gap > 0) point.lerp(target, Math.min(1 - Math.exp(-28 * dt), step / gap));
  } else {
    if (!stance) point.lerp(target, 1 - Math.exp(-32 * dt));
    const gap = point.distanceTo(target);
    if (gap > 0.115) point.lerp(target, 1 - 0.115 / gap);
    const settle = stance ? 1 : 0.65;
    point.addScaledVector(normal, (target.dot(normal) - point.dot(normal)) * settle);
  }
  forward.crossVectors(across, normal);
  pole.copy(across).multiplyScalar(side).addScaledVector(forward, 0.23).addScaledVector(normal, 0.14);
  solveLimb(root, mid, end, point, hand ? null : pole, grip * (1 - 0.095 * lift));

  // Splay fingers for purchase. Roll the ball of the boot onto the
  // support, leaving the heel slightly proud until the next push.
  forward
    .crossVectors(across, normal)
    .addScaledVector(across, side * (hand ? 0.46 : 0.23))
    .addScaledVector(normal, hand ? 0.027 : -0.15)
    .normalize();
  rollPad(end, grip * (1 - 0.12 * lift));
}

export function placeClerkContacts(actor, surface, contact, weight, dt) {
  if (!contact || weight < 0.02) return;
  const { group, pose, crimsonMotion: motion } = actor;
  normal.fromArray(contact.normal);
  if (surface === 'wall' || contact.wall) tangent.set(0, 1, 0);
  else group.getWorldDirection(tangent);
  across.crossVectors(normal, tangent);
  if (contact.wall) {
    const [nx, , nz] = contact.wall.normal;
    across.set(-nz, 0, nx);
  } else if (across.lengthSq() < 0.01) across.set(1, 0, 0);
  across.normalize();
  tangent.crossVectors(across, normal).normalize();
  pose.hips.object.getWorldPosition(pelvis);

  const first = !motion.supported;
  for (let i = 0; i < 2; i++) {
    const { shoulder, elbow, wrist, side } = pose.arms[i];
    const { hip, knee, ankle } = pose.legs[i];
    plant(shoulder, elbow, wrist, motion.steps[i], side, true, weight, dt, first, contact);
    plant(hip, knee, ankle, motion.steps[1 - i], side, false, weight, dt, first, contact);
  }
  motion.supported = true;
}

// Reach in from opposite sides of the player's guard. Use the real hand
// positions after the camera's recoil, with a staggered approach and release.
// Work in the line of contact until the view has turned toward the Clerk.
export function catchGuard(actor, hands, frame) {
  if (!actor?.pose || !frame || frame.beat === 'revival') return;
  const { time, side, resistance, drop, cover } = frame;
  if (time <= 0 || time >= 0.95) return;
  eye.copy(hands.camera.position);
  tangent.subVectors(eye, actor.group.position).setY(0);
  if (tangent.lengthSq() < 0.01) actor.group.getWorldDirection(tangent);
  tangent.normalize();
  across.crossVectors(worldUp, tangent);
  const span = Math.min(1, hands.camera.aspect / 1.4);
  const close = MathUtils.smoothstep(time, 0.22, 0.41);
  for (const arm of actor.pose.arms) {
    const { shoulder, elbow, wrist } = arm;
    const sign = arm.side;
    const lead = sign === side;
    const delay = lead ? 0 : 0.055;
    const u = time - delay;
    const catchUp = MathUtils.smoothstep(u, 0, 0.225);
    const release = MathUtils.smoothstep(u, 0.62, 0.89);
    const weight = catchUp * (1 - release);
    if (weight < 0.001) continue;
    const hand = sign > 0 ? hands.group : hands.counterHand;
    const spread = (0.094 - 0.054 * close + 0.029 * resistance) * span;
    const height = (lead ? 0.052 : 0.017) + 0.052 * cover - 0.054 * resistance;
    const reach = 0.426 - 0.033 * close - 0.019 * cover;
    target
      .copy(eye)
      .addScaledVector(across, hand.position.x + sign * spread)
      .addScaledVector(worldUp, hand.position.y + height + 0.55 * drop)
      .addScaledVector(tangent, -reach);
    pole
      .copy(across)
      .multiplyScalar(sign * (0.92 + 0.21 * cover))
      .setY(-0.69 + 0.32 * resistance);
    solveLimb(shoulder, elbow, wrist, target, pole, weight);

    forward
      .copy(tangent)
      .multiplyScalar(0.68)
      .addScaledVector(across, -sign * (0.44 + 0.2 * close))
      .setY(0.47 - 0.25 * cover)
      .normalize();
    normal
      .copy(across)
      .multiplyScalar(sign)
      .setY(0.29 + 0.32 * close);
    rollPad(wrist, weight);
  }
}
