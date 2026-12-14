// Analytic two-bone reach in world space. Shared temporaries are scoped
// to the solver, with no per-frame vector or quaternion allocations.
import * as T from 'three';
const { min, max, sqrt } = Math;
const V = T.Vector3,
  Q = T.Quaternion;
const from = new V(),
  to = new V(),
  unit = new V(),
  dir = new V(),
  joint = new V();
const orient = new Q(),
  world = new Q(),
  parent = new Q();

function aim(bone, end, position, goal) {
  const initial = end.getWorldPosition(from).sub(position).normalize();
  const next = to.copy(goal).sub(position).normalize();
  orient.setFromUnitVectors(initial, next);
  bone.getWorldQuaternion(world);
  bone.parent.getWorldQuaternion(parent).invert();
  bone.quaternion.copy(parent).multiply(orient).multiply(world);
  bone.updateMatrix();
}
export function limb(joints, side, names) {
  const [top, mid, tip] = names.map((label) => joints.get(label + '.' + side));
  const shoulder = top.getWorldPosition(new V()),
    elbow = mid.getWorldPosition(new V()),
    end = tip.getWorldPosition(new V());
  const first = shoulder.distanceTo(elbow),
    second = elbow.distanceTo(end),
    shortest = max(0.035, Math.abs(first - second) + 0.0001);
  const restingDirection = end.sub(shoulder).normalize();
  return {
    top,
    mid,
    tip,
    // The return vector is borrowed until the next solve.
    solve(target, pole) {
      top.quaternion.identity();
      mid.quaternion.identity();
      tip.quaternion.identity();
      top.getWorldPosition(shoulder);
      dir.copy(target).sub(shoulder);
      const distance = dir.length();
      const length = min(first + second - 0.0001, max(shortest, distance));
      if (distance < 1e-8) dir.copy(restingDirection);
      else dir.multiplyScalar(1 / distance);
      const reach = (first * first - second * second + length * length) / (2 * length);
      unit.copy(pole).addScaledVector(dir, -pole.dot(dir));
      // The elbow plane is undefined if the target is in line with the pole.
      // Provide a repeatable perpendicular even after a seek or replay.
      if (unit.lengthSq() < 1e-10) {
        if (Math.abs(dir.y) < 0.8) unit.set(0, 1, 0);
        else unit.set(0, 0, 1);
        unit.addScaledVector(dir, -unit.dot(dir));
      }
      unit.normalize();
      joint
        .copy(shoulder)
        .addScaledVector(dir, reach)
        .addScaledVector(unit, sqrt(max(0.00005, first * first - reach * reach)));
      aim(top, mid, shoulder, joint);
      mid.getWorldPosition(elbow);
      aim(mid, tip, elbow, target);
      return dir.copy(target).sub(elbow).normalize();
    }
  };
}

// Split pronation around each bone's own long axis. Counter-rotate the
// child by exactly the same amount: both endpoints and the hand's world
// orientation are invariant, while the wrist no longer pinches to a point.
export function forearmRoll({ mid, tip }) {
  const sleeve = tip.parent;
  const wristAxis = tip.position.clone().normalize();
  const elbowAxis = sleeve.position.clone().normalize();
  const bind = sleeve.quaternion.clone(),
    twist = new Q();
  function transfer(bone, child, axis, amount) {
    twist.setFromAxisAngle(axis, amount);
    bone.quaternion.multiply(twist);
    child.quaternion.premultiply(twist.invert());
  }
  return {
    reset() {
      sleeve.quaternion.copy(bind);
    },
    relax() {
      const { x, y, z, w } = tip.quaternion;
      const projection = x * wristAxis.x + y * wristAxis.y + z * wristAxis.z;
      const angle = 2 * Math.atan2(w < 0 ? -projection : projection, Math.abs(w));
      transfer(sleeve, tip, wristAxis, 0.74 * angle);
      transfer(mid, sleeve, elbowAxis, 0.31 * angle);
    }
  };
}

export function palmBasis(direction, breadth) {
  const forward = direction.normalize(),
    normal = forward.clone().cross(breadth).normalize();
  const across = normal.clone().cross(forward);
  return new Q().setFromRotationMatrix(new T.Matrix4().makeBasis(forward, across, normal));
}
