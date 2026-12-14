// This function is evaluated in the isolated Chrome profile. Observe the
// actual camera after rendering. Never write to the player or camera.
export async function measureLook() {
  const { Visual } = await import('./visual.js');
  const render = Visual.prototype.render;
  const turns = new Set();
  let previous = null;
  let firstMove = false;
  let keyChanged = false;
  let pixels = 0;
  let packets = 0;
  const report = {
    samples: 0,
    maxAimErrorDegrees: 0,
    keyboardPairs: 0,
    pointerPairs: 0,
    pointerEvents: 0,
    stillPairs: 0,
    phaseChanges: 0,
    maxStillDegrees: 0,
    maxPointerErrorDegrees: 0,
    peakTurn: null,
  };
  const degrees = angle => Math.atan2(Math.sin(angle), Math.cos(angle)) * 180 / Math.PI;

  document.addEventListener('pointerlockchange', () => {
    previous = null;
    firstMove = true;
  });
  document.addEventListener('mousemove', event => {
    if (!document.pointerLockElement) return;
    // Both the probe and the game ignore the browser's re-centring packet.
    if (firstMove) firstMove = false;
    else {
      pixels += event.movementX;
      packets++;
    }
  });
  for (const type of ['keydown', 'keyup']) {
    document.addEventListener(type, event => {
      if (event.code !== 'ArrowLeft' && event.code !== 'ArrowRight') return;
      keyChanged = true;
      if (type === 'keydown') turns.add(event.code);
      else turns.delete(event.code);
    });
  }

  function compare(yaw, night) {
    const step = degrees(yaw - previous.yaw);
    if (night !== previous.night) report.phaseChanges++;
    if (keyChanged || turns.size) {
      report.keyboardPairs++;
      return;
    }
    // The practice profile starts at the default mouse sensitivity.
    const error = Math.abs(degrees(yaw - previous.yaw - pixels * 0.0023));
    if (packets) {
      report.pointerPairs++;
      report.pointerEvents += packets;
      report.maxPointerErrorDegrees = Math.max(report.maxPointerErrorDegrees, error);
      if (!report.peakTurn || Math.abs(step) > Math.abs(report.peakTurn.degrees)) {
        report.peakTurn = { degrees: step, packets, pixels, error };
      }
    } else {
      report.stillPairs++;
      report.maxStillDegrees = Math.max(report.maxStillDegrees, Math.abs(step));
    }
  }

  Visual.prototype.render = function (state, dt, elapsed, shot) {
    const result = render.apply(this, arguments);
    if (document.pointerLockElement && state.mode === 'playing' && state.life === 'alive' &&
        !state.liftRide && !state.liftArrival && !state.departing && !shot) {
      const matrix = this.camera.matrixWorld.elements;
      const yaw = Math.atan2(-matrix[8], matrix[10]);
      report.samples++;
      report.maxAimErrorDegrees = Math.max(report.maxAimErrorDegrees, Math.abs(degrees(yaw - state.yaw)));
      if (previous) compare(yaw, state.night);
      previous = { yaw, night: state.night };
    } else previous = null;
    pixels = packets = 0;
    keyChanged = false;
    return result;
  };
  window.roofLook = report;
}
