// Physics stays authoritative. Only the view interpolates between completed ticks.
export function cameraSnapshot(state) {
  return { owner: state, level: state.level, life: state.life, x: state.x, y: state.y, z: state.z };
}

export function cameraPosition(state, previous, alpha) {
  if (!previous || previous.owner !== state || previous.level !== state.level ||
      previous.life !== 'alive' || state.life !== 'alive' ||
      Math.hypot(state.x - previous.x, state.y - previous.y, state.z - previous.z) > 1) {
    return { x: state.x, y: state.y, z: state.z };
  }
  const mix = Math.max(0, Math.min(1, alpha));
  return {
    x: previous.x + (state.x - previous.x) * mix,
    y: previous.y + (state.y - previous.y) * mix,
    z: previous.z + (state.z - previous.z) * mix
  };
}

export function mouseLookDelta(dx, dy, sensitivity) {
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  const gain = .0023 * sensitivity;
  return { yaw: dx * gain, pitch: -dy * gain };
}
