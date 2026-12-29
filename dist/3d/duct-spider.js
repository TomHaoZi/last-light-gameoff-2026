import * as T from 'three';
import { Press, between, hinge } from './duct-press.js';
import { ductActor, ease } from './duct-run.js';

const V=T.Vector3, PI=Math.PI;
const tar=[0x1e2224,5,1,-1,.68], black=[0x171311,-1,1,-1,.15];
const carapace=[0x453934,5,1,-1,.97], rib=[0x988264,5,1,-1,.94];
const bronze=[0x916241,-1,1,-1,.75], bone=[0xb69d79,-1,1,-1,.72];
const soot=[0x292524,-1,1,-1,.6], blood=[0x793225,5,1,-1,.89];
const enamel=[0xddbc87,-1,1,-2,.87],stain=[0xb98055,-1,1,-2,.66];
const filament=[0x481907,-1,1,-3,.72], pupil=[0xff9235,-1,1,2.5], red=[0xec300d,-1,1,1.15];

function segment(press,parent,kind,coat) {
  return press.part(parent,kind,coat,0,0,0,1,1,1);
}
const tangent=new V(), bend=new V();
// Two-link inverse kinematics. The proximal link swings up outside the body
// and the distal link returns below it. Tarsus, heel spur and tendons have
// separate contact arcs, including when folded to fit through the hatch.
function setKnee(out,a,b,dir,len) {
  tangent.subVectors(b,a);
  const span=tangent.length();tangent.normalize();
  bend.copy(dir).addScaledVector(tangent,-dir.dot(tangent)).normalize();
  out.lerpVectors(a,b,.5).addScaledVector(bend,Math.sqrt(Math.max(.01,len*len-span*span*.25)));
}
function makeLeg(press,root,side,i) {
  const span=[1.5,1.91,1.91,1.49][i], depth=[1.62,.68,-.48,-1.44][i];
  const piece=(kind,coat)=>segment(press,root,kind,coat);
  const coxa=piece('ball',tar), hip=piece('ball',bronze), femur=piece('shaft',tar);
  const socket=piece('ball',carapace), kneeRing=piece('shaft',bronze);
  const tibia=piece('shaft',carapace), shin=piece('shaft',rib), shin2=piece('shaft',tar);
  const bearing=piece('pin',bronze), ankle=piece('ball',soot);
  const fang=piece('talon',stain), tip=piece('talon',black), heel=piece('point',tar);
  const tendon=piece('shaft',blood), wire=piece('shaft',bronze), groove=piece('shaft',rib);
  const spurs=Array.from({length:5},(_,j)=>piece('point',j%3?soot:bronze));
  const a=new V(),b=new V(),k=new V(),foot=new V(),knuckle=new V(),u=new V(),v=new V(),w=new V();
  const dir=new V(side*.23,1,(1.5-i)*.25);
  const contact=press.material.uniforms.feet.value[i*2+Number(side>0)];
  return (d,p,walk,low,bounce,bodyY,bodyZ)=>{
    const s=(walk+i*.49+(side<0?.5:0)+i*.035)%1, lift=s<.58?0:Math.sin(PI*(s-.58)/.42);
    const lunge=(p.reach||0)*Math.max(0,1-i*.5);
    const reach=(s<.58?.5-s/.58:ease((s-.58)/.42)-.5)*1.38*bounce;
    const afloat=lift*bounce;
    a.set(side*(.325+.063*Math.sin(i*1.3)),bodyY-.156+.025*i,bodyZ+.392-i*.249);
    foot.set(side*(span*(1-.56*p.fold-.15*p.narrow)-lunge*.43),.043+afloat*.51+.76*p.fold+1.31*lunge,
      depth*(1-.36*p.fold)+reach+lunge*.32);
    b.copy(foot);
    b.x+=side*(.15+afloat*.058);
    b.y+=.32+afloat*.146;
    b.z-=.11+depth*.055;
    setKnee(k,a,b,dir,(i===1||i===2?1.39:1.43)-.39*p.fold-.08*low);
    k.y-=.13*low;
    k.x+=side*(.16-.08*low);
    between(coxa,a,u.lerpVectors(a,k,.32),.225);
    between(femur,a,k,.119);
    hip.position.lerpVectors(a,k,.25);hip.scale.setScalar(.216);
    socket.position.copy(k);socket.scale.setScalar(.231);
    between(kneeRing,u.lerpVectors(k,a,.07),v.lerpVectors(k,a,.15),.171);
    between(tibia,k,b,.107);
    between(shin,u.lerpVectors(k,b,.063),v.lerpVectors(k,b,.19),.142);
    between(shin2,v,w.lerpVectors(k,b,.51),.151);
    bearing.position.copy(b);bearing.scale.setScalar(.139);
    between(groove,u.lerpVectors(k,b,.64),v.lerpVectors(k,b,.85),.118);
    u.copy(a);u.y-=.105;
    v.copy(k);v.x-=side*.11;v.y-=.066;
    between(tendon,u,v,.03);between(wire,v,b,.021);
    for(let j=0;j<spurs.length;j++) {
      u.lerpVectors(k,b,.24+j*.124);
      v.copy(u);v.x+=side*(.095-j*.009);v.z-=.071;v.y+=.14-.011*j;
      between(spurs[j],u,v,.05-j*.004);
    }
    knuckle.lerpVectors(b,foot,.56);
    knuckle.x-=side*.028;knuckle.z+=.076;
    between(fang,b,knuckle,.128);
    ankle.position.copy(knuckle);ankle.scale.setScalar(.077);
    between(tip,knuckle,foot,.084);
    v.copy(b);v.z-=.23;v.y-=.099;
    between(heel,b,v,.089);
    contact.copy(foot).applyQuaternion(root.quaternion).add(root.position);
  };
}

