import { Euler, Group, MathUtils, Quaternion, Skeleton, Sphere, Vector3 } from 'three';
import { loadCreatureModel } from './creature-load.js';
import { applyPreparedCreatureTextures, prepareNurseTextures, setNurseFilter } from './creature-textures.js';
import { fingerJoints, groundFoot, stepFoot } from './creature-rig.js';
import { faceDetails, installWoundFinish, woundKind } from './wound-finish.js';
import { clerkPerformance, crawlCycles, uniformDye } from './clerk-performance.js';
import { bindClerkContacts, placeClerkContacts } from './clerk-grip.js';
import { strideAngle } from './stride.js';
import { fitNurseLocks } from './nurse-groom.js';
import { tailorNurse } from './nurse-yoke.js';
import { ARCHIVE_CEILING, PELVIS, climbPivot, fallPivot } from './clerk-surfaces.js';
import { installCrimsonSecondaryMotion, updateCrimsonSecondaryMotion } from './secondary-motion.js';

const shared = new WeakSet();
const bounds = new Sphere(new Vector3(0, .9, 0), 1.55);
let template = null;
// Both encounters share one detailed nurse asset and immutable geometry/maps.
// Behaviour and per-actor materials remain independent; one fetch cannot leave
// a second, unrelated red-dress model as the active fallback.
const nurseAsset = { file: 'archive-nurse-rounds', status: 'idle', request: null, attempts: 0, error: null, waitingActors: new Set() };

export function preloadMourningFigure() {
  const asset = nurseAsset;
  if (asset.status === 'ready') return Promise.resolve(true);
  // Background material preparation asks once per actor. A failed request must
  // stay failed until the player explicitly retries, rather than multiply the
  // network retry budget by the number of actors or render warmups.
  if (asset.status === 'error') return Promise.resolve(false);
  if (asset.request) return asset.request;
  asset.status = 'loading';
  asset.error = null;
  asset.attempts = 0;
  asset.request = (async () => {
    for (let attempt = 0; attempt < 2; attempt++) {
      asset.attempts++;
      try {
        const { scene } = await loadCreatureModel(asset.file, { retry: attempt > 0 });
        fitNurseLocks(scene);
        tailorNurse(scene);
        let meshes = 0;
        scene.traverse(object => { if (object.isMesh) { shared.add(object.geometry); meshes++; } });
        if (!meshes) throw new Error('Creature model contains no meshes: ' + asset.file);
        template = scene;
        asset.status = 'ready';
        asset.error = null;
        for (const reference of asset.waitingActors) {
          const actor = reference.deref();
          if (!actor) continue;
          try {
            attachMourningFigure(actor);
            actor.assetError = null;
            actor.ready = Promise.resolve(Boolean(actor.pose));
          } catch (error) {
            actor.assetError = error;
            console.warn('The mourning figure could not be assembled.', error);
          }
        }
        asset.waitingActors.clear();
        return true;
      } catch (error) {
        asset.error = error;
      }
    }
    asset.status = 'error';
    console.warn('The mourning figure could not load: ' + asset.file, asset.error);
    return false;
  })().finally(() => { asset.request = null; });
  return asset.request;
}

export const isSharedMourningGeometry = geometry => shared.has(geometry);
export const isMourningFigureReady = () => Boolean(template);

export function mourningFigureLoadState() {
  const { status, attempts, error } = nurseAsset;
  return { status, attempts, error: error?.message ?? null };
}

export function retryMourningFigure() {
  if (nurseAsset.status === 'error') nurseAsset.status = 'idle';
  return preloadMourningFigure();
}

export function prepareMourningTextures(renderer, express) {
  if (template) prepareNurseTextures(renderer, template, express);
}

const rest = object => ({ object, rest: object.quaternion.clone() });

function attachOfficePose(actor, figure, joints) {
  actor.head = joints.get('head');
  const joint = name => rest(joints.get(name));
  const fingers = side => fingerJoints(joints, side).map(({ bone, axis, depth }) => ({
    ...rest(bone), axis: axis.applyQuaternion(bone.getWorldQuaternion(new Quaternion()).invert()), depth
  }));
  actor.pose = {
    figure, wounds: actor.pose?.wounds ?? [], hips: joint('root'), neck: joint('neck02'),
    ribs: joint('spine02'), head: rest(actor.head), jaw: joint('jaw'),
    arms: ['R', 'L'].map((side, index) => ({
      side: index ? 1 : -1,
      shoulder: joint('upperarm01.' + side), elbow: joint('lowerarm01.' + side),
      wrist: joint('wrist.' + side), fingers: fingers(side)
    })),
    legs: ['R', 'L'].map(side => {
      const ankle = joint('foot.' + side);
      return { hip: joint('upperleg01.' + side), knee: joint('lowerleg01.' + side), ankle,
        standY: ankle.object.getWorldPosition(new Vector3()).y };
    }),
    mouth: ['R', 'L'].map(side => joint('oris03.' + side))
  };
}


const dropAxis = new Vector3();
const hangDir = new Vector3();
const dropQuat = new Quaternion();
function relaxCrimsonTPose(pose) {
  // Official bind is a T-pose. Horror poses were authored as offsets from a lowered
  // Mixamo-like rest, so bake a hang into the stored rest or the arms stay raised.
  pose.figure.updateMatrixWorld(true);
  for (const arm of pose.arms) {
    const shoulder = arm.shoulder?.object, elbow = arm.elbow?.object;
    if (!shoulder || !elbow) continue;
    shoulder.getWorldPosition(climbAt);
    elbow.getWorldPosition(footPoint);
    dropAxis.subVectors(footPoint, climbAt);
    if (dropAxis.lengthSq() < .0001) continue;
    dropAxis.normalize();
    hangDir.set(arm.side * .14, -1, .06).normalize();
    dropQuat.setFromUnitVectors(dropAxis, hangDir);
    shoulder.getWorldQuaternion(qWorld);
    dropQuat.multiply(qWorld);
    shoulder.parent.getWorldQuaternion(qParent).invert();
    shoulder.quaternion.copy(dropQuat.premultiply(qParent));
    arm.shoulder.rest.copy(shoulder.quaternion);
  }
  // Soften locked elbows so later procedural bends start from a living rest.
  for (const arm of pose.arms) {
    if (!arm.elbow?.object) continue;
    poseBone(arm.elbow, .28, 0, 0);
    arm.elbow.rest.copy(arm.elbow.object.quaternion);
  }
  pose.figure.updateMatrixWorld(true);
}

