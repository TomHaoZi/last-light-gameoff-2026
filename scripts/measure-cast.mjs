// Chrome fixture using actual loaded bones and cloth; this samples the pose
// function, not the refresh rate achieved by the device.
export async function measureCast() {
  const { stageLastMinute } = await import('./film-stage.js');
  const { lastMinute } = await import('./last-minute.js');
  const { windowBay } = await import('./last-window.js');
  const { Vector3 } = await import('three');
  const studio = await stageLastMinute(window.view);
  const [gary, one, two] = studio.cast.players;
  const pos = (node) => node.getWorldPosition(new Vector3());
  const twistDegrees = (bone) => {
    const axis = bone.position.clone().normalize();
    const { x, y, z, w } = bone.quaternion;
    return (Math.atan2(Math.abs(axis.dot(new Vector3(x, y, z))), Math.abs(w)) * 360) / Math.PI;
  };
  const rates = [],
    matched = new Map();
  let crossRateError = 0;
  for (const hz of [30, 60, 144]) {
    let slips = [],
      contacts = [],
      anchors = new Map(),
      maxWristTravel = 0,
      maxWristTwist = 0,
      previous = null;
    for (let step = 3 * hz; step < 6.5 * hz; step++) {
      const t = step / hz;
      studio.pose(lastMinute('complete', t), 16 / 9);
      const grip = [pos(one.sides[1].knuckle), pos(two.sides[0].knuckle)];
      maxWristTwist = Math.max(
        maxWristTwist,
        twistDegrees(one.sides[1].arm.tip),
        twistDegrees(two.sides[0].arm.tip)
      );
      if (t >= 4.18) {
        contacts.push(grip[0].distanceTo(grip[1]));
        if (previous) maxWristTravel = Math.max(maxWristTravel, previous.distanceTo(grip[0]) * hz);
        previous = grip[0];
      }
      for (const actor of [one, two]) {
        for (const { leg } of actor.sides) {
          const p = pos(leg.tip);
          if (p.y / actor.height > 0.085) {
            anchors.delete(leg);
            continue;
          }
          if (!anchors.has(leg)) anchors.set(leg, p);
          const start = anchors.get(leg);
          slips.push(Math.hypot(p.x - start.x, p.z - start.z));
        }
      }
      if ((step * 6) % hz === 0) {
        const sample = [...grip, pos(gary.head), ...one.sides.map((s) => pos(s.leg.tip))].flatMap((p) =>
          p.toArray()
        );
        sample.push(...two.coat.geometry.attributes.position.array);
        if (!matched.has(t)) matched.set(t, sample);
        const base = matched.get(t);
        for (let i = 0; i < sample.length; i++)
          crossRateError = Math.max(crossRateError, Math.abs(sample[i] - base[i]));
      }
      if (step % hz === 0) await new Promise(requestAnimationFrame);
    }
    slips.sort((a, b) => a - b);
    rates.push({
      hz,
      footSamples: slips.length,
      holdSamples: contacts.length,
      gripRange: [Math.min(...contacts), Math.max(...contacts)],
      slip95: slips[Math.floor(0.95 * slips.length)],
      slipMax: slips.at(-1),
      maxWristTravel,
      maxWristTwist
    });
  }
  // Probe the actual deformed palm vertices, not the wrist joint. The pad
  // and the case have different local coordinate systems and rotate in play.
  const hand = gary.model.getObjectByName('Skin_boiler');
  const rest = hand.geometry.attributes.position;
  const right = [];
  for (let i = 0; i < rest.count; i++)
    if (rest.getX(i) < -0.418 && rest.getY(i) < 1.148 && rest.getZ(i) > 0.154) right.push(i);
  const point = new Vector3();
  const contacts = [];
  for (const [kind, at] of [
    ['normal', [10.58, 10.63, 10.97, 11.6, 12.4, 13.29]],
    ['opening', [10.52, 10.68, 10.95, 11.34, 11.75, 12.4]],
    ['complete', [8.27, 8.43, 8.64, 8.83, 9.05, 9.39, 9.7, 10.04]]
  ]) {
    for (const time of at) {
      studio.pose(lastMinute(kind, time), 16 / 9);
      const { lunch, levers } = studio.props;
      gary.group.updateMatrixWorld(true);
      const prop = kind === 'opening' ? levers.WestDoor : lunch;
      prop.updateWorldMatrix(true, false);
      const local = prop.matrixWorld.clone().invert();
      let minimum = Infinity,
        samples = 0,
        hits = 0;
      for (const index of right) {
        hand.getVertexPosition(index, point).applyMatrix4(hand.matrixWorld);
        let distance;
        if (kind === 'normal') distance = windowBay.z + windowBay.glass - point.z;
        else {
          point.applyMatrix4(local);
          if (kind === 'opening') {
            if (Math.abs(point.x - 0.535) > 0.415 || Math.abs(point.y - 1.08) > 0.0485) continue;
            distance = point.z - 0.171;
          } else {
            if (Math.abs(point.x) > 0.064) continue;
            distance = Math.hypot(point.y, point.z) - 0.014;
          }
        }
        minimum = Math.min(minimum, distance);
        samples++;
        if (Math.abs(distance) < 0.006) hits++;
      }
      const { arm, knuckle } = gary.sides[0],
        wrist = pos(arm.tip);
      const wristDegrees = (180 / Math.PI) * wrist.clone().sub(pos(arm.mid)).angleTo(pos(knuckle).sub(wrist));
      contacts.push({
        kind,
        time,
        samples,
        hits,
        mm: +(minimum * 1000).toFixed(2),
        wristDegrees: +wristDegrees.toFixed(1)
      });
    }
  }
  // The final grip alone won't catch the fingers passing through the
  // closed lunch box on approach. Sweep its three physical sections.
  const approach = { poses: 0, lid: Infinity, hook: Infinity, grip: Infinity };
  for (let i = 0; i <= 216; i++) {
    studio.pose(lastMinute('complete', 7.36 + i / 240), 16 / 9);
    gary.group.updateMatrixWorld(true);
    const { lunch } = studio.props;
    lunch.updateWorldMatrix(true, false);
    const local = lunch.matrixWorld.clone().invert();
    for (const index of right) {
      hand.getVertexPosition(index, point).applyMatrix4(hand.matrixWorld).applyMatrix4(local);
      const x = Math.abs(point.x),
        { y, z } = point;
      if (x < 0.17 && Math.abs(z) < 0.096) {
        const clearance = y + 0.118 - 0.076 * Math.sqrt(1 - (z / 0.096) ** 2);
        approach.lid = Math.min(approach.lid, clearance);
      }
      if (x > 0.055 && x < 0.114)
        approach.hook = Math.min(approach.hook, Math.hypot(x - 0.081, z, Math.max(0, y + 0.005)) - 0.005);
      if (x <= 0.064) approach.grip = Math.min(approach.grip, Math.hypot(y, z) - 0.014);
    }
    approach.poses++;
    if (i % 48 === 0) await new Promise(requestAnimationFrame);
  }
  return { rates, crossRateError, contacts, approach };
}

