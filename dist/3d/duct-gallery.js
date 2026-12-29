import * as T from 'three';
import { DUCT_FORKS, DUCT_LENGTH, DUCT_PIPES, DUCT_LANE, ductWidth, ease } from './duct-run.js';
import { Press, hinge, between } from './duct-press.js';
import { dice, treadMaterial } from './duct-surfaces.js';

const PI=Math.PI, H=PI/2;
const sheet=[0xd2d0cc,0,1], wall=[0xe5ded0,1,1], rail=[0xeac599,5,1],
  duct=[0xe6e1d0,5,1], hot=[0xe58554,5,1], oxide=[0x935341,5,1],
  slats=[0xdcd6c4,3,1], iron=[0x444648,-1,1,0,.52], tar=[0x171d1e,-1,1,0,.13],
  weld=[0x8b7860,-1,1,0,.89], gold=[0xffdda3,-1,1,3.7],
  white=[0xc9f6ff,-1,1,3.4], amber=[0xff841d,-1,1,2.9], red=[0xee320d,-1,1,1.85],
  yellow=[0xf5ae3f,-1,1,0,.6], tape=[0xfffcea,4,1], footing=[0xd1bfa4,6,0],
  grate=[0xd1dad4,2,0];
const sides=[-1,1], point=(x,y,s)=>new T.Vector3(x,y,-s);

function tools(batch) {
  const place=(type,paint,x,y,s,w,h,l,rx,ry,rz)=>batch.part(batch.root,type,paint,x,y,-s,w,h,l,rx,ry,rz);
  return {
    box:(...args)=>place('block',...args),
    pipe:(paint,x,y,s,w,l,ax=0)=>place('shaft',paint,x,y,s,w,l,w,ax===1?H:0,0,ax===2?H:0),
    hoop:(paint,x,y,s,w,h,l,rx,ry)=>place('hoop',paint,x,y,s,w,h,l,rx,ry),
    sign:(paint,x,y,s,w,h,rx,ry,rz)=>place('sheet',paint,x,y,s,w,h,1,rx,ry,rz),
    cable:(paint,p,q,w)=>between(place('shaft',paint,0,0,0,1,1,1),p,q,w)
  };
}

