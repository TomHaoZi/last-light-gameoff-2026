import { ductLens } from './duct-lens.js';
import * as T from 'three';
import { DUCT_FORKS, DUCT_PIPES, DUCT_LENGTH, ductActor, ductBearing, ease } from './duct-run.js';
import { foundryAtlas, foundryMaterial, dice } from './duct-surfaces.js';
import { makeAranea } from './duct-spider.js';
import { makeGallery } from './duct-gallery.js';

function air(scene,halos) {
  const rng=dice(8129);
  const light=new T.PlaneGeometry(1,1);
  const alpha=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:{value:0}},
    vertexShader:`
      varying vec2 coord;
      varying vec3 tint;
      void main(){
        vec4 p=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        p.xy+=position.xy*vec2(instanceMatrix[0].x,instanceMatrix[1].y);
        gl_Position=projectionMatrix*p;
        coord=uv-.5; tint=instanceColor;
      }
    `,fragmentShader:`
      varying vec2 coord;
      varying vec3 tint;
      void main(){
        float r=dot(coord,coord);
        float fog=pow(max(0.,1.-r*4.),3.)/(1.+r*41.);
        gl_FragColor=vec4(tint,fog);
      }
    `
  });
  const lights=new T.InstancedMesh(light,alpha,halos.length+160);
  lights.frustumCulled=false;lights.instanceMatrix.setUsage(T.DynamicDrawUsage);
  const tone=new T.Color(),m=new T.Matrix4();
  // The shader's instanceColor attribute must exist before linking.
  lights.setColorAt(0,tone);
  let count=0;
  function disk(x,y,s,c,w,h,power) {
    m.makeScale(w,h,1);m.setPosition(x,y,-s);lights.setMatrixAt(count,m);
    tone.setHex(c,T.LinearSRGBColorSpace).multiplyScalar(power);
    lights.setColorAt(count++,tone);
  }
  scene.add(lights);
  const particles=new T.BufferGeometry(),xyz=[],sizes=[];
  for(let j=0;j<912;j++) {
    xyz.push((rng()-.5)*8.4,rng()*4.42,-rng()*32);
    sizes.push(rng()*.86+.14);
  }
  particles.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  particles.setAttribute('size',new T.Float32BufferAttribute(sizes,1));
  const vapor=new T.ShaderMaterial({
    uniforms:{t:{value:0},s:{value:0},height:{value:900}},
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      attribute float size;
      uniform float t,s,height;
      varying float shine;
      void main(){
        vec3 p=position;
        p.z=mod(p.z+s+14.,32.)-s-14.;
        p.y=mod(p.y-t*size*.22,4.45);
        p.x+=sin(t*1.32+p.z*.29+p.y*4.)*.065;
        vec4 camera=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*camera;
        gl_PointSize=clamp(10.*size*height*.001/max(.25,-camera.z),1.,5.);
        shine=size*(1.-smoothstep(9.,16.,abs(p.z+s)))*smoothstep(.29,1.2,-camera.z);
      }
    `,fragmentShader:`
      varying float shine;
      void main(){
        float falloff=max(0.,1.-2.*length(gl_PointCoord-.5));
        gl_FragColor=vec4(.69,.76,.74,falloff*shine*.58);
      }
    `
  });
  const dust=new T.Points(particles,vapor);dust.frustumCulled=false;scene.add(dust);
  return {update(d,height,p){
    count=0;
    const z=d.distance, t=d.time;
    for(const q of halos){
      const range=Math.abs(q.s-z);
      if(range>35)continue;
      disk(q.x,q.y,q.s,q.color,q.w,q.h,q.a*(1-ease((range-15)/20))*(.97+.03*Math.sin(t*4.6+q.x+q.s)));
    }
    // Low steam gives the jumper an early read on each cross-pipe.
    for(const s of DUCT_PIPES)if(Math.abs(z-s)<14){
      for(let i=0;i<19;i++) {
        const f=(t*.86+i*.16)%1;
        const x=(i%2?-1:1)*(1.59-.86*f+.15*Math.sin(t*2.9+i*15));
        disk(x,.42+1.49*f,s-.17+Math.sin(i*197)*.44,0xd5e1ce,.48+1.4*f,.38+f*.96,.11*Math.sin(Math.PI*f));
      }
    }
    // Condensation gathers on the feed tanks; the cinder cabinet leaks
    // a handful of embers through its shutters on the opposite run.
    if(Math.abs(z-DUCT_FORKS[2]-6.46)<21){
      for(let j=0;j<31;j++) {
        const f=(t*(.76+.12*Math.sin(j))+j*.219)%1;
        const q=DUCT_FORKS[2]+6.46+(j%2?1:-1)*(1.07+.48*Math.sin(j*9.7));
        disk(d.route[2]*(3.59-.19*f),1.94*(1-f*f),q,0x67ecfd,.047,.11+f*.231,.36);
      }
    }
    if(Math.abs(z-DUCT_FORKS[5]-6.46)<22){
      for(let j=0;j<49;j++){
        const f=(t*(.49+.146*Math.cos(j*18.44))+j*.711)%1;
        const q=DUCT_FORKS[5]+6.46+1.827*Math.sin(j*33.83)+.38*Math.sin(f*5.+j);
        const x=d.route[5]*(3.93-.42*Math.sin(f*3.1416)-.17*Math.cos(j));
        disk(x,.86+1.91*f,q,0xff5313,.069,.126+.17*f,.87*Math.sin(Math.PI*f));
      }
    }
    if(d.cool>2.41) {
      // The fan briefly reverses. Follow the pressure wave past the eye,
      // leaving the centre of the jump arc clear.
      const wave=(3.2-d.cool)/.79;
      for(let j=0;j<24;j++){
        const k=j%2?1:-1, a=wave*3.2+j*3.9;
        const x=k*(1.75+.39*Math.sin(a));
        disk(x,.77+(j%6)*.52,z+7-17*wave+(j%7)*.41,0xc0e2e4,
          .43+.51*wave,.47+wave,.183*Math.sin(Math.PI*wave));
      }
    }
    const ahead=p.ahead;
    if(p.rise<3.35){
      const dir=Math.cos(p.yaw);
      for(const side of [-1,1])disk(p.x+side*.15,1.21+p.rise,z+ahead-dir*1.15+(d.mode==='capture'?.92:0),0xff6c1b,.84,.64,.22+.07*p.threat);
    }
    for(let j=0;j<8;j++){
      const s=Math.floor(z/8)*8+8*(j%4)-8;
      const h=4.1-((t*.83+j*.67)%1)**2*4;
      disk((j<4?1:-1)*(1.62+.12*Math.sin(3.79*s)),h,s+.96,0xc3e1ee,.035,.47,.31);
    }
    lights.count=count;lights.instanceMatrix.needsUpdate=lights.instanceColor.needsUpdate=true;
    vapor.uniforms.t.value=t;vapor.uniforms.s.value=z;vapor.uniforms.height.value=height;
  },dispose(){
    particles.dispose();light.dispose();alpha.dispose();vapor.dispose();lights.dispose();
  }};
}

// Queue the shader variants with the exact HDR target and light rig. Hands
// still belong to the roof camera. The temporary list never reparents them.
function queuePrograms(view,visual,programs,first) {
  const {renderer,janitorHands}=visual;
  const objects=new T.Group();
  for(const child of view.scene.children)if(child!==view.camera)objects.children.push(child);
  if(first)objects.children.push(janitorHands.group,janitorHands.counterHand);
  function collect(materials){
    for(const m of materials) {
      const program=renderer.properties.get(m).currentProgram;
      if(program)programs.add(program);
    }
  }
  const saved=renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(visual.frameTarget);
    collect(renderer.compile(objects,view.camera,view.scene));
    if(first){
      renderer.setRenderTarget(null);
      collect(view.lens.compile(renderer));
    }
  } finally {
    renderer.setRenderTarget(saved);
  }
}

// Reading a shader log or uniform block can wait for unrelated roof draws
// even after KHR_parallel_shader_compile signals completion. Poll a fence
// at the cut, without a blocking GL wait or a timer on another chapter.
function* drainPreviousView(renderer) {
  const gl=renderer.getContext?.();
  if(!gl?.fenceSync)return;
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);
  if(!fence)return;
  try {
    gl.flush();
    const stop=performance.now()+250;
    while(performance.now()<stop && gl.clientWaitSync(fence,0,0)===gl.TIMEOUT_EXPIRED)yield 'frame';
  } finally {
    gl.deleteSync(fence);
  }
}

export class DuctScene {
  constructor(d,visual=null){
    this.run=d;
    this.preparation=this.assemble(visual);
    if(!visual)this.prepare(Infinity);
  }
  get ready(){return !this.preparation;}
  // Paint a tile or stamp a single bay at a time, with no work queue left
  // behind after changing chapters. Shader polling always yields a frame.
  prepare(milliseconds,active=true) {
    if(this.parked && !active)return false;
    const end=performance.now()+milliseconds;
    while(this.preparation) {
      const step=this.preparation.next();
      this.parked=step.value==='door';
      if(step.done)this.preparation=null;
      if(this.parked && !active || step.value==='frame'||performance.now()>=end)break;
    }
    return this.ready;
  }
  *assemble(visual) {
    this.lens=ductLens();
    this.material=foundryMaterial(null);
    this.scene=new T.Scene();
    this.scene.background=new T.Color(0x222e34);
    this.camera=new T.PerspectiveCamera(65,1,.045,52);
    this.scene.add(this.camera);
    this.fill=new T.HemisphereLight(0xcbeafa,0x97755d,.76);
    this.key=new T.DirectionalLight(0xc4eeff,1.08);
    this.key.position.set(-2,4,-1.7);
    this.warm=new T.PointLight(0xff8c30,0,3,1.7);
    // Only the keeper uses the GLTF lighting model. The foundry shader
    // already evaluates the same moving spill on the steelwork.
    this.camera.add(this.key,this.key.target,this.fill,this.warm);
    const programs=new Set();
    this.spider=makeAranea(this.scene,this.material);
    if(visual){
      yield;
      queuePrograms(this,visual,programs,true);
      yield;
    }
    this.atlas=yield* foundryAtlas();
    this.material.uniforms.sheet.value=this.atlas;
    if(visual){
      yield;
      visual.renderer.initTexture(this.atlas);
      yield;
    }
    this.gallery=yield* makeGallery(this.scene,this.material,this.run.route);
    this.air=air(this.scene,this.gallery.halos);
    if(visual){
      yield;
      queuePrograms(this,visual,programs,false);
      yield 'door';
      yield* drainPreviousView(visual.renderer);
      // Three defers reflection until the first real draw. Check the
      // programs we linked, even if the roof is now using another variant.
      const stop=performance.now()+900;
      do {
        for(const p of programs) {
          if(!p.program){programs.delete(p);continue;}
          if(!p.isReady() && performance.now()<stop)continue;
          p.getUniforms();
          p.getAttributes();
          programs.delete(p);
          yield;
        }
        if(programs.size)yield 'frame';
      }while(programs.size);
    }
  }
  // Borrow the actual Blender wristwatch and both articulated hands.
  // Return them before resuming the campaign; no second model to load.
  keeper(visual,d,state,dt) {
    if(!this.hands) {
      this.hands=visual.janitorHands;
      this.hands.reset();
      this.camera.add(this.hands.group,this.hands.counterHand);
    }
    const moving=d.mode==='run', caught=d.mode==='capture';
    const safe=d.mode==='release', reduced=!!state.reduceMotion;
    const side=d.route[d.next]||0;
    const distance=DUCT_FORKS[d.next]-d.distance;
    const spill=side?ease((11-distance)/10)*ease((5+side*d.x)/6):0;
    this.fill.intensity=1.47-.29*d.mix;
    this.key.intensity=(2.78-.88*d.mix)*(.75+.25*Math.cos(d.distance*Math.PI*.25))+.69*d.pulse;
    this.warm.position.set(side*.69,.43,-.87);
    this.warm.intensity=.38+2.01*spill+(caught?.76:0);
    const hands=this.hands;
    const dodge=d.mode==='vault'&&!reduced?Math.sin(Math.PI*d.age/.94):0;
    const run=moving?ease(d.age/.32)*ease((DUCT_LENGTH-d.distance)/1.6):0;
    const wrist=safe?ease((d.age-1.38)/.71)*(1-ease((d.age-3.34)/.85)):0;
    const release=d.mode==='clear';
    // Keep the running pump, alternating heel strikes and the contact
    // compression on the simulation clock. Pausing freezes the pose.
    hands.update({
      mode:release?'menu':state.mode,reduceMotion:reduced,time:d.time,night:safe?true:d.night,
      life:caught?'dying':'alive',deathCause:caught?'ghost':null,lifeTimer:Math.max(0,d.age-.39),
      shiftFx:moving?ease((d.pulse-.39)/.31):0,sprint:moving,grounded:!d.y && dodge<.42,
      hitTime:moving&&d.stumble>0?.78-d.stumble:0
    },state.mode==='paused'?0:Math.min(dt,.045),d.bob*2*Math.PI,run*d.speed,null,{wrist},null,{
      running:run,side:reduced?0:d.turn,compression:reduced?0:-.023*Math.sin(Math.PI*d.landed/.27)
    });
    // Clear the sightline while sighting a fork, or turning to look back.
    hands.group.position.y+=.067*dodge-.029+.016*run-d.rear*.077-(caught?.059:0);
    hands.group.rotation.z-=.29*dodge;
    if(hands.counterHand.visible)hands.counterHand.position.y-=.025-.012*run+d.rear*.077;
  }
  dispose(){
    if(this.hands) {
      const h=this.hands;
      h.camera.add(h.group,h.counterHand);
      h.reset();this.hands=null;
    }
    this.preparation?.return();
    this.preparation=null;
    this.air?.dispose();this.gallery?.dispose();this.spider?.dispose();
    this.atlas?.dispose();this.material?.dispose();this.lens?.dispose();
  }
  draw(visual,state,elapsed) {
    const d=this.run,p=ductActor(d);
    const {camera,scene}=this;
    const {renderer,frameBudget}=visual;
    if (state.mode==='playing') frameBudget.observe(elapsed,state.autoResolution!==false);
    visual.resize(state.quality);
    const running=d.mode==='run', bite=d.mode==='capture', isIntro=d.mode==='arrival', out=d.mode==='release';
    const w=renderer.domElement.width, h=renderer.domElement.height;
    const amount=state.reduceMotion?0:1, bounce=running?Math.sin(d.bob*Math.PI):0;
    const {pan,pitch}=ductBearing(d);
    const up=isIntro?.422*(1-ease((d.age-1.38)/1.23)):out?.387*ease((d.age-1.56)/2.2):0;
    const rush=bite?.12*ease((d.age-.26)/.8):0;
    const bob=amount*(.021*bounce*bounce-.065*Math.sin(Math.PI*d.landed/.27)-.1*d.stumble);
    const leap=bite?0:.81*d.y;
    // The lights fail before the lunge. Cut to a clear patch of floor on
    // our side of the divider so masonry cannot hide the jaws.
    const recoil=bite&&d.failed==='divider'?4.83:0;
    camera.position.set(d.x+amount*bounce*.026,1.481+bob+leap-rush,-d.distance+recoil);
    camera.rotation.set(pitch+up-.071-.07*leap+amount*d.stumble*.036,-pan,-amount*(d.turn*.023+bounce*.0035),'YXZ');
    const portrait=w/h<1;
    camera.fov=(portrait?81:65)+amount*(running?4*ease(d.speed/8):0)+(bite?5:0);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    const u=this.material.uniforms;
    const i=Math.max(0,Math.min(7,d.next-(d.locked?1:0)));
    u.split.value.set(DUCT_FORKS[i],d.route[i]);
    const other=i===7||Math.cos(pan)<0?Math.max(0,i-1):i+1;
    u.nextSplit.value.set(DUCT_FORKS[other],d.route[other]);
    u.clock.value=d.time;u.dusk.value=d.mix;
    u.pressure.value=d.pressure;u.strike.value=p.threat;
    u.flash.value=ease((d.pulse-.41)/.28)*(state.reduceMotion?.23:1);
    camera.getWorldDirection(u.lampDir.value);
    this.keeper(visual,d,state,elapsed);
    this.gallery.update(d);
    if(recoil)p.ahead-=recoil;
    this.spider.update(d,p,camera);
    this.air.update(d,h,p);
    renderer.setRenderTarget(visual.frameTarget);
    renderer.render(scene,camera);
    this.lens.expose(visual,d,state.reduceMotion);
  }
}
