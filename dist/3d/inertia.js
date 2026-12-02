// Horizontal velocity keeps the direction it had when the body left the floor.
// Supported feet respond quickly; air control changes momentum gradually.

export function steerPlanar(body, wishX, wishZ, dt, airborne) {
  body.vx = body.vx || 0;
  body.vz = body.vz || 0;
  const pushing = Math.hypot(wishX, wishZ) > 0.04;
  // In the air the old direction still leads. A slow correction is enough to
  // land a roof jump, not enough to reverse it.
  const rate = airborne ? (pushing ? 3.2 : 0.6) : (pushing ? 18 : 22);
  if (!airborne || pushing) {
    const k = 1 - Math.exp(-dt * rate);
    body.vx += (wishX - body.vx) * k;
    body.vz += (wishZ - body.vz) * k;
    if (!airborne && !pushing && Math.hypot(body.vx, body.vz) < 0.06) {
      body.vx = 0;
      body.vz = 0;
    }
  }
  return { x: body.vx * dt, z: body.vz * dt };
}

export function stopAxis(body, axis) {
  if (axis === 'x') body.vx = 0;
  else body.vz = 0;
}
