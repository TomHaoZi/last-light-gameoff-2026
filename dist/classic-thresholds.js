// The animation clock belongs to the view. No input, extra simulation steps or
// save flags: pausing stops it and reloading a completed job doesn't replay it.
const iron=['#adb9a0','#6d9189','#3e6264','#1d3c43'];
const brass=['#ffdfa0','#dcad66','#946e49','#513f37'];
const ink='#142d35', warm='#ffe1a2', cold='#94c7bb';
const clamp=v=>Math.max(0,Math.min(1,v));
const ease=v=>{const u=clamp(v);return u*u*(3-2*u);};

// These are actual neutral balconies, not a second copy of the floor plan.
const pockets=['0/duty-room/2-1-balcony','1/work-maze/1-0-balcony','2/greenhouse/0-1-balcony'];
export function observeThresholds(a,s,preview){
  const room=s.backrooms||s.sectorData||s.platforms;
  const old=a.thresholds;
  if(!old||old.owner!==s||old.room!==room||preview){
    const arriving=!preview&&old?.owner===s&&old.room!==room;
    a.thresholds={owner:s,room,arrival:arriving?s.time:-Infinity,work:-Infinity,
      done:s.station?.done,balcony:s.backrooms?null:s.platforms.find(p=>p.id===pockets[s.floor]),
      reveal:-Infinity,checkpoint:s.checkpointId,lit:-Infinity};
  }
  const f=a.thresholds;
  if(!f.done&&s.station?.done&&!preview)f.work=s.time;
  f.done=s.station?.done;
  if(f.checkpoint!==s.checkpointId){f.checkpoint=s.checkpointId;f.lit=s.time;}
  if(f.balcony&&s.player.supportId===f.balcony.id&&s.player.grounded&&f.reveal===-Infinity&&!preview)f.reveal=s.time;
}

// Leave a strip of the new location visible immediately, even at low frame
// rates. The leaves only cover the edges while the player has control again.
export function transferVeil(a,s){
  if(s.reducedEffects){
    if(s.transition>0)a.rect(0,0,480,270,`rgba(11,29,36,${clamp(s.transition)})`);
    return;
  }
  const leaving=s.transition>0;
  const u=leaving?ease(s.transition):1-ease((s.time-a.thresholds.arrival)/.46);
  if(u<=0)return;
  const c=a.c;
  c.save();
  c.globalAlpha=leaving?u*.57:u*.18;
  a.rect(0,0,480,246,'#061217');
  c.globalAlpha=leaving?1:u*.85;
  const split=s.door.target==='back'?166:314;
  for(const dir of [-1,1]){
    const cover=leaving?u:u*.12;
    const x=dir<0?Math.ceil(split*cover):480-Math.ceil((480-split)*cover);
    a.rect(dir<0?x-480:x,0,480,246,'#0b1d24');
    a.rect(x+dir*7,0,3,246,'#284149');
    a.rect(x+dir*2,0,1,246,'#627569');
    for(let i=0;i<6;i++){
      const y=16+i*42;
      a.rect(x+dir*14,y,2,2,'#50615b');
      a.rect(x+dir*3,y,2,14,i===s.sector?warm:'#314e50');
    }
  }
  c.restore();
}

export function liftGap(door,reduced){
  if(!door)return 0;
  const t=door.progress/.4;
  const open=reduced?Number(t>=.5):ease(t);
  if(door.phase==='opening')return open;
  if(door.phase==='closing')return 1-open;
  return Number(door.phase==='entering');
}