// Coiled steam risers and fan service recesses alternate with stacks of
// bolted panels. The negative space beyond a handrail is an actual shaft.
function stretch(batch,start,sideIndex,addGlow) {
  const {box,pipe,hoop,sign,cable}=tools(batch);
  const r=dice(1013+start*337),k=start/8, wing=k%2===0?1:-1;
  const bank=Math.min(7,sideIndex);
  const sideplate=[wall,wall,sheet,slats,wall,sheet,slats,wall][bank];
  const lighting=[white,white,gold,white,gold,white,white,gold][bank];
  const line=[hot,rail,oxide,duct,hot,rail,oxide,hot][bank];
  const width=ductWidth(start);
  for(let i=-3;i<=3;i+=2) {
    const s=start+i;
    const w=ductWidth(s),lo=ductWidth(s-1),hi=ductWidth(s+1),slope=Math.atan((hi-lo)*.5);
    const edge=(hi+lo)*.5;
    const cat=(bank===1||bank===5)&&w<2.6;
    const f=cat?2.04:w;
    box(iron,0,-.146,s,f*2,.22,2.018);
    box(grate,0,-.032,s,1.93,.064,1.992);
    for(const side of sides) {
      const track=f-1;
      box(footing,side*(1+track*.5),-.031,s,track,.062,1.989);
      box(weld,side*.986,-.022,s,.051,.073,2);
      box([0xedc179,5,1],side*1.084,.002,s,.056,.009,1.94);
      if(cat) {
        box(iron,side*4.1,-1,s,.35,12,2.04);
        pipe(line,side*3.3,0,s,.87,13);
        pipe(weld,side*3.3,.8,s,1.04,.13);
        pipe(weld,side*3.3,2.81,s,.99,.13);
        pipe(oxide,side*2.44,.92,s,.085,2.01,1);
        pipe(iron,side*2.44,.48,s,.061,2.01,1);
        pipe(weld,side*2.44,.12,s-1,.104,1.72);
        box(tar,side*2.15,-2,s,.24,4,2.02);
      }else{
        box(sideplate,side*(edge+.114),2.59,s,.23,5.27,2.033/Math.cos(slope),0,-side*slope);
        box(tar,side*(edge-.043),.16,s,.164,.36,2.043/Math.cos(slope),0,-side*slope);
        box(weld,side*(edge-.09),.292,s,.131,.042,2.028/Math.cos(slope),0,-side*slope);
        if(Math.abs(slope)<.06){
          pipe(line,side*(w-.166),3.09,s,.266,2.07,1);
          pipe(weld,side*(w-.166),3.09,s,.334,.058,1);
          pipe(rail,side*(w-.123),2.789,s,.134,2.06,1);
        }
      }
      box(iron,side*(w-.126),2.59,s+1,.14,5.19,.126);
      box(iron,side*(w-.24),4.52,s,.46,1.2,2.043);
    }
    box(sheet,0,5.21,s,2*w+.47,.23,2.025);
  }

  // The boiler's return trunk is interrupted at marked pull-down covers.
  for(const offset of [-3,-1,1,3]) {
    const s=start+offset;
    if(Math.abs(s-5.7)<1.75||Math.abs(s-401.7)<1.75)continue;
    box(duct,0,4.97,s,2.01,.92,2.004);
    box(iron,0,4.945,s-.957,2.067,1,.073);
    if(offset===1)box(slats,0,4.492,s,1.36,.08,1.38);
  }
  for(const side of sides){
    const x=side*1.28;
    pipe(side===wing?line:rail,x,4.635,start,.39,8.025,1);
    pipe(duct,side*1.762,4.727,start,.474,8.018,1);
    for(const s of [start-3.8,start-.5,start+.48,start+3.82]){
      pipe(weld,x,4.635,s,.466,.075,1);pipe(iron,side*1.762,4.727,s,.549,.106,1);
    }
    // A different run of conduit is slung between each pair of beams.
    const sag=.26+r()*.45;
    let last;
    for(let j=0;j<=9;j++) {
      const f=j/9;
      const position=point(side*(1.976+.096*Math.sin(PI*f)),4.16-4*sag*f*(1-f),start-4+f*8);
      if(last)cable(side===1?tar:oxide,last,position,.058);
      last=position;
    }
    if(width>3.94 || ductWidth(start-3)>3.68 || ductWidth(start+3)>3.68)continue;
    if(side===wing) {
      const h=1.87, x=side*2.256;
      box(iron,x,h,start,.197,1.85,1.94);
      box(slats,x-side*.105,h,start,.059,1.64,1.76);
      hoop(weld,x-side*.155,h,start,1.41,1.41,1.82,0,H);
      hoop(tar,x-side*.164,h,start,.951,.951,1.56,0,H);
      pipe(iron,x-side*.16,h,start,.386,.121,2);
      for(let j=0;j<7;j++) {
        const a=j*2*PI/7;
        box(rail,x-side*.14,h+.403*Math.sin(a),start+.403*Math.cos(a),.073,.176,.49,a-.33);
      }
    }else{
      const s=start-1.64, x=side*2.178;
      pipe(oxide,x,1.665,s,.264,3.3);
      for(const y of [.36,1,2.078,2.77])pipe(weld,x,y,s,.334,.079);
      pipe(iron,x-side*.15,1.16,s,.147,.324,2);
      hoop([0xa53a1e,-1,1,0,.47],x-side*.33,1.16,s,.668,.668,1.62,0,H);
      for(let j=0;j<3;j++)box(oxide,x-side*.32,1.16,s,.051,.052,.63,j*PI/3);
      if(bank%2===0) {
        box(iron,x,1.83,start,.49,.84,.56);
        box(slats,x-side*.289,1.7,start,.083,.49,.51);
        box(red,x-side*.289,2.12,start,.09,.084,.204);
      }
    }
  }
  box(iron,0,4.288,start,2*width,.251,.186);
  box(rail,0,4.149,start,2*width,.065,.288);
  box(tar,1.49*wing,4.101,start,.58,.128,2.31);
  for(const n of [-.106,.106])box(lighting,1.487*wing+n,3.997,start,.087,.074,2.06);
  for(let j=-2;j<=2;j++)box(iron,1.49*wing,3.936,start+j*.52,.58,.03,.032);
  addGlow(1.49*wing,3.904,start,lighting===gold?0xffb855:0x95ebff,2.97,1.63,.257);
  const x=-wing*(ductWidth(start+3.12)-.19);
  box(tar,x,.67,start+3.12,.26,.308,.771);
  const face=x+wing*.166;
  box(red,face,.69,start+3.12,.125,.113,.546);
  for(let j=-2;j<=2;j++)box(iron,face+wing*.071,.69,start+3.12+j*.117,.028,.194,.016);
  box(weld,face+wing*.021,.797,start+3.12,.163,.042,.672);
  box(iron,face+wing*.021,.584,start+3.12,.163,.035,.649);
  addGlow(face+wing*.098,.665,start+3.12,0xff430f,1.61,1.46,.392);
  if(width<3 && k%2===0)sign([0xf7e7ca,8+bank,1,0,.03],-wing*2.362,1.696,start+1.64,1.24,1.423,0,wing*H);
}

