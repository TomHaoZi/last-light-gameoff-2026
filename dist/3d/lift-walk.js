import { LIFT_THRESHOLD_OFFSET } from './building-lift.js';
import { liftRidePose } from './lift-ride.js';

// Coordinates are in the persistent car, not in either floor's tile map.
// Leave body clearance in front of the rails, call box and closed leaves.
const SIDE=.49, BACK=1.48, SILL=.41, OPENING=.37;
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
export const DOORS_CLEAR=3.48;
const BOARDED=.76;

function takeControl(ride,reduced){
  if(ride.passenger)return ride.passenger;
  const pose=liftRidePose(ride,reduced);
  return ride.passenger={exploring:true,x:0,z:1.08,yaw:pose.localYaw,pitch:pose.cabPitch,
    vx:0,vz:0,travel:0,bob:0,assisted:false};
}

export function lookInLift(ride,dx,dy,reduced){
  // A neutral keyboard poll must not cancel the hands-free ride.
  if(!(dx||dy) || (!ride.passenger && ride.elapsed>DOORS_CLEAR))return;
  const p=takeControl(ride,reduced);
  p.yaw=Math.atan2(Math.sin(p.yaw+dx),Math.cos(p.yaw+dx));
  p.pitch=clamp(p.pitch+dy,-1.46,1.46);
}

// Door/motor cues use the lift clock; walking continues on the fixed player
// clock even when the next floor is loading or the cab is waiting at a stop.
export function walkInLift(ride,input,dt,reduced){
  const forward=input.forward||0, side=input.side||0;
  const length=Math.hypot(forward,side);
  if(ride.elapsed<BOARDED || (!ride.passenger && (length<.04 || ride.elapsed>DOORS_CLEAR)))return;
  const p=takeControl(ride,reduced);
  const opened=ride.swapped && ride.elapsed>=DOORS_CLEAR;
  if(opened && input.interact)p.assisted=true;
  const sin=Math.sin(p.yaw),cos=Math.cos(p.yaw);
  const speed=(input.quiet ? .72 : 1.55)/Math.max(1,length);
  let vx=(sin*forward+cos*side)*speed, vz=(-cos*forward+sin*side)*speed;
  if(p.assisted){
    // Use walks through the opening even when the player is admiring the
    // ceiling or standing beside a door post. Never rotate their view.
    vx=clamp(-p.x*9,-1.55,1.55);vz=-1.95;
  }
  const response=1-Math.exp(-dt*21);
  p.vx+=(vx-p.vx)*response;p.vz+=(vz-p.vz)*response;
  const limit=p.z<SILL?OPENING:SIDE;
  const x=clamp(p.x+p.vx*dt,-limit,limit);
  const front=opened&&Math.abs(x)<=OPENING ? -LIFT_THRESHOLD_OFFSET : SILL;
  const z=clamp(p.z+p.vz*dt,front,BACK);
  if(x===limit||x===-limit)p.vx=0;
  if(z===front||z===BACK)p.vz=0;
  const step=Math.hypot(x-p.x,z-p.z);
  p.x=x;p.z=z;
  const beat=Math.floor(p.travel/.48);
  p.travel+=step;
  const amplitude=Math.min(1,step/Math.max(dt,.0001));
  p.bob+=(amplitude*.012*Math.sin(p.travel*Math.PI/.48)-p.bob)*response;
  if(z<=-LIFT_THRESHOLD_OFFSET)p.exploring=false;
  return Math.floor(p.travel/.48)>beat;
}
