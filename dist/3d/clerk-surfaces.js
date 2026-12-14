const clamp = (x,a,b) => Math.min(b,Math.max(a,x));
const lerp = (a,b,k) => a+(b-a)*k;
const ease = t => t*t*(3-2*t);
const directions = [[1,0],[-1,0],[0,1],[0,-1]];
const MID_CEILING = 3.13;
const WALL_END = 2.46;
const CLIMB_SPEED = 3.35;
export const CORNER_SECONDS = .33;

export const ARCHIVE_CEILING = 3.265;
// The floor anchor is at the shoes. Ease it towards the pelvis as the
// climber gains height so her head clears the corner before she turns.
export const PELVIS = .94;
export const climbPivot = height => PELVIS * ease(clamp((height - .12) / 2.03, 0, 1));

// During the roll the fall is driven by the pelvis rather than by an
// ankle sweeping across the room. The gaze samples use the same origin.
export const fallPivot = height => lerp(PELVIS, -.17, clamp(height / MID_CEILING, 0, 1));

export function crawlWeight(climb) {
  if (!climb?.surface) return 0;
  if (climb.mode === 'climb') return ease(clamp(climb.age / .19, 0, 1));
  if (climb.mode === 'drop') return 1 - ease(clamp((climb.age - .12) / .31, 0, 1));
  return 1;
}
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];

export function clerkSurfaceBasis(ghost) {
  const bearing=ghost.facing ?? 0;
  const climb=ghost.climb;
  if (!climb || !climb.surface) return null;
  const [nx,nz]=climb.normal;
  const angle=climb.angle;
  const up=[nx*Math.sin(angle),Math.cos(angle),nz*Math.sin(angle)];
  let forward=[Math.sin(bearing),0,Math.cos(bearing)];
  if (climb.surface==='wall' || climb.surface==='corner') forward=[-nx*Math.cos(angle),Math.sin(angle),-nz*Math.cos(angle)];
  if (climb.surface==='drop') {
    // Transport the frame through the inversion. Projecting a horizontal
    // heading onto a vertical body becomes singular halfway through a drop.
    const tangent=[-nz,0,nx];
    const headingAcross=forward[0]*tangent[0]+forward[2]*tangent[2];
    const headingOut=forward[0]*nx+forward[2]*nz;
    const from=Math.atan2(headingAcross,headingOut);
    const to=Math.atan2(headingAcross,-headingOut);
    const turn=Math.atan2(Math.sin(to-from),Math.cos(to-from));
    const twist=from+turn*ease(clamp(1-angle/Math.PI,0,1));
    const along=[-nx*Math.cos(angle),Math.sin(angle),-nz*Math.cos(angle)];
    forward=along.map((value,i)=>value*Math.cos(twist)+tangent[i]*Math.sin(twist));
  }
  let right=cross(up,forward);
  if(Math.hypot(...right)<.03)right=cross(up,[nz,0,-nx]);
  const norm=Math.hypot(...right);
  right=right.map(v=>v/norm);
  return {up,forward:cross(right,up),right};
}

export function clerkSurfaceContact(ghost) {
  const climb=ghost.climb;
  if (climb?.surface==='ceiling') return {normal:[0,-1,0],offset:-ARCHIVE_CEILING};
  if (climb?.surface!=='wall' && climb?.surface!=='corner') return null;
  const [nx,nz]=climb.normal;
  const wall=climb.anchor.x*nx+climb.anchor.z*nz-.32;
  const angle=climb.surface==='corner' ? clamp(climb.angle-Math.PI/2,0,Math.PI/2) : 0;
  const upright=Math.cos(angle),overhead=Math.sin(angle);
  const support = { normal: [nx, 0, nz], offset: wall };
  if (climb.surface === 'wall') return support;
  return {
    normal: [nx * upright, -overhead, nz * upright],
    offset: wall * upright - ARCHIVE_CEILING * overhead,
    wall: support
  };
}

export function findClimbAnchor(map,ghost,player,tileSize,blocked) {
  const start=map.at(ghost.x,ghost.z);
  if (!start || start.kind==='#') return null;
  const queue=[start], visited=new Set(queue);
  let best=null;
  for (let i=0; i<queue.length&&queue.length<=23; i++) {
    const cell=queue[i];
    for (const [dx,dz] of directions) {
      const side=map.get(cell.col+dx,cell.row+dz);
      if (side?.kind==='#') {
        const x=cell.x+dx*(tileSize/2-.32), z=cell.z+dz*(tileSize/2-.32);
        const score=Math.hypot(x-ghost.x,z-ghost.z)+.23*Math.hypot(x-player.x,z-player.z);
        if ((!best || score<best.score) && !blocked(x,z)) best={x,z,score,normal:[-dx,-dz],cell};
      } else if (side && !visited.has(side) && Math.abs(start.col-side.col)+Math.abs(start.row-side.row)<3) {
        visited.add(side); queue.push(side);
      }
    }
  }
  return best;
}

function flyTo(ghost,target,amount,supported,blocks) {
  const dx=target.x-ghost.x,dz=target.z-ghost.z,len=Math.hypot(dx,dz);
  if (len<=.03) return true;
  const move=Math.min(len,amount), x=ghost.x+dx*move/len, z=ghost.z+dz*move/len;
  if (!supported(x,z)||blocks(x,z,.25)) return false;
  ghost.x=x; ghost.z=z; ghost.facing=Math.atan2(dx,dz);
  ghost.stride=(ghost.stride ?? 0)+move;
  return move===len;
}