// Each return-air branch serves a different machine on the floor below.
// Build in cabinet coordinates so the same casting fits either route.
// Positive local z faces the runner. Nothing crosses the yellow walkway.
function cabinet(batch,station,side,s,glow) {
  const root=hinge(batch.root,side*4.715,0,-s);
  root.rotation.y=-side*H;
  const part=(kind,...args)=>batch.part(root,kind,...args);
  const box=(...args)=>part('block',...args);
  const main=(coat,x,z,r,lo=.16,hi=3.93)=>{
    part('shaft',coat,x,(lo+hi)*.5,z,r,hi-lo,r);
    for(const h of [lo+.12,lo+.22,hi-.31,hi-.2])
      part('shaft',h>hi-.3?iron:weld,x,h,z,r*1.16,.057,r*1.16);
  };
  const disk=(coat,x,y,z,r,w)=>part('shaft',coat,x,y,z,r,w,r,H);
  const rim=(coat,x,y,z,r,w=1.8)=>part('hoop',coat,x,y,z,r,r,w);
  const gauge=(x,y,z,d,a)=>{
    disk(tar,x,y,z,d,.195);
    disk([0xe8d9aa,-1,1,.53],x,y,z+.099,d*.87,.014);
    rim(weld,x,y,z+.129,d*.94,d*2);
    for(let j=-5;j<=5;j++){
      const angle=j*.449;
      box(j>3?oxide:iron,x+.353*d*Math.sin(angle),y+.353*d*Math.cos(angle),z+.113,d*.021,j%2?d*.065:d*.12,.013,0,0,-angle);
    }
    box(oxide,x+.122*d*Math.sin(a),y+.122*d*Math.cos(a),z+.135,.027,d*.426,.021,0,0,-a);
    disk(tar,x,y,z+.144,d*.101,.03);
  };
  const wheel=(x,y,z,d)=>{
    disk(iron,x,y,z-.14,d*.29,.28);
    rim(oxide,x,y,z,d,2.08);
    for(let k=0;k<4;k++)box(oxide,x,y,z,d*.073,d*.95,.071,0,0,k*PI/4);
    disk(weld,x,y,z+.022,d*.217,.102);
  };
  const cable=(coat,x,y,z,toX,toY,toZ,thickness)=>{
    const a=new T.Vector3(x,y,z),b=new T.Vector3(toX,toY,toZ);
    between(part('shaft',coat,0,0,0,1,1,1),a,b,thickness);
  };
  const burner=[0xff6617,-1,1,3.2], water=[0x4ccad5,-1,1,1.45], blue=[0x63a3af,5,1];
  box(iron,0,2,0,5.55,3.95,.18);
  for(let n=-2;n<=2;n++)box(station===5?slats:sheet,n,1.99,.107,.956,3.64,.13);
  for(const x of [-2.61,2.61])main(oxide,x,.24,.26);
  for(const y of [.23,3.78])box(tape,0,y,.219,5.39,.13,.128);
  switch(station) {
    case 0: // Two tank pressures and a bank of manual shut-offs.
      for(const x of [-1.72,0,1.72]){
        main(hot,x,.326,.538);
        wheel(x,1.08,.69,1.07);
        gauge(x,2.39,.622,.94,x*.64+.138);
      }
      break;
    case 1: // Nested exhaust stacks disappearing into the ceiling.
      for(let j=-3;j<=3;j++){
        main(j%2?duct:rail,j*.697,.348,j%2?.467:.628,-.27,4.73);
        for(const h of [1.4,2.49])box(iron,j*.697,h,.62,.613,.214,.12);
      }
      for(const x of [-.38,.38])main(weld,x,.777,.092,0,4.01);
      for(let i=0;i<12;i++)box(yellow,0,.224+i*.31,.78,.82,.069,.081);
      break;
    case 2: // Feed-water vessels with two unequal glass sight tubes.
      for(const k of sides){
        const x=k*1.19;
        main(blue,x,.23,1.52,.71,3.39);
        for(const y of [.71,3.35])part('ball',rail,x,y,.23,1.51,.81,1.51);
        const l=1.21+.578*k;
        box(iron,x,1.988,1,.224,2.09,.118);
        box(water,x,1.014+l/2,1.08,.086,l,.067);
        for(let i=0;i<11;i++)box(weld,x+.09,1.076+i*.189,1.117,.089,.02,.052);
        gauge(x-k*.47,2.34,.945,.443,k*1.16);
      }
      break;
    case 3: // Slanting replaceable air-filter cartridges.
      for(let j=0;j<5;j++) {
        const x=j-2;
        box(slats,x,1.96,.393,.968,3.17,.22,0,-.44);
        box(rail,x-.439,1.96,.611,.061,3.244,.124);
        box(j===1?red:weld,x,2.988,.55,.528,.126,.138);
      }
      for(const y of [.54,1.998,3.44])box(iron,0,y,.774,5.17,.09,.14);
      break;
    case 4: // A battered cross-over and its relief valves.
      for(const k of sides){
        main(iron,k*2.376,.58,.65);
        for(const h of [.67,1.072,1.491,2.47,2.87,3.282])
          part('shaft',weld,k*2.376,h,.58,.729,.07,.729);
      }
      for(let j=-1;j<=1;j++){
        const h=1.97+.41*j;
        cable(j?rail:hot,-2.35,h-.92,.43,2.35,h+.92,.43,.28);
        cable(j?blue:iron,-2.35,h+.92,.77,2.35,h-.92,.77,.28);
      }
      for(const k of sides) {
        disk(iron,1.898*k,1.96,.61,.442,.741);
        wheel(1.898*k,1.96,1.09,1.059);
      }
      gauge(0,2.06,1.01,.899,-1.571);
      break;
    case 5: // Banked coals seen through an almost shut draught door.
      box(tar,0,1.34,.34,4.61,2.04,.31);
      for(let i=-10;i<=10;i++){
        const x=i*.191;
        box(i%3?burner:red,x,1.21+.134*Math.sin(i*7.74),.529,.141,1.126+.378*Math.sin(i*3.33),.071);
        box(iron,x,1.34,.58,.081,1.99,.094);
      }
      for(const y of [.71,1.54,1.75,1.96,2.17])box(rail,0,y,.705,4.31,.17,.17,.31);
      glow(side*3.88,1.274,s,0xff5910,4.83,3.02,.57);
      break;
    case 6: // Air accumulators, each with its own spring and rod.
      for(let n=-2;n<=2;n++){
        const x=n*.991;
        main(rail,x,.47,.63,.27,1.54);
        main(duct,x,.47,.228,1.44,4.03);
        for(let i=0;i<8;i++)part('hoop',i%3?iron:weld,x,1.65+i*.199,.47,.684,.684,1.52,H,0,.077);
        box(tape,x,.94,.788,.474,.24,.05);
      }
      break;
    case 7: // Clocking-out desk, with one timecard still in its slot.
      gauge(0,2.12,.445,2.31,-.1047);
      box(iron,.007,1.903,.578,.076,.493,.061,0,0,.024);
      box(iron,0,1.016,.67,1.73,.213,.261);
      box(tar,0,1.016,.871,.74,.091,.23);
      box([0xffdfad,-1,1,.43],.035,1.237,.976,.378,.491,.026,-.27,0,.107);
      for(const k of sides){
        box(tar,k*1.893,1.98,.354,.832,2.69,.275);
        for(let j=0;j<9;j++){
          box(j===7-k?yellow:rail,k*1.893,.928+j*.26,.499,.693,.222,.093);
          box(iron,k*1.893,.928+j*.26,.566,.364,.058,.077);
        }
      }
  }
}

