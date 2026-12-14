import { Group, MathUtils, ShaderChunk } from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { ROOF_STRIKE } from './roof-combat.js';
import { installWoundFinish } from './wound-finish.js';
import { mill, relief } from './cloth-relief.js';
import { durations, handAction, gestureFor } from './body-motion.js';
import { defenceBeat } from './mourning-capture.js';

const asset = new URL('./assets/janitor/janitor-service-pair.glb', import.meta.url).href;
const { damp, smoothstep } = MathUtils;

// The player sees a hand at an apparent half-metre. Compress the entire rig
// toward the eye together to keep fingertips on the player's side of a wall.
const depthScale = .37;
const minuteArc = 2 * Math.PI / 60;

// Compress only the projected depth. Lighting and the normal map still see
// the actual distance to every lamp, including the eye-mounted flashlight.
// The headlamp is eleven centimetres below the eye. Its real housing cuts
// off the rear/near spill onto the wrist; the room still lights the skin.
const armLights = ShaderChunk.lights_fragment_begin
  .replace('getPointLightInfo( pointLight, geometryPosition, directLight );',
    '$& if (dot(pointLight.position,pointLight.position) < 0.04) directLight.color *= 0.06;')
  .replace('getSpotLightInfo( spotLight, geometryPosition, directLight );',
    '$& if (dot(spotLight.position,spotLight.position) < 0.04) directLight.color *= 0.012;');

function nearWallProjection(shader) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_begin>', armLights);
  shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
    `#include <project_vertex>
     gl_Position.z += projectionMatrix[3][2] * ${(1/depthScale - 1).toFixed(8)};`);
}

