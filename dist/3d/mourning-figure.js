import { Euler, Group, MathUtils, Quaternion, Skeleton, Sphere, Vector3 } from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { applyPreparedCreatureTextures, prepareOfficeTextures } from './creature-textures.js';
import { fingerJoints } from './creature-rig.js';
import { faceDetails, installWoundFinish, woundKind } from './wound-finish.js';
import { clerkPerformance, uniformDye } from './clerk-performance.js';
import { ARCHIVE_CEILING } from './clerk-surfaces.js';
import { installCrimsonSecondaryMotion, updateCrimsonSecondaryMotion } from './secondary-motion.js';

const loader = new GLTFLoader();
const shared = new WeakSet();
const bounds = new Sphere(new Vector3(0, .9, 0), 1.55);
const worldPoint = new Vector3();
let preparedOffice = null;
let preparedCrimson = null;
// Both encounters share one detailed nurse asset and immutable geometry/maps.
// Behaviour and per-actor materials remain independent; one fetch cannot leave
// a second, unrelated red-dress model as the active fallback.
const nurseAsset = { file: 'archive-nurse-rounds', status: 'idle', request: null, attempts: 0, error: null, warmGeometry: null, waitingActors: new Set() };
const figureAssets = [nurseAsset, nurseAsset];
const MODEL_TIMEOUT_MS = 30000;

async function loadFigureAsset(asset, retry) {
  const url = new URL('./assets/creature/' + asset.file + '.glb', import.meta.url);
  const controller = new AbortController();
  let timer;
  // Fetch directly so a stalled transfer can be aborted before the one retry.
  // GLTFLoader's shared FileLoader otherwise joins the still-pending old URL.
  const timedOut = new Promise((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Creature model request timed out: ' + asset.file));
    }, MODEL_TIMEOUT_MS);
  });
  try {
    const decode = async () => {
      const response = await fetch(url.href, { signal: controller.signal, cache: retry ? 'reload' : 'default' });
      if (!response.ok) throw new Error('Creature model HTTP ' + response.status + ': ' + asset.file);
      return loader.parseAsync(await response.arrayBuffer(), new URL('./', url).href);
    };
    return await Promise.race([decode(), timedOut]);
  } finally {
    clearTimeout(timer);
  }
}