function attachNurseCrimsonPose(actor, figure, joints) {
  const pose = actor.pose;
  pose.hips = rest(joints.get('root'));
  pose.neck = rest(joints.get('neck02'));
  pose.clavicles = [rest(joints.get('clavicle.R')), rest(joints.get('clavicle.L'))];
  // Calibrate the actual MakeHuman nurse rest, never the removed red-dress
  // model's Mixamo bone axes. Store body-space bases after the arms settle.
  relaxCrimsonTPose(pose);
  figure.updateWorldMatrix(true, true);
  const bodyInverse = actor.body.group.getWorldQuaternion(new Quaternion()).invert();
  const main = [pose.hips, pose.ribs, pose.neck, pose.head, pose.jaw, ...pose.clavicles,
    ...pose.arms.flatMap(a => [a.shoulder,a.elbow,a.wrist]),
    ...pose.legs.flatMap(l => [l.hip,l.knee,l.ankle])];
  for (const joint of main) {
    if (!joint?.object) continue;
    joint.frame = bodyInverse.clone().multiply(joint.object.getWorldQuaternion(new Quaternion()));
    joint.inverseFrame = joint.frame.clone().invert();
  }
  figure.userData.plantY = figure.position.y;
}

export function setActorDetail(actor, distance = 0, contact = false) {
  if (!actor.lodParts?.length) return;
  const next = contact || distance < 8 ? 0 : distance > 10 ? 1 : actor.detailLevel;
  if (next === actor.detailLevel) return;
  actor.detailLevel = next;
  for (const mesh of actor.lodParts) mesh.visible = (mesh.userData.nurseLod ?? mesh.userData.workerLod) === next;
}

export { setActorDetail as setMourningDetail };

export function attachMourningFigure(actor) {
  // Both wards use the same uploaded skin and linen. Resolve them before the
  // lift inspects the model, even when the clerk is frozen on the ceiling.
  if (actor.pose) return applyPreparedCreatureTextures(actor);
  if (!template) return;
  const figure = template.clone();
  const crisp = Math.min(8, actor.renderer?.capabilities.getMaxAnisotropy() || 1);
  const joints = new Map();
  const skins = new Map();
  const wounds = [];
  const boneLabel = object => object.userData.name ?? object.name;
  figure.traverse(object => {
    if (object.isBone) joints.set(boneLabel(object), object);
  });
  figure.traverse(object => {
    if (!object.isMesh) return;
    object.material = object.material.clone();
    const dye = uniformDye(object.material.name, actor.crimson);
    if (dye) object.material.color.set(dye);
    if ('emissiveIntensity' in object.material) object.material.emissiveIntensity = 0;
    setNurseFilter(object.material, crisp);
    const wet = installWoundFinish(object.material,woundKind(object.material.name,true),-1);
    if (wet) wounds.push(wet);
    object.castShadow = true;
    object.receiveShadow = true;
    if (object.isSkinnedMesh) {
      const original = object.skeleton;
      object.boundingSphere = bounds;
      // Keep the animated contact poses and bounded shader cloth visible;
      // the historical centimetre-rig workaround is no longer the asset scale.
      if (actor.crimson) object.frustumCulled = false;
      if (!skins.has(original)) {
        skins.set(original, new Skeleton(original.bones.map(bone => joints.get(boneLabel(bone))), original.boneInverses));
      }
      object.skeleton = skins.get(original);
    }
  });
  actor.nurse = true;
  actor.pose = { wounds };
  attachOfficePose(actor, figure, joints);
  actor.feet = actor.pose.legs.map(({ hip, knee, ankle }, i) =>
    groundFoot(hip.object, knee.object, ankle.object, (i ? 1 : -1) * .153, SOLE_HEIGHT));
  actor.pose.wounds = wounds;
  if (actor.crimson) attachNurseCrimsonPose(actor, figure, joints);
  bindClerkContacts(actor.pose);
  actor.lodParts = [];
  figure.traverse(mesh => {
    if (!mesh.isMesh || mesh.userData.nurseLod == null) return;
    actor.lodParts.push(mesh);
    mesh.visible = mesh.userData.nurseLod === 0;
  });
  actor.detailLevel = 0;
  actor.body.group.add(figure);
  applyPreparedCreatureTextures(actor);
  installCrimsonSecondaryMotion(actor);
  actor.group.userData.authoredCreature = true;
}

export function createMourningFigure(group, seed, theme, renderer, crimson = false) {
  const body = { group: new Group() };
  group.add(body.group);
  const actor = { body, group, seed, theme, renderer, crimson, kind: 'mourning', movementTime: 0,
    performance: {role:'grief',age:0} };
  if (template) {
    attachMourningFigure(actor);
    actor.ready = Promise.resolve(Boolean(actor.pose));
  } else {
    // Attach on completion even while paused, invisible or between render frames.
    // Previously an empty actor could stay empty until its first active pose.
    const waiting = nurseAsset.waitingActors;
    for (const reference of waiting) if (!reference.deref()) waiting.delete(reference);
    waiting.add(new WeakRef(actor));
    actor.ready = preloadMourningFigure().then(ready => {
      if (ready) attachMourningFigure(actor);
      return Boolean(actor.pose);
    }).catch(error => {
      actor.assetError = error;
      console.warn('The mourning figure could not be assembled.', error);
      return false;
    });
  }
  return actor;
}

const offset = new Euler();
const boneOffset = new Quaternion();
const footPoint = new Vector3();
function poseBone(joint, pitch, yaw, roll) {
  if (!joint?.object) return;
  boneOffset.setFromEuler(offset.set(pitch, yaw, roll));
  if (joint.frame) boneOffset.premultiply(joint.inverseFrame).multiply(joint.frame);
  joint.object.quaternion.copy(joint.rest).multiply(boneOffset);
}

function smoothNursePose(actor, dt, reduced, contact) {
  const pose = actor.pose;
  const memory = actor.nurseFollow ??= {
    joints: [pose.ribs,pose.head,pose.jaw,...pose.mouth,
      ...pose.arms.flatMap(a=>[a.shoulder,a.elbow,a.wrist,...a.fingers]),
      ...pose.legs.flatMap(l=>[l.hip,l.knee,l.ankle])].filter(j=>j?.object).map(j=>({
        node:j.object,previous:j.object.quaternion.clone(),target:new Quaternion(),
        rate:pose.arms.some(a=>a.wrist===j)?7.4:j===pose.head?6.8:pose.legs.some(l=>l.hip===j||l.knee===j||l.ankle===j)?13:10,
      })), y:pose.figure.position.y,
  };
  const step=Math.max(0,Math.min(.1,dt));
  for(const joint of memory.joints){
    joint.target.copy(joint.node.quaternion);
    joint.previous.slerp(joint.target,1-Math.exp(-step*(contact?22:reduced?16:joint.rate)));
    joint.node.quaternion.copy(joint.previous);
  }
  memory.y+=(pose.figure.position.y-memory.y)*(1-Math.exp(-step*14));
  pose.figure.position.y=memory.y;
}

function nurseFingerPose(actor, grip, time, dt, surface) {
  if (!actor.nurse) return;
  for(const [side,arm] of actor.pose.arms.entries()) for(const [index,finger] of arm.fingers.entries()) {
    const digit=Math.floor(index/3), joint=index%3;
    const plant=surface ? .22+.18*Math.max(0,Math.cos((actor.crimsonMotion?.climbPhase??0)*Math.PI*2+side*Math.PI)) : 0;
    const goal=.12+.66*grip+plant+.025*Math.sin(time*3.4+digit*.69+side)*(.5+joint*.2);
    finger.smoothedCurl ??= goal;
    finger.smoothedCurl += (goal-finger.smoothedCurl)*(1-Math.exp(-Math.max(0,dt)*12));
    finger.object.quaternion.setFromAxisAngle(finger.axis,finger.depth*finger.smoothedCurl).premultiply(finger.rest);
  }
}