// The camera looks through the cross-section of a lift lobby. The gate, call
// plate and cabin share one sill and the interlock feeds the indicator strip.
export function landing(a,s,x,floor,gate,back=false){
  x-=a.cam;
  const left=gate?gate.x-a.cam-6:x-8, right=x+(back?34:54);
  if(right<0||left>480||floor<a.viewTop||floor>a.viewBottom+120)return;
  const w=right-left,top=floor-106;
  const power=back||(gate?!gate.locked:s.items.every(i=>i.got));
  const light=power?warm:'#b07255';
  a.rect(left,top,w,106,ink);
  for(let i=0;i<w-7;i+=9){
    a.rect(left+3+i,top+5,7,97,s.night?'#273c45':'#395052');
    a.line(left+4+i,top+11,4,iron[2]);
  }
  for(const side of [left,right-5])a.box(side,top,5,106,iron);
  a.box(left,top,w,7,iron);
  a.rect(left+4,floor-5,w-8,5,iron[3]);
  a.line(left+4,floor-3,w-8,iron[1]);
  const gap=liftGap(back===Boolean(s.door.target==='back')?s.door:null,s.reducedEffects);
  for(let i=0;i<6;i++){
    const active=i===s.sector;
    a.rect(x-2+i*6,top+9,4,3,active?light:iron[2]);
    if(active)a.glow(x+i*6,top+11,12,6,light,.21+gap*.3);
  }
  if(gate){
    const gx=gate.x-a.cam;
    a.pipe(gx+4,top+19,6,39,true);
    a.pipe(gx+9,top+20,x-gx-11,5);
    a.box(gx+24,top+30,21,44,iron);
    a.rect(gx+27,top+33,14,36,ink);
    for(let i=0;i<4;i++){
      const on=power&&gate.openness*4>=i;
      a.rect(gx+29,top+61-i*8,10,4,on?cold:iron[2]);
    }
    a.line(gx+22,floor-10,x-gx-24,light);
    a.glow(gx+30,floor-8,34,18,light,.08+.18*gate.openness);
  }

}

export function gateFrame(a,s,d){
  const x=d.x-a.cam,y=d.y,base=y+d.h;
  if(x<-100||x>580||base<a.viewTop||y>a.viewBottom+45)return;
  if(!d.requires){
    // The inspection landing and the mezzanine already have neutral floors.
    const archive=d.id==='office-fire-door',left=x-(archive?72:24),w=archive?112:88;
    a.rect(left,base-77,w,77,s.night?'#263642':'#435d5a');
    a.box(left,base-78,w,6,iron);
    a.box(left,base-72,5,72,iron);
    a.box(left+w-5,base-72,5,72,iron);
    a.line(left+5,base-4,w-10,iron[1]);
    const bx=archive?left+36:x+25;
    if(archive){
      for(let i=0;i<4;i++){
        a.box(bx,base-37+i*9,25,9,iron);
        a.line(bx+8,base-34+i*9,8,brass[0]);
      }
    }else{
      a.pipe(bx+8,base-69,7,68,true);
      a.valve(bx+11,base-24,8);
    }
    a.label(archive?'2014':'B-13',bx,base-55,warm,6);
  }
  const open=d.openness,lit=d.locked?'#dc8862':open>=.82?cold:warm;
  a.box(x-3,y-12,d.w+6,9,iron);
  a.rect(x,y-10,d.w,4,ink);
  a.rect(x+1,y-9,3+Math.round((d.w-5)*open),2,lit);
  if(d.locked){
    a.rect(x+6,y-21,6,7,brass[1]);a.rect(x+7,y-20,4,5,ink);
    a.rect(x+4,y-17,10,6,'#cb7955');a.rect(x+8,y-16,2,3,ink);
  }
  if(!open||s.reducedEffects)return;
  const reach=Math.round(27*open);
  for(let i=0;i<4;i++)a.line(x+d.w-2,base-1-i,reach-i*reach/5,`rgba(247,202,128,${.35-i*.075})`);
  for(let i=0;i<5;i++){
    const t=(s.time*.56+i*.21)%1;
    a.rect(x+d.w+reach*t,base-3-i*3-Math.sin(t*Math.PI)*6,1,1,'#ffe8a880');
  }
}

// Give the solid 36x38 blocks a job. They are the cut-offs beside the
// existing hazards, not isolated masonry or a second set of interactive gates.
export function machineWall(a,s,w){
  const x=w.x-a.cam,y=w.y;
  if(x<-80||x>540||y<a.viewTop-w.h||y>a.viewBottom)return;
  if(w.id==='inspection-wall'){
    a.pipe(x,y,w.w,w.h,true);
    a.pipe(x+w.w,y,120,6);
    a.box(x+13,y+5,98,w.h-5,iron);
    a.rect(x+18,y+10,88,w.h-16,ink);
    a.fan(x+47,y+32,18);a.valve(x+85,y+32,10);
    return;
  }
  a.box(x,y,w.w,w.h,iron);
  if(!w.id?.endsWith('-machine'))return;
  const live=!s.station.done;
  a.pipe(x-21,y+28,21,5);
  a.rect(x+4,y+4,27,27,ink);
  if(s.floor===0){
    a.valve(x+17,y+17,10);
    a.rect(x+28,y+7,2,19,iron[2]);a.rect(x+28,y+(live?9:21),2,5,brass[0]);
  }else if(s.floor===1){
    for(let i=0;i<3;i++){
      a.box(x+6,y+6+i*8,22,8,iron);
      a.line(x+13,y+9+i*8,8,brass[0]);
    }
  }else a.fan(x+17,y+17,11);
  a.rect(x+4,y+33,6,2,live?'#e1a268':cold);
  for(let i=0;i<4;i++)a.line(x+16+i*4,y+33,2,ink);
}