function hatch(batch,x,s) {
  const {box,pipe}=tools(batch);
  box(tar,x,4.344,s,2.67,.15,2.47);
  for(const side of sides){
    box(iron,x+side*1.32,4.196,s,.14,.33,2.7);
    box(weld,x+side*1.27,4.02,s,.225,.064,2.7);
    box(tape,x,4.19,s+side*1.227,2.52,.24,.151);
    pipe(oxide,x+side*1.097,4.061,s,.084,2.29,1);
  }
}
function junction(batch,i,route,addGlow,print){
  const {box,pipe,hoop,sign}=tools(batch);
  const f=DUCT_FORKS[i], good=DUCT_LANE*route, bad=-good;
  box(wall,0,2.231,f+6.55,1.195,4.56,13.13);
  for(let j=0;j<6;j++) {
    const s=f+1.07+j*2.12;
    box(j%3?sheet:slats,0,2.181,s,1.244,4.438,2.06);
    box(iron,0,2.19,s-1.013,1.35,4.39,.093);
    for(const side of sides) {
      pipe(rail,side*.727,.79,s,.114,2.144,1);
      pipe(hot,side*.71,3.205,s,.153,2.149,1);
    }
  }
  for(const side of sides) {
    const x=side*DUCT_LANE, lit=side===route;
    for(const edge of [-1,1]){
      const p=x+edge*1.86;
      box(iron,p,1.976,f,.25,4,.46);
      box(weld,p,2,f-.23,.138,4,.045);
      box(oxide,p,1.519,f-.277,.151,3,.183);
      box(iron,p-edge*.33,3.414,f,.28,1.56,.48,0,0,-edge*.64);
      box(tape,p,.796,f-.321,.237,1.2,.17);
    }
    box(iron,x,3.964,f,3.846,1.654,.643);
    box(slats,x,3.756,f-.273,3.398,1.077,.182);
    box(weld,x,3.109,f,3.76,.168,.846);
    // Blind side has a larger, dead air intake, no hot brass and no glass.
    box(tar,x,2.971,f-.33,lit?2.24:3.26,lit?.36:.16,.71);
    if(lit) {
      box(gold,x,2.91,f-.72,1.967,.21,.092);
      box(amber,x,2.786,f-.404,2.118,.048,.76);
      for(let j=-4;j<=4;j++)box(iron,x+j*.23,2.907,f-.778,.028,.25,.059);
      addGlow(x,2.884,f-.868,0xffae4f,4.78,1.88,.76);
      addGlow(x,2.57,f-.874,0xffb755,5.69,5.4,.275);
      for(const edge of [-1,1]) {
        box(amber,x+edge*1.657,1.63,f-.063,.051,1.76,.081);
        box(yellow,x+edge*1.55,.013,f+5,.071,.02,11);
      }
    }
  }
  // Junction face carries an oversized enamel ID and a small relay lens.
  box(tar,0,1.793,f-.181,1.16,1.82,.243);
  sign([0xfff4cf,8+i,1,0,.16],0,1.852,f-.312,1.059,1.52);
  for(const side of sides)pipe(rail,side*.539,2.009,f-.28,.092,3.97);
  pipe(iron,0,.729,f-.223,.41,.24,1);
  pipe(red,0,.729,f-.38,.226,.08,1);
  hoop(weld,0,.729,f-.43,.266,.266,.68);
  addGlow(0,.73,f-.5,0xff2f0e,.86,.78,.24);
  // The operator's tread veers gradually off the centre grating.
  for(let j=0;j<8;j++){
    const distance=-10.5+j*1.67;
    const x=good*(.13+.87*ease((distance+11.6)/10));
    print(0xffffff,x,.017,f+distance,1.05,1.49,-H,0,-route*(.09+.245*Math.sin(j*.49)));
  }
  for(const side of sides) {
    pipe(duct,good+side*1.18,4.162,f+6.31,.61,12.024,1);
    for(let j=0;j<5;j++)pipe(iron,good+side*1.18,4.162,f+j*2.67,.708,.132,1);
  }
  box(tar,bad,1.951,f+6.91,3.527,4.61,.64);
  box(slats,bad,1.947,f+6.566,3.42,3.69,.105);
  hoop(iron,bad,1.84,f+6.434,3.37,3.37,3.8);
  hoop(weld,bad,1.84,f+6.398,3.109,3.109,1.72);
  cabinet(batch,i,route,f+6.46,addGlow);
  if(i>=4)hatch(batch,bad,f+3.4);
}