function nurseFootPlant(actor, gait, speed, dt, contact, support = 1) {
  const phase = gait / (2 * Math.PI) + (actor.crimson ? 0 : .32);
  actor.group.updateWorldMatrix(true, false);
  for (const [i, foot] of actor.feet.entries()) {
    stepFoot(foot, actor.group, phase + i * .5, contact ? 0 : speed, dt, 0, support);
  }
}

function fineFlinch(actor,pose,flinch,time,reduced) {
  if(!flinch||reduced)return;
  const t=(time-flinch.at)/.255;
  if(t<0||t>=1)return;
  const bump=Math.sin(t*Math.PI)**2 * (t<.23 ? t/.23 : 1);
  const move=(joint,pitch,yaw,roll)=>{
    if(!joint?.object)return;
    if(!actor.flinchBase)actor.flinchBase=new Map();
    actor.flinchBase.set(joint.object,joint.object.quaternion.clone());
    joint.object.quaternion.multiply(new Quaternion().setFromEuler(offset.set(pitch,yaw,roll)));
  };
  if(flinch.kind===0){move(pose.jaw,.10*bump,0,.019*bump*flinch.side);}
  else if(flinch.kind===1){
    const hand=pose.arms.find(arm=>arm.side===flinch.side);
    if(!hand)return;
    move(hand.wrist,-.08*bump,.038*bump,0);
    for(const [i,joint] of hand.fingers.entries())if(i%3!==0)move(joint,.12*bump*(.53+i*.049),0,0);
  } else move(pose.head,0,.042*bump*flinch.side,.069*bump*flinch.side);
}

const crawlRest=new Quaternion();
const qWorld=new Quaternion(), qParent=new Quaternion();
function surfacePose(actor,pose,surface,weight,reduced){
  const blend=(joint,pitch,yaw,roll)=>{
    if(!joint?.object)return;
    if(weight<.999)crawlRest.copy(joint.object.quaternion);
    poseBone(joint,pitch,yaw,roll);
    if(weight<.999)joint.object.quaternion.slerp(crawlRest,1-weight);
  };
  const crawl=actor.movementTime*1.10;
  const ceiling=surface==='ceiling'||surface==='corner';
  const landing=surface==='drop';
  const amplitude=reduced ? .20 : .74;
  const hang=ceiling ? .18*Math.cos(crawl*.50) : 0;
  blend(pose.ribs,(ceiling ? .72 : landing ? .40 : .44)+hang,0,.045*Math.cos(crawl));
  blend(pose.head,ceiling ? -.77-hang : -.4,.105*Math.sin(crawl*.48),.028*Math.cos(crawl));
  for(const [i,{shoulder,elbow,wrist,fingers}] of pose.arms.entries()){
    const side=i?1:-1,stroke=side*Math.sin(crawl);
    blend(shoulder, -1.84 + stroke*amplitude,side*(ceiling ? .39 : .22),-side*(.41+.13*stroke));
    blend(elbow,-.71+stroke*.28,0,side*.21);
    blend(wrist,.30+stroke*.23,.17*side,-side*.12*stroke);
    for(const [j,{object,axis,depth,rest}] of fingers.entries()){
      if(weight<.999)crawlRest.copy(object.quaternion);
      const planted=Math.max(0,Math.sin(crawl+i*Math.PI-j*.16));
      object.quaternion.setFromAxisAngle(axis,depth*(.16+.55*planted)).premultiply(rest);
      if(weight<.999)object.quaternion.slerp(crawlRest,1-weight);
    }
  }
  for(const [i,{hip,knee,ankle}] of pose.legs.entries()){
    const stroke=(i?-1:1)*Math.sin(crawl);
    blend(hip,-(ceiling ? .91 : .62)+stroke*amplitude,0,(i?1:-1)*.32);
    blend(knee,.97+Math.max(0,stroke)*.52,0,0);
    blend(ankle,.15-.32*stroke,0,0);
  }

}


const climbOut = new Vector3();
const climbAt = new Vector3();

function plantedY(figure) {
  return figure.userData.plantY ?? (figure.userData.plantY = figure.position.y);
}

function alignCrimsonClimb(actor, surface, weight) {
  const amount = weight ?? (surface ? 1 : 0);
  // +π/2 pitches the authored +Y (head) onto group +Z (up the wall / along the ceiling)
  // and the chest onto -Y (into the surface). −π/2 buried her head in the floor.
  actor.body.group.rotation.set(Math.PI / 2 * amount, 0, 0);
  if (surface === 'drop') {
    const { group, body } = actor;
    const pitch = body.group.rotation.x;
    const rise = fallPivot(group.position.y) / group.scale.y;
    climbAt.set(0, rise, 0).applyQuaternion(qParent.copy(group.quaternion).invert());
    body.group.position.set(0, -PELVIS * Math.cos(pitch), -PELVIS * Math.sin(pitch)).add(climbAt);
    return;
  }
  // Sink into a low stance as the body flattens on the wall.
  // Negative local Y pulls the torso back toward the plane; clearance then
  // holds the legal pad. A +22 cm standoff left the arms too short to plant.
  const standoff = .02 - .10 * amount;
  actor.body.group.position.set(0, standoff * amount, (.02 - climbPivot(actor.group.position.y)) * amount);
}

// Core body clearance is independent of hair helper bones. Those bind-pose
// endpoints extend far outside the actual head and used to lift the entire
// crawler beyond arm reach. Hair and hem contact is resolved on their vertices.
const HAIR_PAD = .23;
const TORSO_PAD = .234;
const LIMB_PAD = .082;
// 81.39 mm ankle pivot plus the 10.23 mm sole below the bind plane.
const SOLE_HEIGHT = .0918;
const floorPlane = { normal: [0, 1, 0], offset: 0 };
const ceilingPlane = { normal: [0, -1, 0], offset: -ARCHIVE_CEILING };

function clearCrimsonSurface(actor, contact, planted) {
  if (!contact || !actor.pose) return;
  actor.body.group.updateWorldMatrix(true, true);
  const n = climbOut.fromArray(contact.normal);
  const plane = contact.offset;
  let worst = Infinity;
  const consider = (joint, pad) => {
    const obj = joint?.object ?? joint;
    if (!obj?.getWorldPosition) return;
    climbAt.setFromMatrixPosition(obj.matrixWorld);
    const depth = climbAt.dot(n) - plane - pad;
    if (depth < worst) worst = depth;
  };
  const pose = actor.pose;
  consider(pose.head, HAIR_PAD);
  consider(pose.neck, HAIR_PAD * .7);
  consider(pose.ribs, TORSO_PAD);
  consider(pose.hips, TORSO_PAD);
  const considerTree = (joint, pad) => {
    consider(joint, pad);
    const obj = joint?.object ?? joint;
    if (!obj?.children) return;
    for (const child of obj.children) considerTree(child, pad);
  };
  for (const arm of pose.arms) {
    consider(arm.shoulder, .126);
    if (planted) {
      consider(arm.elbow, LIMB_PAD);
      considerTree(arm.wrist, .021);
    }
  }
  for (const leg of pose.legs) {
    consider(leg.hip, TORSO_PAD);
    if (planted) {
      consider(leg.knee, LIMB_PAD);
      consider(leg.ankle, .086);
      considerTree(leg.ankle, .026);
    }
  }
  if (!Number.isFinite(worst)) return;
  const push = .009 - worst;
  if (push > .001) {
    actor.group.getWorldQuaternion(qParent).invert();
    climbOut.applyQuaternion(qParent);
    actor.body.group.position.addScaledVector(climbOut, push / actor.group.scale.y);
  }
}