// Edge fixtures are painted only on already-visible, permanent treads.
// The lead lamp follows the boots rather than running ahead on a timer.
export function treadLights(a,s,p){
  if(p.phase||p.y<a.viewTop-25||p.y>a.viewBottom||p.x-a.cam>480||p.x+p.w<a.cam)return;
  const lift=p.powered||p.id==='inspection-lift';
  if(!lift&&!p.id?.includes('/stair-'))return;
  const x=p.x-a.cam,y=p.y,player=s.player;
  const range=Math.hypot(player.x+7-p.x-p.w/2,player.y+28-y);
  const near=s.reducedEffects?Number(range<48):1-ease((range-22)/117);
  const lit=near>.18||lift;
  if(lift){
    // Brake shoes, guide marks and a passing reflection on the moving deck.
    for(const dx of [0,p.w-9]){
      a.box(x+dx,y+1,9,17,iron);
      a.rect(x+dx+2,y+5,5,7,ink);
      a.line(x+dx+3,y+6,3,warm);
    }
    if(!s.reducedEffects){
      const glint=(a.t*.65)%1;
      a.line(x+9+(p.w-28)*glint,y+2,10,'#ead49f');
    }
  }else{
    for(const dx of [3,p.w-10]){
      a.rect(x+dx,y+4,7,5,ink);
      a.rect(x+dx+1,y+5,5,2,lit?warm:iron[1]);
    }
    if(p.id.endsWith('-0')||p.id.endsWith('-8')){
      const left=p.id.endsWith('-8'),pole=x+(left?4:p.w-8);
      a.rect(pole,y-29,3,29,iron[3]);a.rect(pole,y-28,1,26,iron[1]);
      a.box(pole-5,y-36,14,13,iron);a.rect(pole-3,y-34,10,9,ink);
      a.label(String(1+Math.round((y-228)/270)).padStart(2,'0'),pole-2,y-27,lit?warm:cold,6);
    }
  }
  if(near>0)a.glow(x+p.w/2,y+2,p.w*.72,13,warm,.2*near);
}

export function afterWork(a,s){
  if(s.reducedEffects)return;
  const f=a.thresholds,t=s.time-f.work;
  if(t<1.5){
    const {x:wx,y}=s.station,x=wx-a.cam;
    const k=ease(t/.55),fade=1-ease((t-.7)/.8);
    a.glow(x,y,34+28*k,37,warm,.33*fade);
    a.c.save();a.c.globalAlpha=fade;
    for(let i=0;i<4;i++){
      const u=ease((t-i*.1)/.35);
      for(const dir of [-1,1])a.line(x+dir*(12+i*11)-4,y+12,9*u,u>.9?cold:warm);
    }
    for(let i=0;i<9;i++){
      const v=clamp((t-i*.044)/1.05),dx=(i%2?1:-1)*(16+3*i)*v;
      if(v===0||v===1)continue;
      if(s.floor===0){
        a.rect(x+dx,y-6-40*v,4+8*v,2,'#d1dabc99');
        a.line(x+dx+3,y-9-42*v,5,'#bfcabca0');
      }else if(s.floor===1){
        const py=y-6-26*Math.sin(Math.PI*v)+12*v;
        a.rect(x+dx,py,2+4*Math.abs(Math.cos(v*8+i)),3,'#e2d4ab');
        a.line(x+dx+1,py+1,2,iron[2]);
      }else{
        const py=y-5-(28+i*2)*Math.sin(Math.PI*v)+17*v;
        a.rect(x+dx,py,2,3,cold);a.line(x+dx,py,1,warm);
      }
    }
    a.c.restore();
  }
  const u=(s.time-f.lit)/.78;
  if(u<1){
    const lamp=s.checkpoints.find(p=>p.id===s.checkpointId);
    if(lamp){
      const x=lamp.x-a.cam+5,y=lamp.y-10;
      a.glow(x,y,60,48,warm,.32*(1-u));
      for(let i=0;i<6;i++)a.rect(x+(i-2.5)*6,y-6-(19+i%3*6)*u,1,2*(1-u),warm);
    }
  }
}

