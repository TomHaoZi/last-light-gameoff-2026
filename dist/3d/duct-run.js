// The Last Duct. Metres along the service catwalk, +x to the runner's right.
// Both cameras, collision, checkpoints and the stereo field read this one clock.
export const DUCT_FORKS = Object.freeze([24, 74, 120, 172, 216, 266, 310, 358]);
export const DUCT_PIPES = Object.freeze([50, 96, 109, 145, 157, 195, 238, 251, 288, 334, 346, 382]);
export const DUCT_LENGTH = 396;
export const DUCT_WALL = 13;
export const DUCT_LANE = 2.43;
export const DUCT_INTRO = 3.65;
export const DUCT_RELEASE = 4.8;
export const DUCT_CAPTURE = 1.94;
const clamp = (n, lo=0, hi=1) => Math.max(lo, Math.min(hi, n));
export const ease = n => (n=clamp(n), n*n*(3-2*n));
const rules = {
  easy:   {speed:5.95, gap:9.5, impact:2.2, leak:.042},
  normal: {speed:7.15, gap:8.1, impact:3.7, leak:.073},
  hard:   {speed:8.42, gap:6.8, impact:4.6, leak:.099}
};

// Balanced, seeded routes. No silent reroll at a checkpoint or on reload.
export function ductRoute(seed) {
  let n = seed >>> 0;
  const choices = [];
  for (let i=0; i<256; i++) {
    const bits=i.toString(2).padStart(8,'0');
    if (bits.includes('000') || bits.includes('111') || bits.split('1').length!==5) continue;
    choices.push(i);
  }
  n = Math.imul(n ^ n>>>16, 0x7feb352d);
  return DUCT_FORKS.map((_,i)=>choices[(n>>>0)%choices.length] & (1<<i) ? 1 : -1);
}

export function readDuct(data) {
  if (!data || !Number.isInteger(data.seed) || data.seed<0 || data.seed>0xffffffff ||
      !Number.isInteger(data.mark) || data.mark<0 || data.mark>=DUCT_FORKS.length) return null;
  return {seed:data.seed,mark:data.mark,night:data.night===true};
}

export function ductSave(d) {
  return {seed:d.seed,mark:d.mark,night:d.night};
}

export function newDuct(saved=null, night=false, practice=false) {
  const entry=readDuct(saved);
  const seed=entry?.seed ?? Math.floor(Math.random()*4294967296);
  const d={
    seed, route:ductRoute(seed), mark:entry?.mark || 0, practice, time:0, attempts:0,
    night:entry?.night ?? night, spin:0, tick:0, cues:Array(4), runTime:0, passed:0, jumps:0, shifts:0
  };
  resetToMark(d, Boolean(entry));
  return d;
}

function resetToMark(d, retry) {
  const distance = d.mark ? DUCT_FORKS[d.mark]-18 : 0;
  Object.assign(d,{
    distance, x:0, y:0, vy:0, side:0, turn:0, speed:0, bob:0, nextStep:0, yaw:0, pitch:0, homeYaw:0, homePitch:0,
    mode:retry?'ready':'arrival', age:0, queue:false, intent:0, armed:!retry,
    next:d.mark, locked:0, passed:d.mark, gap:8.1, pipe:DUCT_PIPES.findIndex(p=>p>distance),
    stumble:0, pulse:0, cool:0, thrust:0, mix:Number(d.night), buffer:0, landed:0, rattled:false,
    jumpWarned:false, failed:null, missed:0, pressure:0, rear:0, retreatSide:0
  });
  if (d.pipe<0) d.pipe=DUCT_PIPES.length;
}

const mode = (d,name) => { d.mode=name; d.age=0; };
// Several physics steps (or a jump and reversal) may share one audio
// update. Keep the latest four cues without allocating a growing event log.
const cue = (d,what) => { d.cues[d.tick++ % d.cues.length]=what; };
export function ductLook(d,dx,dy) {
  if (d.mode!=='run' && d.mode!=='ready') return;
  if(d.rear>.001 || d.mode==='run'&&d.distance>DUCT_LENGTH-6)return;
  if(dx)d.yaw=Math.atan2(Math.sin(d.yaw+dx),Math.cos(d.yaw+dx));
  d.pitch=clamp(d.pitch+dy,-1.22,1.25);
}