// The sleeve is cut from two gores. Follow the elbow curve in model-janitor.py
// rather than projecting a planar stitch through the folds or across the dial.
function coverall(shader) {
  nearWallProjection(shader);
  shader.vertexShader = 'varying vec3 cutPoint;\n' + shader.vertexShader.replace(
    '#include <begin_vertex>', '#include <begin_vertex>\ncutPoint=position;'
  );
  shader.fragmentShader = relief + mill + 'varying vec3 cutPoint;\n' + shader.fragmentShader
    .replace('#include <color_fragment>', `#include <color_fragment>
      float lengthwise=cutPoint.z;
      float t=clamp((lengthwise-.045)/.34,0.,1.);
      vec2 radial=cutPoint.xy-vec2(.005+.075*t*t,-.002-.070*t-.056*t*t);
      radial.y/=.78+.10*t;
      float phi=atan(radial.y,radial.x+.00001);
      float radius=.039+.026*t+.006*sin(3.14159*t);
      float wear=smoothstep(-.004,.007,length(radial)-radius);
      // The far seam has geometric thread. The near one has a recessed
      // join and two staggered runs of waxed thread at 4.6 mm pitch.
      float d=(phi-2.36-.074*sin(4.2*t))*radius;
      float warp=lengthwise+.00028*sin(19.*phi+91.*lengthwise);
      float joinLine=piping(d,.00155);
      float welt=piping(abs(d)-.0032,.0024);
      float needle=.48+.47*twill(1366.*lengthwise+1.32*sign(d));
      float wax=piping(abs(d)-.0032,.00064)*needle;
      float yarn=herringbone(vec2(46.*phi,1000.*warp));
      float nap=twill(149.*phi+1.7*sin(57.*lengthwise)+.4*yarn);
      float edge=piping(lengthwise-.052,.010);
      float rise=.000049*yarn+.000041*nap-.00091*joinLine+.00034*welt+.00041*wax;
      diffuseColor.rgb*=.73+.32*wear-.33*joinLine+.096*welt+.10*yarn+.055*nap-.37*edge;
      diffuseColor.rgb+=vec3(.014,.012,.008)*wear+.091*vec3(1.,.85,.61)*wax;`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+.05*yarn-.095*wear-.19*wax,.52,.99);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      normal=surfaceHeight(normal,-vViewPosition,rise);`);
}

export class JanitorHands {
  constructor(camera) {
    this.camera = camera;
    this.group = new Group();
    this.group.name = 'Janitor first-person hand';
    this.group.visible = false;
    this.counterHand = new Group();
    this.counterHand.name = 'Janitor free hand';
    this.counterHand.visible = false;

    this.wrench = new Group();
    this.wrench.name = 'Roof pipe wrench';
    this.wrench.visible = false;
    // The shaft crosses the palm through the closed finger loops. Both
    // remain in the same rig space throughout the strike and recoil.
    this.wrench.position.set(.0051, -.0284, -.0795);
    this.wrench.rotation.set(.08, -.20, 1.668);
    this.wrench.scale.setScalar(.89);
    this.group.add(this.wrench);
    camera.add(this.group, this.counterHand);
    this.fingers = [];
    this.counterFingers = [];
    this.handInk = [];
    this.reset();
    this.ready = new GLTFLoader().loadAsync(asset).then(({ scene }) => {
      const watchHand = scene.getObjectByName('WatchHandAssembly');
      const freeHand = scene.getObjectByName('FreeHandAssembly');
      if (!watchHand || !freeHand) throw new Error('Incomplete janitor hand pair');
      this.minute = watchHand.getObjectByName('JanitorMinute');
      for (const [assembly, rig, fingers] of [
        [watchHand, this.group, this.fingers], [freeHand, this.counterHand, this.counterFingers]
      ]) {
        // Strip Blender's side-by-side inspection offset, not the authored handedness.
        assembly.position.set(0, 0, 0);
        assembly.traverse(object => {
          if (!object.isMesh) return;
          if (object.morphTargetDictionary?.Operate != null) fingers.push(object);
          const material = object.material;
          if (!material.userData.woundFinish) {
            material.onBeforeCompile = /cotton twill/.test(material.name) ? coverall : nearWallProjection;
            if (/weathered skin|keratin/.test(material.name)) this.handInk.push(installWoundFinish(material,'hands'));
          }
          object.castShadow = false;
          object.receiveShadow = false;
        });
        rig.add(assembly);
      }
      return watchHand;
    }).catch(error => {
      console.warn('Could not load the janitor hand.', error);
      return null;
    });
  }

  loadWrench() {
    return this.wrenchReady ??= new GLTFLoader().loadAsync(new URL('./assets/env/roof-strike-wrench-service.glb', import.meta.url).href)
      .then(({ scene }) => {
        scene.traverse(part => {
          if (!part.isMesh) return;
          part.material.onBeforeCompile = nearWallProjection;
          part.material.envMapIntensity = .96;
        });
        // Poly Haven's origin lies halfway up the shaft; carry it by the handle.
        scene.position.y = .123;
        this.wrench.add(scene);
        return true;
      }).catch(error => { console.warn('Roof tool model unavailable.', error); return false; });
  }

  reset() {
    this.gesture='press';
    this.action=this.grip=this.brace=this.air=this.roll=this.shiftPose=0;
    this.transition=null;
  }

  operate(cue='lift-call',tile,level) {
    this.transition=this.action>0?this.pose():null;
    this.gesture=gestureFor(cue,tile,level);
    this.action=durations[this.gesture];
  }

  pose(){
    const age=durations[this.gesture]-this.action;
    const pose=handAction(this.gesture,age);
    if(this.transition){
      const weight=smoothstep(age,0,.14);
      for(const key in pose)pose[key]=MathUtils.lerp(this.transition[key],pose[key],weight);
      if(weight===1)this.transition=null;
    }
    return pose;
  }

  update(state, dt, walk = 0, velocity = 0, capture = null, shot = null, lifeShot = null, body = null) {
    const group = this.group;
    group.visible = state.mode === 'playing' || state.mode === 'paused';
    this.counterHand.visible = false;
    const tool = state.roofCombat;
    const armed = !!tool && group.visible && state.life === 'alive' && !state.departing;
    if (armed) this.loadWrench();
    this.wrench.visible = armed;
    const impact = state.life === 'alive' ?
      smoothstep(state.hitTime ?? 0, 0, .23) * (1 - smoothstep(state.hitTime ?? 0, .56, .78)) : 0;
    const holdStain = capture && capture.beat !== 'revival' ? smoothstep(capture.time,.25,.35)*(1-.29*(capture.drop??0)) : 0;
    const hitStain = armed && ['hit','banished'].includes(tool.feedback) ? smoothstep(tool.feedbackTime,0,.43)*.76 : 0;
    for (const ink of this.handInk) ink.value = Math.max(holdStain, hitStain, impact * .42);
    if (!group.visible) {
      this.action = 0;
      return;
    }
    const reduced = Boolean(state.reduceMotion || state.reducedMotion || state.reducedEffects);
    const time = state.time || 0;
    if(state.life!=='alive')this.action=0;
    this.action = Math.max(0, this.action - dt);
    const gesture=this.pose();
    // When the right hand carries the roof tool, work with the left. Never
    // yank the held prop through the station to imitate an empty palm.
    const reach=armed?0:gesture.reach;
    const contact=armed?0:gesture.grip;
    const phaseFlash = state.shiftFx || 0;
    this.shiftPose = damp(this.shiftPose, phaseFlash, phaseFlash > this.shiftPose ? 24 : 12, dt);
    const shift = this.shiftPose;
    const caught = state.life === 'dying' && state.deathCause === 'ghost';
    const fallen = state.life === 'dying' && !caught && !capture;
    const lifeTime = capture?.time ?? lifeShot?.time ?? state.lifeTimer ?? 0;
    const protect = caught ? smoothstep(lifeTime, 0, .14) * (1 - smoothstep(lifeTime, .50, 1.02)) : 0;
    this.air = damp(this.air, state.grounded === false && !fallen ? 1 : 0, 8, dt);
    this.grip = damp(this.grip, Math.min(1, .43 + contact*.56 + shift*.27 + impact*.29 + (state.sprint ? .26 : 0)), 16, dt);
    this.brace = damp(this.brace, Math.min(1, this.air*.65 + protect + impact*.65 + reach*(1-contact)*.18+gesture.open), 20, dt);
    const sway = reduced ? 0 : Math.min(1, velocity / 4);
    const breath = reduced ? 0 : Math.sin(time * 1.54);
    this.roll = damp(this.roll, state.night ? 1 : 0, 13, dt);
    // Screen-edge placement scales down on tall/narrow mobile viewports.
    const side = Math.min(1, this.camera.aspect / 1.4);
    const lift = reduced ? .38 : 1;
    const run=body?.running||0;
    const beat=walk*.5-.33;
    const pump=Math.sin(beat)*sway*(.19+run*.81);
    const swing=Math.cos(beat)*sway*(.34+run*.66);
    const drop = fallen ? smoothstep(lifeTime, .18, .86) * .21 : 0;
    group.position.set(
      .223*side - reach*.055 - protect*.087 - impact*.045 - swing*.022 + Math.sin(beat)*sway*.006,
      -.230 - drop + pump*.032 + (breath*.0034 + this.air*.022 + shift*.065 + reach*.106 + protect*.127 + impact*.075)*lift +
        Math.sin(walk)*sway*.007,
      -.423 - reach*.062 + protect*.058 + impact*.042 - swing*.046 + Math.cos(walk)*sway*.003
    );
    group.rotation.set(
      .38 + pump*.07 + (shift*.27 + reach*.20 + protect*.48 + impact*.22 - this.air*.09)*lift,
      .40 + (reach*.09 + protect*.16)*lift,
      -.04 - this.roll*.15 - (shift*.32 - reach*.22 - protect*.45 - impact*.19)*lift
    );
    const checkWatch = shot?.wrist ?? 0;
    const relax=(armed?0:1)*(1-Math.max(checkWatch,reach,protect,impact,shift,this.air*.81,run*.49));
    group.position.x+=side*(.044*relax-.031*(body?.side||0));
    group.position.y+=-.044*relax-.023*(body?.height||0)+1.08*(body?.compression||0)+.017*run;
    group.position.z+=.014*relax;
    group.rotation.x+=-.12*relax-.081*(body?.height||0);
    group.rotation.y+=.114*(body?.side||0);
    group.rotation.z+=-.16*relax+.113*(body?.side||0)+.046*pump;
    if(!armed){
      const rest=relax*(1-run);
      group.position.x+=(.018*rest+gesture.x*lift)*side;
      group.position.y+=gesture.y*lift-.024*rest;
      group.position.z+=gesture.z*lift;
      group.rotation.x+=gesture.pitch*lift-.071*rest;
      group.rotation.y+=gesture.yaw*lift;
      group.rotation.z+=gesture.roll*lift+.11*rest;
    }
    group.position.x -= .102 * side * checkWatch;
    group.position.y += .116 * checkWatch;
    group.position.z -= .048 * checkWatch;
    group.rotation.x -= .22 * checkWatch;
    group.rotation.y += .36 * checkWatch;
    group.rotation.z -= .54 * checkWatch;
    if (armed) {
      const t = tool.swinging ? tool.elapsed : 0;
      const wind = smoothstep(t, 0, .10) * (1 - smoothstep(t, .10, ROOF_STRIKE.windup));
      const sweep = smoothstep(t, .10, .21) * (1 - smoothstep(t, .23, .60));
      const recoil = tool.feedback === 'hit' || tool.feedback === 'banished' ?
        smoothstep(t, .17, .20) * (1 - smoothstep(t, .20, .33)) : 0;
      const weight = reduced ? .42 : 1;
      group.position.x += weight*(.04*wind - .26*sweep + .034*recoil);
      group.position.y += weight*(.072*wind + .125*sweep) - .025;
      group.position.z += weight*(.06*wind - .19*sweep + .044*recoil);
      group.rotation.x += weight*(-.49*wind + .40*sweep - .18*recoil);
      group.rotation.y += weight*(.54*wind - .71*sweep);
      group.rotation.z += -.98 + weight*(-.42*wind + .98*sweep);
    }
    for (const mesh of this.fingers) {
      const { Operate, Brace, ToolGrip } = mesh.morphTargetDictionary;
      mesh.morphTargetInfluences[Operate] = armed ? (ToolGrip == null ? .92 : 0) : this.grip * (1 - this.brace);
      mesh.morphTargetInfluences[Brace] = armed ? 0 : this.brace;
      if (ToolGrip != null) mesh.morphTargetInfluences[ToolGrip] = +armed;
    }
    if (capture || lifeShot) this.resist(capture ?? lifeShot,side,lift);
    else if(state.life==='alive'&&!state.departing&&!state.liftRide&&!state.liftArrival){
      const free=this.counterHand;
      const job=armed&&!tool.swinging?gesture.reach:0;
      const running=reduced?0:run*(1-job)*(1-this.air);
      const leap=reduced?0:this.air*(1-job);
      const plant=reduced?0:Math.max(0,-(body?.compression||0)*12)*(1-job);
      const weight=Math.max(running,leap,job,plant);
      if(weight>.01){
        // The leading wrist follows the opposite heel strike by 30 ms.
        const phase=beat-.29;
        const forward=.5-.5*Math.cos(phase);
        const high=.5-.5*Math.sin(phase);
        const power=running*(armed?.55:1);
        free.visible=true;
        free.position.set(
          (-.301+.053*power*forward+.061*leap+.106*job-.023*(body?.side||0))*side,
          -.492+power*(.127+.127*high)+.235*leap+.33*job+.09*plant,
          -.399-power*(.044+.067*forward)-.069*leap-.124*job);
        free.rotation.set(
          .29+power*(.25+.15*high)+.19*leap+.30*job,
          -.42+.16*power*forward-.108*leap-.12*job,
          .083-.18*power*high-.26*leap-.12*job);
        if(job>0){
          free.position.x-=gesture.x*lift*side;free.position.y+=gesture.y*lift;
          free.position.z+=gesture.z*lift;
          free.rotation.x+=gesture.pitch*lift;
          free.rotation.y-=gesture.yaw*lift;free.rotation.z-=gesture.roll*lift;
          group.position.y-=.071*job;group.rotation.z+=.18*job;
        }
        for(const mesh of this.counterFingers){
          const {Operate,Brace}=mesh.morphTargetDictionary;
          const open=Math.min(1,leap*.78+plant*.53+(job?gesture.open:0));
          mesh.morphTargetInfluences[Operate]=Math.min(1,.27+power*(.44+.13*high)+(job?gesture.grip*.71:0))*(1-open);
          mesh.morphTargetInfluences[Brace]=open;
        }
      }
    }
    if (this.minute) this.minute.rotation.y = -this.roll*minuteArc;
  }

  resist(capture, side, lift) {
    const {lerp}=MathUtils;
    for(let i=0;i<2;i++){
      const free=i===1, sign=free?-1:1;
      const hand=free?this.counterHand:this.group;
      const fingers=free?this.counterFingers:this.fingers;
      const {weight,force,wrench,slip,recoil,fold,fan,jitter}=defenceBeat(capture,free);
      const push=force*lift;
      const peel=wrench*lift;
      const slipSide=slip*lift;
      const tremor=lift===1?jitter:0;
      const turn=(capture.side??0)*peel;
      if(free){
        hand.visible=weight>.008;
        hand.position.set(-.254*side,-.493,-.396);
        hand.rotation.set(.31,-.45,.07);
      }
      const {position:p,rotation:r}=hand;
      const x=sign*side*((free?.265:.245)-(free?.137:.111)*push+.049*slipSide)-.036*turn;
      const y=(free?-.403:-.294)+(free?.302:.245)*push-.117*slipSide-.057*peel+.032*recoil*lift;
      const z=-.403-(free?.181:.15)*push+.081*peel+.062*slipSide;
      p.set(lerp(p.x,x+tremor,weight),lerp(p.y,y-tremor,weight),lerp(p.z,z,weight));
      const pitch=.39+.716*push-.264*slipSide-(free?.281:.028)*peel;
      const yaw=sign*(.4-.83*push+.283*peel)+.139*turn;
      const roll=sign*(-.053+.41*push-(free?.87:.303)*peel+.249*slipSide);
      r.set(lerp(r.x,pitch,weight),lerp(r.y,yaw,weight),lerp(r.z,roll+5*tremor,weight));
      for(const mesh of fingers){
        const {Operate,Brace}=mesh.morphTargetDictionary;
        const weights=mesh.morphTargetInfluences;
        weights[Operate]=lerp(free?0:weights[Operate],fold,weight);
        weights[Brace]=lerp(free?0:weights[Brace],fan,weight);
      }
    }
  }
}