function keepCrimsonOffSolids(actor, surface, contact, planted = false) {
  // Establish the torso clearance before reaching. A swinging foot from
  // the previous pose must not push the whole figure beyond arm's reach.
  if (contact) clearCrimsonSurface(actor, contact.wall ?? contact, planted);
  if (planted && surface === 'wall' && actor.group.position.y < .28) {
    clearCrimsonSurface(actor, floorPlane, true);
  }
  if (surface === 'wall' || surface === 'corner' || surface === 'drop' || (surface === 'ceiling' && !contact)) {
    clearCrimsonSurface(actor, ceilingPlane, planted);
  }
}

function plantCrimsonOnFloor(actor) {
  const pose = actor.pose;
  if (!pose?.legs?.length) return;
  actor.group.updateMatrixWorld(true);
  let lowest = Infinity;
  for (const leg of pose.legs) {
    const bone = leg.ankle?.object;
    if (!bone) continue;
    bone.getWorldPosition(climbAt);
    if (climbAt.y < lowest) lowest = climbAt.y;
  }
  if (!Number.isFinite(lowest)) return;
  const scale = actor.group.scale.y;
  const lift = actor.group.position.y - lowest + SOLE_HEIGHT * scale;
  if (lift > .001) pose.figure.position.y += lift / scale;
}

function crimsonFlinch(actor, pose, flinch, time, reduced) {
  if (!flinch || reduced) return;
  const t=(time-flinch.at)/.22;
  if (t<0 || t>=1) return;
  const bump=Math.sin(t*Math.PI)**2 * (t<.18 ? t/.18 : 1);
  const move=(joint,pitch,yaw,roll)=>{
    if (!joint?.object) return;
    if (!actor.flinchBase) actor.flinchBase=new Map();
    actor.flinchBase.set(joint.object, joint.object.quaternion.clone());
    joint.object.quaternion.multiply(new Quaternion().setFromEuler(offset.set(pitch,yaw,roll)));
  };
  if (flinch.kind===0) {
    move(pose.head, .28*bump, .19*bump*flinch.side, .16*bump*flinch.side);
    move(pose.neck, .14*bump, .11*bump*flinch.side, 0);
    move(pose.ribs, .10*bump, 0, .09*bump*flinch.side);
  } else if (flinch.kind===1) {
    const hand=pose.arms.find(arm=>arm.side===flinch.side);
    move(hand?.shoulder, -.34*bump, .12*bump*flinch.side, -.18*bump*flinch.side);
    move(hand?.elbow, .31*bump, 0, .16*bump*flinch.side);
    move(hand?.wrist, -.16*bump, .10*bump, 0);
    move(pose.head, .08*bump, .07*bump*flinch.side, 0);
  } else {
    move(pose.head, -.16*bump, .36*bump*flinch.side, .24*bump);
    move(pose.ribs, -.11*bump, .14*bump*flinch.side, .18*bump*flinch.side);
  }
}

const crimsonAims = new Map();
function aim(joint, pitch, yaw, roll) {
  if (!joint) return;
  crimsonAims.set(joint, { pitch, yaw, roll });
}
function takeCrimsonAims() {
  const map = new Map(crimsonAims);
  crimsonAims.clear();
  return map;
}
function crimsonDamp(dt, rate) {
  return 1 - Math.exp(-rate * Math.max(0, dt));
}
function lerpEuler(a, b, w) {
  return {
    pitch: a.pitch + (b.pitch - a.pitch) * w,
    yaw: a.yaw + (b.yaw - a.yaw) * w,
    roll: a.roll + (b.roll - a.roll) * w
  };
}
function ensureCrimsonMotion(actor) {
  return actor.crimsonMotion ??= {
    inited: false,
    cur: new Map(),
    mode: null,
    prevMode: null,
    blend: 1,
    blendAge: 0,
    blendDur: .32,
    prevTargets: new Map(),
    bodyPitch: 0,
    figureY: 0,
    gait: 0,
    climbPhase: 0,
    supported: false,
    steps: [{}, {}]
  };
}
function crimsonFollowRate(pose, joint, reduced) {
  if (reduced) return 16;
  if (joint === pose.jaw) return 14;
  if (joint === pose.head) return 6.2;
  if (joint === pose.neck) return 7.4;
  if (joint === pose.ribs) return 8.5;
  if (joint === pose.hips) return 9.5;
  for (const arm of pose.arms) {
    if (joint === arm.wrist) return 5.6;
    if (joint === arm.elbow) return 7.8;
    if (joint === arm.shoulder) return 8.8;
  }
  for (const leg of pose.legs) {
    if (joint === leg.ankle) return 8.2;
    if (joint === leg.knee) return 9.2;
    if (joint === leg.hip) return 10;
  }
  return 8.5;
}
function applyCrimsonTargets(actor, pose, targets, dt, reduced, snap) {
  const motion = ensureCrimsonMotion(actor);
  if (snap || !motion.inited) {
    motion.cur = new Map(targets);
    motion.inited = true;
  } else {
    for (const [joint, goal] of targets) {
      const rate = crimsonFollowRate(pose, joint, reduced);
      const w = crimsonDamp(dt, rate);
      const prev = motion.cur.get(joint) ?? { pitch: 0, yaw: 0, roll: 0 };
      motion.cur.set(joint, lerpEuler(prev, goal, w));
    }
  }
  for (const [joint, euler] of motion.cur) {
    if (!targets.has(joint)) continue;
    poseBone(joint, euler.pitch, euler.yaw, euler.roll);
  }
}

function pulse01(p, a, b) {
  if (p <= a || p >= b) return 0;
  return Math.sin((p - a) / (b - a) * Math.PI);
}
function hold01(p, a, b) {
  if (p <= a) return 0;
  if (p >= b) return 1;
  const u = (p - a) / (b - a);
  return u * u * (3 - 2 * u);
}
function spiderLimb(step, phase) {
  const duty = .58;
  const p = ((phase % 1) + 1) % 1;
  step.stance = p < duty;
  const u = step.stance ? p / duty : (p - duty) / (1 - duty);
  step.plant = step.stance ? 1 - hold01(u, .7, 1) * .3 : 0;
  step.swing = step.stance ? 0 : u;
  step.lift = step.stance ? 0 : Math.sin(u * Math.PI);
  step.stroke = step.stance ? u : 1 - u * u * (3 - 2 * u);
}

