import {foldAt} from './3d/transfer-fold.js';

// A continuous, piecewise-linear vertical displacement. No horizontal scaling:
// the distance to a takeoff edge and the width of every opening stay exact.
const WIDTH=480, HEIGHT=270, BAND=24;
const buffers=new WeakMap();

function bufferFor(a){
  let c=buffers.get(a);
  if(!c){
    // Also works with the standalone Canvas used by the render fixtures.
    const canvas=typeof document==='undefined' ? new a.canvas.constructor(WIDTH,HEIGHT) : document.createElement('canvas');
    canvas.width=WIDTH;canvas.height=HEIGHT;
    c=canvas.getContext('2d');
    c.imageSmoothingEnabled=false;
    buffers.set(a,c);
  }
  return c;
}

export function foldOffsets(fold,cam){
  const {warp,side,index}=fold;
  if(index<0 || !warp)return Array(WIDTH/BAND+1).fill(0);
  const offsets=[];
  const wave=[420,365,466,390,440,352][index];
  // Let the crest travel past the runner more slowly than the carpet. The
  // second harmonic changes a broad bank into a tighter reverse slope.
  const phase=cam*.33+index*71;
  for(let x=0;x<=WIDTH;x+=BAND){
    const t=(x+phase)*2*Math.PI/wave;
    const edge=Math.min(1,Math.max(0,96-x,x-240)/96);
    const fade=edge*edge*(3-2*edge);
    offsets.push(side*warp*fade*(8*Math.sin(t)+2*Math.sin(2*t+index)));
  }
  return offsets;
}

function project(c,canvas,offsets){
  for(let i=0;i<offsets.length-1;i++){
    const x=i*BAND, slope=(offsets[i+1]-offsets[i])/BAND;
    c.save();
    // Overscan interior cuts by a pixel under an axis-aligned clip. A
    // sheared image edge can otherwise leave hairlines on GPU canvases.
    const left=i?1:0,right=x+BAND<WIDTH?1:0;
    c.beginPath();c.rect(x,0,BAND,HEIGHT);c.clip();
    c.translate(x,offsets[i]);
    c.transform(1,slope,0,1,0,0);
    const span=BAND+left+right;
    c.drawImage(canvas,x-left,0,span,HEIGHT,-left,0,span,HEIGHT);
    c.restore();
  }
}

// Rigid wall plates follow their central mounting pin but never shear their
// lettering. They are composited before the solid course and both runners.
export function plate(a,x,paint){
  if(!a.plates){paint(a);return;}
  if(x < -50 || x > WIDTH+50)return;
  a.plates.push({x,paint,bounds:a.bayBounds});
}

function mountPlates(a,plates,offsets){
  for(const {x,paint,bounds} of plates){
    const u=Math.min(WIDTH,Math.max(0,x))/BAND;
    const i=Math.min(offsets.length-2,Math.floor(u));
    const dy=offsets[i]+(offsets[i+1]-offsets[i])*(u-i);
    const c=a.c;
    c.save();
    if(bounds){c.beginPath();c.rect(bounds[0],0,bounds[1],HEIGHT);c.clip();}
    c.translate(0,Math.round(dy));
    paint(a);
    c.restore();
  }
}

export function drawFold(a,s,progress,room,course,preview){
  const fold=foldAt(progress);
  const visible=fold.index>=0 && fold.warp>0;
  if(!visible || s.reducedEffects){
    room(a,s,visible?fold:null);
    course(a,s,preview);
    return;
  }
  const offsets=foldOffsets(fold,a.cam);
  const c=bufferFor(a);
  const scene=Object.create(a);
  scene.c=c;scene.canvas=c.canvas;scene.plates=[];
  // The player stays at x=142; keep the next takeoff and landing level.
  a.rect(0,0,WIDTH,HEIGHT,'#19272b');
  room(scene,s,fold);
  project(a.c,c.canvas,offsets);
  mountPlates(a,scene.plates,offsets);
  c.clearRect(0,0,WIDTH,HEIGHT);
  course(scene,s,preview);
  project(a.c,c.canvas,offsets);
}

// Six pieces of evidence, all bearing the same split vermilion seal. Only
// distance, phase and the current pose drive them; pausing freezes everything.
const ink='#17282e',shade='#34494a',paper='#e5d6a6',wax='#cd654b',glint='#ffbf82';
function seal(a,x,y){
  a.rect(x-2,y-1,5,3,wax);a.rect(x-1,y-2,3,5,wax);
  a.line(x-1,y-1,2,glint);a.line(x,y+1,2,ink);
}
function letter(a,x,y){
  a.rect(x-9,y-5,18,11,paper);a.line(x-9,y+5,18,'#ae905e');
  for(let i=0;i<4;i++){
    a.line(x-9+i*2,y-5+i,2,shade);a.line(x+7-i*2,y-5+i,2,shade);
  }
  seal(a,x,y);
}
function dial(a,x,y,t,light){
  a.rect(x-13,y-10,27,21,shade);a.rect(x-10,y-13,21,27,shade);
  a.rect(x-11,y-8,23,17,ink);a.rect(x-8,y-11,17,23,ink);
  for(let i=0;i<12;i++){
    const angle=i*Math.PI/6;
    a.rect(x+10*Math.sin(angle),y-10*Math.cos(angle),i%3?1:2,2,light);
  }
  for(let i=1;i<9;i++)a.rect(x+i*Math.sin(t),y-i*Math.cos(t),1,2,paper);
  a.line(x-6,y,7,wax);seal(a,x,y);
}
function figure(a,x,y,light,up){
  const d=up?-1:1;
  a.rect(x-2,y-15*d,5,4*d,paper);a.rect(x-3,y-11*d,7,8*d,light);
  a.rect(x-3,y-3*d,2,3*d,light);a.rect(x+2,y-3*d,2,3*d,light);
  a.rect(x+1,y-14*d,2,1,ink);a.line(x-3,y-9*d,7,shade);
}