function obstacle(batch,s,i,addGlow){
  const {box,pipe}=tools(batch);
  const w=ductWidth(s)-.114;
  const j=i%3;
  pipe(oxide,0,.207,s,.329,w*2,2);
  pipe(iron,0,.135,s-.19,.158,w*2,2);
  for(const side of sides) {
    const end=side*(w-.144);
    for(let h=0;h<3;h++)pipe(weld,side*(.78+h*.53),.207,s,.421,.056,2);
    pipe(hot,end,.636,s,.342,1.04);
    pipe(weld,end,1.199,s,.396,.093);
    pipe(amber,end,1.296,s,.17,.173);
    addGlow(end,1.31,s,0xff8d12,1.43,1.66,.389);
    for(let k=0;k<3;k++)box(yellow,side*.838,.008,s-1.23-k*.62,.62,.012,.096,0,side*-.43);
  }
  for(let k=-1;k<=1;k++)box(tape,k*1.068,.38,s,1.063,.195,.215);
  box(amber,0,.477,s,3.208,.028,.044);
  if(j===1)pipe(rail,0,.25,s+.327,.227,w*2,2);
  if(j===2)for(const n of [-1,1])pipe(iron,n*1.51,.239,s-.053,.51,.175,2);
}

function outlet(batch,addGlow) {
  const {box,sign,pipe}=tools(batch);
  hatch(batch,0,5.7);
  hatch(batch,0,401.7);
  for(const s of [-5.7,404.6]){
    box(iron,0,2.46,s,6.03,5.4,.58);
    box(slats,0,1.55,s-.37,3.86,3.008,.17);
    for(const x of [-1.67,1.67]) {
      box(tape,x,1.66,s-.43,.283,3.302,.27);
      pipe(oxide,x,3.877,s-.46,.347,1.8);
    }
    box(white,0,3.31,s-.5,2.846,.163,.174);
    addGlow(0,3.3,s-.64,0xe6faff,5.281,2.109,.425);
  }
  // Seal the full width of the gallery. Counterweights are in recesses
  // outside the arc of each hinged leaf.
  for(const side of sides) {
    const x=side*2.143;
    box(slats,x,2,399.3,.876,4.03,.603);
    box(iron,side*1.755,1.641,399.15,.165,3.328,.599);
    box(tape,side*1.847,1.609,398.932,.144,3.221,.25);
    for(const k of [-1,1])pipe(weld,x+.132*k,1.62,398.859,.058,3.2);
    for(const y of [.29,1.19,2.89])box(iron,x,y,398.841,.488,.097,.089);
    box(oxide,x,.7,398.894,.269,.754,.204);
    box(tar,x,2.36,398.8,.365,.63,.19);
    pipe(red,x,2.387,398.644,.195,.119,1);
    addGlow(x,2.387,398.54,0xff3d0f,.991,1.147,.26);
  }
  box(iron,0,3.965,399.27,4.99,1.681,.548);
  box(duct,0,3.48,399.017,4.86,.61,.298);
  box(weld,0,3.133,399.013,4.928,.097,.416);
  box(tar,0,3.467,398.776,2.07,.293,.212);
  box(white,0,3.458,398.643,1.81,.117,.075);
  addGlow(0,3.42,398.56,0xffe7bf,3.47,1.47,.32);
  for(const s of [12,386]){
    for(const side of sides){
      box(iron,side*2.296,1.207,s,.196,2.37,.91);
      for(let j=0;j<9;j++)pipe(rail,side*2.133,.32+.266*j,s,.058,.83,1);
      for(const j of [-1,1])pipe(oxide,side*2.109,1.304,s+j*.46,.094,2.801);
    }
  }
}