// Head and ears turn together. Choose the short arc when glancing
// over the shoulder and ease back into the staged closing shot.
export function ductBearing(d) {
  if(d.mode==='capture'||d.mode==='release'||d.mode==='clear')return {pan:0,pitch:0};
  const home=(d.mode==='vault'||d.mode==='run')?1-ease(d.age/.42):0;
  const turn=ease(d.rear);
  const yaw=d.yaw+d.homeYaw*home;
  const pan=yaw*(1-turn)+(yaw<0?-1:1)*Math.PI*turn;
  const forward=ease((DUCT_LENGTH-d.distance)/6);
  return {pan:pan*forward,pitch:(d.pitch+d.homePitch*home)*forward*(1-turn)};
}

export function ductWidth(distance) {
  const split=DUCT_FORKS.find(f=>distance>f-15 && distance<f+DUCT_WALL+9);
  if (!split) return 2.47;
  return 2.47+2.33*ease(Math.min((distance-split+15)/12,(split+DUCT_WALL+9-distance)/9));
}

function capture(d,why) {
  d.failed=why;
  mode(d,'capture');
  cue(d,'blackout');
  return 'death';
}

export function stepDuct(d, input, dt, difficulty) {
  const rule=rules[difficulty] || rules.normal;
  const axis=input.side ?? (Number(!!input.right)-Number(!!input.left));
  const pressed=Math.abs(axis)>.24 || input.forward>.22 || input.jump || input.interact;
  d.time+=dt; d.age+=dt;
  d.spin+=dt*(1-.72*d.mix-4.31*ease((d.cool-2.06)/.93));
  if (!pressed) d.armed=true;
  // A quick thumb flick that starts the run is also a lane choice. It
  // survives the overhead vault. A later flick can always override it.
  if (d.armed && Math.abs(axis)>.24 && (d.mode==='ready'||d.mode==='vault'||
      d.mode==='arrival'&&d.age>.45)) d.intent=Math.sign(axis);
  if (d.mode==='arrival') {
    if (d.armed && pressed && d.age>.45) d.queue=true;
    if (d.age>=DUCT_INTRO) { mode(d,'ready'); cue(d,'hiss'); }
    else if (d.age-dt<2.31 && d.age>=2.31) cue(d,'drop');
    else if (d.age-dt<1.36 && d.age>=1.36) cue(d,'grille');
    else if (d.age-dt<.48 && d.age>=.48) cue(d,'scrape');
    return;
  }
  if (d.mode==='ready') {
    if (d.queue || d.armed && pressed) {
      d.gap=rule.gap;
      d.homeYaw=d.yaw;d.homePitch=d.pitch;
      d.yaw=d.pitch=0;
      mode(d,d.distance>0 || d.attempts?'run':'vault');
      cue(d,'vault');
    }
    return;
  }
  if (d.mode==='vault') {
    if (d.age>=.93) {d.homeYaw=d.homePitch=0;mode(d,'run');}
    return;
  }
  if (d.mode==='capture') {
    if (d.age>=DUCT_CAPTURE) {resetToMark(d,true); d.attempts++; cue(d,'breaker');}
    else if (d.age-dt<.24 && d.age>=.24) cue(d,'bite');
    return;
  }
  if (d.mode==='release') {
    if (d.age>=DUCT_RELEASE) {mode(d,'clear');return 'clear';}
    if (d.age-dt<1.04 && d.age>=1.04) cue(d,'brake');
    if (d.age-dt<3.3 && d.age>=3.3) cue(d,'seal');
    return;
  }
  if (d.mode!=='run') return;
  d.runTime+=dt;
  for (const name of ['cool','pulse','stumble','landed','buffer']) d[name]=Math.max(0,d[name]-dt);
  if (input.shift && d.pulse<.38) {
    d.night=!d.night;
    d.shifts++;
    if (!d.cool) {
      // Reversing the exhaust lifts its feet off the grate for a moment.
      d.thrust=Math.min(rule.gap+1.3-d.gap,2.45);
      d.gap+=d.thrust;
      d.cool=3.2;
      d.pulse=.7;
      cue(d,'purge');
    } else {d.pulse=.58;cue(d,'relay');}
  }
  d.mix+=clamp(Number(d.night)-d.mix,-dt/.18,dt/.18);
  const previous=d.distance;
  const pace=rule.speed*(1+.145*previous/DUCT_LENGTH);
  d.speed=pace*(1-.51*ease(d.stumble/.48))*clamp(.53+d.age,0,1);
  d.distance+=d.speed*dt;
  d.gap-=dt*(rule.leak+(d.stumble>0?1.65:0));
  d.pressure=clamp(1-(d.gap-.7)/rule.gap);
  d.rear+=clamp(Number(!!input.quiet || !!input.walk || input.forward<-.35)-d.rear,-dt*4.4,dt*4.4);

  // A tap sets a lane. An opposite tap can still change it until the nose
  // of the masonry divider is reached. No centre-lane auto-correction.
  const fork=DUCT_FORKS[d.next] ?? Infinity;
  const remaining=fork-d.distance;
  if (d.locked && d.distance>=DUCT_FORKS[d.next-1]+DUCT_WALL) d.locked=0;
  if (!d.locked) {
    if (remaining>20) {
      d.side=0;
      if(d.next===0 && Math.abs(axis)>.24)d.intent=Math.sign(axis);
    } else {
      if(d.intent){d.side=d.intent;d.intent=0;}
      if(Math.abs(axis)>.24)d.side=Math.sign(axis);
    }
  }
  const toX=d.locked || d.side;
  const dx=toX*DUCT_LANE-d.x;
  d.turn+=(clamp(dx,-1,1)-d.turn)*(1-Math.exp(-dt*11));
  d.x+=clamp(dx*(1-Math.exp(-dt*10)),-9.7*dt,9.7*dt);
  d.x=clamp(d.x,-ductWidth(d.distance)+.39,ductWidth(d.distance)-.39);
  if (d.locked) d.x=d.locked*Math.max(.94,Math.abs(d.x));

  const checkpoint=remaining<=18 && d.mark<d.next;
  if (checkpoint) {d.mark=d.next; d.rattled=false;}
  if (d.next>=4 && remaining<=12 && !d.rattled) {
    d.rattled=true; cue(d,'ambush');
  }
  if (remaining<=0) {
    if (Math.abs(d.x)<.91) return capture(d,'divider');
    if (Math.sign(d.x)!==d.route[d.next]) return capture(d,'blind');
    d.locked=d.side=d.route[d.next++];
    d.passed=d.next;
    cue(d,'draft');
  }
  if (input.jump) d.buffer=.15;
  if (!d.y && d.buffer>0) {
    d.vy=6.05; d.buffer=0; d.jumps++; cue(d,'jump');
  }
  if (d.vy || d.y) {
    d.vy-=17.5*dt;
    d.y+=d.vy*dt;
    if (d.y<=0) {d.y=d.vy=0; d.landed=.27; cue(d,'land');}
  }
  const pipe=DUCT_PIPES[d.pipe] ?? Infinity;
  if (pipe-d.distance<9 && !d.jumpWarned) {d.jumpWarned=true;cue(d,'steam');}
  if (d.distance>=pipe-.22) {
    d.pipe++; d.jumpWarned=false;
    if (d.y<.47) {
      d.stumble=.7; d.gap-=rule.impact; d.missed++;
      cue(d,'stumble');
    }
  }
  if (d.gap<.93) return capture(d,'caught');
  if (previous<DUCT_LENGTH-7.2 && d.distance>=DUCT_LENGTH-7.2) cue(d,'scrape');
  if (!d.y) d.bob+=(d.distance-previous)/1.66;
  if (d.bob>d.nextStep) {d.nextStep=Math.floor(d.bob)+1;}
  if (d.distance>=DUCT_LENGTH) {
    d.distance=DUCT_LENGTH; mode(d,'release'); cue(d,'grille');
  }
  if(checkpoint) return 'save';
}

