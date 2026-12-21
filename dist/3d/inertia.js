// Horizontal velocity keeps the direction it had when the body left the floor.
// Supported feet respond quickly; in the air there is nothing to push against,
// so direction changes use a bounded acceleration and never act as a
// parachute when the requested gait is slower than the momentum already held.
const AIR_ACCELERATION = 8; // m/s² of deliberate mid-air correction

export function steerPlanar(body, wishX, wishZ, dt, airborne) {
  body.vx = body.vx || 0;
  body.vz = body.vz || 0;
  const wishSpeed = Math.hypot(wishX, wishZ);
  const pushing = wishSpeed > 0.04;
  if (!airborne) {
    const rate = pushing ? 18 : 22;
    const k = 1 - Math.exp(-dt * rate);
    body.vx += ((pushing ? wishX : 0) - body.vx) * k;
    body.vz += ((pushing ? wishZ : 0) - body.vz) * k;
    if (!pushing && Math.hypot(body.vx, body.vz) < 0.06) {
      body.vx = 0;
      body.vz = 0;
    }
    // Remember the takeoff velocity for the next flight. Using this fixed
    // reference (rather than the changing mid-air speed) keeps steering exact
    // and independent of frame subdivision.
    body.airX = body.vx;
    body.airZ = body.vz;
    return { x: body.vx * dt, z: body.vz * dt };
  }
  // With no input the takeoff velocity is untouched: no drag, no braking.
  if (!pushing || dt <= 0) return { x: body.vx * dt, z: body.vz * dt };

  if (body.airX === undefined) {
    body.airX = body.vx;
    body.airZ = body.vz;
  }
  const oldX = body.vx, oldZ = body.vz;
  const ux = wishX / wishSpeed, uz = wishZ / wishSpeed;
  const takeoffX = body.airX, takeoffZ = body.airZ;
  const takeoffSpeed = Math.hypot(takeoffX, takeoffZ);
  const along = takeoffX * ux + takeoffZ * uz; // zero for a standing jump
  // Walking forward, releasing Sprint, or turning sideways must not slow the
  // body's existing speed. Only a genuinely opposing input brakes first.
  const targetSpeed = along >= 0 ? Math.max(wishSpeed, takeoffSpeed) : wishSpeed;
  const dx = ux * targetSpeed - oldX, dz = uz * targetSpeed - oldZ;
  const gap = Math.hypot(dx, dz);
  if (gap < 1e-9) return { x: oldX * dt, z: oldZ * dt };

  // Constant acceleration along the velocity-to-target segment has an exact
  // closed form, so a coarse frame and subdivided frames conserve momentum
  // and displacement identically instead of depending on refresh rate.
  const reachTime = gap / AIR_ACCELERATION;
  const fraction = Math.min(1, dt / reachTime);
  body.vx = oldX + dx * fraction;
  body.vz = oldZ + dz * fraction;
  const gainTime = dt - Math.min(dt, reachTime) * 0.5;
  return { x: oldX * dt + dx * fraction * gainTime, z: oldZ * dt + dz * fraction * gainTime };
}

export function stopAxis(body, axis) {
  // A wall also cancels that axis from the takeoff reference, so scraping it
  // cannot fund extra acceleration later in the same flight.
  if (axis === 'x') {
    body.vx = 0;
    if (body.airX !== undefined) body.airX = 0;
  } else {
    body.vz = 0;
    if (body.airZ !== undefined) body.airZ = 0;
  }
}