function poseCrimsonWatch(pose, time, seed, reduced, aware = 0) {
  const t = time + seed * .17;
  const sway = Math.sin(t * .47);
  const sway2 = Math.sin(t * .33 + 1.15);
  const breath = reduced ? 0 : Math.sin(t * 1.35) * .04;
  const search = reduced ? 0 : Math.sin(t * .27) * .26 + Math.sin(t * .49 + seed) * .14;
  const glance = reduced ? 0 : Math.sin(t * .19 + seed * .7) * .1;
  const shiver = reduced ? 0 : Math.max(0, Math.sin(t * .78 + seed) * .5 + .08) * Math.sin(t * 5.6) * .03;
  const tense = aware * .24;
  aim(pose.hips, .05 + breath * .4 + sway * .04, sway * .06 + glance * .04, sway2 * .045);
  aim(pose.ribs, .12 + breath + tense * .45, -search * .2 + sway * .04, .06 * sway2 + shiver);
  aim(pose.neck, .12 + breath * .7 + tense * .3, search * .55 + glance, -.08 * sway + shiver);
  aim(pose.head, .08 - tense * .18 + shiver * 1.1, search * .95 + glance * .6, .14 * sway2 + shiver);
  aim(pose.clavicles[0], .06 + breath * .5 + sway * .03, -.12, .09);
  aim(pose.clavicles[1], -.06 + breath * .5 - sway * .03, .13, -.1);
  const arms = pose.arms;
  // Hanging arms, opposite to the hip sway, a little more forward when she is aware.
  aim(arms[0].shoulder, -.16 - tense * .18 + sway * .12, -.14 + sway2 * .07, -.13 - tense * .06);
  aim(arms[0].elbow, .46 + sway * .1 + breath * .08, .08, .15);
  aim(arms[0].wrist, .12 + shiver, -.18 + sway * .06, .1);
  aim(arms[1].shoulder, -.23 - tense * .22 - sway * .12, .16 - sway2 * .06, .15 + tense * .08);
  aim(arms[1].elbow, .4 - sway * .08 + breath * .08, -.1, -.17);
  aim(arms[1].wrist, -.06 + shiver, .14, -.12);
  aim(pose.legs[0].hip, .08 + sway * .06, .04, .08);
  aim(pose.legs[0].knee, .22 + Math.max(0, -sway) * .12, 0, 0);
  aim(pose.legs[0].ankle, -.07 - Math.max(0, sway) * .04, 0, .04);
  aim(pose.legs[1].hip, -.06 - sway * .06, -.03, -.11);
  aim(pose.legs[1].knee, .3 + Math.max(0, sway) * .12, 0, 0);
  aim(pose.legs[1].ankle, .08 + Math.max(0, -sway) * .03, 0, -.03);
}

function poseCrimsonRush(pose, time, seed, gait, reduced) {
  const trim = reduced ? .38 : 1;
  // Continuous lurching gait: contralateral arms, a softer weak side, no impulse snaps.
  const rightStep = Math.sin(gait);
  const leftStep = Math.sin(gait + Math.PI);
  const rock = Math.sin(gait * .5 + seed * .4);
  const heave = .5 + .5 * Math.sin(gait * .5 + .35);
  const hitch = reduced ? 0 : Math.sin(time * 1.7 + seed) * .035;
  aim(pose.hips, (.1 + heave * .16) * trim, rightStep * .16, rock * .08);
  aim(pose.ribs, (.18 + heave * .22) * trim + hitch, rightStep * .14, rock * .11 * trim);
  aim(pose.neck, (-.14 - heave * .18) * trim, rightStep * .18, hitch);
  aim(pose.head, (-.3 - heave * .16) * trim, rightStep * .12, rock * .13 * trim);
  aim(pose.clavicles[0], .1 + heave * .1 - rightStep * .05, -.12, .12);
  aim(pose.clavicles[1], .1 + heave * .1 + rightStep * .05, .12, -.12);
  for (const [i, arm] of pose.arms.entries()) {
    const step = i ? leftStep : rightStep; // opposite the same-side leg (contralateral)
    const lead = i ? .85 : 1;
    aim(arm.shoulder, (-.39 - heave * .22 - lead * step * .68) * trim,
      arm.side * (.1 + heave * .06), arm.side * (.12 + heave * .08));
    aim(arm.elbow, (-.34 - Math.max(0, step) * .46 - heave * .08) * trim, -arm.side * .1, -arm.side * .09);
    aim(arm.wrist, .12 * heave - step * .08, -arm.side * .14, arm.side * .1);
  }
  for (const [i, leg] of pose.legs.entries()) {
    const step = i ? leftStep : rightStep;
    const weak = i ? .78 : 1; // one slightly heavier, dragging step — continuous, not a click
    const swing = Math.max(0, step);
    const stance = Math.max(0, -step);
    aim(leg.hip, (step * .72 * weak - stance * .12) * trim, 0, (i ? -1 : 1) * .046);
    aim(leg.knee, (swing * .9 * weak + stance * .22 + heave * .08) * trim, 0, 0);
    aim(leg.ankle, (-step * .2 - stance * .12) * trim, 0, 0);
  }
}

function poseCrimsonCapture(pose, capture, attack, time, seed, reduced) {
  const grip = capture?.grip ?? attack ?? 0;
  const cover = capture?.cover ?? 0;
  const resistance = capture?.resistance ?? 0;
  const drop = capture?.drop ?? 0;
  const side = capture?.side ?? 1;
  const wrestle = reduced ? 0 : Math.sin(time * 7.4 + seed) * .08 * resistance;
  const wrestle2 = reduced ? 0 : Math.sin(time * 5.1 + .7) * .06 * resistance;
  aim(pose.hips, -.18 - cover * .12 + drop * .22 + wrestle2, side * .08 * grip, wrestle * .45);
  aim(pose.ribs, .32 * grip + .2 * cover - .2 * drop + wrestle, side * (.12 * grip - .09 * resistance), .1 * side * cover);
  aim(pose.neck, -.15 * grip + .16 * drop, -side * .2 * cover + wrestle2, .14 * side * grip);
  aim(pose.head, -.12 * grip - .054 * cover + .22 * drop + wrestle, -side * .16 * cover, .2 * side * grip);
  aim(pose.clavicles[0], .12 + grip * .16, -.12, .1);
  aim(pose.clavicles[1], .12 + grip * .16, .12, -.1);
  for (const arm of pose.arms) {
    const lead = arm.side === side ? 1 : .7;
    // Reach forward and in toward the player, not out to the sides.
    aim(arm.shoulder, -1.16 * attack - .36 * lead * grip - .22 * cover + .38 * drop, arm.side * (.1 - .18 * grip) + wrestle2, -arm.side * (.22 + .16 * grip));
    aim(arm.elbow, -.22 - .28 * grip + lead * .19 * resistance + wrestle, -arm.side * .1 * cover, arm.side * .12);
    aim(arm.wrist, .18 * grip - .12 * cover, -arm.side * .16 * grip, arm.side * .1);
  }
  for (const [i, leg] of pose.legs.entries()) {
    aim(leg.hip, -.16 * grip - .2 * drop, 0, (i ? 1 : -1) * .1);
    aim(leg.knee, .3 * grip + .44 * drop, 0, 0);
    aim(leg.ankle, -(.14 * grip + .2 * drop), 0, 0);
  }
}

