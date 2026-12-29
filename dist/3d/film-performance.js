// Direction for the living cast of the 17:59 recollection. Independent
// skeletons share the worker meshes. Feet, panic bar and handle are solved
// in world space, so the same contact is made at 30, 60 and 144 Hz.
import * as T from 'three';
import { ease, gate, mix } from './last-minute.js';
import { drape } from './film-drape.js';
import { castMember } from './film-cast.js';
import { finishKit } from './cloth-relief.js';
import { palmBasis } from './film-rig.js';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { windowBay } from './last-window.js';

const { PI, sin, cos, min, max, hypot } = Math;
const V = T.Vector3,
  Q = T.Quaternion,
  Y = new V(0, 1, 0);
const axis = new V(),
  pole = new V(),
  dest = new V(),
  guide = new V(),
  orient = new Q();

// Constant walking speed with short acceleration ramps and a true stop.
function stride(a, b, t) {
  const u = max(0, min(1, (t - a) / (b - a))),
    r = 0.16;
  return (u < r ? (u * u) / (2 * r) : u > 1 - r ? 1 - r - (1 - u) ** 2 / (2 * r) : u - r * 0.5) / (1 - r);
}
function path(i, f) {
  const t = f.time;
  if (f.street) {
    if (i !== 0 || f.complete) return null;
    const approach = stride(8.81, 10.25, t);
    const withdraw = ease(22.49, 24.12, t);
    return {
      x: windowBay.x - 0.42 + 0.094 * approach,
      y: windowBay.y - 1.492,
      z: windowBay.z - 0.974 + 0.644 * approach - .09 * withdraw,
      yaw: 0.076 - 0.25 * ease(9.91, 11.37, t) + .39 * ease(23.86, 25.97, t),
      distance: 0.651 * approach,
      walk: 1 - ease(9.87, 10.36, t),
      pane: ease(9.54, 10.61, t) * (1 - withdraw),
      glance: -0.24 * gate(t, 9.61, 10.51, 11.34, 13.59) + .56 * gate(t, 23.11, 24.77, 25.3, 26.25)
    };
  }
  if (f.intro) {
    if (i === 0) {
      const arrive = stride(6.4, 8.64, t),
        turn = ease(8.24, 9.84, t),
        retreat = stride(8.84, 10.45, t);
      return {
        x: 0.811 - 0.482 * arrive - 0.168 * retreat,
        z: -4.096 + 2.685 * arrive - 0.914 * retreat,
        yaw: -0.149 - 3.285 * turn,
        distance: arrive * 2.72 + retreat * 0.929,
        walk: gate(t, 6.23, 6.89, 8.34, 8.78) + gate(t, 8.79, 9.1, 10.13, 10.6),
        glance: gate(t, 7.7, 8.45, 9.25, 10.46),
        reach: ease(9.46, 10.52, t),
        signal: gate(t, 10.52, 11.32, 11.56, 12.58)
      };
    }
    if (i === 3) {
      if (t > 10.04) return null;
      const u = stride(6.42, 10.07, t);
      return {
        x: 1.61 - 0.22 * u,
        z: 0.265 - 6.87 * u,
        yaw: PI + Math.atan2(0.22, 6.87),
        distance: u * hypot(0.22, 6.87),
        walk: 1
      };
    }
    return null;
  }
  if (i === 0) {
    const approach = stride(4.18, 7.9, t),
      exit = stride(8.86, 12.99, t);
    return {
      x: 0.82 - 0.86 * approach + 1.74 * exit,
      z: -4.256 + 4.57 * approach + 4.11 * exit,
      yaw: -0.19 - 0.265 * ease(6.86, 7.83, t) + 0.89 * ease(8.61, 9.69, t),
      distance: 4.65 * approach + 4.46 * exit,
      walk: gate(t, 4.23, 4.84, 7.45, 7.94) + gate(t, 8.86, 9.35, 12.62, 13),
      bend: gate(t, 7.35, 8.21, 8.4, 9.3),
      grip: ease(7.37, 8.26, t),
      carry: ease(8.46, 9.41, t),
      glance: -0.25 * gate(t, 7.02, 7.7, 8.67, 9.63)
    };
  }
  if (t > 7.96) return null;
  const s = i === 1 ? -1 : 1;
  const u = stride(i === 1 ? 1.58 : 1.717, i === 1 ? 7.83 : 8.043, t);
  return {
    x: 1 + s * 0.322 + u * 0.582,
    z: -5.21 + 9.44 * u,
    yaw: Math.atan2(0.582, 9.44),
    distance: hypot(0.582, 9.44) * u,
    walk: 1,
    glance: -s * 0.558 * gate(t, i === 1 ? 3.54 : 3.98, i === 1 ? 4.15 : 4.46, 4.83, 5.57)
  };
}
const point = new V(),
  base = new V(),
  palm = new V(),
  gripQ = new Q(),
  natural = new Q();
