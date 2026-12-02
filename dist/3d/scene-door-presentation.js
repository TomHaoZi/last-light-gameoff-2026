import { TILE } from './levels.js';

// Use the exact plane and span used by sceneGateBlocks, including wall doors
// whose authored world centre is offset from a tile boundary.
export function sceneDoorFrame(spec) {
  const eastWest = spec.axis === 'ew';
  const halfSpan = spec.span ?? TILE / 2;
  return {
    x: spec.x ?? (eastWest ? (spec.col + 1) * TILE : (spec.col + .5) * TILE),
    z: spec.z ?? (eastWest ? (spec.row + .5) * TILE : (spec.row + 1) * TILE),
    yaw: eastWest ? Math.PI / 2 : 0,
    halfSpan,
    width: halfSpan * 2 * .94,
    tangentX: eastWest ? 0 : 1,
    tangentZ: eastWest ? -1 : 0
  };
}