function poseCrimsonClimb(actor, pose, surface, weight, time, seed, reduced, travel, moving, dt) {
  const ceiling = surface === 'ceiling' || surface === 'corner';
  const motion = ensureCrimsonMotion(actor);
  const step = Math.max(dt, 0);
  const speed = moving ? .55 : .34;
  const reducedSpeed = reduced ? .45 : 1;
  if (moving) motion.climbPhase += Math.max(crawlCycles(travel, step), step * speed) * reducedSpeed;
  else motion.climbPhase += step * speed * reducedSpeed;
  const cycle = motion.climbPhase;
  // Alternating reaches, not a walk. Opposite hands and boots share a phase.
  const [rightHand, leftHand] = motion.steps;
  spiderLimb(rightHand, cycle);
  spiderLimb(leftHand, cycle + .5);
  // Uneven contralateral climb: one hand reaches and hooks, the opposite foot pushes.
  const hitch = reduced ? 0 : pulse01(((time * .17 + seed) % 1 + 1) % 1, .1, .28) * .05;
  const tuck = reduced ? .55 : 1;
  const sway = (leftHand.swing - rightHand.swing) * .12;
  // Spread the extension over the upper spine. With the torso prone the
  // mask must clear the plane before the chin can turn towards the player.
  const over = MathUtils.smoothstep(weight, .5, 1) * Number(ceiling);
  aim(pose.hips, .025 + hitch, sway * .35, (rightHand.plant - leftHand.plant) * .07);
  aim(pose.ribs, -.18 - .05 * over, sway * .25, .07 * Math.sin(cycle * Math.PI * 2));
  aim(pose.neck, -.56 - .14 * over + hitch, .12 * Math.sin(cycle * Math.PI) + sway, -.09 * over);
  aim(pose.head, -.71 - .23 * over - .04 * leftHand.swing, .14 * Math.sin(time * .5 + seed) + sway * 1.1, -.08 * over);
  aim(pose.clavicles[0], .26 + rightHand.swing * .14, -.26, .18);
  aim(pose.clavicles[1], .26 + leftHand.swing * .14, .26, -.18);
  const hands = motion.steps;
  for (const [i, arm] of pose.arms.entries()) {
    const s = hands[i];
    // Arms reach out and forward to plant on the surface, elbows high like a crawl.
    aim(arm.shoulder,
      (-.62 - s.swing * .28 - s.plant * .1) * tuck,
      arm.side * (.48 + s.swing * .16),
      arm.side * (.39 + s.plant * .08));
    aim(arm.elbow, (.62 + s.plant * .2 - s.lift * .12) * tuck, arm.side * .18, arm.side * .24);
    aim(arm.wrist, .08 * s.plant - .06 * s.lift, arm.side * .16, -arm.side * .08);
  }
  for (const [i, leg] of pose.legs.entries()) {
    const s = hands[1 - i];
    // Legs abduct wide and back so the feet plant beside the hips, not under them.
    aim(leg.hip, (.2 + s.swing * .16) * tuck, 0, (i ? 1 : -1) * (.62 + s.swing * .1));
    aim(leg.knee, (.85 + s.plant * .15 - s.lift * .12) * tuck, 0, (i ? 1 : -1) * .16);
    aim(leg.ankle, (.12 - s.plant * .18) * tuck, 0, 0);
  }
}

function crimsonModeName(capture, attack, climbing, dropping, surface, charging, moving) {
  if (capture || attack) return 'capture';
  if (dropping) return 'drop';
  if (climbing) return surface === 'ceiling' || surface === 'corner' ? 'ceiling' : 'wall';
  if (charging || moving) return 'rush';
  return 'watch';
}
function crimsonBlendDuration(from, to) {
  if (!from || from === to) return .2;
  if (to === 'capture') return .22;
  if (from === 'capture') return .3;
  if ((from === 'watch' || from === 'rush') && (to === 'wall' || to === 'ceiling' || to === 'drop')) return .52;
  if ((to === 'watch' || to === 'rush') && (from === 'wall' || from === 'ceiling' || from === 'drop')) return .4;
  if (from === 'watch' && to === 'rush') return .28;
  if (from === 'rush' && to === 'watch') return .36;
  return .3;
}