export function makeAranea(scene,material) {
  const press=new Press(scene,material,true);
  const root=press.root;
  const body=hinge(root), abdomen=hinge(body,0,.07,-.58);
  const head=hinge(body,0,.03,.55);
  const part=press.part.bind(press);
  // Expansion bellows, bolted valve rings and a row of furnace fins.
  part(abdomen,'ball',tar,0,.055,-.23,1.34,1.21,1.57,-.19);
  part(abdomen,'ball',blood,0,.015,-.36,1.34,1.06,1.37);
  for(let i=0;i<8;i++) {
    const z=.265-.163*i, width=1.36*Math.sqrt(1-((z+.23)/.79)**2);
    part(abdomen,'hoop',i===2||i===6?bronze:rib,0,.1-.14*(z+.2),z,width,.86*width,.85,-.13);
    part(abdomen,'ball',carapace,0,.48-.17*Math.abs(i-3),z,width*.83,.38,.31,-.16);
  }
  part(body,'ball',black,0,-.082,0,1.01,.92,1.29);
  part(body,'ball',carapace,0,.075,.13,1.07,.85,1.18);
  part(head,'ball',tar,0,0,.053,1.11,.89,.938);
  part(head,'ball',soot,0,-.163,.228,.83,.69,.61);
  part(head,'ball',blood,0,-.28,.37,.535,.391,.336);
  part(head,'ball',black,0,-.263,.45,.408,.371,.273);

  // A second pharyngeal ring set back behind the valve teeth, with
  // tarnished hooks. Vary the roots so no two fangs read as a picket fence.
  const throat=hinge(head,0,-.26,.565);
  for(let i=0;i<26;i++) {
    const a=i*PI/13, r=.087+.044*Math.sin(i*17.7);
    const hook=hinge(throat,.13*Math.cos(a),.13*Math.sin(a),.015-.011*(i%3));
    hook.rotation.z=a+PI*.5;
    part(hook,'talon',i%3?stain:blood,0,0,.011,.021,r,.026,3.05);
    part(hook,'pin',i%2?blood:soot,0,.018,0,.047,.046,.041,-.17);
  }
  const lower=[],eyes=[],whiskers=[];
  for(const side of [-1,1]){
    for(let i=0;i<5;i++) {
      const x=side*(.43+.09*Math.sin(i*.72));
      part(body,'ball',rib,x,.022,.43-.23*i,.205,.65,.256,.33,0,side*.32);
      part(body,'ball',tar,x,-.15,.46-.23*i,.227,.43,.21,.35,0,side*.08);
      part(body,'point',soot,x,.27,.42-.23*i,.076,.4,.073,-.42,0,-side*.6);
    }
    for(let i=0;i<3;i++) {
      part(abdomen,'ball',i===0?rib:carapace,side*(.46-i*.03),.27+i*.08,-.25-i*.26,.44,.49,.62,-.32,side*.43,-side*.24);
      part(abdomen,'block',red,side*.626,.188,-.07-i*.165,.028,.145,.051,.32);
    }
    // Prongs above the brow are the bent protective bars from a boiler gauge.
    for(let i=0;i<6;i++) {
      const x=side*(.095+.079*i), y=.46-.019*i*i, z=.241-.024*i;
      part(head,'ball',i%2?carapace:rib,x,y,z,.151,.133,.423,-.034,side*.1,side*.26);
      part(head,'point',black,x,y+.045,z-.134,.064,.33-i*.018,.064,-.82,0,-side*.47);
    }
    for(const [x,y,z,w,r] of [[.153,.077,.488,.194,.092],[.353,.05,.377,.138,.54],[.278,.259,.335,.102,.31],[.463,-.051,.242,.082,.95]]) {
      const seat=hinge(head,x*side,y,z);
      seat.scale.set(.95,.71,.85);seat.rotation.z=side*.24;
      seat.rotation.y=side*r;
      part(seat,'ball',bronze,0,0,0,w*1.39,w*1.29,w*.89);
      part(seat,'ball',black,0,0,w*.16,w*1.28,w*1.16,w*.88);
      part(seat,'hoop',rib,0,0,w*.42,w*1.13,w*1.01,.95);
      const iris=hinge(seat,0,0,w*.36);eyes.push(iris);
      part(iris,'ball',filament,0,0,0,w*.83,w*.83,w*.66);
      part(iris,'ball',pupil,0,0,w*.3,w*.25,w*.45,w*.13);
      part(iris,'ball',black,0,0,w*.39,w*.136,w*.53,w*.086);
      part(iris,'pin',pupil,-w*.21,w*.16,w*.292,w*.086,w*.121,w*.079);
      if(w>.13) {
        // Broken bezel, five retaining pins and a bent regulator over the eye.
        for(let j=0;j<5;j++) {
          const a=.59+j*1.27+side*.17;
          part(seat,'pin',j===2?blood:rib,w*.63*Math.cos(a),w*.57*Math.sin(a),w*.29,w*.093,w*.101,w*.111);
        }
        part(seat,'ball',tar,0,w*.47,w*.39,w*1.42,w*.291,w*.48,-.24,0,side*.048);
        part(seat,'ball',bronze,0,w*.43,w*.461,w*1.12,w*.13,w*.32,-.18,0,side*.04);
      }
    }
    const claw=hinge(head,side*.271,-.118,.362);lower.push({claw,side});
    part(claw,'ball',carapace,side*.044,-.11,.101,.21,.415,.28,-.34,0,side*.16);
    part(claw,'ball',rib,side*.05,-.22,.191,.16,.26,.17,-.62,0,side*.17);
    part(claw,'talon',stain,-side*.025,-.334,.295,.15,.333,.168,2.58,0,side*.67);
    for(let k=0;k<7;k++){
      const at=-.043-.034*k;
      part(claw,'pin',k%3?bronze:blood,side*.03,at,.235+k*.012,.124-k*.004,.051,.073,.39,0,side*.38);
      part(claw,'talon',k<3?soot:stain,side*.08,at,.242+k*.012,.039,.131-k*.004,.052,1.08,0,-side*.67);
    }
    for(let j=0;j<6;j++) {
      part(claw,'pin',j===2?blood:carapace,side*.128,-.056-j*.035,.13+j*.021,.091,.069,.091);
      part(claw,'point',black,side*.142,-.048-j*.042,.21+j*.014,.029,.14,.027,.61,0,-side*.32);
    }
    part(claw,'talon',black,-side*.17,-.415,.377,.094,.209,.096,2.23,0,side*1.28);
    for(let i=0;i<5;i++) {
      part(claw,'talon',i%2?stain:enamel,-side*.076,.003-.066*i,.172+.02*i,
        .059,.137+.042*Math.sin(i*8.4+side),.07,2.74+.09*i,0,side*(.92+.061*i));
    }
    for(let i=0;i<4;i++){
      part(head,'talon',i%2?enamel:stain,side*(.04+i*.044),-.164,.556-.011*i,.039,.115+.057*((i+Number(side>0))%2),.047,2.87,0,side*.15);
      part(head,'talon',i%2?stain:enamel,side*(.037+i*.039),-.37,.551-.013*i,.042,.076+.035*(i%2),.044,.09,0,side*.061);
    }
    // Unwound copper tendrils sweep out from below each ear.
    for(let i=0;i<5;i++){
      const wire=hinge(head,side*.383,-.149+.033*i,.13);
      wire.rotation.set(.23*i,side*(.24+.13*i),-.19*side);
      whiskers.push({wire,side,i});
      const a=new V(0,0,0),b=new V();
      for(let j=0;j<5;j++){
        b.set(side*.051*(j+1),-.12*Math.sin(j*.86),.153*(j+1));
        between(segment(press,wire,'shaft',i%3?soot:bronze),a,b,.021-j*.003);
        a.copy(b);
      }
    }
  }
  // The stopped minute hand in the centre of its forehead is the same one
  // stamped on the time card. It starts again as the outlet opens.
  part(head,'shaft',bronze,0,.332,.301,.293,.074,.293,PI/2);
  part(head,'shaft',black,0,.332,.341,.259,.044,.259,PI/2);
  part(head,'hoop',rib,0,.332,.362,.255,.255,.46);
  for(let i=0;i<12;i++){
    const a=i*PI/6;
    part(head,'block',bone,Math.sin(a)*.103,.332+Math.cos(a)*.103,.365,.007,.021,.009,0,0,-a);
  }
  part(head,'block',bronze,.002,.301,.368,.013,.067,.009,0,0,.021);
  const hand=hinge(head,0,.332,.368);
  part(hand,'block',filament,0,.044,0,.012,.096,.009);
  part(hand,'pin',bronze,0,0,.004,.029,.029,.023);
  const legs=[];
  for(let i=0;i<4;i++)for(const side of [-1,1])legs.push(makeLeg(press,root,side,i));
  press.build();
  const sphere=new T.Sphere(new V(),3.43),view=new T.Frustum(),clip=new T.Matrix4();
  function update(d,p=ductActor(d),camera) {
    const t=d.time;
    const live=d.mode==='run', fear=p.threat, low=p.fold;
    const walk=live?d.distance/2.41+.023*t:t*.41;
    const bounce=live && p.ahead<0 ? 1 : .092+.12*Math.sin(t*2.1)**2;
    const b=Math.sin(walk*PI*4), f=Math.sin(PI*2*walk);
    const lean=.15*p.reach+.066*Math.sin(t*2.1);
    const y=1.09+.055*b*bounce+.026*Math.sin(t*4.1)-.32*low+.052*fear;
    const z=.05*f*bounce+.16*p.reach;
    // Expose the whole mouth in the last frame without crossing the near plane.
    const rush=d.mode==='capture';
    root.position.set(p.x,p.rise,-d.distance-p.ahead-(rush?.88:0));
    material.uniforms.hunter.value.copy(root.position);
    if(camera){
      camera.updateMatrixWorld();
      view.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      sphere.center.copy(root.position);sphere.center.y+=.98;
      press.group.visible=view.intersectsSphere(sphere);
      if(!press.group.visible)return;
    }
    root.rotation.y=p.yaw+(!rush&&p.ahead<0?-.072*d.turn:.037*Math.sin(t*2.1));
    body.position.set(.031*f*bounce,y,z);
    body.rotation.set(.044*b*bounce-.13*lean,.062*f*bounce,.039*f*bounce);
    abdomen.rotation.x=-.12+.072*Math.sin(t*3.71)+.021*b;
    abdomen.rotation.y=.049*f;
    const target=Math.atan2(d.x-p.x,Math.max(2,Math.abs(p.ahead)));
    head.rotation.set(-.091-.031*f-.05*lean-(rush?.18:0),
      .45*target*Math.cos(p.yaw)+.029*Math.cos(t*1.67),.065*Math.sin(t*2.31)+.1*lean);
    throat.rotation.z=.041*Math.sin(t*5.4)-p.reach*1.64;
    throat.scale.setScalar(1.04+.057*Math.cos(t*6.71)-.072*p.reach);
    for(const {wire,side,i} of whiskers) {
      wire.rotation.x=.23*i+.091*Math.sin(6*t+i*.71)+.144*b*bounce;
      wire.rotation.z=side*(-.19+.253*p.reach+.093*Math.sin(t*4.7+i));
    }
    // 17:59 on entry. One tick frees the catch on the hour.
    const released=d.mode==='release'?ease((d.age-1.05)/.252):0;
    hand.rotation.z=(1-released)*(PI/30-.011*b);
    for (const {claw,side} of lower) {
      claw.rotation.x=-.14-.21*p.reach+.049*Math.sin(t*7.7);
      claw.rotation.z=side*(.049+.054*Math.sin(t*7.31)+.13*fear+p.reach*.28);
    }
    for(let i=0;i<eyes.length;i++)eyes[i].scale.y=1-.79*ease((Math.sin(t*2.38+i*.019)-.966)/.034);
    for(const leg of legs)leg(d,p,walk,low,bounce,y,z);
    press.sync();
  }
  return {update,dispose:()=>press.dispose()};
}
