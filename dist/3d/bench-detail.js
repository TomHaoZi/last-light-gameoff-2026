import * as THREE from 'three';
import {mergeGeometries} from './vendor/utils/BufferGeometryUtils.js';
import {tapes} from './tape-log.js';
import {placeTape} from './tape-prop.js';

// One sheet of printed stock per level. The stage owns the texture, material
// and meshes; a subsequent load gets a fresh materials dictionary.
const stockByLevel=new WeakMap();
const ink='#152022',paper='#f5e6c4',brass='#b49057',red='#973a2d';
function cut(geo,x,y,w=0,h=0){
  const uv=geo.attributes.uv;
  for(let i=0;i<uv.count;i++)uv.setXY(i,(x+uv.getX(i)*w)/1024,1-(y+(1-uv.getY(i))*h)/768);
  return geo;
}
function benchStock(v){
  const m=v.materials;
  if(stockByLevel.has(m))return stockByLevel.get(m);
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=768;
  const c=canvas.getContext('2d');
  c.fillStyle=paper;c.fillRect(0,0,768,768);
  c.textAlign='center';c.textBaseline='middle';
  function stamp(text,x,y,size,color=ink){
    c.fillStyle=color;c.font=`bold ${size}px monospace`;c.fillText(text,x,y);
  }
  function arc(r,start,end,width,color){
    c.beginPath();c.arc(0,0,r,start,end);c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  for(const clock of [true,false]){
    c.save();c.translate(clock?192:576,192);
    const sweep=clock?2*Math.PI:2.5, start=clock?0:-1.25;
    arc(178,0,2*Math.PI,4,brass);
    if(!clock){
      arc(168,-2.82,-.83,10,ink);
      arc(168,-.8,-.32,10,red);
      stamp('BAR',0,65,26);stamp('0 — 10',0,96,16,red);
    }
    const count=clock?60:25;
    for(let i=0;i<(clock?count:count+1);i++){
      const a=start+i*sweep/count,major=i%5===0;
      c.save();c.rotate(a);c.fillStyle=ink;
      if(major)c.fillRect(-3,-161,6,19);else c.fillRect(-1.5,-161,3,9);
      c.restore();
      if(major)stamp(clock?(i/5||12):i/5*2,119*Math.sin(a),-119*Math.cos(a),clock?32:29);
    }
    if(clock)stamp('17 • 59',0,-62,17,red);
    c.restore();
  }
  // Carbon ribbon and punched margins. The stuck G at the end of each
  // line is also the depressed key on the Typing pool machine.
  for(const stuck of [false,true]){
    c.save();c.translate(stuck?192:0,0);c.scale(.5,1);
    stamp('17 : 59',192,444,37);
    c.fillStyle=red;c.fillRect(43,475,298,4);
    for(let i=0;i<5;i++){
      const y=509+i*39;
      for(const x of [19,365]){c.fillStyle=brass;c.fillRect(x,y-4,8,8);}
      stamp(`0${i+1}   —— : ——   ${stuck?'G':'_'}`,192,y,23);
    }
    c.restore();
  }
  for(const [i,label] of ['04   /   03','1   2   3   4   5','0  1  7  5  9'].entries()){
    const y=396+i*112;
    c.fillStyle=ink;c.fillRect(388,y,376,96);
    c.strokeStyle=brass;c.lineWidth=3;c.strokeRect(397,y+8,358,80);
    stamp(label,576,y+49,i===1?32:45,i===2?'#ffbb63':paper);
  }
  // Spare stock below the keycaps: red board swatch and a punched duplicate.
  c.fillStyle='#ac2531';c.fillRect(768,444,256,40);
  c.save();c.translate(774,630);
  c.fillStyle=paper;c.fillRect(-6,-6,256,144);
  for(const x of [6,238])for(let y=10;y<132;y+=16){
    c.fillStyle=ink;c.beginPath();c.arc(x,y,2.6,0,2*Math.PI);c.fill();
  }
  stamp('ATTENDANCE / CARBON',122,11,15,'#69472e');
  stamp('GARY',69,41,41);stamp('052',180,41,41);
  c.fillStyle=ink;
  for(const y of [60,101,124])c.fillRect(16,y,212,2);
  c.translate(122,81);c.rotate(-.031);
  const crimson='#a20d29';
  c.strokeStyle=crimson;c.lineWidth=3;c.strokeRect(-104,-17,208,34);
  stamp('17:59 OUT',0,2,35,crimson);
  c.restore();
  const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  v.localTextures.push(map);
  m.benchPrint=new THREE.MeshStandardMaterial({map,roughness:.81});
  const strip=i=>cut(new THREE.PlaneGeometry(),390,398+i*112,372,92);
  // One fitted web of 44 enamel inserts, rather than 44 texture bindings.
  // The buried G is down a full 20 mm on the seized machine only.
  const rows=['ZXCVBNM,./?','·ASDFGHJKL;', 'QWERTYUIOP+', '1234567890-'];
  function faces(stuck){
    const positions=[],uv=[],indices=[];
    for(let j=0;j<4;j++)for(let i=0;i<11;i++){
      const x=(i-5)*.091+(j%2?-.011:.011), z=.674-j*.083;
      const down=stuck&&j===1&&i===5;
      const y=1.071+j*.029+(down ? .002 : .022)+.029;
      const px=794+(j*11+i)%5*48, py=26+Math.floor((j*11+i)/5)*48;
      if(!stuck){
        c.fillStyle=j===1&&i===5?red:ink;c.fillRect(px-23,py-23,46,46);
        c.strokeStyle=brass;c.lineWidth=2;c.beginPath();c.arc(px,py,18,0,2*Math.PI);c.stroke();
        stamp(rows[j][i],px,py+1,27,paper);
      }
      const first=positions.length/3;
      // One turned cap, not overlapping cylinders. The raked enamel face
      // and its rolled bezel share the same pitch; the plunger is vertical.
      positions.push(x,y,z);uv.push(px/1024,1-py/768);
      const steps=[[.028,0],[.031,.001],[.035,-.003],[.035,-.013],[.014,-.018],[.014,-.054]];
      for(let ring=0;ring<steps.length;ring++)for(let k=0;k<16;k++){
        const a=k*Math.PI/8,dx=Math.cos(a),dz=Math.sin(a),[r,lift]=steps[ring];
        positions.push(x+r*dx,y+lift-(ring===5?0:.29*r*dz),z+r*dz);
        if(!ring)uv.push((px+21*dx)/1024,1-(py+21*dz)/768);
        else uv.push((ring<4?832:960)/1024,1-560/768);
        const i0=first+1+ring*16+k,i1=first+1+ring*16+(k+1)%16;
        if(!ring)indices.push(first,i1,i0);
        else indices.push(i0-16,i1-16,i0,i0,i1-16,i1);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);g.computeVertexNormals();return g;
  }
  c.fillStyle=brass;c.fillRect(768,496,128,128);
  c.fillStyle=ink;c.fillRect(896,496,128,128);
  const stock={
    keys:faces(false),stuckKeys:faces(true),
    clock:cut(new THREE.CircleGeometry(.5,48),7,7,370,370),
    gauge:cut(new THREE.CircleGeometry(.5,48),391,7,370,370),
    sheet:cut(new THREE.PlaneGeometry(),4,395,184,326),
    stuckSheet:cut(new THREE.PlaneGeometry(),196,395,184,326),
    lines:strip(0),extensions:strip(1),counter:strip(2)
  };
  stockByLevel.set(m,stock);
  return stock;
}

// Construction helpers only. Local +Z is the operator's side, even on the
// east/west walls. Use unit boxes rather than bevels for the small fittings.
export function dressBench(v,room,{at,yaw,box,disc,root,pivot,part,cube,drum,round}){
  const m=v.materials,b=v.batches.neutral,stock=benchStock(v);
  const place=(geo,mat,u,y,d,w,h,t,roll=0)=>b.add(geo,mat,at(u,y,d),[w,h,t],new THREE.Euler(0,yaw,roll,'YXZ'));
  const bar=(mat,u,y,d,w,h,t,roll)=>place(cube,mat,u,y,d,w,h,t,roll);
  const print=(geo,u,y,d,w,h)=>place(geo,m.benchPrint,u,y,d,w,h,1);
  const pipe=(mat,width,a,bp)=>b.pipe(mat,new THREE.Vector3(...at(...a)),new THREE.Vector3(...at(...bp)),width);
  const kit={m,stock,box,bar,disc,pipe,print,place,root,pivot,part,drum,round};
  const tape=tapes.get(room.title[0]);
  if(tape)placeTape(v,room,tape.number,kit);
  if(room.title[0]==='Screening')counterfoil(kit,.31,1.2);
  if(room.title[0]==='Switchboard')counterfoil(kit,.38,.88);
  switch(room.prop){
    case 'phone':return switchboard(kit,room,v);
    case 'reel':return recorder(kit);
    case 'clock':case 'bench':return instrument(kit,room.prop==='clock');
    case 'meal':return canteen(kit);
    default:return typewriter(kit,room);
  }
}

// The smaller copy fits between the switch key and its right-hand cord.
// Millimetres from the board's lower rear edge, pitched toward the operator.
function counterfoil({m,stock,place,bar},u,scale){
  const tilt=.87,top=.876,d=.813,s=scale/1000;
  if(!stock.counterfoil){
    const block=(w,h,t,x,y)=>cut(new THREE.BoxGeometry(w,h,t),x,y);
    const slip=cut(new THREE.BoxGeometry(368,216,3),774,630,244,132);
    const {uv,normal}=slip.attributes;
    for(let i=0;i<uv.count;i++)if(normal.getZ(i)!==1)uv.setXY(i,776/1024,1-632/768);
    stock.counterfoil=mergeGeometries([
      block(440,274,10,896,464).translate(0,137,5),
      block(379,234,4,960,560).translate(15,133,12),
      slip.translate(17,137,15.5),
      ...[-204,-188].map(x=>block(7,39,3,832,560).rotateZ(-.46).translate(x,213,11.5))
    ]).rotateX(-tilt);
  }
  // The upper front edge of the desk rail bears against the unprinted back.
  const rise=180*s*Math.cos(tilt),back=d-180*s*Math.sin(tilt);
  bar(m.dark,u,top+rise/2,back-12*s,320*s,rise,24*s);
  place(stock.counterfoil,m.benchPrint,u,top,d,s,s,s);
}

function switchboard({m,stock,box,bar,disc,pipe,print,part,pivot,root,round},room,v){
  box(m.lacquer,0,1.57,.194,1.91,1.42,.272);
  box(m.brass,0,1.576,.326,1.81,1.312,.04);
  box(m.dark,0,1.576,.347,1.78,1.28,.028);
  bar(m.brass,0,1.471,.369,.018,.967,.025);
  print(stock.lines,0,2.047,.365,.53,.132);
  const lights=[];
  for(const side of [-1,1]){
    const u=side*.435;
    disc(m.brass,u,2.047,.386,.246,.066);
    disc(m.low,u,2.047,.422,.194,.021);
    lights.push(part(root,m.dayLine,u,2.047,.431,.159,.159,.08,round));
    print(stock.extensions,u,1.833,.365,.729,.141);
    for(let j=0;j<3;j++){
      const y=1.228+j*.188;
      bar(m.edgeMetal,u,y,.368,.739,.143,.024);
      for(let i=-2;i<=2;i++){
        const x=u+i*.145;
        disc(m.brass,x,y,.399,.102,.054);
        disc(m.low,x,y,.427,.068,.012);
      }
    }
    for(const y of [1.01,2.132])disc(m.brass,side*.824,y,.366,.041,.026);
    // Jack, insulating sleeve and cable gland. The cord ends in a matching
    // socket in the desk rather than hanging in mid-air below the board.
    const x=u+.145,plug=side===1?m.rust:m.frosted;
    disc(m.steel,x,1.228,.464,.058,.082);
    disc(plug,x,1.228,.534,.079,.095);
    disc(m.brass,x,1.228,.577,.083,.019);
    const end=x+side*.114;
    let last=[x,1.228,.584];
    for(let i=1;i<=7;i++){
      const a=i*Math.PI/14,next=[x+side*.114*Math.sin(a),.903+.325*Math.cos(a),.584+.132*Math.sin(a)];
      pipe(plug,.03,last,next);last=next;
    }
    disc(m.brass,end,.897,.716,.095,.047,false);
    disc(m.dark,end,.923,.716,.062,.021,false);
  }
  if(room.title[0]==='Exchange'){
    // The red thread joins the two inner extensions on this board alone.
    let last=[-.145,1.604,.434];
    for(let i=1;i<=8;i++){
      const t=i/8,next=[-.145+.29*t,1.604-.46*t*(1-t),.434+.16*t*(1-t)];
      pipe(m.rust,.018,last,next);last=next;
    }
  }
  box(m.dark,0,.958,.585,.324,.173,.248);
  box(m.brass,0,1.032,.585,.248,.041,.198);
  bar(m.low,0,1.055,.586,.075,.009,.163);
  const key=pivot(0,1.036,.562);
  part(key,m.brass,0,.121,0,.045,.26,.042);
  part(key,m.dark,0,.26,0,.12,.091,.09,round);
  return p=>{
    key.rotation.x=.84*p.lift;
    lights[0].scale.z=.01+.13*p.first;
    lights[1].scale.z=.01+.13*(room.secret==='line'&&v.crimson?p.second:p.first);
  };
}

// Punched sheet rather than five dark discs painted over a solid reel. Both
// spools share this flange, and each rotates as a single draw under its pivot.
function reelFlange(){
  const sheet=new THREE.Shape();
  sheet.absarc(0,0,.379,0,2*Math.PI,false);
  for(let i=0;i<5;i++){
    const a=i*2*Math.PI/5,hole=new THREE.Path();
    hole.absarc(.229*Math.sin(a),.229*Math.cos(a),.091,0,2*Math.PI,true);
    sheet.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(sheet,{steps:1,depth:.018,bevelEnabled:false,curveSegments:16});
}

function recorder({m,stock,box,bar,disc,print,part,root,pivot}){
  box(m.low,0,1.484,.221,1.94,1.218,.312);
  box(m.edgeMetal,0,1.493,.374,1.827,1.131,.043);
  for(const side of [-1,1]){
    box(m.lacquer,side*.947,1.484,.252,.096,1.229,.379);
    for(const y of [1.007,1.967])disc(m.brass,side*.867,y,.401,.041,.022);
  }
  if(!stock.flange)stock.flange=reelFlange();
  const reels=[-.441,.441].map(u=>{
    disc(m.dark,u,1.627,.416,.821,.052);
    disc(m.brass,u,1.627,.447,.75,.017);
    disc(m.low,u,1.627,.489,.618,.078);
    const p=pivot(u,1.627,.53);
    part(p,m.steel,0,0,0,1,1,1,stock.flange);
    disc(m.dark,u,1.627,.555,.182,.026);
    disc(m.brass,u,1.627,.583,.124,.051);
    bar(m.low,u,1.627,.612,.074,.014,.011,.52);
    return p;
  });
  // Tape runs off the lower tangent, over the two pinch rollers and head.
  bar(m.copper,0,1.319,.489,.884,.009,.064);
  for(const u of [-.186,.186]){
    disc(m.low,u,1.26,.467,.115,.143);
    disc(m.brass,u,1.26,.543,.059,.034);
  }
  box(m.dark,0,1.248,.468,.208,.128,.159);
  bar(m.bone,0,1.295,.55,.145,.015,.009);
  box(m.low,0,1.053,.417,1.609,.203,.066);
  for(let i=0;i<5;i++){
    const u=-.696+i*.111;
    box(i===0?m.rust:m.bone,u,1.054,.469,.089,.098,.075);
    bar(m.dark,u,1.073,.508,.045,.012,.006);
  }
  print(stock.counter,.483,1.053,.453,.483,.12);
  box(m.brass,0,1.053,.453,.348,.118,.033);
  bar(m.low,0,1.053,.471,.315,.087,.011);
  const lens=part(root,m.lamp,0,1.053,.48,.3,.062,.012);
  return p=>{for(const r of reels)r.rotation.z=p.turn*4*Math.PI;lens.scale.x=.018+.29*p.lift;};
}

function typewriter({m,stock,box,bar,disc,part,pivot,drum,place},room){
  box(m.dark,0,.952,.469,1.19,.159,.711);
  box(m.brass,0,.924,.82,1.115,.018,.021);
  box(m.dark,0,1.095,.224,1.146,.202,.306);
  const typingPool=room.title[0]==='Typing pool';
  for(const side of [-1,1]){
    box(m.edgeMetal,side*.559,1.046,.566,.062,.107,.456);
    disc(m.brass,side*.451,1.208,.169,.17,.054,false);
    disc(m.dark,side*.451,1.239,.169,.129,.02,false);
    bar(m.steel,side*.228,1.232,.331,.036,.149,.038);
  }
  for(let j=0;j<4;j++){
    const d=.674-j*.083,y=1.071+j*.029;
    bar(m.low,0,(1.0+y)/2,d,1.044,y-1.0,.082);
  }
  place(typingPool?stock.stuckKeys:stock.keys,m.benchPrint,0,0,0,1,1,1);
  for(const side of [-1,1]){
    // Exposed ribbon reels: three punched apertures, cap and spindle.
    disc(m.brass,side*.451,1.252,.169,.092,.009,false);
    disc(m.dark,side*.451,1.263,.169,.022,.02,false);
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3;
      disc(m.dark,side*.451+Math.cos(a)*.029,1.257,.169+Math.sin(a)*.029,.018,.003,false);
    }
  }
  box(m.brass,0,1.046,.771,.591,.046,.067);
  box(m.bone,0,1.071,.771,.559,.018,.056);
  // The sliding platen, ribbon, page and return lever travel as one piece.
  const carriage=pivot(0,1.24,.333);
  part(carriage,m.dark,0,.016,0,.132,.931,.132,drum).rotation.z=Math.PI/2;
  part(carriage,m.bone,0,.267,-.01,.563,.499,.014);
  part(carriage,m.benchPrint,0,.267,.001,.551,.487,1,typingPool?stock.stuckSheet:stock.sheet);
  part(carriage,m.steel,0,.093,.048,.788,.022,.023);
  for(const side of [-1,1]){
    part(carriage,m.brass,side*.479,.016,0,.105,.073,.105,drum).rotation.z=Math.PI/2;
    part(carriage,m.dark,side*.169,.093,.034,.075,.064,.074,drum).rotation.z=Math.PI/2;
  }
  part(carriage,m.steel,-.437,.089,.039,.023,.177,.026).rotation.z=.41;
  part(carriage,m.dark,-.532,.172,.039,.161,.044,.064);
  // Outbound forms on the right, the carbon copy beneath a clip on the left.
  for(const side of [-1,1]){
    const u=side*.855;
    box(m.lacquer,u,.905,.453,.381,.059,.531);
    bar(m.bone,u,.958,.453,.327,.051,.471);
    bar(side<0?m.frosted:m.bone,u,.987,.453,.326,.012,.462);
    bar(m.brass,u,1.001,.251,.129,.019,.065);
    for(let j=0;j<4;j++)bar(m.dark,u,.996,.355+j*.057,.216-j*.025,.006,.009);
  }
  return p=>{carriage.position.x=.17-.34*p.lift;carriage.position.y=1.24+.076*p.second+.014*p.pulse;};
}

function canteen({m,box,bar,disc,pipe,place,pivot,part,round}){
  box(m.lacquer,0,1.79,.249,2.13,.068,.464);
  for(const u of [-.894,.894]){
    box(m.steel,u,1.633,.064,.059,.269,.085);
    box(m.steel,u,1.742,.217,.059,.039,.358);
  }
  for(let i=0;i<7;i++){
    const u=(i-3)*.27,glaze=i%3?m.frosted:m.bone;
    disc(glaze,u,1.934,.29,.162,.223,false);
    disc(m.brass,u,2.041,.29,.171,.018,false);
    disc(m.low,u,2.05,.29,.141,.009,false);
    for(const y of [1.903,1.994])bar(glaze,u+.108,y,.29,.07,.022,.03);
    box(glaze,u+.135,1.948,.29,.024,.105,.03);
  }
  // Enamel lunch tin. The food and small spoon sit below the lid even at
  // the beginning of its recoil. The hinge runs along the rear lip.
  box(m.rust,0,.959,.491,.811,.175,.451);
  bar(m.dark,0,1.043,.491,.755,.014,.396);
  bar(m.bone,-.102,1.052,.492,.019,.014,.384);
  for(const x of [-.299,-.193]){
    place(round,m.bone,x,1.046,.489,.114,.033,.305);
    for(const y of [-.046,.046])bar(m.lacquer,x,1.06,.489+y,.094,.009,.015);
  }
  place(round,m.brass,.006,1.052,.497,.121,.026,.094);
  bar(m.steel,.178,1.055,.497,.258,.017,.027);
  pipe(m.brass,.037,[-.352,1.094,.265],[.352,1.094,.265]);
  for(const side of [-1,1]){
    bar(m.rust,side*.388,1.052,.491,.027,.037,.445);
    bar(m.rust,0,1.053,.491+side*.21,.751,.035,.026);
    const u=side*.287;
    box(m.brass,u,1.062,.271,.123,.072,.041);
    box(m.brass,u,1.005,.719,.075,.107,.032);
    bar(m.dark,u,1.021,.737,.041,.033,.009);
  }
  const lid=pivot(0,1.094,.265);
  part(lid,m.bone,0,0,.229,.847,.047,.476);
  for(const side of [-1,1])part(lid,m.brass,side*.104,.046,.241,.028,.055,.045);
  part(lid,m.dark,0,.077,.241,.253,.039,.051);
  for(const u of [-.757,.757]){
    disc(m.steel,u,1.092,.5,.224,.439,false);
    disc(m.frosted,u,1.093,.5,.229,.307,false);
    disc(m.brass,u,1.309,.5,.237,.038,false);
    disc(m.dark,u,1.343,.5,.146,.049,false);
    disc(m.copper,u,1.382,.5,.178,.055,false);
  }
  return p=>{lid.rotation.x=-1.31*p.lift+.04*p.pulse;};
}

function instrument({m,stock,box,bar,disc,pipe,print,place,pivot,part},clock){
  // The drum nests in a yoke; the back of the case reaches the mounting rail.
  box(m.dark,0,1.66,.079,1.68,.202,.114);
  for(const [d,w,h,mat] of [[.169,1.17,.158,m.dark],[.239,1.114,.074,m.brass],
    [.267,1.05,.043,m.low],[.283,1.012,.028,m.bone]])disc(mat,0,1.69,d,w,h);
  print(clock?stock.clock:stock.gauge,0,1.69,.299,1.002,1.002);
  for(const side of [-1,1]){
    const u=side*.805;
    box(m.steel,u,1.346,.19,.19,.94,.166);
    box(m.dark,u,1.326,.271,.148,.692,.047);
    box(m.brass,u,.912,.19,.254,.071,.236);
    for(const y of [1.039,1.642])disc(m.brass,u,y,.297,.054,.024);
    if(clock){
      for(let i=0;i<4;i++)bar(m.brass,u,1.181+i*.089,.31,.106,.024,.035);
      disc(m.brass,u,1.804,.19,.255,.067,false);
      disc(m.dark,u,1.9,.19,.051,.14,false);
      disc(m.copper,u,1.967,.19,.103,.056,false);
    }else{
      disc(m.copper,u,1.335,.33,.084,.582,false);
      for(const y of [1.117,1.548])disc(m.brass,u,y,.33,.129,.069,false);
      pipe(m.copper,.072,[u,1.553,.33],[u,1.553,.191]);
      pipe(m.copper,.072,[u,1.553,.19],[side*.534,1.553,.19]);
    }
  }
  const arm=pivot(0,1.69,.342);
  part(arm,m.rust,0,.146,0,.027,.542,.018);
  part(arm,m.rust,0,-.096,0,.065,.061,.022);
  disc(m.dark,0,1.69,.345,.096,.091);
  disc(m.brass,0,1.69,.393,.059,.027);
  if(clock){
    // A minute before six: hour hand slightly toward five, below the moving hand.
    bar(m.dark,.0012,1.558,.317,.048,.284,.016,.00873);
    disc(m.brass,0,1.092,.181,.128,.094,false);
    box(m.dark,0,.974,.184,.389,.191,.125);
    disc(m.brass,0,.977,.251,.124,.078);
    bar(m.low,0,.977,.294,.08,.015,.012,.46);
  }else{
    // Cast handwheel with open spaces between the spokes, on a stem that
    // actually meets the pressure line beneath the gauge.
    disc(m.copper,0,1.023,.175,.158,.284,false);
    disc(m.steel,0,1.063,.366,.088,.417);
    if(!stock.rim)stock.rim=new THREE.TorusGeometry(.158,.021,8,32);
    place(stock.rim,m.rust,0,1.063,.574,1,1,1);
    for(let i=0;i<5;i++){
      const a=i*2*Math.PI/5;
      bar(m.rust,.086*Math.sin(a),1.063+.086*Math.cos(a),.574,.032,.143,.028,-a);
    }
    disc(m.rust,0,1.063,.574,.119,.072);disc(m.brass,0,1.063,.613,.073,.029);
  }
  return p=>{arm.rotation.z=clock?Math.PI/30+p.turn*2*Math.PI:-1.17+p.lift*2.2+p.pulse*.22;};
}