export function poseCrimsonFigure(actor, frame) {
  const { time, watching, charging, attack, reduced, travel, moving, capture,
    surface, surfaceWeight, surfaceContact, flinch, dt = 0 } = frame;
  attachMourningFigure(actor);
  const pose = actor.pose;
  if (!pose || (actor.posed && dt <= 0)) return;
  const motion = ensureCrimsonMotion(actor);
  const onSurface = Boolean(surface);
  const climbing = surface === 'wall' || surface === 'ceiling' || surface === 'corner';
  const dropping = surface === 'drop';
  const weight = surfaceWeight ?? 1;
  const step = Math.max(0, dt);
  // Gaze can freeze her, but never skip climb posing: the old early-return left a
  // standing walk on a wall-aligned body, which read as walking on the wall.
  const frozen = !capture && !attack && !charging && actor.posed && watching &&
    (!onSurface || actor.climbHeld===surface);
  // Preserve even a mid-crawl grip as the source of the next blend.
  if (frozen) {
    // The final interpolated root can still advance after the gaze locks.
    // Move the collision volumes with it without advancing a single spring.
    updateCrimsonSecondaryMotion(actor, { surfaceContact: surfaceContact?.wall ?? surfaceContact, ceiling: ARCHIVE_CEILING });
    return;
  }
  if (actor.flinchBase) { for (const [joint, q] of actor.flinchBase) joint.quaternion.copy(q); actor.flinchBase.clear(); }
  actor.posed = true;
  if (onSurface) actor.climbHeld = surface;
  else actor.climbHeld = null;
  if (!onSurface && moving) motion.gait += strideAngle(travel, step);
  const mode = crimsonModeName(capture, attack, climbing, dropping, surface, charging, moving);
  if (motion.mode !== mode) {
    // Blend from the actual planted pose, including the last IK correction.
    motion.release = mode === 'drop' ? [
      ...pose.arms.flatMap(arm => [arm.shoulder, arm.elbow, arm.wrist]),
      ...pose.legs.flatMap(leg => [leg.hip, leg.knee, leg.ankle])
    ].map(({ object }) => [object, object.quaternion.clone()]) : null;
    if (motion.mode && (mode === 'wall' || mode === 'ceiling' || mode === 'drop') &&
        motion.mode !== 'wall' && motion.mode !== 'ceiling' && motion.mode !== 'drop') {
      // Start a climb on a reach, not on a random leftover gait phase.
      motion.climbPhase = .12;
      motion.supported = false;
    }
    motion.prevMode = motion.mode;
    motion.prevTargets = new Map(motion.cur);
    motion.blendDur = crimsonBlendDuration(motion.mode, mode);
    motion.blendAge = 0;
    motion.mode = mode;
    motion.blend = 0;
  }
  motion.blendAge += step;
  motion.blend = Math.min(1, motion.blendAge / motion.blendDur);
  const ease = motion.blend * motion.blend * (3 - 2 * motion.blend);
  const pitchTarget = (climbing || dropping) ? weight : 0;
  const firstPose = !motion.inited;
  if (dropping || (firstPose && climbing)) motion.bodyPitch = pitchTarget;
  else motion.bodyPitch += (pitchTarget - motion.bodyPitch) * crimsonDamp(step, 7.2);
  const amount = motion.bodyPitch;
  alignCrimsonClimb(actor, surface, amount);
  const plant = plantedY(pose.figure);
  const { gait } = motion, { seed } = actor;
  crimsonAims.clear();
  if (mode === 'capture') poseCrimsonCapture(pose, capture, attack, time, seed, reduced);
  else if (mode === 'rush') poseCrimsonRush(pose, time, seed, gait, reduced);
  else if (mode === 'watch') poseCrimsonWatch(pose, time, seed, reduced, Number(Boolean(watching)));
  else poseCrimsonClimb(actor, pose, surface, weight * (ease || weight), time, seed, reduced, travel, moving, step);
  // Uncurl the spine before touching down. Keeping the overhead angle on
  // the floor used to leave the mask facing the ceiling for half a second.
  if (mode === 'drop') {
    aim(pose.ribs, .21, 0, .028);
    aim(pose.neck, .11, 0, -.06);
    aim(pose.head, .048, .04, -.093);
  }
  const clench = capture?.grip ?? 0;
  const jaw = mode === 'rush' ? .164 : capture ? .237 - .17 * clench : climbing ? .072 : .032;
  const intake = reduced ? 0 : .028 * Math.sin(time * 4 + seed) + .022 * Math.sin(gait * 1.5);
  aim(pose.jaw, jaw + intake, 0, intake * .38);
  const targets = takeCrimsonAims();
  let used = targets;
  if (ease < .999 && motion.prevTargets.size) {
    used = new Map();
    const keys = new Set([...targets.keys(), ...motion.prevTargets.keys()]);
    for (const joint of keys) {
      const a = motion.prevTargets.get(joint) ?? { pitch: 0, yaw: 0, roll: 0 };
      const b = targets.get(joint) ?? a;
      used.set(joint, lerpEuler(a, b, ease));
    }
  }
  applyCrimsonTargets(actor, pose, used, step, reduced, firstPose);
  if (motion.release) {
    const grip = 1 - MathUtils.smoothstep(motion.blendAge, 0, .19);
    for (const [joint, planted] of motion.release) joint.quaternion.slerp(planted, grip);
    if (!grip) motion.release = null;
  }
  nurseFingerPose(actor, capture?.grip ?? attack ?? (charging ? .34 : .06), time, step, climbing);
  for (const wet of pose.wounds) wet.value = capture ? .65 : .25;
  const bob = mode === 'rush' ? -.083 + .034 * Math.sin(gait) ** 2 : 0;
  const impact = motion.prevMode === 'drop' && !reduced
    ? .087 * Math.sin(Math.PI * Math.min(1, motion.blendAge / .21)) : 0;
  const crouch = (capture || attack) ? .06 * (capture?.grip ?? attack ?? 0) + .11 * (capture?.drop ?? 0) : 0;
  const yTarget = plant + bob - crouch - impact;
  if (firstPose) motion.figureY = yTarget;
  else motion.figureY += (yTarget - motion.figureY) * crimsonDamp(step, 8);
  pose.figure.position.y = motion.figureY;
  if (!capture && !charging) crimsonFlinch(actor, pose, flinch, time, reduced);
  // Push the torso off the solid first, then plant all four limbs on the plane
  // so the clearance step cannot un-stick a spider stance.
  const climbIk = climbing && surfaceContact && motion.bodyPitch > .02;
  const wrapping = motion.prevMode === 'wall' && mode === 'ceiling';
  const support = MathUtils.smoothstep(motion.bodyPitch, .1, .86);
  const ikWeight = weight * support * (wrapping ? 1 : MathUtils.smoothstep(ease, .04, .72));
  if (climbing || dropping) {
    keepCrimsonOffSolids(actor, surface, surfaceContact);
    // Unfold the legs while still in the air, so the last falling pose
    // already meets the first running or stationary foot placement.
    if (dropping) nurseFootPlant(actor, gait, 0, step, true, 1 - MathUtils.smoothstep(weight, 0, .86));
  } else {
    nurseFootPlant(actor, gait, moving && step ? travel / step : 0, step, Boolean(capture || attack));
    plantCrimsonOnFloor(actor);
  }
  if (climbIk) placeClerkContacts(actor, surface, surfaceContact, ikWeight, step);
  // Final push after the last plant: fingers, toes and hair mesh must stay
  // on the room side, even if that eases a limb a few centimetres off the plane.
  if (climbing || dropping) keepCrimsonOffSolids(actor, surface, surfaceContact, true);
  updateCrimsonSecondaryMotion(actor,{dt:step,time,reduced,surfaceContact:surfaceContact?.wall ?? surfaceContact,ceiling:ARCHIVE_CEILING});
}

