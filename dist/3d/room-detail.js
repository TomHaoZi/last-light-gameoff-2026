import * as THREE from 'three';
import {tracePose} from './room-echoes.js';
import {dressBench} from './bench-detail.js';

// Convert small masonry islands into full-height banks of working equipment.
// Their shell and footprint do not change: existing sightlines remain valid.
export function serviceCores(map){
  const pending=new Set(map.walls),cores=new Set();
  for(const seed of pending){
    const bank=new Set([seed]);
    let enclosed=true;
    for(const t of bank){
      pending.delete(t);
      for(const [x,z] of [[1,0],[-1,0],[0,1],[0,-1]]){
        const n=map.get(t.col+x,t.row+z);
        if(!n)enclosed=false;
        else if(n.kind==='#')bank.add(n);
      }
    }
    if(enclosed && bank.size<=6)for(const t of bank)cores.add(t);
  }
  return cores;
}

export function coreFace(v,x,z,dx,dz){
  const m=v.materials,b=v.batches.neutral,yaw=Math.atan2(dx,dz);
  const box=(mat,u,y,w,h,d,s)=>b.box(mat,x+dz*u+dx*s,y,z-dx*u+dz*s,w,h,d,yaw);
  box(m.dark,0,1.64,2.39,3.26,.06,.036);
  for(const y of [.15,2.93,3.18])box(m.steel,0,y,2.39,.11,.15,.078);
  for(const u of [-1.09,1.09])box(m.edgeMetal,u,1.52,.095,2.74,.15,.084);
  if(v.theme===0){
    for(const u of [-.73,0,.73]){
      box(m.copper,u,1.56,.21,2.74,.14,.11);
      for(const y of [.46,1.81,2.66])box(m.steel,u,y,.32,.092,.185,.135);
    }
    for(let j=0;j<7;j++)box(m.low,0,.6+j*.112,2,.062,.038,.214);
  }else{
    for(let j=0;j<7;j++)for(const u of [-.51,.51]){
      const y=.41+j*.374;
      box(j%3===1?m.lacquer:m.low,u,y,.99,.35,.082,.109);
      box(m.brass,u,y+.058,.32,.098,.026,.16);
      box(m.bone,u,y+.058,.266,.061,.012,.178);
      box(m.edgeMetal,u,y-.064,.265,.041,.065,.18);
    }
  }
}

// Construct each tableau in a local worktop frame. Only moving parts live in
// the scene graph; static detail shares the level's material/geometry batches.
export function dressRoom(v,room,cube,drum,round){
  const {x,z,dx,dz}=room.fit, yaw=Math.atan2(dx,dz),m=v.materials,b=v.batches.neutral;
  const at=(u,y,d)=>[x+dz*u+dx*d,y,z-dx*u+dz*d];
  const box=(mat,u,y,d,w,h,t)=>b.trim(mat,...at(u,y,d),w,h,t,yaw);
  const disc=(mat,u,y,d,w,h,face=true)=>b.add(drum,mat,at(u,y,d),[w,h,w],
    new THREE.Euler(face?Math.PI/2:0,yaw,0,'YXZ'));
  const root=new THREE.Group(); root.name='Trace: '+room.title[0];
  root.position.set(x,0,z);root.rotation.y=yaw;v.stage.add(root);
  const pivot=(u,y,d)=>{const p=new THREE.Group();p.position.set(u,y,d);root.add(p);return p;};
  function part(p,mat,u,y,d,w,h,t,g=cube){
    const mesh=new THREE.Mesh(g,mat);mesh.position.set(u,y,d);mesh.scale.set(w,h,t);p.add(mesh);return mesh;
  }
  const {prop}=room,ward=prop==='ward',metal=prop==='bench'||prop==='reel';
  const top=ward?.66:.87;
  box(m.dark,0,top-.082,.46,2.16,.116,.78);
  box(metal?m.steel:ward?m.frosted:m.lacquer,0,top-.017,.46,2.22,.046,.81);
  box(m.brass,0,top-.044,.868,2.14,.014,.015);
  for(const u of [-.99,.99])for(const d of [.18,.74]){
    box(m.edgeMetal,u,top/2,d,.065,top,.064);box(m.dark,u,.045,d,.092,.09,.093);
  }
  box(m.steel,0,.21,.19,2,.054,.054);
  // Service lamp with a shade, pendant runners and a row of sequential warm-up tubes.
  for(const u of [-.71,.71])box(m.steel,u,2.95,.58,.021,.65,.021);
  box(m.dark,0,2.64,.58,1.69,.112,.36);
  box(m.brass,0,2.586,.762,1.68,.024,.024);
  const bulbs=[-.51,0,.51].map(u=>part(root,room.secret?m.nightLine:m.lamp,u,2.571,.58,.48,.03,.19));
  v.lightSource(...at(0,2.47,.63),8,'general',.32);
  const practical=v.ambience.at(-1);
  let animate;
  if(ward){
    box(m.plasterEdge,0,.742,.46,2.06,.163,.76);
    box(m.frosted,.316,.827,.46,1.26,.069,.786);
    for(const u of [-1.02,1.02]){
      for(const d of [.12,.81])box(m.steel,u,.85,d,.044,.57,.045);
      box(m.steel,u,1.13,.46,.05,.044,.73);
    }
    box(m.bone,0,1.75,.122,.62,.62,.078);
    box(m.rust,0,1.75,.17,.114,.415,.031);box(m.rust,0,1.75,.17,.415,.114,.031);
    const pillow=part(root,m.bone,-.68,.91,.46,.605,.19,.63,round);
    const tag=part(root,m.brass,-.68,.84,.72,.135,.019,.127);tag.rotation.y=.53;
    animate=p=>{pillow.position.y=.91-.069*p.lift;pillow.scale.y=.19-.092*p.lift;tag.position.z=.622+.153*p.lift;};
  }else if(prop==='post'){
    box(m.lacquer,0,1.59,.123,2,1.36,.108);
    for(let j=0;j<5;j++)box(m.steel,0,.938+j*.326,.322,2,.039,.334);
    for(let i=-3;i<=3;i++)box(m.edgeMetal,i*.329,1.59,.321,.022,1.348,.331);
    for(let j=0;j<4;j++)for(let i=0;i<6;i++){
      const u=(i-2.5)*.329,y=.982+j*.326;
      box(m.brass,u,y,.49,.155,.066,.035);
      if((i+j)%3)box(m.bone,u,y+.091,.308,.283,.04+(i*j%4)*.025,.248);
    }
    const letter=pivot(-.164,1.46,.338);
    part(letter,m.bone,0,0,0,.296,.014,.33);part(letter,m.rust,0,.012,.08,.042,.014,.042);
    animate=p=>{letter.position.z=.338+.392*p.lift;letter.rotation.x=.23*p.lift;};
  }else{
    animate=dressBench(v,room,{at,yaw,box,disc,root,pivot,part,cube,drum,round});
  }
  return state=>{
    const live=state.roomIndex?.get(room.id);
    root.visible=!!live && Math.hypot(x-state.x,z-state.z)<19;
    if(!root.visible)return;
    const reduced=state.reduceMotion||state.reducedMotion||state.reducedEffects;
    const age=state.time-(live.entered??-Infinity);
    practical.warmup=reduced || live.entered==null ? 1 : .43+.57*THREE.MathUtils.smoothstep(age,0,.64);
    bulbs.forEach((bulb,i)=>{bulb.scale.x=reduced||live.entered==null?.48:.1+.38*THREE.MathUtils.smoothstep(age,.12*i,.12*i+.36);});
    animate(tracePose(state.time-(live.played??Infinity),reduced));
  };
}