// Local pose, positive 'ahead' looks down the gallery. A single body can
// travel through a shaft and intercept the wrong branch, never two spiders.
export function ductActor(d) {
  const t=d.mode==='clear'?DUCT_RELEASE:d.age;
  const attack=d.mode==='capture';
  // Sample the pursuer's own place on the path. Following the runner's
  // current x would drive its shoulder through the last partition.
  const recoil=d.mode==='run'?ease((d.cool-2.73)/.47):0;
  const s=d.distance-d.gap+d.thrust*recoil;
  const fork=DUCT_FORKS[d.passed-1];
  const atBore=d.passed?ease((s-fork+9)/8)*ease((fork+DUCT_WALL+7-s)/6):0;
  const track=d.x*.46*(1-atBore)+atBore*(d.route[d.passed-1] || 0)*DUCT_LANE;
  let ahead=s-d.distance, x=track, rise=0, yaw=Math.PI, fold=0, reach=0, threat=0;
  if (d.mode==='arrival' || d.mode==='ready' && d.distance===0 && !d.attempts) {
    const a=d.mode==='ready'?DUCT_INTRO:t;
    ahead=5.7; x=0; yaw=0;
    rise=5.15*(1-ease((a-1.56)/.75))-.28*Math.sin(Math.PI*clamp((a-2.31)/.31));
    fold=1-ease((a-1.45)/.84);
    threat=ease((a-2.32)/.5);
  } else if (d.mode==='vault') {
    const p=ease(t/.93);
    ahead=5.7-(5.7+d.gap)*p;
    rise=Math.sin(Math.PI*p)*3.48;
    yaw=p*Math.PI;
    fold=.42*Math.sin(Math.PI*p);
    reach=1-p;
  } else if (attack) {
    ahead=3.75-3.03*ease((t-.28)/.77);
    x=d.x; yaw=0; reach=ease((t-.32)/.64);
    threat=1; rise=.52*(1-ease((t-.25)/.55))+.21*reach;
  } else if (d.mode==='release' || d.mode==='clear') {
    ahead=5.7; x=0; yaw=0;
    const lift=ease((t-1.65)/1.7);
    rise=5.2*(1-ease(t/.95)+lift);
    fold=clamp(1-ease(t/.94)+ease((t-1.44)/1.69));
    threat=1-lift; reach=.33*Math.sin(Math.PI*clamp(t/1.95));
  } else if (d.mode==='run') {
    const lift=Math.sin(Math.PI*recoil);
    rise=.228*lift;fold=.21*lift;
    if (d.distance>DUCT_LENGTH-7.2) {
      fold=ease((d.distance-DUCT_LENGTH+7.2)/5.8);
      rise=5.2*fold;
    }
    // Last half: scuttle into a bypass shaft, then hang over the blind bore.
    const i=DUCT_FORKS.findIndex((f,index)=>index>=4 && f-d.distance<=19 && f-d.distance>=-8);
    if (i>=4) {
      const r=DUCT_FORKS[i]-d.distance;
      if (r>14) {rise=5.2*ease((19-r)/4);fold=rise/5.2;}
      else if (r>-4) {
        ahead=r+3.4; x=-d.route[i]*DUCT_LANE; yaw=0;
        rise=5.2*(1-ease((12-r)/6)+ease(-r/4)); fold=rise/5.2;
        threat=1;reach=.3;
      } else {rise=5.2*(1-ease((-r-4)/4));fold=rise/5.2;}
    }
  }
  // Draw in the outer leg pair where the arched passage narrows.
  const narrow=ahead<0?atBore:Math.abs(x)/DUCT_LANE;
  return {ahead,x,rise,yaw,fold,reach,threat,narrow};
}

export function ductFade(d) {
  if (d.mode==='capture') return clamp(1-ease((d.age-.19)/.09)+ease((d.age-1.06)/.19));
  if (d.mode==='release') return ease((d.age-4.01)/.75);
  if (d.mode==='arrival') return 1-ease(d.age/.6);
  if (d.mode==='ready' && (d.attempts||d.mark)) return 1-ease(d.age/.46);
  return 0;
}

export function ductSnapshot(d) {
  if (!d) return null;
  const {mode,age,practice,night,distance,mark,next,x,y,gap,failed,missed,attempts,passed,jumps,shifts,runTime,cool,speed,side,locked,yaw,pitch}=d;
  return {mode,age,practice,night,distance,mark,next,x,y,gap,failed,missed,attempts,passed,jumps,shifts,runTime,cool,speed,side,locked,yaw,pitch,
    fork:DUCT_FORKS[next]??null,lamp:d.route[next]??null,pipe:DUCT_PIPES[d.pipe]??null,length:DUCT_LENGTH,spider:ductActor(d)};
}
