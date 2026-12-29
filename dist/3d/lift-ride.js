import { LIFT_RIDE_DURATION, LIFT_SWAP_TIME, LIFT_THRESHOLD_OFFSET } from './building-lift.js';

export const LIFT_REOPEN_TIME = 3.08;

const smooth = (a, b, t) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

// Sound and foley beats shared by the simulation and the cab. They are keyed to
// the same ride clock as the camera so doors, motor and chime cannot drift.
export const LIFT_RIDE_CUES = Object.freeze([
  Object.freeze({ at: 0.00, name: 'lift-door-open' }),
  Object.freeze({ at: 0.96, name: 'lift-door-close' }),
  Object.freeze({ at: 1.54, name: 'lift-motor' }),
  Object.freeze({ at: 3.04, name: 'lift-stop' }),
  Object.freeze({ at: 3.12, name: 'lift-chime' }),
]);

// The passenger's own footsteps inside the steel cab, from the same pose.
export const LIFT_WALK_STEPS = Object.freeze([
  Object.freeze({ at: 0.20, surface: 'grate' }),
  Object.freeze({ at: 0.43, surface: 'grate' }),
  Object.freeze({ at: 3.56, surface: 'grate' }),
  Object.freeze({ at: 3.76, surface: 'grate' }),
]);

// The brief landing closure remains physical after player control returns.
export function liftLandingPose(arrival, reduced = false) {
  return {
    ...liftRidePose({ ...arrival.ride, elapsed: LIFT_RIDE_DURATION }, reduced),
    doorOpen: 1 - smooth(.55, 1.35, arrival.elapsed),
  };
}

/**
 * Compute camera pose, door opening, floor readout and shaft motion for a full
 * zero-blackout 3D elevator ride inside the physical cab.
 */
export function liftRidePose(ride, reduced = false) {
  const t = Math.max(0, Math.min(LIFT_RIDE_DURATION, ride.elapsed));
  const up = ride.direction !== 'down';
  const stops = ride.stops?.length ? ride.stops : ['B2', 'F4'];

  // Phase 1 (0.00 - 0.96): Door opens, passenger walks into cab and turns 180 deg to face doors.
  // Phase 2 (0.96 - 1.52): Cab doors slide shut. At t=1.52 the stage swaps behind closed steel doors.
  // Phase 3 (1.52 - 3.05): Cab accelerates, passes intermediate floors, brakes to a halt.
  // Phase 4 (3.05 - 3.85): Arrival bell chimes, doors open onto new floor, passenger walks out.
  let doorOpen = 0;
  if (t < 0.34) doorOpen = 1 - (1 - (ride.initialOpening ?? 0)) * (1 - smooth(0, .32, t));
  else if (t < 0.96) doorOpen = 1;
  else if (t < 1.50) doorOpen = 1 - smooth(0.96, 1.48, t);
  else doorOpen = smooth(LIFT_REOPEN_TIME, 3.48, t);

  let localZ = 1.08;
  let localYaw = 0; // Game yaw 0 looks along local -Z: out through the doors.
  let walkBob = 0;
  let boarding = 0;
  if (t < 0.96) {
    const enter = smooth(0.18, 0.76, t);
    localZ = -LIFT_THRESHOLD_OFFSET + enter * (1.08 + LIFT_THRESHOLD_OFFSET);
    const turn = smooth(0.52, 0.95, t);
    localYaw = (1 - turn) * Math.PI; // Look into the car, then turn toward the doors.
    walkBob = reduced ? 0 : Math.sin(enter * Math.PI * 3) * 0.022 * (1 - smooth(0.62, 0.78, t));
    // The first centimetres blend the real player camera into the cab so the
    // ride never begins with a positional snap.
    boarding = 1 - smooth(0.0, 0.30, t);
  } else if (t >= 3.30) {
    const stepOut = smooth(3.48, LIFT_RIDE_DURATION, t);
    localZ = 1.08 - stepOut * (1.08 + LIFT_THRESHOLD_OFFSET);
    localYaw = 0;
    walkBob = reduced ? 0 : Math.sin(stepOut * Math.PI * 3) * 0.024;
  }

  const moveProgress = smooth(1.56, 3.02, t);
  const moving = t >= 1.54 && t < 3.04;
  const arrived = t >= 3.04;
  const stopFloat = moveProgress * (stops.length - 1);
  const stopIndex = Math.min(stops.length - 1, Math.max(0, Math.round(stopFloat)));
  const currentCode = stops[stopIndex];

  // Physical cab acceleration, shaft vibration and braking impulse
  let cabBounceY = 0;
  // The glance spans the door and motor cues. A motor flag is not a camera pose.
  let cabPitch = reduced ? 0 : .055 * smooth(.96, 1.58, t) * (1 - smooth(2.84, 3.20, t));
  let cabRoll = 0;
  if (!reduced && t >= 1.50 && t < 3.16) {
    const startKick = Math.sin(smooth(1.52, 1.84, t) * Math.PI) * (up ? -0.028 : 0.026);
    const stopKick = Math.sin(smooth(2.86, 3.14, t) * Math.PI) * (up ? 0.026 : -0.024);
    const runEnvelope = smooth(1.56, 1.82, t) * (1 - smooth(2.80, 3.04, t));
    const rumble = (Math.sin(t * 47) * 0.0045 + Math.sin(t * 79) * 0.0025) * runEnvelope;
    const seamPulse = Math.pow(Math.max(0, Math.cos(stopFloat * Math.PI * 2)), 8) * 0.006 * runEnvelope;
    cabBounceY = startKick + stopKick + rumble + (up ? -seamPulse : seamPulse);
    cabPitch += (startKick + stopKick) * 0.65;
    cabRoll = Math.sin(t * 23) * 0.0032 * runEnvelope;
  }

  // Taking control cancels the scripted turn, glance and walk-out, not
  // the acceleration of the car. Keep the same frame through a floor swap.
  const passenger=ride.passenger;
  if(passenger){
    localYaw=passenger.yaw;
    cabPitch=passenger.pitch;
    cabRoll=0;
    if(t>=.76){
      localZ=passenger.z;
      walkBob=reduced?0:passenger.bob;
    }
  }
  const shaftScroll = (up ? 1 : -1) * moveProgress * Math.max(4, stops.length * 1.6);
  // The stage swap happens behind the closed doors at 1.52 s. Dim the cab
  // through that seam so the one frame where the new floor is built reads as
  // the carriage passing a dark floor throat, not a freeze.
  const shaftDark = smooth(1.40, 1.50, t) * (1 - smooth(1.56, 2.06, t));

  return {
    phase: t < 0.96 ? 'enter' : t < LIFT_SWAP_TIME ? 'close' : t < LIFT_REOPEN_TIME ? 'move' : 'exit',
    doorOpen,
    localX: passenger?.x ?? 0,
    localZ,
    localYaw,
    walkBob,
    boarding,
    cabBounceY,
    cabPitch,
    cabRoll,
    moving,
    arrived,
    currentCode,
    stopIndex,
    shaftScroll,
    shaftDark,
    done: t >= LIFT_RIDE_DURATION,
  };
}