function evidence(a,s,index,t,light){
  switch(index){
    case 0: // The duplicate timecard has a clock that runs backwards.
      dial(a,-22,0,t,light);dial(a,22,0,-t,light);
      // One pendulum obeys gravity; its reflection hangs upwards.
      for(const d of [-1,1]){
        const x=d*(22+Math.sin(t)*4),y=15*d;
        a.rect(x,y-2,1,5,light);a.line(x-1,y+d*2,3,wax);
      }
      a.rect(-5,-13,10,26,paper);
      for(let i=0;i<5;i++)a.line(-3,i*4-10,i===2?3:6,shade);
      seal(a,0,s.night?-7:9);
      break;
    case 1: // A leaking pipe fills itself. One drop contains the stamp.
      for(const y of [-16,12]){
        a.rect(-35,y,71,5,shade);a.line(-34,y,69,light);
        for(const x of [-25,0,25])a.rect(x-3,y-1,7,7,shade);
      }
      for(let i=0;i<9;i++){
        const x=(i%3-1)*25;
        const flow=s.night && x===0?-1:1;
        const y=10-((flow*t*5+i*7)%21+21)%21;
        if(i===4)seal(a,x,y);
        else {a.rect(x-1,y,3,2,light);a.rect(x,y+2,1,2,paper);}
      }
      break;
    case 2: // A single file passes through three nested archive drawers.
      for(let i=0;i<4;i++){
        const w=39-i*8,h=17-i*4;
        a.rect(-w,-h,2*w,2*h,i%2?shade:light);
        a.rect(2-w,2-h,2*w-4,2*h-4,ink);
        a.line(-5,-h+2,10,paper);
      }
      // Jumping at night draws a second, unclaimed copy out of the file.
      if(s.night && !s.player.grounded && !s.reducedEffects)letter(a,-Math.sin(t)*24,-Math.cos(t)*5);
      letter(a,Math.sin(t)*24,Math.cos(t)*5);
      break;
    case 3: { // The ceiling double copies a jump, the third shadow doesn't.
      const lift=!s.reducedEffects&&!s.player.grounded?6:0;
      a.line(-36,-17,72,light);a.line(-36,16,72,light);
      figure(a,-22,16-lift,light,false);figure(a,22,-16+lift,light,true);
      const x=Math.sin(t)*8;
      figure(a,x,s.night?-16:16,shade,s.night);seal(a,x,s.night?-7:7);
      break;
    }
    case 4: // Same letter, two slots. At night the empty one looks back.
      for(const x of [-27,27]){
        a.rect(x-13,-11,26,23,shade);a.line(x-13,-11,26,light);
        a.rect(x-11,-8,22,15,ink);a.line(x-8,9,16,paper);
        if(s.night){a.rect(x-4,-2,8,3,paper);a.rect(x+Math.cos(t)*2,-2,2,3,ink);}
      }
      letter(a,Math.sin(t)*27,Math.cos(t)*7);
      break;
    case 5: // Both staircases lead back to the first clock.
      for(let i=0;i<7;i++){
        const x=i*5-39,y=14-i*4;
        a.rect(x,y,6,4,shade);a.line(x,y,6,light);
        a.rect(-x-6,-y-4,6,4,shade);a.line(-x-6,-y,6,light);
        if(i===Math.floor((1+Math.sin(t))*3)){
          a.rect(x+1,y-3,2,2,paper);a.rect(-x-4,-y+1,2,2,wax);
        }
      }
      dial(a,0,0,-t,light);
      if(s.night){
        a.rect(-5,-2,11,5,ink);a.rect(-4,-1,9,3,paper);
        a.rect(Math.sin(t)*3-1,-1,3,3,wax);
      }
  }
}

export function drawEvidence(a,s,fold){
  if(!fold)return;
  const {index,warp,side}=fold;
  const still=s.reducedEffects,light=s.night?'#98c8c7':'#d8b67c';
  const t=still?1.7:(s.player.x/51)*side;
  const x=still?286:Math.round(286+side*(1-warp)*42);
  // Keep old shelf numbers behind the specimen, not on its glass. The
  // safety boards are mounted afterwards and always have priority.
  plate(a,x,b=>displayCase(b,s,index,t,x,light,warp));
}

function displayCase(a,s,index,t,x,light,warp){
  const c=a.c;
  c.save();
  c.translate(x,65);
  c.globalAlpha=Math.min(1,warp*2);
  a.rect(-48,-23,96,48,ink);a.rect(-46,-21,92,43,shade);
  a.line(-46,-21,92,light);a.rect(-43,-18,86,37,ink);
  for(let i=0;i<6;i++)a.line(-23+8*i,20,5,i===index?glint:ink);
  evidence(a,s,index,t,light);
  c.restore();
}
