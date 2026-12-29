import { liftRidePose } from './lift-ride.js';

const EYE_HEIGHT = 1.66;
const turnTowards = (from, to, amount) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;

// Convert the same local cab pose to any doorway orientation. No Three.js or
// DOM dependency: this contract is tested against all five physical landings.
export function liftPassenger(ride, portal, reduced = false) {
  const pose = liftRidePose(ride, reduced);
  const sin = Math.sin(portal.yaw), cos = Math.cos(portal.yaw);
  const passenger = {
    x: portal.x + cos * pose.localX + sin * pose.localZ,
    y: EYE_HEIGHT + pose.walkBob + pose.cabBounceY,
    z: portal.z - sin * pose.localX + cos * pose.localZ,
    yaw: pose.localYaw - portal.yaw,
    pitch: pose.cabPitch,
    roll: pose.cabRoll,
    pose,
  };
  const origin = ride.origin;
  if (origin && pose.boarding > 0) {
    const blend = pose.boarding;
    passenger.x += (origin.x - passenger.x) * blend;
    passenger.y += ((origin.y || 0) + EYE_HEIGHT - passenger.y) * blend;
    passenger.z += (origin.z - passenger.z) * blend;
    passenger.yaw = turnTowards(passenger.yaw, origin.yaw || 0, blend);
    passenger.pitch += ((origin.pitch || 0) - passenger.pitch) * blend;
    passenger.roll *= 1 - blend;
  }
  return passenger;
}