// Split, enamelled time plate. The four seven-segment numerals only read
// as 18:00 once the two leaves are fully together.
function stampDoor(batch,door,side) {
  const box=(...args)=>batch.part(door,'block',...args);
  const center=-side*1.37;
  box(tar,center,2.35,.083,.662,.527,.071);
  for(const h of [2.092,2.608])box(weld,center,h,.138,.664,.037,.061);
  for(const dx of [-.159,.159]){
    const digit=side>0?0:dx<0?1:8;
    const cx=center+dx;
    for(const [j,x,y,w,h] of [
      [0,0,1,.134,.026],[1,1,.5,.026,.139],[2,1,-.5,.026,.139],
      [3,0,-1,.134,.026],[4,-1,-.5,.026,.139],[5,-1,.5,.026,.139],[6,0,0,.134,.024]
    ]){
      const lit=digit===8||digit===0&&j!==6||digit===1&&(j===1||j===2);
      box(lit?gold:iron,cx+x*.081,2.35+y*.169,.137,w,h,.021);
    }
  }
  if(side<0)for(const h of [2.275,2.43])box(amber,-side*1.667,h,.137,.035,.035,.023);
  for(const h of [.32,1.421,2.754]){
    box(iron,-side*.132,h,.105,.259,.191,.115);
    batch.part(door,'shaft',weld,-side*.047,h,.14,.095,.297,.095);
    box(weld,-side*1.576,h,.113,.146,.23,.111);
    for(const x of [.171,1.576])for(const y of [-.067,.067])
      batch.part(door,'pin',iron,-side*x,h+y,.173,.043,.043,.066);
  }
  box(tar,-side*.86,1.14,.11,1.27,.273,.147);
  box(oxide,-side*.86,1.144,.213,1.16,.166,.119);
  box(weld,-side*.86,1.22,.269,1.142,.026,.081);
  box(iron,-side*.841,.18,.104,1.498,.174,.078);
  for(const x of [.294,1.344]){
    box(iron,-side*x,1.132,.153,.115,.346,.155);
    box(iron,-side*x,1.766,.125,.041,.184,.16);
  }
}

