// Physics stays authoritative. Only the view interpolates between completed ticks.
export function cameraSnapshot(state, trail) {
  // Reuse the last tick's storage. Never clone the navigation, AI or skeleton.
  if (trail) {
    trail.length = state.ghosts.length;
    for (let i = 0; i < trail.length; i++) {
      const ghost = state.ghosts[i],
        start = (trail[i] ??= {});
      start.ghost = ghost;
      start.active = ghost.active;
      start.x = ghost.x;
      start.y = ghost.y || 0;
      start.z = ghost.z;
      start.stride = ghost.stride;
      start.climb = ghost.climb;
      if (start.climb) {
        start.surface = start.climb.surface;
        start.angle = start.climb.angle;
        start.age = start.climb.age;
      }
    }
  }
  return {
    owner: state,
    level: state.level,
    life: state.life,
    lifeTimer: state.lifeTimer,
    x: state.x,
    y: state.y,
    z: state.z,
    time: state.time,
    trail
  };
}

export function cameraPosition(state, previous, alpha) {
  if (
    !previous ||
    previous.owner !== state ||
    previous.level !== state.level ||
    previous.life !== state.life ||
    Math.hypot(state.x - previous.x, state.y - previous.y, state.z - previous.z) > 1
  ) {
    return { x: state.x, y: state.y, z: state.z };
  }
  const mix = Math.max(0, Math.min(1, alpha));
  if (state.life !== 'alive') {
    // The hit pins both actors immediately. Only their performance continues
    // between ticks. Never sweep a body through the return to a checkpoint.
    const pinned = { x: state.x, y: state.y, z: state.z };
    if (state.lifeTimer >= previous.lifeTimer && state.time >= previous.time) {
      pinned.lifeTimer = previous.lifeTimer + (state.lifeTimer - previous.lifeTimer) * mix;
      pinned.time = previous.time + (state.time - previous.time) * mix;
    }
    return pinned;
  }
  const view = {
    x: previous.x + (state.x - previous.x) * mix,
    y: previous.y + (state.y - previous.y) * mix,
    z: previous.z + (state.z - previous.z) * mix
  };
  if (previous.trail) {
    view.trail = previous.trail;
    view.mix = mix;
    view.time = previous.time + (state.time - previous.time) * mix;
  }
  return view;
}

// Use the camera's exact instant for both distance and gait. A single 120 Hz
// tick may appear in two consecutive frames on a high-refresh display.
export function sampleGhost(out, view, index, ghost, clock) {
  const start = view?.trail?.[index],
    y = ghost.y || 0;
  const blend =
    start?.ghost === ghost &&
    start.active === ghost.active &&
    Math.hypot(ghost.x - start.x, y - start.y, ghost.z - start.z) < 1;
  out.x = blend ? start.x + (ghost.x - start.x) * view.mix : ghost.x;
  out.y = blend ? start.y + (y - start.y) * view.mix : y;
  out.z = blend ? start.z + (ghost.z - start.z) * view.mix : ghost.z;
  out.time = blend || view?.lifeTimer != null ? view.time : clock;
  out.stride = blend && start.stride != null && ghost.stride != null
    ? start.stride + (ghost.stride - start.stride) * view.mix
    : ghost.stride;
  // The drop rolls through half a turn in less than half a second. Using
  // an angle from a different tick than the pelvis makes the limbs judder.
  const climb = ghost.climb;
  if (climb) {
    const pose = (out.climb ??= {});
    const same = blend && start.climb === climb && start.surface === climb.surface;
    pose.anchor = climb.anchor;
    pose.normal = climb.normal;
    pose.mode = climb.mode;
    pose.surface = climb.surface;
    pose.angle = same ? start.angle + (climb.angle - start.angle) * view.mix : climb.angle;
    pose.age = same ? start.age + (climb.age - start.age) * view.mix : climb.age;
    out.facing = ghost.facing;
  } else out.climb = null;
  return out;
}

export function mouseLookDelta(dx, dy, sensitivity) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const gain = 0.0023 * sensitivity;
  return { yaw: dx * gain, pitch: -dy * gain };
}

// Choose a turn once from the attacker's fixed position. A moving head can
// cross the ±π cut while the player is facing away. Follow that small change
// relative to the attacker, never by reversing a partially completed turn.
function signedAngle(angle) {
  return Math.atan2(Math.sin(angle), Math.cos(angle));
}

export function contactYaw(yaw, bearing, focus, weight) {
  return yaw + (signedAngle(bearing - yaw) + signedAngle(focus - bearing)) * weight;
}

// The eye can recoil partly into a corner. Sweep the segment before moving
// and refine just the first blocked step to within a millimetre.
export function recoilView(eye, state, dx, dz) {
  const steps = Math.ceil(Math.hypot(dx, dz) / .10);
  if (!steps) return;
  let free = 0;
  for (let i = 1; i <= steps; i++) {
    let next = i / steps;
    if (state.blocks(state.x + dx * next, state.z + dz * next, .12)) {
      for (let pass = 0; pass < 7; pass++) {
        const mid = (free + next) * .5;
        if (state.blocks(state.x + dx * mid, state.z + dz * mid, .12)) next = mid;
        else free = mid;
      }
      break;
    }
    free = next;
  }
  eye.x = state.x + dx * free;
  eye.z = state.z + dz * free;
}