function requestFigure(crimson) {
  const asset = figureAssets[Number(crimson)];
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
        const { scene } = await loadFigureAsset(asset, attempt > 0);
        let meshes = 0;
        scene.traverse(object => { if (object.isMesh) { shared.add(object.geometry); meshes++; } });
        if (!meshes) throw new Error('Creature model contains no meshes: ' + asset.file);
        preparedCrimson = preparedOffice = scene;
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
        // Geometry/material staging is an optional optimisation. It must never
        // hold a visible actor hostage to idle callbacks, a paused tab or the
        // other chapter's model. Normal drawing remains available immediately.
        const warm = asset.warmGeometry;
        asset.warmGeometry = null;
        if (warm) void Promise.resolve().then(() => warm(scene)).catch(() => {});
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

export function preloadMourningFigure(warmGeometry, crimson = null) {
  if (warmGeometry && !preparedOffice) figureAssets[0].warmGeometry ??= warmGeometry;
  if (crimson !== null) return requestFigure(Boolean(crimson));
  return Promise.all([requestFigure(false), requestFigure(true)]).then(results => results.every(Boolean));
}

export const isSharedMourningGeometry = geometry => shared.has(geometry);
export const isMourningFigureReady = (crimson = false) => Boolean(crimson ? preparedCrimson : preparedOffice);

export function mourningFigureLoadState(crimson = false) {
  const { status, attempts, error } = figureAssets[Number(Boolean(crimson))];
  return { status, attempts, error: error?.message ?? null };
}

export function retryMourningFigure(crimson = false) {
  const asset = figureAssets[Number(Boolean(crimson))];
  if (asset.status === 'error') asset.status = 'idle';
  return requestFigure(Boolean(crimson));
}

export function prepareMourningTextures(renderer) {
  void preloadMourningFigure(undefined, false).then(ready => {
    if (ready) prepareOfficeTextures(renderer, preparedOffice);
  });
}

const rest = object => ({ object, rest: object.quaternion.clone() });

function normalizeBoneName(name) {
  return String(name).toLowerCase().replace(/_\d+$/, '').replace(/[^a-z]/g, '');
}

function findBone(joints, ...hints) {
  const entries = [...joints.entries()];
  for (const hint of hints) {
    const want = normalizeBoneName(hint);
    const hit = entries.find(([name]) => normalizeBoneName(name) === want);
    if (hit) return hit[1];
  }
  return null;
}

function namedJoint(joints, ...hints) {
  const bone = findBone(joints, ...hints);
  return bone ? rest(bone) : null;
}

function fitCrimsonHeight(figure, joints) {
  figure.updateMatrixWorld(true);
  const head = findBone(joints, 'Head', 'head');
  const toes = ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot']
    .map(name => findBone(joints, name)).filter(Boolean);
  if (!head || !toes.length) return;
  const headY = head.getWorldPosition(worldPoint).y;
  const toeY = Math.min(...toes.map(bone => bone.getWorldPosition(new Vector3()).y));
  const height = headY - toeY;
  if (height < .05) return;
  figure.scale.multiplyScalar(1.68 / height);
  figure.updateMatrixWorld(true);
  const planted = Math.min(...toes.map(bone => bone.getWorldPosition(new Vector3()).y));
  figure.position.y -= planted;
}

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

function attachCrimsonPose(actor, figure, joints) {
  fitCrimsonHeight(figure, joints);
  actor.head = findBone(joints, 'Head', 'head');
  const ankleOf = (foot, toe) => namedJoint(joints, foot, toe);
  const leg = (hip, knee, foot, toe) => {
    const ankle = ankleOf(foot, toe);
    return { hip: namedJoint(joints, hip), knee: namedJoint(joints, knee), ankle,
      standY: ankle?.object.getWorldPosition(new Vector3()).y ?? 0 };
  };
  actor.pose = {
    figure, wounds: [],
    hips: namedJoint(joints, 'Hips'),
    ribs: namedJoint(joints, 'Spine', 'Spine01', 'Spine02'),
    neck: namedJoint(joints, 'neck'),
    head: actor.head ? rest(actor.head) : null,
    jaw: null,
    mouth: [],
    clavicles: [
      namedJoint(joints, 'RightShoulder'),
      namedJoint(joints, 'LeftShoulder')
    ],
    arms: [
      { side: -1, shoulder: namedJoint(joints, 'RightArm', 'RightShoulder'),
        elbow: namedJoint(joints, 'RightForeArm', 'RightArm'),
        wrist: namedJoint(joints, 'RightHand'), fingers: [] },
      { side: 1, shoulder: namedJoint(joints, 'LeftArm', 'LeftShoulder'),
        elbow: namedJoint(joints, 'LeftForeArm', 'LeftArm'),
        wrist: namedJoint(joints, 'LeftHand'), fingers: [] }
    ],
    legs: [
      leg('RightUpLeg', 'RightLeg', 'RightFoot', 'RightToeBase'),
      leg('LeftUpLeg', 'LeftLeg', 'LeftFoot', 'LeftToeBase')
    ],
    hair: namedJoint(joints, 'head_end'),
    hairFront: namedJoint(joints, 'headfront')
  };
  relaxCrimsonTPose(actor.pose);
  figure.userData.plantY = figure.position.y;
}

function attachNurseCrimsonPose(actor, figure, joints) {
  const pose = actor.pose;
  pose.hips = rest(joints.get('root'));
  pose.neck = rest(joints.get('neck02'));
  pose.clavicles = [rest(joints.get('clavicle.R')), rest(joints.get('clavicle.L'))];
  pose.hair = pose.hairFront = null;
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
  const prepared = actor.crimson ? preparedCrimson : preparedOffice;
  if (!prepared || actor.pose) return;
  const figure = prepared.clone();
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
    const crisp = Math.min(8, actor.renderer?.capabilities.getMaxAnisotropy() || 1);
    for (const field of ['map','normalMap']) {
      const texture = object.material[field];
      if (texture && texture.anisotropy < crisp) {
        texture.anisotropy = crisp;
        texture.needsUpdate = true;
      }
    }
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
  actor.pose.wounds = wounds;
  if (actor.crimson) attachNurseCrimsonPose(actor, figure, joints);
  actor.lodParts = [];
  figure.traverse(mesh => {
    if (!mesh.isMesh || mesh.userData.nurseLod == null) return;
    actor.lodParts.push(mesh);
    mesh.visible = mesh.userData.nurseLod === 0;
  });
  actor.detailLevel = 0;
  actor.body.group.add(figure);
  installCrimsonSecondaryMotion(actor);
  actor.group.userData.authoredCreature = true;
}

export function createMourningFigure(group, seed, theme, renderer, crimson = false) {
  const body = { group: new Group() };
  group.add(body.group);
  const actor = { body, group, seed, theme, renderer, crimson, kind: 'mourning', movementTime: 0,
    performance: {role:'grief',age:0} };
  const prepared = crimson ? preparedCrimson : preparedOffice;
  if (prepared) {
    attachMourningFigure(actor);
    actor.ready = Promise.resolve(Boolean(actor.pose));
  } else {
    // Attach on completion even while paused, invisible or between render frames.
    // Previously an empty actor could stay empty until its first active pose.
    const waiting = figureAssets[Number(crimson)].waitingActors;
    for (const reference of waiting) if (!reference.deref()) waiting.delete(reference);
    waiting.add(new WeakRef(actor));
    actor.ready = preloadMourningFigure(undefined, crimson).then(ready => {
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

function nurseFootPlant(actor, gait, moving, contact) {
  if (!actor.nurse) return;
  const pose=actor.pose;
  const feet=actor.nurseFeet??=pose.legs.map(()=>({stance:false,target:new Vector3()}));
  pose.figure.updateWorldMatrix(true,true);
  for(const [i,leg] of pose.legs.entries()) {
    if(!leg.ankle?.object)continue;
    const memory=feet[i],stance=contact||!moving||Math.cos(gait+i*Math.PI)>-.06;
    const here=leg.ankle.object.getWorldPosition(new Vector3());
    if(!stance){memory.stance=false;continue;}
    if(!memory.stance||here.distanceTo(memory.target)>.50){memory.target.copy(here);memory.stance=true;}
    memory.target.y=actor.group.position.y+leg.standY;
    reachToward(leg.hip.object,leg.knee.object,leg.ankle.object,memory.target,moving?.65:.42);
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
const ik=Array.from({length:10},()=>new Vector3());
const qWorld=new Quaternion(), qParent=new Quaternion(), qAim=new Quaternion();
function pressOntoSurface(root,mid,end,contact,clearance,strength){
  if(!root||!mid||!end)return;
  const [a,b,c,target,axis,bend,elbow,normal,from,to]=ik;
  root.getWorldPosition(a);mid.getWorldPosition(b);end.getWorldPosition(c);
  normal.fromArray(contact.normal);
  const depth=c.dot(normal)-contact.offset;
  target.copy(c).addScaledVector(normal,(clearance-depth)*strength);
  const upper=a.distanceTo(b),lower=b.distanceTo(c);
  axis.subVectors(target,a);
  const distance=axis.length();
  if(distance<.03||upper<.03||lower<.03)return;
  axis.multiplyScalar(1/distance);
  const length=MathUtils.clamp(distance,Math.abs(upper-lower)+.002,upper+lower-.003);
  target.copy(a).addScaledVector(axis,length);
  bend.subVectors(b,a); bend.addScaledVector(axis,-bend.dot(axis));
  if(bend.lengthSq()<.000001){bend.set(0,0,1).addScaledVector(axis,-axis.z); if(bend.lengthSq()<.000001)bend.set(1,0,0);}
  bend.normalize();
  const axial=(upper*upper-lower*lower+length*length)/(2*length);
  elbow.copy(a).addScaledVector(axis,axial).addScaledVector(bend,Math.sqrt(Math.max(0,upper*upper-axial*axial)));
  const rotate=(joint,incoming,goal)=>{
    qAim.setFromUnitVectors(incoming.normalize(),goal.normalize());
    joint.getWorldQuaternion(qWorld);
    joint.parent.getWorldQuaternion(qParent).invert();
    joint.quaternion.copy(qAim.multiply(qWorld).premultiply(qParent));
  };
  rotate(root,from.subVectors(b,a),to.subVectors(elbow,a));
  mid.getWorldPosition(b);end.getWorldPosition(c);
  rotate(mid,from.subVectors(c,b),to.subVectors(target,b));
}

function surfacePose(actor,pose,surface,weight,reduced,contact){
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
  if(contact&&weight>.01){
    for(const [i,arm] of pose.arms.entries()){
      const locked=MathUtils.smoothstep(Math.cos(crawl+(i?Math.PI:0)),-.34,.46);
      pressOntoSurface(arm.shoulder?.object,arm.elbow?.object,arm.wrist?.object,contact,.051,locked*weight);
    }
    for(const [i,leg] of pose.legs.entries()){
      const locked=MathUtils.smoothstep(Math.cos(crawl+(i?0:Math.PI)),-.41,.38);
      pressOntoSurface(leg.hip?.object,leg.knee?.object,leg.ankle?.object,contact,.076,locked*weight);
    }
  }
}


const climbOut = new Vector3();
const climbUp = new Vector3();
const climbRight = new Vector3();
const climbAt = new Vector3();

function plantedY(figure) {
  return figure.userData.plantY ?? (figure.userData.plantY = figure.position.y);
}

function alignCrimsonClimb(actor, surface, weight) {
  const amount = weight ?? (surface ? 1 : 0);
  // +π/2 pitches the authored +Y (head) onto group +Z (up the wall / along the ceiling)
  // and the chest onto -Y (into the surface). −π/2 buried her head in the floor.
  actor.body.group.rotation.set(Math.PI / 2 * amount, 0, 0);
  // Drop into a low spider stance as she flattens (not a standing climber held 55 cm out).
  // Negative local Y pulls the torso back toward the plane; clearance then
  // holds the legal pad. A +22 cm standoff left the arms too short to plant.
  const standoff = .02 - .10 * amount;
  actor.body.group.position.set(0, standoff * amount, .02 * amount);
}

// Core body clearance is independent of hair helper bones. Those bind-pose
// endpoints extend far outside the actual head and used to lift the entire
// crawler beyond arm reach. Hair and hem contact is resolved on their vertices.
const HAIR_PAD = .20;
const TORSO_PAD = .16;
const LIMB_PAD = .055;
const FLOOR_HEM = .10;
const ceilingPlane = { normal: [0, -1, 0], offset: -ARCHIVE_CEILING };


function clearCrimsonSurface(actor, contact, minClearance = .06) {
  if (!contact || !actor.pose) return;
  actor.body.group.updateWorldMatrix(true, true);
  const n = climbOut.fromArray(contact.normal);
  const plane = contact.offset;
  let worst = Infinity;
  const consider = (joint, pad) => {
    const obj = joint?.object ?? joint;
    if (!obj?.getWorldPosition) return;
    obj.getWorldPosition(climbAt);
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
    consider(arm.shoulder, TORSO_PAD);
    consider(arm.elbow, LIMB_PAD);
    considerTree(arm.wrist, .025);
  }
  for (const leg of pose.legs) {
    consider(leg.hip, TORSO_PAD);
    consider(leg.knee, LIMB_PAD);
    considerTree(leg.ankle, .025);
  }
  if (!Number.isFinite(worst)) return;
  const push = minClearance - worst;
  if (push > .001) {
    actor.group.getWorldQuaternion(qParent).invert();
    climbOut.applyQuaternion(qParent);
    actor.body.group.position.addScaledVector(climbOut,push);
  }
}

function keepCrimsonOffSolids(actor, surface, contact) {
  if (contact) clearCrimsonSurface(actor, contact, .06);
  if (surface === 'ceiling' || surface === 'corner' || surface === 'drop') {
    clearCrimsonSurface(actor, ceilingPlane, .06);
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
  const lift = (actor.group.position.y) - (lowest - FLOOR_HEM);
  if (lift > .001) pose.figure.position.y += lift;
}

function reachToward(root, mid, end, target, strength) {
  if (!root || !mid || !end || strength <= .01) return;
  const [a,b,c,goal,axis,bend,elbow, ,from,to]=ik;
  root.getWorldPosition(a); mid.getWorldPosition(b); end.getWorldPosition(c);
  const upper=a.distanceTo(b), lower=b.distanceTo(c);
  goal.copy(c).lerp(target,MathUtils.clamp(strength,0,1));
  axis.subVectors(goal, a);
  const distance=axis.length();
  if (distance<.03 || upper<.03 || lower<.03) return;
  axis.multiplyScalar(1/distance);
  const length=MathUtils.clamp(distance, Math.abs(upper-lower)+.002, upper+lower-.003);
  goal.copy(a).addScaledVector(axis, length);
  bend.subVectors(b, a); bend.addScaledVector(axis, -bend.dot(axis));
  if (bend.lengthSq()<.000001) { bend.set(0,0,1).addScaledVector(axis,-axis.z); if (bend.lengthSq()<.000001) bend.set(1,0,0); }
  bend.normalize();
  const axial=(upper*upper-lower*lower+length*length)/(2*length);
  elbow.copy(a).addScaledVector(axis, axial).addScaledVector(bend, Math.sqrt(Math.max(0, upper*upper-axial*axial)));
  const rotate=(joint,incoming,goal)=>{
    qAim.setFromUnitVectors(incoming.normalize(), goal.normalize());
    joint.getWorldQuaternion(qWorld);
    joint.parent.getWorldQuaternion(qParent).invert();
    joint.quaternion.copy(qAim.multiply(qWorld).premultiply(qParent));
  };
  rotate(root, from.subVectors(b,a), to.subVectors(elbow,a));
  root.updateWorldMatrix(true, true);
  mid.getWorldPosition(b); end.getWorldPosition(c);
  rotate(mid, from.subVectors(c,b), to.subVectors(goal,b));
  mid.updateWorldMatrix(true, true);
}

function alignContactEnd(joint,contact,strength) {
  if (!joint || strength<=0) return;
  const [origin,tip,direction,tangent,normal]=ik;
  joint.getWorldQuaternion(qWorld);
  let child;
  joint.traverse(object=>{if (!child && object.isBone && /finger3-1/.test(object.name)) child=object;});
  child ??= joint.children.find(object=>object.isBone);
  if (child) {
    joint.getWorldPosition(origin);
    child.getWorldPosition(tip);
    direction.subVectors(tip,origin).normalize();
  } else direction.set(0,1,0).applyQuaternion(qWorld).normalize();
  normal.fromArray(contact.normal);
  tangent.copy(direction).addScaledVector(normal,-direction.dot(normal));
  if(tangent.lengthSq()<.001)tangent.copy(climbUp);
  tangent.normalize();
  qAim.setFromUnitVectors(direction,tangent).multiply(qWorld);
  joint.parent.getWorldQuaternion(qParent).invert();
  qAim.premultiply(qParent);
  joint.quaternion.slerp(qAim,MathUtils.clamp(strength,0,1));
  joint.updateWorldMatrix(true,true);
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
    hair: { pitch: 0, yaw: 0, roll: 0 },
    handTarget: [new Vector3(), new Vector3()],
    footTarget: [new Vector3(), new Vector3()],
    hasHand: [false, false],
    hasFoot: [false, false],
    handStance: [false, false],
    footStance: [false, false],
    contactNormal: new Vector3(),
  };
}
function crimsonFollowRate(pose, joint, reduced) {
  if (reduced) return 16;
  if (joint === pose.head || joint === pose.hair || joint === pose.hairFront) return 6.2;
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
  // Hair bones trail the head so the long hair hangs and follows through.
  const head = motion.cur.get(pose.head);
  if (head && (pose.hair || pose.hairFront)) {
    const lag = crimsonDamp(dt, reduced ? 10 : 3.4);
    motion.hair = lerpEuler(motion.hair, head, lag);
    const trail = (bone, amount) => {
      if (!bone) return;
      poseBone(bone,
        motion.hair.pitch * amount + (head.pitch - motion.hair.pitch) * 1.6,
        motion.hair.yaw * amount + (head.yaw - motion.hair.yaw) * 1.4,
        motion.hair.roll * amount);
    };
    if (!actor.secondaryMotion) {
      trail(pose.hair, 1.05);
      trail(pose.hairFront, .55);
    }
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
function spiderLimb(phase, duty = .58) {
  // Stance plants the limb on the surface; swing lifts it and reaches ahead.
  const p = ((phase % 1) + 1) % 1;
  if (p < duty) {
    const u = p / duty;
    return { p, stance: true, plant: 1 - hold01(u, .7, 1) * .3, swing: 0, lift: 0, u };
  }
  const u = (p - duty) / (1 - duty);
  return { p, stance: false, plant: 0, swing: u, lift: Math.sin(u * Math.PI), u };
}
function spiderAlong(limb, front, back, duty = .58) {
  if (limb.stance) return front + (back - front) * (limb.p / duty);
  const swing=limb.swing*limb.swing*(3-2*limb.swing);
  return back + (front - back) * swing;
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
  aim(arms[0].shoulder, -.06 - tense * .18 + sway * .12, -.14 + sway2 * .07, .2 + tense * .14);
  aim(arms[0].elbow, .46 + sway * .1 + breath * .08, .08, .15);
  aim(arms[0].wrist, .12 + shiver, -.18 + sway * .06, .1);
  aim(arms[1].shoulder, -.1 - tense * .22 - sway * .12, .16 - sway2 * .06, -.24 - tense * .12);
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
    aim(arm.shoulder, (-.35 - heave * .28 - lead * step * .55) * trim, arm.side * (.16 + heave * .1), -arm.side * (.32 + heave * .12));
    aim(arm.elbow, (.28 + Math.max(0, -step) * .4 + heave * .08) * trim, -arm.side * .1, arm.side * .14);
    aim(arm.wrist, .12 * heave - step * .08, -arm.side * .14, arm.side * .1);
  }
  for (const [i, leg] of pose.legs.entries()) {
    const step = i ? leftStep : rightStep;
    const weak = i ? .78 : 1; // one slightly heavier, dragging step — continuous, not a click
    const swing = Math.max(0, step);
    const stance = Math.max(0, -step);
    aim(leg.hip, (step * .72 * weak - stance * .12) * trim, 0, (i ? 1 : -1) * .08);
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
  aim(pose.neck, -.26 * grip + .16 * drop, -side * .2 * cover + wrestle2, .14 * side * grip);
  aim(pose.head, -.44 * grip + .22 * drop + wrestle, -side * .16 * cover, .2 * side * grip);
  aim(pose.clavicles[0], .12 + grip * .16, -.12, .1);
  aim(pose.clavicles[1], .12 + grip * .16, .12, -.1);
  for (const [i, arm] of pose.arms.entries()) {
    const lead = arm.side === side ? 1 : .7;
    // Reach forward and in toward the player, not out to the sides.
    aim(arm.shoulder, -1.15 * lead * grip - .32 * cover + .22 * drop, arm.side * (.1 - .18 * grip) + wrestle2, -arm.side * (.22 + .16 * grip));
    aim(arm.elbow, .22 - .18 * grip + lead * .2 * resistance + wrestle, -arm.side * .1 * cover, arm.side * .12);
    aim(arm.wrist, .18 * grip - .12 * cover, -arm.side * .16 * grip, arm.side * .1);
  }
  for (const [i, leg] of pose.legs.entries()) {
    aim(leg.hip, -.16 * grip - .2 * drop, 0, (i ? 1 : -1) * .1);
    aim(leg.knee, .3 * grip + .44 * drop, 0, 0);
    aim(leg.ankle, -(.14 * grip + .2 * drop), 0, 0);
  }
}

function poseCrimsonClimb(actor, pose, surface, weight, contact, time, seed, reduced, travel, moving, dt, held = false) {
  const ceiling = surface === 'ceiling' || surface === 'corner';
  const motion = ensureCrimsonMotion(actor);
  const step = Math.max(dt, 0);
  const duty = held ? .7 : .58;
  // Deliberate four-beat crawl. Gaze can slow her, but the cycle keeps living.
  const speed = held ? .22 : moving ? 0.55 : 0.34;
  const reducedSpeed = reduced ? .45 : 1;
  if (moving) motion.climbPhase += Math.max(travel * 1.05, step * speed) * reducedSpeed;
  else motion.climbPhase += step * speed * reducedSpeed * (held ? .65 : 1);
  const cycle = motion.climbPhase;
  // Contralateral pairs: left hand + right foot, then right hand + left foot.
  const rightHand = spiderLimb(cycle, duty);
  const leftHand = spiderLimb(cycle + .5, duty);
  const rightFoot = spiderLimb(cycle + .5, duty);
  const leftFoot = spiderLimb(cycle, duty);
  // Uneven contralateral climb: one hand reaches and hooks, the opposite foot pushes.
  const hitch = reduced || held ? 0 : pulse01(((time * .17 + seed) % 1 + 1) % 1, .1, .28) * .05;
  const tuck = reduced ? .55 : 1;
  const sway = (leftHand.swing - rightHand.swing) * .12;
  const flatten = .22 * tuck;
  // Low, arched torso, roughly parallel to the surface — a spider, not a standing climber.
  aim(pose.hips, flatten + hitch, sway * .35, (rightHand.plant - leftHand.plant) * .07);
  aim(pose.ribs, (flatten + .12 + (ceiling ? .1 : 0)) * tuck, sway * .25, .07 * Math.sin(cycle * Math.PI * 2));
  // Look along the travel direction, never into the wall.
  const lookAlong = -(.34 + leftHand.swing * .06);
  aim(pose.neck, (ceiling ? .1 : lookAlong * .7) + hitch, .12 * Math.sin(cycle * Math.PI) + sway, ceiling ? -.1 : .04);
  aim(pose.head, (ceiling ? .06 : lookAlong) + hitch * .3, .14 * Math.sin(time * .5 + seed) + sway * 1.1, ceiling ? -.08 : .05);
  aim(pose.clavicles[0], .26 + rightHand.swing * .14, -.26, .18);
  aim(pose.clavicles[1], .26 + leftHand.swing * .14, .26, -.18);
  const hands = [rightHand, leftHand];
  for (const [i, arm] of pose.arms.entries()) {
    const s = hands[i];
    // Arms reach out and forward to plant on the surface, elbows high like a crawl.
    aim(arm.shoulder,
      (-.62 - s.swing * .28 - s.plant * .1) * tuck,
      arm.side * (.48 + s.swing * .16),
      -arm.side * (.58 + s.plant * .1));
    aim(arm.elbow, (.62 + s.plant * .2 - s.lift * .12) * tuck, arm.side * .18, arm.side * .24);
    aim(arm.wrist, .08 * s.plant - .06 * s.lift, arm.side * .16, -arm.side * .08);
  }
  const feet = [rightFoot, leftFoot];
  for (const [i, leg] of pose.legs.entries()) {
    const s = feet[i];
    // Legs abduct wide and back so the feet plant beside the hips, not under them.
    aim(leg.hip, (.2 + s.swing * .16) * tuck, 0, (i ? 1 : -1) * (.62 + s.swing * .1));
    aim(leg.knee, (.85 + s.plant * .15 - s.lift * .12) * tuck, 0, (i ? 1 : -1) * .16);
    aim(leg.ankle, (.12 - s.plant * .18) * tuck, 0, 0);
  }
}

function applyCrimsonClimbIK(actor, pose, surface, weight, contact, dt) {
  if (!contact || weight < .02) return;
  const motion = ensureCrimsonMotion(actor);
  const ceiling = surface === 'ceiling' || surface === 'corner';
  const dropping = surface === 'drop';
  const duty = .58;
  const rightHand = spiderLimb(motion.climbPhase, duty);
  const leftHand = spiderLimb(motion.climbPhase + .5, duty);
  const rightFoot = spiderLimb(motion.climbPhase + .5, duty);
  const leftFoot = spiderLimb(motion.climbPhase, duty);
  climbOut.fromArray(contact.normal);
  const changedPlane=motion.contactNormal.dot(climbOut)<.999;
  motion.contactNormal.copy(climbOut);
  if (surface === 'wall' || dropping) {
    climbUp.set(0, 1, 0);
  } else {
    actor.group.getWorldDirection(climbUp);
    climbUp.y = 0;
    if (climbUp.lengthSq() < .01) climbUp.set(0, 0, 1);
    climbUp.normalize();
  }
  climbRight.crossVectors(climbOut, climbUp);
  if (climbRight.lengthSq() < .01) climbRight.set(1, 0, 0);
  climbRight.normalize();
  climbUp.crossVectors(climbRight, climbOut).normalize();
  // Targets are measured from the hips, not the group origin: the fitted
  // figure and climb body offset can sit a metre above the anchor.
  const base = pose.hips?.object
    ? pose.hips.object.getWorldPosition(footPoint).clone()
    : actor.group.position.clone();
  const plane = contact.offset;
  const onPlane = (along, side, clearance) => {
    const n = contact.normal;
    const px = base.x + climbUp.x * along + climbRight.x * side;
    const py = base.y + climbUp.y * along + climbRight.y * side;
    const pz = base.z + climbUp.z * along + climbRight.z * side;
    const dist = px * n[0] + py * n[1] + pz * n[2] - plane;
    return climbAt.set(px - n[0] * dist, py - n[1] * dist, pz - n[2] * dist).addScaledVector(climbOut, clearance);
  };
  // Hands hook higher than the hips; feet push lower. Alternating reaches, not a walk.
  // All four limbs plant on the plane in a wide spider stance, swinging contralaterally.
  const ikBlend = crimsonDamp(dt, 8.5);
  const hands = [rightHand, leftHand];
  for (const [i, arm] of pose.arms.entries()) {
    const s = hands[i];
    const along = spiderAlong(s, ceiling ? .40 : .42, ceiling ? .08 : .10, duty);
    const side = (i ? 1 : -1) * (.30 + .06 * s.swing);
    const target = onPlane(along, side, .09 + .13 * s.lift);
    const stored = motion.handTarget[i];
    if (!motion.hasHand[i]) { stored.copy(target); motion.hasHand[i] = true; }
    else if (!s.stance || !motion.handStance[i]) stored.copy(target);
    else if (changedPlane) stored.lerp(target,ikBlend);
    motion.handStance[i]=s.stance;
    reachToward(arm.shoulder?.object, arm.elbow?.object, arm.wrist?.object, stored, weight * (s.stance ? 1 : .70 + .30 * (1 - s.lift)));
    alignContactEnd(arm.wrist?.object,contact,weight*(s.stance?1:.5));
  }
  const feet = [rightFoot, leftFoot];
  for (const [i, leg] of pose.legs.entries()) {
    const s = feet[i];
    const along = spiderAlong(s, -.18, -.50, duty);
    const side = (i ? 1 : -1) * (.32 + .07 * s.swing);
    const target = onPlane(along, side, .09 + .13 * s.lift);
    const stored = motion.footTarget[i];
    if (!motion.hasFoot[i]) { stored.copy(target); motion.hasFoot[i] = true; }
    else if (!s.stance || !motion.footStance[i]) stored.copy(target);
    else if (changedPlane) stored.lerp(target,ikBlend);
    motion.footStance[i]=s.stance;
    reachToward(leg.hip?.object, leg.knee?.object, leg.ankle?.object, stored, weight * (s.stance ? 1 : .70 + .30 * (1 - s.lift)));
    alignContactEnd(leg.ankle?.object,contact,weight*(s.stance?1:.5));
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
function fillCrimsonMode(mode, actor, pose, surface, weight, contact, time, seed, reduced, travel, moving, dt, held, capture, attack, gait) {
  crimsonAims.clear();
  if (mode === 'capture') poseCrimsonCapture(pose, capture, attack, time, seed, reduced);
  else if (mode === 'wall' || mode === 'ceiling' || mode === 'drop') {
    poseCrimsonClimb(actor, pose, surface, weight, contact, time, seed, reduced, travel, moving, dt, held);
  } else if (mode === 'rush') poseCrimsonRush(pose, time, seed, gait, reduced);
  else poseCrimsonWatch(pose, time, seed, reduced, held ? 1 : 0);
  return takeCrimsonAims();
}

export function poseCrimsonFigure(actor, { time, gaze, watching, charging, attack, reduced, travel, moving, capture, surface, surfaceWeight, surfaceContact, flinch, dt = 0 }) {
  attachMourningFigure(actor);
  const pose = actor.pose;
  if (!pose) return;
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
  if (frozen) return;
  if (actor.flinchBase) { for (const [joint, q] of actor.flinchBase) joint.quaternion.copy(q); actor.flinchBase.clear(); }
  actor.posed = true;
  if (onSurface) actor.climbHeld = surface;
  else actor.climbHeld = null;
  // Preserve the exact observed skeleton until sight breaks. Its stored pose
  // remains the source of the next blend, including a mid-crawl grip.
  const held = frozen;
  if (!onSurface && (charging || moving) && !held) {
    motion.gait += Math.max(travel * (reduced ? 4.2 : 7.2), step * (reduced ? 2.4 : 4.6));
  }
  const mode = crimsonModeName(capture, attack, climbing, dropping, surface, charging && !held, (moving && !held));
  if (motion.mode !== mode) {
    if (motion.mode && (mode === 'wall' || mode === 'ceiling' || mode === 'drop') &&
        motion.mode !== 'wall' && motion.mode !== 'ceiling' && motion.mode !== 'drop') {
      // Start a climb on a reach, not on a random leftover gait phase.
      motion.climbPhase = .12;
      motion.hasHand = [false, false];
      motion.hasFoot = [false, false];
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
  if (firstPose && (climbing || dropping)) motion.bodyPitch = pitchTarget;
  else motion.bodyPitch += (pitchTarget - motion.bodyPitch) * crimsonDamp(step, 7.2);
  const amount = motion.bodyPitch;
  alignCrimsonClimb(actor, surface, amount);
  const plant = plantedY(pose.figure);
  const gait = motion.gait;
  const targets = fillCrimsonMode(mode, actor, pose, surface, weight * (mode === 'wall' || mode === 'ceiling' || mode === 'drop' ? ease || weight : 1), surfaceContact, time, actor.seed, reduced, travel, moving && !held, step, held, capture, attack, gait);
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
  nurseFingerPose(actor, capture?.grip ?? attack ?? (charging ? .34 : .06), time, step, climbing);
  for (const wet of pose.wounds) wet.value = capture ? .65 : .25;
  const bob = (mode === 'rush' && !held) ? Math.abs(Math.sin(gait)) * .035 + .04 * Math.max(0, Math.sin(gait * .5 + .35)) : 0;
  const crouch = (capture || attack) ? .06 * (capture?.grip ?? attack ?? 0) + .11 * (capture?.drop ?? 0) : 0;
  const yTarget = plant + bob - crouch;
  if (firstPose) motion.figureY = yTarget;
  else motion.figureY += (yTarget - motion.figureY) * crimsonDamp(step, 8);
  pose.figure.position.y = motion.figureY;
  if (!capture && !charging) crimsonFlinch(actor, pose, flinch, time, reduced);
  // Push the torso off the solid first, then plant all four limbs on the plane
  // so the clearance step cannot un-stick a spider stance.
  const climbIk = (climbing || dropping || motion.prevMode === 'wall' || motion.prevMode === 'ceiling' || motion.prevMode === 'drop')
      && surfaceContact && motion.bodyPitch > .02;
  const ikWeight = climbIk
    ? weight * motion.bodyPitch * ((mode === 'wall' || mode === 'ceiling' || mode === 'drop') ? Math.max(ease, .4) : (1 - ease))
    : 0;
  if (climbing || dropping) keepCrimsonOffSolids(actor, surface, surfaceContact);
  else { nurseFootPlant(actor, gait, moving, Boolean(capture || attack)); plantCrimsonOnFloor(actor); }
  if (climbIk) applyCrimsonClimbIK(actor, pose, surface || 'wall', ikWeight, surfaceContact, step);
  // Final push after the last plant: fingers, toes and hair mesh must stay
  // on the room side, even if that eases a limb a few centimetres off the plane.
  if (climbing || dropping) keepCrimsonOffSolids(actor, surface, surfaceContact);
  updateCrimsonSecondaryMotion(actor,{dt:step,time,reduced,surfaceContact,ceiling:ARCHIVE_CEILING});
}

export function poseMourningFigure(actor, { time, gaze, watching, charging, attack, reduced, travel, moving, capture, surface, surfaceWeight, surfaceContact, flinch, dt = 0 }) {
  if (actor.crimson) {
    poseCrimsonFigure(actor, { time, gaze, watching, charging, attack, reduced, travel, moving, capture, surface, surfaceWeight, surfaceContact, flinch, dt });
    return;
  }
  attachMourningFigure(actor);
  const pose = actor.pose;
  if (!pose) return;
  applyPreparedCreatureTextures(actor);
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
  const limp = actor.crimson ? 1 : .58;
  const breath = reduced ? 0 : Math.sin(time * 1.7 + actor.seed) * (1-recognition*.9);
  const sway = reduced ? 0 : Math.sin(time * .72 + actor.seed) * (.045 + grief * .03);
  if (moving) actor.movementTime += travel * (actor.crimson ? 7.6 : 5.8);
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

  figure.position.y = (actor.crimson ? (figure.userData.plantY ?? (figure.userData.plantY = figure.position.y)) : 0)
    + Math.abs(stride) * .025 + performance.lift - drag * .031 - .048 * grip - .11 * drop;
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
  if(surface&&!capture)surfacePose(actor,pose,surface,surfaceWeight,reduced,surfaceContact);
  if(!capture&&!charging)fineFlinch(actor,pose,flinch,time,reduced);
  smoothNursePose(actor,dt,reduced,Boolean(capture||attack));
  if(surface&&!capture&&surfaceContact){
    keepCrimsonOffSolids(actor,surface,surfaceContact);
    const motion=ensureCrimsonMotion(actor);
    if(moving)motion.climbPhase+=Math.max(0,travel)*.80;
    applyCrimsonClimbIK(actor,pose,surface,(surfaceWeight??1)*actor.nurseCrawlBlend,surfaceContact,dt);
    keepCrimsonOffSolids(actor,surface,surfaceContact);
  }
  if(!surface){nurseFootPlant(actor,actor.movementTime,moving,Boolean(capture));plantCrimsonOnFloor(actor);}
  updateCrimsonSecondaryMotion(actor,{dt,time,reduced,surfaceContact,ceiling:ARCHIVE_CEILING});
}