// A shuttered recess behind the optional balcony. The first landing lifts
// the blind for the rest of this visit. Nothing is written to progression.
export function pocketRoom(a,s){
  const f=a.thresholds,b=f.balcony;
  if(!b||b.x-a.cam>480||b.x+b.w<a.cam||b.y<a.viewTop||b.y-92>a.viewBottom)return;
  const x=b.x-a.cam,y=b.y,w=b.w;
  const seen=f.reveal!==-Infinity,t=s.reducedEffects?0:s.time;
  const u=seen?(s.reducedEffects?1:ease((s.time-f.reveal)/.75)):0;
  a.rect(x,y-88,w,88,ink);
  a.box(x,y-91,w,7,iron);
  for(const dx of [0,w-6])a.box(x+dx,y-84,6,84,iron);
  for(let i=0;i<6;i++){
    a.rect(x+7+i*22,y-83,21,81,s.night?'#293e49':'#455c59');
    a.line(x+8+i*22,y-82,18,iron[2]);
  }
  if(seen){
    a.box(x+14,y-27,53,5,brass);
    for(const dx of [17,58])a.rect(x+dx,y-22,3,22,brass[3]);
    a.rect(x+44,y-85,1,16,ink);a.box(x+35,y-69,20,5,iron);a.line(x+38,y-64,14,warm);
    a.glow(x+44,y-43,51,44,warm,.28*u);
    const zh=s.lang==='zh';
    a.label((zh?['第十三班','无人收件','月光苗圃']:['SHIFT 13','UNCLAIMED','MOON NURSERY'])[s.floor],x+77,y-66,warm,7);
    if(s.floor===0){
      // The night watch curls around a still-warm pipe, then looks at you.
      a.pipe(x+105,y-58,9,58,true);a.pipe(x+78,y-32,30,7);a.valve(x+109,y-28,9);
      const h=s.reducedEffects?0:Math.round(Math.sin(t*2));
      a.rect(x+24,y-38+h,26,11-h,'#bb8057');a.line(x+28,y-39+h,17,brass[0]);
      a.rect(x+43,y-44,14,14,'#d29660');
      for(const dx of [43,54])a.rect(x+dx,y-47,3,5,'#d29660');
      const gaze=s.player.x<b.x+48?-1:1;
      for(const dx of [46,52])a.rect(x+dx+gaze,y-40,2,t%4>3.8?1:3,ink);
      for(let i=0;i<12;i++)a.rect(x+23-i*.77,y-33+Math.sin(t*2+i*.22)*i*.6,3,3,brass[1]);
    }else if(s.floor===1){
      for(let i=0;i<4;i++)for(let j=0;j<3;j++){
        a.box(x+79+i*13,y-55+j*11,13,11,iron);a.line(x+82+i*13,y-51+j*11,7,ink);
      }
      a.box(x+23,y-42,32,15,iron);a.rect(x+26,y-39,26,4,ink);
      const h=6+Math.round((1+Math.sin(t*2))*5);
      a.rect(x+30,y-42-h,18,h,'#ded6b2');a.line(x+33,y-40-h,12,brass[2]);
      const v=(t/4)%1,px=x+56+47*v,py=y-34-18*Math.sin(Math.PI*v);
      a.rect(px,py,10,6,warm);for(let i=0;i<5;i++)a.line(px+i,py+i,10-2*i,brass[1]);
    }else{
      for(let i=0;i<3;i++){
        const px=x+19+i*15;
        a.box(px,y-34,11,7,brass);a.rect(px+4,y-48+i*3,2,14-i*3,cold);
        a.rect(px,y-48+i*3,5,3,'#a0ba7a');a.rect(px+6,y-45+i*3,6,3,'#cccf91');
      }
      for(let i=0;i<12;i++){
        const px=x+90+Math.cos(i*2.4+t)*30,py=y-37+Math.sin(t*1.6+i*3.1)*18;
        a.rect(px,py,2,2,warm);a.glow(px,py,8,8,warm,.26*u);
      }
    }
  }
  const bottom=y-8-76*u;
  for(let yy=y-84;yy<bottom;yy+=8){
    const h=Math.min(8,bottom-yy);
    a.rect(x+6,yy,w-12,h,iron[2]);a.line(x+7,yy,w-14,iron[1]);
  }
  a.box(x+5,bottom,w-10,5,iron);
  if(!seen){
    a.line(x+22,y-2,26,warm);a.glow(x+34,y-2,30,12,warm,.17+.06*Math.cos(t*2));
    a.label('17:60',x+w-42,y-18,brass[0],7);
  }
}