// Keep the impact location in the event log. Only a sustained voice also
// identifies a live emitter, so the panner can follow her around the corner.
function clerkCue(ghost, name, type = 'sound') {
  const { x, y = 0, z, key } = ghost;
  const cue = { name, id: name, position: { x, y, z } };
  if (type === 'clerk-voice') cue.emitter = key;
  return cue;
}

// Runs only while unobserved. Space between transitions is real simulation
// travel anchored to wall-adjacent volumes and supported ceiling tiles.
export function advanceClerkSurfaces(state,ghost,dt,tileSize,supported,blockedSight) {
  if (!ghost.climb && ghost.unseen>.66 && state.time >= (ghost.reclimb ?? 0)) {
    const anchor=findClimbAnchor(state.map,ghost,state,tileSize,(x,z)=>state.blocks(x,z,.25));
    if (anchor && anchor.score<10.3) ghost.climb={mode:'seek',age:0,angle:0,normal:anchor.normal,anchor};
    else ghost.reclimb=state.time+1;
  }
  const c=ghost.climb;
  if (!c) return false;
  c.age+=dt;
  const cue = (name, type = 'sound') => state.emit(type, clerkCue(ghost, name, type));
  if (c.mode==='seek') {
    const from=state.map.at(ghost.x,ghost.z);
    const next=from===c.anchor.cell ? c.anchor : state.ghostRoute(from,c.anchor.cell);
    if (next && flyTo(ghost,next,dt*7.7,supported,(...args)=>state.blocks(...args))&&next===c.anchor) {
      Object.assign(c,{mode:'climb',age:0,surface:'wall'});
      cue('mourning-scrape'); cue('clerkWrongWay','clerk-voice');
    } else if (!next||c.age>1.35) {ghost.climb=null;ghost.reclimb=state.time+3;}
  } else if (c.mode==='climb') {
    ghost.y = Math.min(WALL_END, (ghost.y ?? 0) + dt * CLIMB_SPEED);
    ghost.stride = (ghost.stride ?? 0) + dt * CLIMB_SPEED;
    c.angle= Math.PI/2*ease(clamp(c.age/.23,0,1));
    if (c.age>.39&&!c.scrape) {c.scrape=true;cue('mourning-scrape');}
    if (ghost.y >= WALL_END) Object.assign(c,{mode:'corner',age:0,surface:'corner'});
  } else if (c.mode==='corner') {
    const u = clamp(c.age / CORNER_SECONDS, 0, 1);
    const t = ease(u);
    c.angle = lerp(Math.PI / 2, Math.PI, t);
    // Cubic Hermite lift. Keep the wall velocity on entry and clear the
    // ceiling with zero upward velocity as the arms take the weight.
    ghost.y = lerp(WALL_END, MID_CEILING, t) + CLIMB_SPEED * CORNER_SECONDS * u * (1 - u) ** 2;
    ghost.x=c.anchor.x+c.normal[0]*.48*t; ghost.z=c.anchor.z+c.normal[1]*.48*t;
    if(t>=1){ghost.facing=Math.atan2(...c.normal);Object.assign(c,{mode:'overhead',age:0,surface:'ceiling'});cue('clerkAbove','clerk-voice');}
  } else if (c.mode==='overhead') {
    if (c.age>.18&&c.age<.18+dt)cue('mourning-scrape');
    const range=Math.hypot(state.x-ghost.x,state.z-ghost.z);
    if (range<1.65&&!blockedSight || c.age>3.3) {
      Object.assign(c,{mode:'drop',age:0,surface:'drop',fromY:ghost.y});
      cue('mourning-rush');cue('clerkDontMove','clerk-voice');
    } else {
      const here=state.map.at(state.x,state.z);
      const next=!blockedSight?state:state.ghostRoute(state.map.at(ghost.x,ghost.z),here);
      // Gather both feet before accelerating away from the corner.
      const push = ease(clamp(c.age / .172, 0, 1));
      if (next) flyTo(ghost, next, dt * 7 * push, supported, (...args) => state.blocks(...args));
    }
  } else if (c.mode==='drop') {
    const t=clamp(c.age/.43,0,1);
    ghost.y=c.fromY*(1-t*t);
    c.angle=Math.PI*(1-ease(t));
    if (t===1){ghost.climb=null;ghost.reclimb=state.time+4;cue('mourning-drag');}
  }
  return true;
}

export function scheduleClerkFlinch(ghost,time,visible,range,emit,red=false) {
  if (!Number.isFinite(ghost.nextFlinch)) ghost.nextFlinch=time+1.8+(ghost.index??0)*.77;
  if(time < ghost.nextFlinch || !visible || range>12) return;
  let seed=(ghost.twistSeed ?? (0x594567+Math.floor(time*120)+(ghost.index??0)*97))|0;
  seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;ghost.twistSeed=seed;
  ghost.flinch={at:time,kind:(seed>>>6)%3,side:(seed&1)?1:-1};
  ghost.nextFlinch=time+3.5+((seed>>>0)%340)/100;
  emit('sound',{name:'mourning-creak',position:{x:ghost.x,y:ghost.y??0,z:ghost.z}});
  if (red && !ghost.whispered && range < 11) {
    ghost.whispered = true;
    emit('clerk-voice', clerkCue(ghost, 'clerkKeepLooking', 'clerk-voice'));
  }
}