// Use an actual open grille with articulated hinges rather than a fade over
// a ceiling plane. At the outlet the counterweights move in opposite order.
function moving(batch,route) {
  const vents=[],fans=[];
  for (const [x,s] of [[0,5.7],[0,401.7],...DUCT_FORKS.slice(4).map((f,i)=>[-DUCT_LANE*route[4+i],f+3.4])]){
    const flap=hinge(batch.root,x,4.084,-s-1.104);
    for(const edge of [-1,1])batch.part(flap,'block',weld,edge*1.088,0,1.095,.123,.1,2.251);
    for(let i=0;i<=12;i++)batch.part(flap,'block',i%3?iron:weld,0,0,i*.182,2.16,.062,.102);
    vents.push({flap,x,s});
  }
  for(const [i,f] of DUCT_FORKS.entries()){
    const axis=hinge(batch.root,-route[i]*DUCT_LANE,1.84,-f-6.22);
    batch.part(axis,'shaft',bronzeHub,0,0,0,.533,.34,.533,H);
    for(let j=0;j<7;j++){
      const arm=hinge(axis);arm.rotation.z=j*2*PI/7;
      batch.part(arm,'block',sheet,.097,.866,0,.452,1.23,.136,.07,.307,.224);
    }
    fans.push({axis,s:f});
  }
  for(const side of sides) {
    const door=hinge(batch.root,side*1.704,0,-399.22);
    batch.part(door,'block',sheet,-side*.85,1.56,0,1.69,3.116,.129);
    batch.part(door,'block',tape,-side*.847,1.734,0,1.62,.233,.147);
    stampDoor(batch,door,side);
    vents.push({door,side});
  }
  batch.build();
  return d=>{
    for(const {flap,s,door,side} of vents){
      if(door) {
        const sealed=d.mode==='clear'?1:d.mode==='release'?ease((d.age-2.86)/.56):0;
        door.rotation.y=side*(1-sealed)*1.557;
        continue;
      }
      let open=ease((d.distance-s+16)/6)*(1-ease((d.distance-s-2)/3));
      if(s<8 && d.mode==='arrival')open=ease((d.age-1.353)/.344);
      if(s>396)open=d.mode==='release'?1-ease((d.age-3.16)/.46):0;
      flap.rotation.x=open*1.696+.026*Math.sin(d.time*8.7)*open;
    }
    for(const {axis,s} of fans) axis.rotation.z=d.spin*(1.27+(s%7)*.37);
    batch.sync();
  };
}
const bronzeHub=[0xa38454,5,1];