export function poseMourningFigure(actor, frame) {
  if (actor.crimson) return poseCrimsonFigure(actor, frame);
  const { time, gaze, watching, charging, attack, reduced, travel, moving, capture,
    surface, surfaceWeight, surfaceContact, flinch, dt = 0 } = frame;
  attachMourningFigure(actor);
  const pose = actor.pose;
  if (!pose) return;
  if (actor.nurseFollow && dt <= 0) return;
  if(actor.flinchBase){for(const [joint,q] of actor.flinchBase)joint.quaternion.copy(q);actor.flinchBase.clear();}
  const { arms, legs, figure, ribs, head, jaw, mouth } = pose;
  // The surface frame's +Y is its normal, not the direction of travel. The
  // nurse must flatten her torso along the plane before posing the limbs.
  // Otherwise the Office variant hangs head-first out of a ceiling.
  const crawlTarget = surface && !capture ? (surfaceWeight ?? 1) : 0;
  actor.nurseCrawlBlend ??= crawlTarget;
  actor.nurseCrawlBlend += (crawlTarget-actor.nurseCrawlBlend)*(1-Math.exp(-Math.max(0,dt)*9));
  if (capture) actor.nurseCrawlBlend=0;
  alignCrimsonClimb(actor,surface,actor.nurseCrawlBlend);
  const alarm = MathUtils.smoothstep(gaze, 0, .78);
  if (charging) actor.release = 1;
  else actor.release = Math.max(0, (actor.release ?? 0) - dt * 3.7);
  const release = (charging || capture ? 0 : actor.release) * (reduced ? .45 : 1);
  const recognition = watching && !charging && !capture ? MathUtils.smoothstep(gaze, .03, .41) : 0;
  const reach = Math.max(attack, charging ? .77 + alarm * .23 : alarm * .23);
  const grief = (1 - Math.max(alarm, attack)) * (1 - release*.68) * (charging ? .24 : 1);
  const limp = .58;
  const breath = reduced ? 0 : Math.sin(time * 1.7 + actor.seed) * (1-recognition*.9);
  const sway = reduced ? 0 : Math.sin(time * .72 + actor.seed) * (.045 + grief * .03);
  if (moving && !surface) actor.movementTime += strideAngle(travel, dt);
  const stride = reduced || !moving ? 0 : Math.sin(actor.movementTime + .31 * Math.sin(actor.movementTime*.5));
  const performance = clerkPerformance(actor.performance,{time,dt,seed:actor.seed,gait:actor.movementTime,
    travel:moving ? travel : 0,watching,charging,attack,capture,reduced});
  const drag = reduced ? 0 : Math.max(0, -stride) ** 2 * limp;
  const snap = reduced || !charging ? 0 : Math.sin(actor.movementTime * .50) ** 9 * limp;
  // Short, irregular neck corrections instead of supernatural wing motion.
  const shiver = reduced ? 0 : Math.sin(time * 4.4 + actor.seed) * alarm;
  const hitch = reduced ? 0 : Math.sin(time * 1.9 + actor.seed) ** 5 * (.012 + .023 * alarm);
  const grip = capture?.grip ?? 0;
  const cover = capture?.cover ?? 0;
  const resistance = capture?.resistance ?? 0;
  const drop = capture?.drop ?? 0;
  const direction = capture?.side ?? 1;
  const expression=faceDetails(time,actor.seed,Math.max(alarm,release*.65),Math.max(grip,cover),reduced);
  for (const wet of pose.wounds) wet.value=expression.wet;

  figure.position.y = stride * stride * .025 + performance.lift - drag * .031 - .048 * grip - .11 * drop
    - (moving && !surface && !capture ? .082 : 0);
  poseBone(ribs, .11 * grief + .27 * reach + .22 * cover - .18 * drop - .15*recognition - .32*release + performance.ribPitch,
    -.029 * grief + stride * .08 + direction * (.11 * grip - .07 * resistance),
    -.06 * grief + breath * .019 + sway + direction * .076 * drop - .19 * drag + performance.ribRoll);
  poseBone(head, .30 * grief - .33 * reach + .024 * breath - .14 * grip + .34 * drop - hitch - .16*recognition + .26*release,
    -.075 * grief + shiver * .025 - direction * .14 * cover + hitch * .7 - .24*release + performance.neckTurn,
    .16 * grief - .085 * reach + .026 * shiver + direction * .17 * grip + .13*recognition + .31*snap + performance.neckTilt);
  poseBone(jaw, .035 * grief + .245 * reach + .24 * cover - .13 * grip + .16*release - .039*recognition + expression.chatter + performance.jaw,
    shiver * .026, (expression.left-expression.right)*.081);
  for (const [i, corner] of mouth.entries()) {
    const twitch = i ? expression.left : expression.right;
    poseBone(corner, -.045 * reach - .057 * cover - twitch*.068, 0, (i ? 1 : -1) * (.107 * reach + twitch*.077));
  }


  for (const [index, { side, shoulder, elbow, wrist, fingers }] of arms.entries()) {
    const lift = index === 0;
    const swing = side * stride;
    const lead = side === direction ? 1 : .66;
    poseBone(shoulder, -.43 * grief * Number(lift) - reach * (1.53 + side * .09) + swing * .18
      - lead * .23 * grip + .34 * drop + .37*release - (lift ? 0 : .23*recognition) +
      (lift ? performance.rightReach : performance.leftReach) + lead*performance.reachLag,
      side * (.083 + .16 * reach - .20 * grip) - .22 * snap, -side * (.40 + .10 * grief + .34 * reach + .13 * cover));
    poseBone(elbow, -.16 - (lift ? .96 : .20) * grief - .13 * reach - lead * .37 * grip + .17 * resistance,
      -.16 * side * reach - side * .18 * cover, side * ((lift ? .74 : .14) * grief + .12 * reach));
    poseBone(wrist, .21 * grief + .27 * reach - .27 * grip, -.16 * side - .23 * side * grip,
      side * (.15 * grief + .21 * cover + performance.wristRoll));
    for (const [digit,finger] of fingers.entries()) {
      const ripple = performance.digitWave*Math.cos(Math.floor(digit/3)*.87+side*.44)*(.55+.2*(digit%3));
      finger.object.quaternion.setFromAxisAngle(finger.axis, finger.depth * (.10 + .64 * grip + .12 * drop + .31*recognition + .28*release + .30*expression.grip + performance.finger + ripple));
      finger.object.quaternion.premultiply(finger.rest);
    }
  }
  let lowestFoot = Infinity;
  for (const [index, { hip, knee, ankle, standY }] of legs.entries()) {
    const step = stride * (index ? 1 : -1);
    const hipBend = step * .78 - .09 * reach - .25 * grip - .25 * drop;
    const kneeBend = Math.max(0, step) * (index ? .92 : .7) + (index ? .16 : .06) * drag + .28 * grip + .38 * drop;
    poseBone(hip, hipBend, 0, (index ? 1 : -1) * .044);
    poseBone(knee, kneeBend, 0, 0);
    poseBone(ankle, capture ? -hipBend - kneeBend : performance.toe * (index ? 1 : -.72), 0, 0);
    if (capture && ankle?.object) {
      ankle.object.getWorldPosition(footPoint);
      lowestFoot = Math.min(lowestFoot, actor.body.group.worldToLocal(footPoint).y - standY);
    }
  }
  if (capture && Number.isFinite(lowestFoot)) figure.position.y -= lowestFoot;
  if(surface&&!capture)surfacePose(actor,pose,surface,surfaceWeight,reduced);
  if(!capture&&!charging)fineFlinch(actor,pose,flinch,time,reduced);
  smoothNursePose(actor,dt,reduced,Boolean(capture||attack));
  if(surface&&!capture&&surfaceContact){
    keepCrimsonOffSolids(actor,surface,surfaceContact);
    const motion=ensureCrimsonMotion(actor);
    if (moving) motion.climbPhase += crawlCycles(travel, dt);
    spiderLimb(motion.steps[0], motion.climbPhase);
    spiderLimb(motion.steps[1], motion.climbPhase + .5);
    placeClerkContacts(actor, surface, surfaceContact, (surfaceWeight ?? 1) * actor.nurseCrawlBlend, dt);
    keepCrimsonOffSolids(actor,surface,surfaceContact,true);
  }
  if (!surface) {
    nurseFootPlant(actor, actor.movementTime, moving && dt ? travel / dt : 0, dt, Boolean(capture));
    plantCrimsonOnFloor(actor);
  }
  updateCrimsonSecondaryMotion(actor,{dt,time,reduced,surfaceContact,ceiling:ARCHIVE_CEILING});
}