const restGrip = palmBasis(new V(-0.046, -0.049, 0.08), new V(-0.025, -0.031, -0.054)).invert();
const grasp = palmBasis(new V(-0.021, -0.044, 0.093), new V(-1, 0, 0))
  .multiply(restGrip)
  .premultiply(new Q().setFromEuler(new T.Euler(0, 0.405, 0.2, 'ZYX')));
const pressing = palmBasis(new V(0.025, 0.098, -0.006), new V(0.98, -0.25, 0)).multiply(restGrip);
const windowPalm = palmBasis(new V(-0.021, 0.099, -0.008), new V(-0.94, -0.24, 0.038)).multiply(restGrip);
const handleCentre = new V(0, -0.034, -0.03135);
// Align the centre of the thumb pad before the handle bears weight.
const gripOffset = new V(-0.046, -0.049, 0.08)
  .applyQuaternion(grasp)
  .add(handleCentre)
  .add(new V(-0.0026, -0.0007, 0.00035));
const handleQ = new Q(),
  tilt = new Q(),
  Z = new V(0, 0, 1);
const fingerFit = [-0.264, 0.135, 0.174, -0.128];

// Shape the breath above the shoulders only. The spine still carries the
// original stride and reach, even while the pail is taking weight.
function garyReaction(frame, breath) {
  const t = frame.time;
  if (frame.intro) {
    // Catch the sound, then hang on the look back. The chin only sets
    // after the eyes break away towards the bar.
    const listen = gate(t, 7.69, 7.98, 8.13, 8.43);
    const held = gate(t, 7.73, 8.04, 8.56, 9.18);
    const commit = gate(t, 8.72, 8.99, 9.09, 9.46);
    return {
      breath: mix(breath, -0.72, held),
      pitch: -0.044 * listen + 0.092 * commit,
      turn: 0.137 * listen - 0.075 * commit,
      tilt: -0.062 * held
    };
  }
  // “You came back.” Find her before the body straightens. Let the
  // existing nod carry the exhale, with the tilt lingering past the blink.
  const find = gate(t, 8.51, 8.94, 9.09, 9.62);
  const soften = gate(t, 8.97, 9.51, 9.74, 10.4);
  return {
    breath: mix(breath, -0.88 + 1.38 * soften, gate(t, 8.48, 8.8, 9.64, 10.39)),
    pitch: -0.092 * find,
    turn: 0.154 * find,
    tilt: -0.067 * soften
  };
}
function posePerson(actor, p, frame, props, link) {
  const { torso, hips, rest, neck, head, sides, index, group, height, coat } = actor;
  const t = frame.time;
  const {
    x,
    y = 0,
    z,
    yaw,
    distance,
    walk,
    bend = 0,
    reach = 0,
    grip = 0,
    carry = 0,
    glance = 0,
    pane = 0,
    signal = 0
  } = p;
  const pace = 1.275 * height,
    step = distance / pace + 0.5 * (index % 2),
    beat = step * PI * 2;
  const breath = sin(t * 2.73 + index * 1.81),
    lean = frame.reduced ? 0.49 : 1;
  group.position.set(x, y, z);
  group.rotation.y = yaw;
  hips.position.copy(rest);
  hips.position.x += 0.023 * sin(beat - 0.2) * walk;
  hips.position.y -= 0.025 + (0.52 + 0.48 * cos(beat * 2)) * 0.032 * walk + 0.065 * bend + 0.14 * reach;
  hips.rotation.set(0.015, 0.082 * cos(beat) * walk, 0.036 * sin(beat) * walk);
  torso.rotation.set(
    0.079 * walk + 0.27 * bend + 0.299 * reach + 0.017 * breath,
    -0.115 * cos(beat) * walk + glance * 0.323,
    -0.036 * sin(beat) * walk + 0.126 * bend
  );
  const reaction = index === 0 && (frame.intro || frame.complete) ? garyReaction(frame, breath) : null;
  const upperBreath = reaction ? mix(breath, reaction.breath, lean) : breath;
  neck.rotation.set(
    -0.046 * walk + 0.28 * bend + 0.024 * upperBreath,
    -0.13 * reach + glance * 0.69 - 0.34 * signal + lean * (reaction?.turn ?? 0),
    glance * 0.12 - 0.11 * signal
  );
  const nod = actor.express(frame, glance, bend, breath);
  head.rotation.set(
    0.025 * upperBreath + 0.103 * nod - 0.061 * reach + 0.209 * pane + lean * (reaction?.pitch ?? 0),
    (coat ? 0.7 : 0.12) * glance,
    0.027 * nod - 0.063 * pane + (coat ? 0.103 * glance : 0) + lean * (reaction?.tilt ?? 0)
  );
  if (actor.tail)
    actor.tail.rotation.set(
      0.132 + 0.124 * walk * lean * cos(beat * 2 - 1.12),
      -0.38 * glance,
      -0.08 + 0.19 * walk * lean * sin(beat - 0.83)
    );
  group.updateMatrixWorld(true);
  for (const { leg, arm, roll, fingers, knuckle, s, relaxed, joined, offset, thumb, thumbAxis } of sides) {
    const phase = (step + (s === 1 ? 0.5 : 0)) % 1;
    const swing = max(0, (phase - 0.55) / 0.45);
    const glide = phase < 0.55 ? 0.275 - phase : -0.275 - 0.45 * swing + ease(0, 1, swing);
    const kick = sin(PI * swing);
    const lift = walk * kick * 0.125;
    // The path distance is already in world metres. Remove actor height
    // once here because localToWorld applies the character scale again.
    dest.set(0.14 * s, 0.079 + lift, 0.03 + (walk * glide * pace) / height - 0.06 * bend);
    group.localToWorld(dest);
    guide.set(0.049 * s, 0.02, 1).applyAxisAngle(Y, yaw);
    leg.solve(dest, guide);
    leg.tip.rotation.x = lift * 2.21;
    const opp = -s * cos(beat - 0.17);
    const sideEase = 0.016 * walk * lean * sin(beat - 0.61);
    dest.set(
      s * ((coat ? 0.316 : 0.27) + 0.011 * walk) + sideEase,
      0.953 + 0.031 * walk + 0.025 * walk * cos(2 * beat),
      0.053 + 0.216 * opp * walk
    );
    // With one shoulder against the bar Gary waves the others through.
    const wave = s === 1 ? signal : 0;
    if (wave) dest.lerp(point.set(0.437, 1.167 + 0.09 * sin((t - 10.92) * 8), -0.28), wave);
    group.localToWorld(dest);
    const holding = link && ((index === 1 && s === 1) || (index === 2 && s === -1)) ? link.amount : 0;
    if (holding) {
      // Their different strides share a single grip in world space. Offset
      // by each hand's length and let the elbows take up the difference.
      point.set(link.x, link.y + 0.009 * s, link.z + 0.009 * s).sub(offset);
      dest.lerp(point, holding);
    }
    if (s === -1 && reach > 0) {
      const angle = props.levers.WestDoor.rotation.y;
      point.set(
        -0.076 + 0.491 * cos(angle) + 0.2029 * sin(angle),
        1.091,
        -2.65 - 0.491 * sin(angle) + 0.2029 * cos(angle)
      );
      dest.lerp(point, reach);
    }
    if (s === -1 && pane > 0) {
      const slide = 0.142 * ease(10.62, 12.6, t);
      point.set(windowBay.x - 0.62, windowBay.y + 0.056 - slide, windowBay.z + windowBay.glass - 0.0294);
      dest.y += 0.182 * sin(PI * pane);
      dest.lerp(point, pane);
    }
    let attaching = 0;
    if (s === -1 && grip > 0) {
      base.copy(props.origin);
      base.y += sin(PI * carry) * 0.142;
      group.localToWorld(point.set(-0.355, 0.92 + 0.053 * sin(beat + 0.21) * walk, 0.119 + opp * 0.106 * walk));
      base.lerp(point, carry);
      const clearance = 1 - ease(0.008, 0.173, max(base.x + 0.084, base.z - 0.849));
      base.y = max(base.y, 0.888 + clearance * (props.origin.y - 0.888) + 0.083 * sin(PI * carry));
      // Only the bail's long axis swings freely. Its roll and heading
      // follow the wrist and are shared with the finger contact solve.
      const bank = carry * 0.062 * sin(beat * 0.5) * lean;
      handleQ
        .setFromAxisAngle(Y, mix(props.lunch.rotation.y, yaw - 0.16, carry))
        .multiply(tilt.setFromAxisAngle(Z, bank));
      point.copy(gripOffset).multiplyScalar(-height).applyQuaternion(handleQ).add(base);
      dest.lerp(point, grip);
      // Raise the wrist before reaching across the rolled lid. Descend
      // between the two hooks, then close the fingers under the bail.
      dest.y += 0.192 * gate(t, 7.37, 7.82, 7.865, 8.26);
      attaching = grip;
    }
    guide.set((0.41 - 0.33 * holding) * s, -0.76 - 0.21 * holding, -1 + 0.26 * holding).applyAxisAngle(Y, yaw);
    if (s === -1 && reach > 0) guide.lerp(pole.set(0.325, -1.3, 0.094), reach);
    if (attaching > 0) guide.lerp(pole.set(-0.94, -0.28, -1.24), attaching * (1 - carry));
    roll.reset();
    const forearm = arm.solve(dest, guide);
    const spread = s === -1 ? reach + pane : wave * 0.64;
    const close = attaching > 0 ? ease(8.005, 8.357, t) : 0;
    const curl = mix(
      0.25 + 0.12 * lean * sin(beat + 0.54) * walk + (index === 2 ? 0.97 : 0.76) * holding - 0.45 * spread,
      1.21,
      close
    );
    thumb.quaternion.setFromAxisAngle(thumbAxis, 0.916 * spread + 0.271 * attaching);
    for (const [jointIndex, { bone, axis, depth }] of fingers.entries()) {
      const handle = fingerFit[Math.floor(jointIndex / 3)] * close;
      bone.quaternion.setFromAxisAngle(axis, depth * (curl + handle));
    }
    natural.setFromAxisAngle(Y, yaw).multiply(relaxed);
    // A free hand carries the forearm swing, with some give at the wrist.
    // The contact solvers then take over for a shared grip or a planted palm.
    axis.copy(thumbAxis).applyQuaternion(natural);
    orient.setFromUnitVectors(axis, forearm).multiply(natural);
    natural.slerp(orient, 0.58 + 0.17 * wave);
    if (holding) natural.slerp(joined, holding);
    if (s === -1 && pane > 0) natural.slerp(windowPalm, ease(0.09, 0.91, pane));
    if (s === -1 && reach > 0) {
      natural.slerp(gripQ.setFromAxisAngle(Y, props.levers.WestDoor.rotation.y).multiply(pressing), reach);
    }
    arm.tip.parent.getWorldQuaternion(gripQ).invert().multiply(natural);
    arm.tip.quaternion.copy(gripQ);
    if (attaching > 0) {
      // The actual palm position drives the handle. Do not let the case
      // detach from the wrist on the recovery step.
      natural.copy(handleQ).multiply(grasp);
      arm.tip.parent.getWorldQuaternion(gripQ).invert().multiply(natural);
      arm.tip.quaternion.slerp(gripQ, ease(0.03, 0.93, attaching));
      knuckle.getWorldPosition(palm);
      palm.add(point.copy(handleCentre).multiplyScalar(height).applyQuaternion(handleQ));
      props.lunch.position.lerp(palm, ease(8.27, 8.51, t));
      if (props.lunch.position.x < -0.086 && props.lunch.position.z < 0.849)
        props.lunch.position.y = max(props.origin.y, props.lunch.position.y);
      props.lunch.quaternion.copy(handleQ);
      props.lunch.rotateX(carry * 0.117 * sin(beat - 0.76) * lean);
    }
    roll.relax();
  }
  if (coat) drape(actor, beat, walk * lean);
}
export async function buildCast(scene, next) {
  const { scene: kit } = await new GLTFLoader().loadAsync(
    new URL('./assets/env/portrait-kit.glb', import.meta.url).href
  );
  kit.traverse((m) => {
    if (!m.isMesh) return;
    m.castShadow = m.receiveShadow = true;
    if (m.material.name === 'Soft') m.material.side = T.DoubleSide;
  });
  finishKit(kit);
  // Cloning the skinned meshes and binding the first uniform are CPU
  // work. Leave the browser a paint opportunity between fittings.
  const players = [];
  for (let i = 0; i < 4; i++) {
    await next?.();
    players.push(await castMember(scene, i, kit));
  }
  return {
    players,
    update(f, props) {
      const tracks = players.map((a) =>
        f.street || (f.people && (f.intro || a.index !== 3)) ? path(a.index, f) : null
      );
      const [, first, second] = tracks;
      const link = first &&
        second && {
          amount: gate(f.time, 2.87, 4.18, 6.52, 7.86),
          x: (first.x + second.x) * 0.5,
          z: (first.z + second.z) * 0.5 + 0.09,
          y: 0.864 + 0.032 * sin(f.time * 5.8) + 0.036 * gate(f.time, 3.89, 4.3, 4.38, 5.17)
        };
      for (const a of players) {
        const p = tracks[a.index];
        a.group.visible = Boolean(p);
        if (p) posePerson(a, p, f, props, link);
      }
    }
  };
}
