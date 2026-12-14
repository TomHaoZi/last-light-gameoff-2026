// Only the body follows through. The mouse ray and character controller
// remain authoritative, including on the archive stairs and in midair.
const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const windowed = (t, a, b, c, d) => smooth(a, b, t) * (1 - smooth(c, d, t));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export const stepLength = (state) => (state.quiet ? 1.07 : state.sprint ? (state.chase ? 2.06 : 1.79) : 1.465);

// Closed-form critical damping. No fixed frame-rate coefficient, overshoot
// after a tab switch, or high-refresh wobble.
export class Suspension {
  constructor() {
    this.clear();
  }
  clear() {
    this.x = 0;
    this.v = 0;
  }
  tick(goal, frequency, dt) {
    const displacement = this.x - goal;
    const response = this.v + frequency * displacement;
    const decay = Math.exp(-frequency * dt);
    this.x = goal + (displacement + response * dt) * decay;
    this.v = (this.v - frequency * response * dt) * decay;
    return this.x;
  }
}

export function gestureFor(cue, tile, level) {
  if (cue === 'room-door' || cue === 'scene-door') return tile?.open === false ? 'pull' : 'push';
  if (cue === 'pickup') return tile?.kind === 'L' ? 'light' : 'read';
  if (cue === 'lift-call' || cue === 'door' || tile?.kind === 'P') return 'press';
  if (level?.crimson) return 'latch';
  if (level?.id === 'office') return tile?.kind === 'C' ? 'place' : 'read';
  return tile?.kind === 'C' && level?.id === 'boiler' ? 'latch' : 'wheel';
}

export const durations = {
  press: 0.45,
  light: 0.61,
  read: 0.84,
  push: 0.66,
  pull: 0.69,
  place: 0.91,
  latch: 0.64,
  wheel: 0.81
};

// A short anticipation, contact, loaded turn or pull, and a slower release.
// The animation is cosmetic. Mid-action jumps, phase changes and escape
// never have to wait for the fingers to finish.
export function handAction(kind, age) {
  const t = clamp(age / (durations[kind] || durations.press));
  const touch = windowed(t, 0.15, 0.344, 0.59, 0.88);
  const up = windowed(t, 0, 0.275, 0.68, 1);
  const work = smooth(0.27, 0.63, t);
  const load = Math.sin(Math.PI * work);
  const lead = windowed(t, 0, 0.08, 0.09, 0.23);
  const pull = touch * work;
  const wrist = (work - 0.26) * up;
  const pose = {
    reach: up,
    grip: touch,
    open: 0,
    x: 0,
    y: -lead * 0.012,
    z: lead * 0.021,
    pitch: 0,
    yaw: 0,
    roll: 0
  };
  switch (kind) {
    case 'wheel':
      pose.x = -0.031 * load;
      pose.y += 0.032 * Math.sin(wrist * 5);
      pose.z -= 0.061 * up;
      pose.roll = -1.01 * wrist;
      pose.grip = touch * 1.17;
      break;
    case 'pull':
    case 'latch':
      pose.z += -0.082 * up + 0.143 * pull;
      pose.roll = 0.43 * load;
      pose.x = 0.052 * pull;
      pose.pitch = -0.39 * pull;
      pose.y -= 0.05 * pull;
      break;
    case 'push':
      pose.z -= 0.146 * windowed(t, 0.11, 0.48, 0.55, 0.96);
      pose.open = 0.91 * up;
      pose.grip = 0;
      pose.pitch = 0.52 * up;
      pose.roll = 0.23 * up;
      break;
    case 'press':
      pose.z -= 0.098 * windowed(t, 0.12, 0.37, 0.48, 0.93);
      pose.pitch = 0.1 * up;
      pose.y += 0.019 * up;
      pose.grip = 0.15 * touch;
      break;
    case 'read':
      pose.z += -0.052 * up + 0.12 * pull;
      pose.x = -0.036 * pull;
      pose.roll = -0.94 * pull;
      pose.y += 0.056 * pull;
      pose.yaw = 0.23 * pull;
      pose.grip *= 0.45;
      break;
    case 'place':
      pose.z -= 0.101 * up;
      pose.y += 0.046 * up - 0.101 * pull;
      pose.roll = 0.36 * up;
      pose.open = 0.81 * pull;
      pose.grip = (1 - work) * up;
      break;
    case 'light':
      pose.open = 0.6 * up;
      pose.roll = -0.22 * up;
      pose.grip = 0;
      pose.y += 0.045 * load;
      pose.z -= 0.062 * up;
      break;
  }
  return pose;
}

export class BodyMotion {
  constructor() {
    this.lag = new Suspension();
    this.tilt = new Suspension();
    this.load = new Suspension();
    this.run = new Suspension();
    this.pace = new Suspension();
    this.reset();
  }
  reset() {
    this.lag.clear();
    this.tilt.clear();
    this.load.clear();
    this.run.clear();
    this.pace.clear();
    this.last = null;
    this.stage = null;
    this.side =
      this.height =
      this.compression =
      this.running =
      this.speed =
      this.bob =
      this.roll =
      this.phase =
        0;
  }
  update(state, dt, reduced, continuous) {
    if (
      !continuous ||
      !this.last ||
      this.stage !== state.level ||
      state.life !== 'alive' ||
      state.liftRide ||
      state.liftArrival ||
      reduced
    ) {
      this.reset();
      this.stage = state.level;
      this.last = { yaw: state.yaw, pitch: state.pitch, ground: state.grounded, vy: state.vy || 0 };
      this.phase = (state.gait || 0) * Math.PI;
      return this;
    }
    if (dt <= 0) return this;
    const prior = this.last;
    const ground = state.grounded !== false;
    const turn = wrap(state.yaw - prior.yaw) / dt;
    const nod = (state.pitch - prior.pitch) / dt;
    const cross = ((state.vx || 0) * Math.cos(state.yaw) + (state.vz || 0) * Math.sin(state.yaw)) / 6;
    this.side = this.lag.tick(clamp(turn * 0.218 + cross * 0.54, -1, 1), 21, dt);
    this.height = this.tilt.tick(clamp(nod * 0.314, -1, 1), 19, dt);
    if (ground && !prior.ground && prior.vy < -2.6) this.load.v -= clamp(-prior.vy * 0.27, 0, 2.05);
    if (!ground && prior.ground && state.vy > 1) this.load.v -= 0.56;
    this.compression = this.load.tick(ground ? 0 : 0.004 * clamp(-(state.vy || 0), -4, 4), 21, dt);
    const speed = ground && state.moving ? Math.hypot(state.vx || 0, state.vz || 0) : 0;
    // Keep the runner's intent across a jump. Only the collision cadence
    // stops in the air; the arms coast and open as the legs leave the deck.
    this.running = this.run.tick(state.sprint ? 1 : 0, 18, dt);
    this.speed = this.pace.tick(clamp(speed / 3.55), ground ? 18 : 32, dt);
    const target = (state.gait || 0) * Math.PI;
    this.phase += clamp(target - this.phase, -Math.PI, Math.PI) * (1 - Math.exp(-dt * 47));
    const beat = this.phase * 2;
    this.bob =
      this.speed *
        (-0.0125 * Math.cos(beat) - 0.003 * Math.sin(2 * beat) + 0.0025 * Math.sin(this.phase)) *
        (1 + this.running * 0.47) +
      this.compression * 0.78;
    this.roll = Math.sin(this.phase - 0.42) * 0.0056 * this.speed;
    Object.assign(prior, { yaw: state.yaw, pitch: state.pitch, ground, vy: state.vy || 0 });
    return this;
  }
}