// Every visible skinned part, including the evacuee who appears only in
// the prologue. Test rig-local vertices before the model's parent scale.
// Run this expensive geometry sweep separately from frame timings.
export async function measureFilmBounds(kind, reduced) {
  const { stageLastMinute } = await import('./film-stage.js');
  const stage = (window.inspectionSet ??= await stageLastMinute(window.view));
  const fps = 60;
  const { lastMinute, REEL } = await import('./last-minute.js');
  const { Vector3 } = await import('three');
  const counts = {},
    point = new Vector3();
  const total = Math.round(REEL[kind] * fps);
  let poses = 0,
    vertices = 0;
  for (let step = 0; step <= total; step++) {
    const frame = lastMinute(kind, step / fps, reduced);
    if (!frame.people && !frame.street) continue;
    stage.pose(frame, 16 / 9);
    for (const { group } of stage.cast.players) {
      if (!group.visible) continue;
      poses++;
      group.updateMatrixWorld(true);
      group.traverseVisible((mesh) => {
        if (!mesh.isSkinnedMesh) return;
        const { center, radius } = mesh.boundingSphere;
        const key = group.name + '/' + mesh.name;
        const sample = (counts[key] ??= {
          poses: 0,
          vertices: 0,
          worst: 0,
          radius,
          center: center.toArray(),
          at: 0
        });
        const size = mesh.geometry.attributes.position.count;
        sample.poses++;
        sample.vertices += size;
        vertices += size;
        let maxSq = 0;
        for (let i = 0; i < size; i++) {
          mesh.getVertexPosition(i, point);
          maxSq = Math.max(maxSq, point.distanceToSquared(center));
        }
        if (maxSq > radius * radius || !Number.isFinite(maxSq))
          throw Error(key + ' exceeds its bound at ' + frame.time);
        if (maxSq > sample.worst * sample.worst) {
          sample.worst = Math.sqrt(maxSq);
          sample.at = step / fps;
        }
      });
    }
  }
  return { kind, fps, reduced, poses, vertices, counts };
}