export function* makeGallery(scene,material,route) {
  material.uniforms.machines.value.set(3.51*route[2],DUCT_FORKS[2]+6.46,
    3.73*route[5],DUCT_FORKS[5]+6.46);
  const halos=[];
  const bloom=(x,y,s,color,w,h,a)=>halos.push({x,y,s,color,w,h,a});
  const ink=treadMaterial(material);
  const trail=new Press(scene,ink);
  const print=tools(trail).sign;
  const bays=[];
  const end=DUCT_LENGTH+8;
  for(let start=-8;start<end;start+=24){
    const batch=new Press(scene,material);
    for(let s=start;s<start+24;s+=8)stretch(batch,s,DUCT_FORKS.filter(f=>f<s+12).length,bloom);
    for(const [i,s] of DUCT_FORKS.entries())if(s>=start&&s<start+24)junction(batch,i,route[i],bloom,print);
    for(const [i,s] of DUCT_PIPES.entries())if(s>=start&&s<start+24)obstacle(batch,s,i,bloom);
    batch.build();bays.push({batch,start});
    yield;
  }
  trail.build();
  const bookends=new Press(scene,material);
  outlet(bookends,bloom);bookends.build();
  yield;
  const parts=new Press(scene,material,true);
  const advance=moving(parts,route);

  return {halos,update(d){
    for(const {batch,start} of bays)batch.group.visible=Math.abs(d.distance-start-12)<68;
    bookends.group.visible=d.distance<60||d.distance>341;
    advance(d);
  },dispose(){
    for(const {batch} of bays)batch.dispose();
    parts.dispose();bookends.dispose();trail.dispose();ink.dispose();
  }};
}
