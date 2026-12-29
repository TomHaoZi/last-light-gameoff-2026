import { serviceCores, coreFace, dressRoom } from './room-detail.js';
import { cabinetWall } from './room-echoes.js';
import { ArrivalPass, behindDoors, phaseAssemblies, primeCar, releaseBatches } from './arrival-pass.js';
import { preloadMourningFigure, retryMourningFigure, mourningFigureLoadState, prepareMourningTextures } from './mourning-figure.js';
import { CRIMSON_FOV } from './crimson-gaze.js';
import { CORNER_SECONDS, clerkSurfaceBasis, clerkSurfaceContact, crawlWeight } from './clerk-surfaces.js';
const clerkSurfaceMatrix = new THREE.Matrix4();
const clerkSurfaceAxes = [new THREE.Vector3(),new THREE.Vector3(),new THREE.Vector3()];
const clerkPreviousRotation = new THREE.Quaternion();
const clerkTargetRotation = new THREE.Quaternion();
import { firstSightWall, mourningHiddenByPartition } from './mourning-gaze.js';
import { catchGuard } from './clerk-grip.js';
import { clerkCaptureFrame } from './mourning-capture.js';
import { ordinaryLifeShot } from './shift-cinematics.js';
import * as THREE from 'three';
import { applyWorldWeather, attachIrradiance, createSurfaceSet, FootContacts, prepareSurfaceSets } from './surfaces.js';
import { practicalPasses, developField, selectSockets, stepSocket } from './practical-field.js';
import { decorateModels } from './models.js';
import { MAP_DRESSING, mountMapDressing } from './map-dressing.js';
import { InteriorBatches } from './dressing-visibility.js';
import { mountRoofSkyline, updateRoofSkyline } from './roof-skyline.js';
import { mountWestDistrict } from './west-district.js';
import { roofRain } from './roof-rain.js';
import { underPlant } from './district-sites.js';
import { mountNightService, serviceLighting, serviceMotion } from './night-service.js';
import { mountArchitecture, mountCityGround, mountDetail, mountFit, mountJunctions, mountRoofCorners, mountRoofSplices, mountSignTrays, mountThresholdDetail, mountUtilities } from './architecture-kit.js';
import { ARCHIVE_STAIR, createArchiveDoors } from './archive-access.js';
import { sceneDoorPlans } from './scene-doors.js';
import { sceneDoorFrame } from './scene-door-presentation.js';
import { mountSourcedDoors, isSharedSourcedDoorGeometry } from './sourced-doors.js';
import { isDetailedQuality, renderResolution } from './render-resolution.js';
import { planCityGround } from './city-ground-layout.js';
import { evidenceModel, evidenceStand, mountInspectionDetails } from './inspection-details.js';
import { mountEnvironment, mountRoofNurseries } from './environment-assets.js';
import { FrameBudget } from './frame-budget.js';
import { mountPhotoSurfaces, releasePhotos } from './photo-surfaces.js';
import { makeReflectionProbe, makeAtmosphere } from './lighting.js';
import { createCreature, isSharedCreatureGeometry, preloadCreatureAsset, updateCreature } from './creature.js';
import { prepareOpening, prepareScenery } from './opening-pass.js';
import { compileForView, makeOfficeProgramWarmup } from './office-phase-programs.js';
import { waitForRenderIdle } from './render-idle.js';
import { JanitorHands } from './janitor-hands.js';
import { BodyMotion } from './body-motion.js';
import { contactYaw, recoilView, sampleGhost } from './camera-motion.js';
import { mountBackroomsSet, preloadBackroomsSet } from './backrooms-set.js';
import { BACKROOMS_TRACK } from './backrooms-track.js';
import { AirEffects } from './air-effects.js';
import { mountServiceLift, poseServiceLift } from './service-lift.js';
import { LiftCab } from './lift-cab.js';
import { mountShellProfiles } from './shell-profiles.js';
import { dressLanding } from './lift-workshop.js';
import { liftLandingPose } from './lift-ride.js';
import { liftPassenger } from './lift-passenger.js';
import { createBloodMoon, updateBloodMoon } from './blood-moon.js';
import { MOON_DIRECTION } from './moon-state.js';
import { visionState } from './vision.js';
import { mountStationTrace } from './station-traces.js';
import { mountWorkstations, updateWorkstation } from './workstation-models.js';
import { hazardBeat, hazardInPhase, hazardPressure, rotorStep, stationAge, stationPose } from './machinery-motion.js';
import { hasArchiveWallSign, mountWallSigns } from './set-dressing.js';

// At these faces furniture or equipment occupies the ornamental fitting's depth.
// Coordinates describe the backing wall, not the walkable cell in front.
const ARCHIVE_OCCUPIED_FACES = new Set(['12/5/0/1','7/15/1/0','16/2/1/0','12/17/0/-1']);
import { mountArchiveInterior } from './archive-interior.js';
import { mountPlantSets, updatePlantSets } from './plant-sets.js';
import { dressArchitecture, makeChamferedBox } from './architectural-details.js';
import { mountCheckpointLamps } from './checkpoint-lamp.js';
import { decodeLevel, LEVELS, INTERIOR_WALL_HEIGHT, ROOF_WALL_HEIGHT } from './levels.js';
import { arrivalLiftFor, exitLiftFace, liftPortal } from './building-lift.js';

const TILE = 2.4;
const HALF = TILE / 2;
const EYE = 1.66;
const UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Vector3();
const FACES = [[0, -1], [1, 0], [0, 1], [-1, 0]];
const PHASE = { d: 'day', n: 'night' };
const PROPS = new Set(['.', 'G', 'H', 'J']);
const addedArchive = ({col,row}) => col >= 9 || row >= 12;
const BATCH_SECTOR = TILE * 8;
const WARM = new THREE.Color('#ffd8a5');
const COLD = new THREE.Color('#9bcfea');
const YELLOW = new THREE.Color('#ffb95a');
const PALE = new THREE.Color('#b8e8ff');
const SAFE = new THREE.Color('#72e6bf');
const BLOOD = new THREE.Color('#8d1c16');
const OFFICE_LIGHT = new THREE.Color('#e3ead4');
const OFFICE_EMERGENCY = new THREE.Color('#e56849');
const STATION_TITLES = [
  { A: 'PRESSURE', B: 'COOLING', C: 'INTERLOCK' },
  { A: 'REGISTER', B: 'CORRECTION', C: 'LUNCHBOX' },
  { A: 'FIRST BED', B: 'WEST BEDS', C: 'TANK FEED' }
];
const BOILER = {
  floor: '#696460', wall: '#6c6159', ceiling: '#4e453c', low: '#261c18',
  daySky: '#302520', nightSky: '#152230', steel: '#586263', accent: '#b36b30'
};
const OFFICE = {
  floor: '#606b66', wall: '#a1a79a', ceiling: '#6a6c63', low: '#2a2e2a',
  daySky: '#313731', nightSky: '#121f26', steel: '#626f74', accent: '#6b5147'
};
const ROOF = {
  floor: '#596467', wall: '#6b6d69', ceiling: '#515651', low: '#182425',
  daySky: '#8d6057', nightSky: '#1b3048', steel: '#60747a', accent: '#687057'
};

function random(seed) {
  let value = seed >>> 0;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function canvasTexture(width, height, paint) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  paint(image.getContext('2d'), width, height);
  const texture = new THREE.CanvasTexture(image);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function glowTexture() {
  return canvasTexture(96, 96, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,.85)');
    g.addColorStop(.18, 'rgba(255,255,255,.42)');
    g.addColorStop(.53, 'rgba(255,255,255,.10)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function spriteText(text, ink = '#fff4d4', caption = '') {
  return canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = '#10191de8';
    ctx.fillRect(2, 2, w - 4, h - 4);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(2, 2, w - 4, h - 4);
    ctx.fillStyle = ink;
    ctx.font = '700 40px monospace';
    ctx.fillText(text, 18, caption ? 57 : 78, 475);
    if (caption) {
      ctx.font = '25px monospace';
      ctx.fillText(caption, 19, 99, 460);
    }
  });
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);
const trimBox = makeChamferedBox();
const unitCylinder = new THREE.CylinderGeometry(.5, .5, 1, 24);
const unitSphere = new THREE.SphereGeometry(.5, 12, 8);
const unitPlane = new THREE.PlaneGeometry(1, 1);
const delta = new THREE.Vector3();
const transform = new THREE.Object3D();

class Batch {
  constructor(group) {
    this.group = group;
    this.buckets = new Map();
  }

  add(geometry, material, position, size, rotation = ZERO, color = null, profile = null) {
    const key = `${geometry.id}:${material.id}:${profile??""}`;
    let bucket = this.buckets.get(key);
    if (!bucket) {
      bucket = { geometry, material, entries: [], profile };
      this.buckets.set(key, bucket);
    }
    transform.position.set(...position);
    transform.scale.set(...size);
    // Local face rotations (e.g. instruments on side walls) use YXZ. Never
    // inherit the preceding instance's order for a plain {x,y,z} rotation.
    transform.rotation.set(rotation.x, rotation.y, rotation.z, rotation.order ?? 'XYZ');
    transform.updateMatrix();
    bucket.entries.push({ matrix: transform.matrix.clone(), color });
  }

  box(material, x, y, z, width, height, depth, angle = 0, color = null, profile = null) {
    this.add(unitBox, material, [x, y, z], [width, height, depth], { x: 0, y: angle, z: 0 }, color, profile);
  }

  trim(material, x, y, z, width, height, depth, angle) {
    this.add(trimBox, material, [x, y, z], [width, height, depth], { x: 0, y: angle, z: 0 });
  }

  pipe(material, from, to, diameter) {
    const direction = delta.subVectors(to, from);
    const length = direction.length();
    const middle = from.clone().lerp(to, .5);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(UP, direction.normalize());
    const rotation = new THREE.Euler().setFromQuaternion(quaternion);
    this.add(unitCylinder, material, [middle.x, middle.y, middle.z], [diameter, length, diameter], rotation);
  }

  build() {
    for (const { geometry, material, entries, profile } of this.buckets.values()) {
      const sectors = new Map();
      for (const entry of entries) {
        const x = entry.matrix.elements[12];
        const z = entry.matrix.elements[14];
        const sector = entries.length < 48 ? '' :
          Math.floor(x / BATCH_SECTOR) + '/' + Math.floor(z / BATCH_SECTOR);
        if (!sectors.has(sector)) sectors.set(sector, []);
        sectors.get(sector).push(entry);
      }
      for (const instances of sectors.values()) {
        const batch = new THREE.InstancedMesh(geometry, material, instances.length);
        // These objects never move. Each instance already holds its world placement.
        batch.matrixAutoUpdate = false;
        if(profile)batch.userData.shellProfile=profile;
        for (const [i, entry] of instances.entries()) {
          batch.setMatrixAt(i, entry.matrix);
          if (entry.color) batch.setColorAt(i, entry.color);
        }
        batch.castShadow = !material.isMeshBasicMaterial && material.userData.castShadow !== false;
        batch.receiveShadow = !material.isMeshBasicMaterial;
        batch.computeBoundingSphere();
        this.group.add(batch);
      }
    }
    this.buckets.clear();
  }
}

function mesh(group, geometry, material, position, scale) {
  const object = new THREE.Mesh(geometry, material);
  object.position.set(...position);
  object.scale.set(...scale);
  object.castShadow = !material.isMeshBasicMaterial && !material.transparent;
  object.receiveShadow = !material.isMeshBasicMaterial && !material.transparent;
  group.add(object);
  return object;
}

function standard(color, props = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness: .81, ...props });
}

function emit(color, strength = 1.3) {
  return standard(color, { emissive: color, emissiveIntensity: strength, roughness: .52 });
}

function tint(value) {
  return new THREE.Color().setScalar(.77 + value * .27);
}

const SKY_VERTEX = `
varying vec3 direction;
void main() {
  direction = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  gl_Position.z = gl_Position.w;
}
`;
const SKY_FRAGMENT = `
uniform float night;
uniform float blood;
uniform float time;
varying vec3 direction;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 w = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1,0)), w.x), mix(hash(i + vec2(0,1)), hash(i+1.0), w.x), w.y);
}
float fbm(vec2 p) {
  mat2 turn = mat2(.86, .51, -.51, .86);
  float value = 0.;
  float weight = .54;
  for (int i = 0; i < 5; i++) {
    value += noise(p) * weight;
    p = turn * p * 2.06 + vec2(24.7, 17.4);
    weight *= .5;
  }
  return value;
}
void main() {
  vec3 d = normalize(direction);
  float h = max(d.y, 0.0);
  // The amber break stays low under an ash front, not an open sunset.
  vec3 sunset = mix(vec3(.31,.165,.091), vec3(.045,.075,.093), smoothstep(.04,.64,sqrt(h)));
  vec3 darkness = mix(vec3(.11,.025,.022), vec3(.035,.006,.008), smoothstep(0.,.63,sqrt(h)));
  vec3 sun = normalize(vec3(-.64,.15,-.75));
  vec3 moon = normalize(vec3(${MOON_DIRECTION.x},${MOON_DIRECTION.y},${MOON_DIRECTION.z}));
  float sundot = max(dot(d,sun),0.0);
  float moondot = max(dot(d,moon),0.0);
  sunset += vec3(.45,.19,.058) * pow(sundot,8.0) * (1.0 - h * .68);
  sunset += vec3(5.0,2.45,.85) * smoothstep(.99954,.99976,sundot);
  darkness += mix(vec3(.42,.045,.03), vec3(.92,.06,.038), blood) * pow(moondot,14.0);
  darkness += mix(vec3(1.55,.18,.11), vec3(2.75,.155,.075), blood) * smoothstep(.99962,.99984,moondot);
  float corona = pow(moondot, 4.0) * smoothstep(.12, .55, h);
  darkness += mix(vec3(.28,.035,.025), vec3(.70,.05,.032), blood) * corona;
  vec3 sky = mix(sunset,darkness,night);

  vec2 plane = d.xz / max(d.y + .115, .08);
  vec2 p = plane * vec2(1.7, 1.42) + vec2(time * .014, -time * .007);
  float clumps = fbm(p);
  float front = smoothstep(.33, .61, clumps) * smoothstep(.016,.135,h);
  float obliqueLight = max(0.0, clumps - fbm(p + vec2(.19,.13))) * 3.2;
  float underlit = pow(sundot,6.) * (1.0-smoothstep(.08,.37,h));
  vec3 cloudDay = mix(vec3(.038,.048,.051),vec3(.36,.224,.151),clamp(obliqueLight * .43 + underlit * .48,0.,1.));
  vec3 cloudNight = mix(vec3(.045,.012,.012),vec3(.16,.045,.038),clamp(obliqueLight,0.,1.));
  cloudNight = mix(cloudNight, cloudNight * vec3(1.45,.72,.64) + vec3(.025,.002,.001), blood * .45);
  sky = mix(sky, mix(cloudDay,cloudNight,night), front * .95);
  float highSheet = smoothstep(.46,.73, fbm(plane * vec2(4.9, .92) - vec2(time * .015,11.0)));
  sky += highSheet * smoothstep(.04,.13,h) * mix(vec3(.041,.046,.044),vec3(.008,.022,.025),night) * (1.0-front);
  vec2 stars = vec2(atan(d.z,d.x)/6.283185 + .5,h) * vec2(860.0,385.0);
  float star = (1.0 - smoothstep(.04,.15,length(fract(stars)-.5))) * step(.993,hash(floor(stars)));
  sky += mix(vec3(.45,.16,.14), vec3(.62,.10,.07), blood) * star * night * smoothstep(.12,.31,h) * (1.0-front);
  gl_FragColor = vec4(sky,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
const POST_VERTEX = `
varying vec2 coords;
void main() { coords = uv; gl_Position = vec4(position.xy * 2.0, 0.0, 1.0); }
`;
const POST_FRAGMENT = `
uniform sampler2D frameTex;
uniform sampler2D depthTex;
uniform sampler2D shaftsTex;
uniform vec2 texel;
uniform float nearPlane;
uniform float farPlane;
uniform float shafts;
uniform float effects;
uniform float night;
uniform float shift;
uniform float life;
uniform float lifeJitter;
uniform float blood;
uniform float bloodMoon;
uniform float bloodEdge;
uniform float hitPulse;
varying vec2 coords;
// The same six directions as cos/sin(.37), stepping by 1.0472 radians.
const vec2 contactDirections[6] = vec2[6](
  vec2(.932327330, .361615449), vec2(.152993128, .988227248),
  vec2(-.779334784, .626607776), vec2(-.932324767, -.361622065),
  vec2(-.152986094, -.988228321), vec2(.779339433, -.626601934)
);
float eyeDepth(vec2 uv) {
  float d = texture2D(depthTex, uv).r;
  return nearPlane * farPlane / (farPlane - d * (farPlane - nearPlane));
}
float contact(vec2 uv, float depth) {
  vec2 nearR = texel * clamp(20.0 / max(depth, 1.0), 1.5, 9.0);
  vec2 wideR = texel * clamp(56.0 / max(depth, 1.2), 3.0, 24.0);
  float nearOccl = 0.0;
  float wideOccl = 0.0;
  for (int i = 0; i < 6; i++) {
    float dn = depth - eyeDepth(uv + contactDirections[i] * nearR);
    nearOccl += smoothstep(.022, .11, dn) * (1.0 - smoothstep(.24, .65, dn));
    float dw = depth - eyeDepth(uv + contactDirections[i] * wideR);
    wideOccl += smoothstep(.05, .20, dw) * (1.0 - smoothstep(.45, 1.18, dw));
  }
  return clamp((nearOccl * .62 + wideOccl * .46) / 6.0, 0.0, 1.0);
}
vec3 glowSample(vec2 uv) {
  vec3 color = texture2D(frameTex, uv).rgb;
  float brightness = max(max(color.r,color.g),color.b);
  return color * smoothstep(.52, 2.1, brightness);
}
// Stable, irregular lens-edge deposits. The middle of the view is never tinted
// or resampled by injury, even when the player has one integrity point left.
float woundPatch(vec2 uv, vec2 center, vec2 radius, float seed) {
  vec2 shape = (uv - center) / radius;
  float a = atan(shape.y, shape.x);
  float outline = .78 + .14 * sin(a * 7.0 + seed) + .075 * sin(a * 17.0 - seed);
  return 1.0 - smoothstep(outline - .09, outline + .035, length(shape));
}
float woundEdge(vec2 uv) {
  float margin = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  float edge = 1.0 - smoothstep(.12, .28, margin);
  float patches = woundPatch(uv, vec2(.018, .17), vec2(.095, .19), .7)
    + woundPatch(uv, vec2(.985, .31), vec2(.10, .16), 2.8)
    + woundPatch(uv, vec2(.035, .88), vec2(.13, .105), 4.4)
    + woundPatch(uv, vec2(.97, .91), vec2(.10, .15), 1.3)
    + woundPatch(uv, vec2(.27, .995), vec2(.14, .055), 3.6);
  float drops = woundPatch(uv, vec2(.085, .71), vec2(.012, .045), 2.1)
    + woundPatch(uv, vec2(.93, .53), vec2(.011, .046), 3.2)
    + woundPatch(uv, vec2(.72, .965), vec2(.041, .014), 1.8);
  return clamp((patches + drops * .7) * edge, 0.0, 1.0);
}
void main() {
  vec2 uv = coords;
  vec2 center = uv - .5;
  float range = length(center);
  float ripple = 0.0;
  if (shift > 0.0) {
    float surge = length(center * vec2(1.32, .90));
    float edge = abs(surge - (1.0 - shift) * .83);
    ripple = shift * (1.0 - smoothstep(.004, .046, edge)) * (.72 + .28 * abs(center.y * 2.0));
  }
  vec2 sampleUv = uv + center * lifeJitter;
  vec3 base = texture2D(frameTex, sampleUv).rgb;
  if (life > .0) {
    float spread = .0025 * life;
    base.r = texture2D(frameTex, sampleUv + center * spread).r;
    base.b = texture2D(frameTex, sampleUv - center * spread).b;
  }
  if (shift > .15 && effects > .5) {
    // A brief change in reflected light travels along the surfaces in this phase.
    float distanceToWall = eyeDepth(sampleUv);
    float radius = .18 + 22.0 * (1.0 - shift) * (1.0 - shift);
    float band = (1.0 - smoothstep(.12, .32 + radius*.055, abs(distanceToWall-radius))) * shift;
    vec3 bounce = mix(vec3(.23,.12,.037),vec3(.06,.17,.23),night);
    base += bounce * band * (.16 + min(1.0, dot(base,vec3(.3,.59,.11))));
  }
  if (effects > .5) {
    float depth = eyeDepth(sampleUv);
    if (depth < 23.0) {
      float ao = contact(sampleUv, depth);
      base *= mix(vec3(1.0), vec3(.44, .48, .54), ao * .62);
    }
  }
  // Compact normalized bloom. Widely separated bright taps used to draw
  // obvious duplicate lamp/window edges, even with a perfectly still camera.
  vec2 glowRadius = texel * 1.6;
  vec3 glow = glowSample(sampleUv) * .16;
  for (int i = 1; i <= 3; i++) {
    float weight = i == 1 ? .12 : i == 2 ? .065 : .025;
    vec2 offset = glowRadius * float(i);
    glow += (glowSample(sampleUv + vec2(offset.x, 0.0))
           + glowSample(sampleUv - vec2(offset.x, 0.0))
           + glowSample(sampleUv + vec2(0.0, offset.y))
           + glowSample(sampleUv - vec2(0.0, offset.y))) * weight;
  }
  base += glow * mix(vec3(.16, .12, .085), vec3(.10, .14, .17), night);
  if (shafts > .5) base += texture2D(shaftsTex, sampleUv).rgb * .72;
  float luma = dot(base, vec3(.299, .587, .114));
  // Filmic split-toning: cool steel shadows, warm tungsten highlights.
  vec3 shadowTone = mix(vec3(.88, .94, 1.04), vec3(.78, .92, 1.08), night);
  vec3 highlightTone = mix(vec3(1.06, 1.01, .94), vec3(.93, 1.01, 1.08), night);
  base *= mix(shadowTone, highlightTone, smoothstep(.04, .58, luma));
  base *= mix(.85, 1.13, smoothstep(.012, .32, luma));
  float vignette = 1.0 - smoothstep(.22,.77,range) * (.22+.13*night+.27*life);
  base *= vignette;
  base = mix(base, base * vec3(1.22, .58, .52), blood * .62);
  base = mix(base, base * vec3(1.34, .79, .72), bloodMoon * .16);
  base = mix(base,base*vec3(.81,1.01,1.12),night*.38 * (1.0 - blood));
  base += mix(vec3(.085, .052, .028), vec3(.019, .053, .073), night) * ripple;
  if (bloodEdge > .001) {
    float stain = woundEdge(uv) * bloodEdge;
    // Dark dried red sits on the glass; a fresh hit adds a small wet highlight.
    vec3 pigment = mix(vec3(.095,.014,.020), vec3(.23,.017,.020), hitPulse * .46);
    base = mix(base, pigment + base * .23, stain * .91);
  }
  gl_FragColor = vec4(max(base,0.),1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export class Visual {
  constructor(canvas) {
    this.canvas = canvas;
    this.frameBudget = new FrameBudget();
    this.desktopPointer = matchMedia('(pointer: fine)');
    this.overlayFrame = null;
    this.wasPlaying = false;
    this.menuTime = 0;
    this.scene = new THREE.Scene();
    this.scene.matrixAutoUpdate = false;
    this.camera = new THREE.PerspectiveCamera(66, 1, .045, 143);
    // Only a full-screen colour pass reaches the canvas. Resolve geometry
    // once, in the multisampled HDR target shared by play and the film.
    this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.shadowTime = -1;
    this.shadowPosition = new THREE.Vector3();
    canvas.ownerDocument.addEventListener('visibilitychange', () => {
      if (!canvas.ownerDocument.hidden) this.overlayFrame = null;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.overlayFrame = null;
      this.shadowTime = -1;
      this.phasePrograms = null;
    });
    this.renderer.setClearColor('#11181d');
    this.probes = new Map();
    this.atmosphere = makeAtmosphere();
    this.janitorHands = new JanitorHands(this.camera);
    this.bodyMotion = new BodyMotion();
    this.footContacts = new FootContacts();
    this.liftCab = new LiftCab();
    this.scene.add(this.liftCab.group);
    this.bloodMoon = createBloodMoon();
    this.scene.add(this.bloodMoon.group);
    this.moonBlood = 0;
    this.bloodFog = new THREE.Color('#4a1418');
    this.liftMotion = 0;
    this.rig = new THREE.Group();
    this.scene.add(this.rig, this.camera);
    // Keep shader signatures stable through the lift doors and the red archive.
    // These are sockets for the real lamp and portrait key, not extra fill.
    this.archiveKey = new THREE.SpotLight('#e4dad0',0,8,.64,.72,2);
    this.archiveKey.position.set(0,1,0);
    this.rig.add(this.archiveKey, this.archiveKey.target, this.liftCab.cabLight);
    this.fill = new THREE.HemisphereLight('#b7c6cf', '#2a221c', .68);
    this.rim = new THREE.DirectionalLight('#ffd9a4', 1.6);
    this.rim.position.set(-24, 39, -42);
    this.rim.shadow.mapSize.set(1024, 1024);
    this.rim.shadow.bias = -.0005;
    this.rim.shadow.normalBias = .03;
    this.rim.shadow.radius = 2.4;
    this.rim.shadow.camera.near = 6;
    this.rim.shadow.camera.far = 110;
    this.rim.shadow.camera.left = -24;
    this.rim.shadow.camera.right = 24;
    this.rim.shadow.camera.top = 24;
    this.rim.shadow.camera.bottom = -24;
    this.rig.add(this.fill, this.rim, this.rim.target);
    this.lamp = new THREE.SpotLight('#fff0d3', 14, 28, Math.PI / 4.6, .74, 1.72);
    this.lamp.shadow.mapSize.set(2048, 2048);
    this.lamp.shadow.bias = -.00048;
    this.lamp.shadow.normalBias = .024;
    this.lamp.shadow.radius = 2.6;
    this.lamp.shadow.camera.near = .11;
    this.lamp.shadow.camera.far = 24;
    this.rig.add(this.lamp, this.lamp.target);
    this.eyeFill = new THREE.PointLight('#bbb294', .8, 4.6, 1.3);
    this.rig.add(this.eyeFill);
    this.nearLights = Array.from({ length: 5 }, () => {
      const light = new THREE.PointLight('#ffe4ba', 0, 12, 1.7);
      this.rig.add(light);
      return light;
    });
    const hdr = this.renderer.extensions.has('EXT_color_buffer_float');
    const gl = this.renderer.getContext();
    const sampleFormats = gl.getInternalformatParameter(gl.RENDERBUFFER, hdr ? gl.RGBA16F : gl.RGBA8, gl.SAMPLES);
    this.maxFrameSamples=sampleFormats?.length ? Math.min(2, sampleFormats[0]) : 0;
    this.frameTarget = new THREE.WebGLRenderTarget(1, 1, {
      minFilter: THREE.LinearFilter, type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType,
      samples: this.maxFrameSamples,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType)
    });
    // Clone before the first resize. This 1 px pass must match the main
    // framebuffer format without sharing any of its colour or depth data.
    this.bindingTarget = this.desktopPointer.matches ? this.frameTarget.clone() : null;
    this.postScene = new THREE.Scene();
    this.grade = new THREE.ShaderMaterial({
      uniforms: {
        frameTex: { value: this.frameTarget.texture }, texel: { value: new THREE.Vector2(1, 1) },
        depthTex: { value: this.frameTarget.depthTexture }, shaftsTex: { value: this.atmosphere.target.texture },
        nearPlane: { value: this.camera.near }, farPlane: { value: this.camera.far },
        shafts: { value: 0 }, effects: { value: 1 },
        night: { value: 0 }, shift: { value: 0 }, life: { value: 0 },
        lifeJitter: { value: 0 }, blood: { value: 0 }, bloodMoon: { value: 0 },
        bloodEdge: { value: 0 }, hitPulse: { value: 0 }
      },
      vertexShader: POST_VERTEX, fragmentShader: POST_FRAGMENT,
      depthTest: false, depthWrite: false
    });
    this.postScene.add(new THREE.Mesh(unitPlane, this.grade));
    this.postCamera = new THREE.Camera();
    this.glow = glowTexture();
    this.stage = null;
    this.view = new THREE.Vector3();
    this.captureTarget = new THREE.Vector3();
    this.last = null;
    this.velocity = 0;
    this.walk = 0;
    this.nightBlend = 0;
    this.creatureExposure = 1;
    this.size = [0, 0, 0];
  }

  load(level, decoded, inLift=false) {
    const direct = !inLift && this.desktopPointer.matches &&
      this.renderer.extensions.has('KHR_parallel_shader_compile');
    const title = direct && !this.stage && level.id === 'boiler';
    this.opening = null;
    this.scenery = null;
    const waiting = level.id === 'office' ? this.waitingOffice : null;
    this.waitingOffice = null;
    if (this.stage) this.clearStage(inLift);
    this.linkIncoming = true;
    this.incoming = new ArrivalPass();
    this.lightFields = [];
    this.pendingField = null;
    this.frameBudget.resetMeasurement();
    this.overlayFrame = null;
    this.phasePrograms = null;
    this.sky = null;
    this.bloodMoon.group.visible = false;
    this.decoded = decoded;
    this.crimson = Boolean(level.crimson);
    this.archiveKey.intensity = 0;
    this.requiresMourningFigure = Boolean(level.mourning);
    this.preloadTransfer = level.id === 'office' || this.crimson;
    this.theme = ['boiler', 'office', 'roof'].indexOf(level.theme || level.id);
    if (this.theme < 0) this.theme = /roof|garden|antenna/i.test(level.id) ? 2 : /office|archive/i.test(level.id) ? 1 : 0;
    if (level.mourning) this.prepareMourningAsset();
    else void preloadCreatureAsset();
    this.palette = [BOILER, OFFICE, ROOF][this.theme];
    const outdoors = this.theme === 2;
    if (!this.probes.has(outdoors)) this.probes.set(outdoors, makeReflectionProbe(outdoors));
    this.scene.environment = this.probes.get(outdoors);
    this.stage = new THREE.Group();
    this.stage.matrixAutoUpdate = false;
    this.scene.add(this.stage);
    this.objects = new Map();
    const arrival = arrivalLiftFor(level, decoded);
    this.liftPortals = [
      ...(arrival ? [{ tile: decoded.get(arrival.col, arrival.row), face: arrival.face }] : []),
      { tile: decoded.exit, face: exitLiftFace(decoded) },
    ];
    this.interiorBatches = level.id === 'boiler' || level.id === 'office'
      ? new InteriorBatches(decoded, this.liftPortals) : null;
    this.departureLift = null;
    this.ambience = [];
    this.serviceKit = null;
    this.fixtureSlots = this.nearLights.map(()=>({source:null,pending:null,want:false,level:0}));
    this.fieldNight = {value:this.crimson?1:0};
    this.weatherClock={value:0};
    this.fixtureOrigin = null;
    this.fixtureSearchTime = -Infinity;
    this.kinetics = [];
    this.safeLamps = [];
    this.roomLeaves = [];
    this.sceneDoorHolders = [];
    this.roomPerformances = [];
    this.thresholdDetail = new Map();
    this.stairCameraY = null;
    this.localTextures = [];
    this.last = null;
    this.velocity = 0;
    this.walk = 0;
    this.nightBlend = this.crimson ? 1 : 0;
    this.janitorHands.reset();
    this.bodyMotion.reset();
    this.creatureExposure = 1;
    this.shadowTime = -1;
    this.ghosts = new Map();
    this.fogWarm = new THREE.Color(this.palette.daySky);
    this.fogCold = new THREE.Color(this.crimson ? '#101219' : this.palette.nightSky);
    this.scene.background = this.fogWarm.clone();
    this.scene.fog = new THREE.FogExp2(this.fogWarm, this.theme === 2 ? .019 : .058);
    if (!this.startedBake && this.desktopPointer.matches) {
      this.startedBake = true;
      prepareSurfaceSets([BOILER, OFFICE, ROOF], this.theme);
    }
    this.materials = this.makeMaterials();
    this.materials.floor.userData.castShadow = false;
    this.groups = { neutral: this.stage, day: new THREE.Group(), night: new THREE.Group() };
    this.groups.day.matrixAutoUpdate = false;
    this.groups.night.matrixAutoUpdate = false;
    this.stage.add(this.groups.day, this.groups.night);
    this.batches = {
      neutral: new Batch(this.groups.neutral), day: new Batch(this.groups.day), night: new Batch(this.groups.night)
    };
    this.archiveTube = this.archiveBulkhead = null;
    if (this.theme === 1 && level.id !== 'backrooms') {
      this.archiveFixtures = [];
      this.archiveFixtureFallback = new THREE.Group();
      this.batches.archiveFixture = new Batch(this.archiveFixtureFallback);
      this.stage.add(this.archiveFixtureFallback);
    }

    const steps = this.assembleLanding({ level, decoded, inLift, waiting, arrival, outdoors });
    this.incoming.begin(steps, inLift);
    if (title) this.opening = prepareOpening(this);
    this.scenery = direct && (outdoors || level.id === 'office') ? prepareScenery(this) : this.opening;
  }

  // One construction order for chapter selection, play and lift travel.
  // Yields are safe boundaries between complete batches of geometry.
  *assembleLanding({ level, decoded, inLift, waiting, arrival, outdoors }) {
    if (level.id === 'backrooms') {
      releasePhotos(this, null);
      this.fogWarm.set('#686344');
      this.fogCold.set('#384c50');
      this.air = new AirEffects(this.stage);
      this.liftLeaves = this.door = this.doorMount = this.doorLight = null;
      this.arrivalDoorMount = this.arrivalDoorLeft = this.arrivalDoorRight = this.arrivalDoorLight = null;
      this.sky = null;
      if (this.bloodMoon) this.bloodMoon.group.visible = false;
      this.backroomsSet = mountBackroomsSet(this, BACKROOMS_TRACK);
      yield;
      this.makeSceneDoors(level, decoded);
      if (arrival) this.makeArrivalLift(arrival);
      this.makeArrivalLift({ tileX: decoded.exit.x, tileZ: decoded.exit.z, face: [0, -1], code: 'B½' }, true);
      Object.values(this.batches).forEach(batch => batch.build());
      this.addCreature('transfer-pursuer', 0);
      this.workstationsReady = this.surfacesReady = Promise.resolve();
      this.sourcedDoorsReady = mountSourcedDoors(this);
      this.environmentReady = Promise.all([this.backroomsSet.ready, this.sourcedDoorsReady]);
      const stage = this.stage;
      this.environmentReady.then(() => { if (this.stage === stage) { this.overlayFrame = null; this.linkIncoming=true; } });
      return;
    }

    this.architecture = new Map();
    this.junctions = new Map();
    this.utilities = new Map();
    this.detail = new Map();
    this.fit = new Map();
    this.thresholdDetail = new Map();
    this.signMounts = new Map();
    this.roofCorners = new Map();
    this.roofSplices = new Map();
    this.cityGround = new Map();
    this.cityGroundFallback = this.cityLamp = null;
    this.inspection = [];
    this.serviceCores=this.theme===2?new Set():serviceCores(decoded);
    for (const wall of decoded.walls) this.makeWall(wall);
    yield;
    for (const floor of decoded.floors) this.makeFloor(floor);
    yield;
    if (decoded.shortcut) this.markShortcut(decoded.shortcut.pads);
    this.roofNurseries = [];
    this.mapDressing = new Map();
    const nurseryFallback = new THREE.Group();
    if (this.theme === 2) {
      nurseryFallback.name = 'Nursery box fallback';
      this.stage.add(nurseryFallback);
      this.batches.nurseryFallback = new Batch(nurseryFallback);
    }
    this.makePropClusters();
    yield;
    if (this.crimson) this.makeArchiveWing();
    this.makeArrival();
    const serviceEquipmentReady = yield* decorateModels(this);
    yield;
    mountWallSigns(this, TILE);
    const lampFallback = new THREE.Group();
    this.stage.add(lampFallback);
    this.batches.lampFallback = new Batch(lampFallback);
    for (const lamp of decoded.lamps) this.makeSafeLamp(lamp);
    for (const station of decoded.stations) this.makeStation(station);
    if (decoded.power) this.makeStation(decoded.power, true);
    this.stationTrace = mountStationTrace(this);
    for (const clue of decoded.clues) this.makeClue(clue);
    for (const note of decoded.notes || []) this.makePhonographMarker(note);
    for (const hazard of decoded.hazards) this.makeHazard(hazard);
    this.air = new AirEffects(this.stage);
    this.liftLeaves = null;
    this.arrivalDoorMount = this.arrivalDoorLeft = this.arrivalDoorRight = this.arrivalDoorLight = null;
    this.makeSceneDoors(level, decoded);
    this.makeDoorRooms(decoded);
    yield;
    this.makeDoor(decoded.exit);
    const arrivalLift = arrivalLiftFor(level, decoded);
    if (arrivalLift) this.makeArrivalLift(arrivalLift);
    this.skyline = null;
    if (this.theme === 2) this.makeSkyline();
    yield;
    serviceLighting(this);
    this.pendingField = practicalPasses(decoded, this.ambience.slice(), this.mapDressing, this.theme);
    if (!inLift) this.bakeLight();
    Object.values(this.batches).forEach(batch => batch.build());
    if (this.interiorBatches) {
      for (const key of ['neutral', 'day', 'night']) {
        for (const mesh of this.batches[key].group.children) {
          if (mesh.isInstancedMesh) this.interiorBatches.trackMesh(mesh);
        }
      }
    }
    this.makeParticles();
    yield;
    if (this.crimson && decoded.ghosts[0]) {
      // Give the first silhouette a neutral practical, not luminous skin or fabric.
      const tile = decoded.ghosts[0];
      const practical = this.archiveKey;
      practical.intensity = 22;
      practical.position.set(tile.x-.71,2.63,tile.z+1.08);
      practical.target.position.set(tile.x,1.27,tile.z);
    }
    this.workstationsReady = this.crimson ? Promise.resolve() : mountWorkstations(this);
    this.environmentReady = Promise.all([
      serviceEquipmentReady, mountEnvironment(this), mountArchiveInterior(this), mountPlantSets(this), mountCheckpointLamps(this, lampFallback),
      mountRoofNurseries(this, nurseryFallback), mountMapDressing(this), mountRoofSkyline(this),mountNightService(this),mountWestDistrict(this),
      mountArchitecture(this), mountInspectionDetails(this), mountJunctions(this), mountUtilities(this), mountDetail(this), mountFit(this), mountSignTrays(this), mountRoofCorners(this), mountRoofSplices(this), mountCityGround(this), mountThresholdDetail(this), mountShellProfiles(this)
    ]);
    this.surfacesReady = mountPhotoSurfaces(this);
    yield;
    this.sourcedDoorsReady = mountSourcedDoors(this);
    const stage = this.stage;
    const redraw = () => { if (this.stage === stage) { this.overlayFrame = null; this.linkIncoming=true; } };
    const creature = level.mourning ? this.mourningAsset : preloadCreatureAsset();
    const tool = outdoors ? this.janitorHands.loadWrench() : null;
    for (const ready of [this.environmentReady, this.workstationsReady, this.surfacesReady, this.sourcedDoorsReady, this.liftReady, creature, tool]) ready?.then(redraw, redraw);
    // Sculpt both phases at chapter entry so Shift never has to build a mesh.
    for (const [index, tile] of decoded.ghosts.entries()) {
      this.addCreature(tile.col + '/' + tile.row, index, level.mourning ? 'mourning' : null, waiting?.[index]);
      if (!waiting?.[index]) yield;
    }
  }

  addCreature(key, index, kind, ready) {
    const actor = ready ?? createCreature(index, this.theme, this.renderer, kind, this.crimson);
    actor.group.visible = false;
    this.stage.add(actor.group);
    this.ghosts.set(key, actor);
    return actor;
  }

  prepareOfficeCast() {
    // A full line of clerks has thousands of joints. Fit one fresh skeleton
    // per idle turn, off-scene. No actor is simulated, lit or drawn early.
    const waiting = this.waitingOffice = [];
    const asset = this.mourningAsset ?? this.prepareMourningAsset();
    if (!this.desktopPointer.matches) return;
    const fit = async () => {
      if (!await asset || waiting !== this.waitingOffice) return;
      const office = LEVELS.find(level => level.id === 'office');
      const count = decodeLevel(office).ghosts.length;
      for (let i = 0; i < count; i++) {
        if (this.officeExpress) await new Promise(requestAnimationFrame);
        else await waitForRenderIdle();
        if (waiting !== this.waitingOffice || this.renderer.getContext().isContextLost()) return;
        waiting.push(createCreature(i, 1, this.renderer, 'mourning'));
      }
    };
    void fit().catch(() => {}); // Normal entry creates any unfinished actors.
  }

  prepareMourningAsset(request = preloadMourningFigure()) {
    this.mourningAsset = request;
    // Stream shared maps on approach. The landing pass binds the actual
    // fitted cast, so the loader never draws a second, uncostumed figure.
    if (this.desktopPointer.matches) {
      request.then(ready => {
        if (ready) prepareMourningTextures(this.renderer, () => this.officeExpress || this.sealed);
      });
    }
    return request;
  }

  creatureReadiness() {
    if (this.incoming?.assembly || this.opening?.pending) return { status: 'loading' };
    if (!this.requiresMourningFigure) {
      for (const actor of this.ghosts.values()) if (!actor.body) return { status: 'loading' };
      return { status: 'ready' };
    }
    const asset = mourningFigureLoadState();
    if (asset.status !== 'ready') return asset;
    const actors = [...this.ghosts.values()].filter(actor => actor.kind === 'mourning');
    const failed = actors.find(actor => actor.assetError);
    if (failed) return { status: 'error', error: failed.assetError.message };
    return { ...asset, status: actors.every(actor => actor.pose) ? 'ready' : 'loading' };
  }

  retryCreatureAsset() {
    const retry = this.prepareMourningAsset(retryMourningFigure());
    retry.then(() => { this.overlayFrame = null; });
    return retry;
  }

  preparePhasePrograms() {
    if (!this.desktopPointer.matches) return;
    const { renderer, stage } = this;
    const office = this.theme === 1;
    if (this.phasePrograms || !renderer.extensions.has('KHR_parallel_shader_compile')) return;
    const actors = [...this.ghosts.values()];
    const sharedCast = office && this.scenery;
    const nightActors = office && !sharedCast ? this.decoded.ghosts.filter(tile => tile.phase === 'night')
      .map(tile => this.ghosts.get(tile.col + '/' + tile.row)).filter(Boolean) : [];
    const targets = [...nightActors, this.groups.night, this.groups.day];
    if (!this.opening?.pending) {
      // A direct visit can link the two LODs of one fitted clerk. All
      // thirty use the same programs, with independent bones and uniforms.
      const cast = sharedCast ? actors.slice(0, 1) : actors.filter(actor => !nightActors.includes(actor));
      targets.push(this.air.mesh, ...cast);
    }
    targets.push(this.liftCab.group);
    // These layouts can first enter the frustum mid-turn or at nightfall.
    if (this.rain) targets.unshift(this.rain);
    if (this.opening) targets.unshift(this.janitorHands.group, this.janitorHands.counterHand);
    if (this.theme === 2) targets.unshift(this.bloodMoon.group);
    if (this.stationTrace) targets.unshift(this.stationTrace);
    const isCurrent = () => this.stage === stage && this.phasePrograms === task &&
      isDetailedQuality(this.renderQuality) && !renderer.getContext().isContextLost();
    const schedule = this.opening ? waitForRenderIdle : () => new Promise(requestAnimationFrame);
    const finishProgram = this.scenery?.finish ?? makeOfficeProgramWarmup(renderer, stage, this.rig, this.lamp.shadow, isCurrent, schedule);
    // The perforated condenser grille first enters the headlamp's shadow
    // frustum a step outside the lift. Prepare its alpha-tested depth pass
    // independently so other shaders never wait for the scenery download.
    if (this.theme === 2) {
      void this.environmentReady.then(() => {
        if (!isCurrent()) return;
        // The sun and lamp both cast shadows here. Use the fitted nursery
        // boxes and grille, which replace their stand-ins as the lift moves.
        if (this.sealed) return finishProgram(stage, { shadowsOnly: true });
        const grille = stage.getObjectByName('Environment asset: roof-condenser');
        if (grille) return finishProgram(grille);
      }).catch(() => { /* The normal visible draw still links the material. */ });
    }
    const prepare = async (target) => {
      if (target === this.janitorHands.group) {
        await this.janitorHands.ready;
        if (!isCurrent()) return;
      }
      if (target === this.liftCab.group) {
        await this.sourcedDoorsReady;
        if (!isCurrent()) return;
        target = this.liftModels();
      }
      if (target === this.groups.night || target === this.groups.day) target = phaseAssemblies(target);
      const actor = target.group ? target : null;
      const authored = actor && await (actor.kind === 'mourning' ? preloadMourningFigure() : preloadCreatureAsset());
      await schedule();
      if (this.stage !== stage || this.phasePrograms !== task || renderer.getContext().isContextLost()) return;
      if (!isDetailedQuality(this.renderQuality)) {
        this.phasePrograms = null;
        return;
      }
      if (actor && authored && !actor.group.userData.authoredCreature) updateCreature(actor, { time: 0 });
      const group = actor?.group ?? target;
      await compileForView(this, group);
      if (!isCurrent()) return;
      await finishProgram(group);
    };
    const start = async () => {
      // On chapter entry the room can enter view all at once. The title
      // and moving lift have their own budgets for staggered preparation.
      if (this.scenery && !this.opening) return Promise.all(targets.map(prepare));
      for (const target of targets) {
        await prepare(target);
        if (!isCurrent()) break;
      }
    };
    const task = start().catch(() => {});
    this.phasePrograms = task;
  }

  prepareLanding(elapsed) {
    // With a fully opaque film leader there is no use drawing the boiler
    // room to the canvas. Spend the time staging only pending resources.
    const batch = this.incoming;
    if (!batch) return;
    if (!this.linkIncoming && !batch.links.length && !batch.reflect.size && !batch.textures.size) {
      // Use the quiet booth shots, after loading and before the cast enters.
      // An immediate skip takes the regular render path without a catch-up.
      if (elapsed >= 2.1 && elapsed < 5.65 && this.opening && !this.opening.pending) batch.bindOpening(this);
      return;
    }
    const previous = this.renderer.getRenderTarget();
    try {
      this.renderer.setRenderTarget(this.frameTarget);
      this.linkIncomingMaterials(null, true);
      this.sealed = true;
    } finally {
      this.renderer.setRenderTarget(previous);
    }
  }

  liftModels() {
    // The same scan is used at all shutter widths. Link a single copy with
    // the live shadow rig before a quick departure brings it into frame.
    const group = new THREE.Group();
    const shutter = this.door?.userData.curtain ??
      this.sceneDoorHolders.find(holder => holder.userData.curtain)?.userData.curtain;
    if (shutter) group.children.push(shutter);
    group.children.push(this.liftCab.group);
    return group;
  }

  firstShiftModels() {
    // The title hides both wrists and may cull an entire actor. Link their
    // real scene variants alongside the film, without changing visibility.
    const group = this.liftModels();
    group.children.push(this.janitorHands.group, this.janitorHands.counterHand);
    if (this.theme === 0 && !this.backroomsSet) {
      for (const actor of this.ghosts.values()) {
        if (!actor.group.userData.authoredCreature) updateCreature(actor, { time:0 });
        group.children.push(actor.group);
      }
    }
    return group;
  }

  linkIncomingMaterials(ride, sealed) {
    if (this.pendingField) {
      this.bakeLight(sealed ? performance.now()+1.95 : Infinity);
      if (this.pendingField) return;
    }
    const {renderer}=this;
    if (!renderer.extensions.has('KHR_parallel_shader_compile')) return;
    const incoming=this.incoming;
    if (ride && !ride.swapped && this.carPrimed !== ride && ride.elapsed > .42 && ride.elapsed < 1.20 &&
        (ride.to === 'roof') !== (this.theme === 2) && this.lamp.castShadow) {
      this.carPrimed = ride;
      primeCar(this,ride);
    } else if (ride && !ride.swapped && this.carPrimed === ride && incoming.reflect.size) {
      incoming.advance(this);
    }
    if (sealed && this.linkIncoming) {
      // The cab conceals the player's hands and the room can cull the
      // distance LOD of an actor. Link both layouts without drawing either.
      if (this.theme === 2) incoming.collect(this.bloodMoon.group, true, true);
      incoming.collect(this.janitorHands.group,true,true);
      incoming.collect(this.janitorHands.counterHand,true,true);
      incoming.collect(this.liftModels(),true,true);
      // The opening has a dedicated, shared strip upload for the cast.
      // Never race it with a full-size copy during an immediate skip.
      if (this.opening) {
        for (const actor of this.ghosts.values()) incoming.collect(actor.group, false, true);
      } else {
        const actor = this.ghosts.values().next().value;
        if (actor) incoming.collect(actor.group, true, true);
      }
      for(const texture of this.lightFields)incoming.textures.add(texture);
    }
    if (this.linkIncoming) {
      this.linkIncoming=false;
      incoming.collect(this.scene,sealed);
      if(!sealed)incoming.link(this,false);
    }
    if(sealed)incoming.advance(this,ride);
    else if(this.sealed) {
      // Rendering no longer depends on the staging queue. Discard leftovers
      // even when a slow connection mounted the scenery late in the ride.
      incoming.open(this);
    }
  }

  clearStage(inLift=false) {
    this.backroomsSet?.dispose();
    this.backroomsSet = null;
    const owned = new Set(this.localTextures);
    const materials = new Set();
    this.stage.traverse(object => {
      if (object.isInstancedMesh) owned.add(object);
      if (object.isSkinnedMesh) owned.add(object.skeleton);
      if (object.geometry && !isSharedCreatureGeometry(object.geometry) && !isSharedSourcedDoorGeometry(object.geometry) &&
        ![unitBox, unitCylinder, unitSphere, unitPlane].includes(object.geometry)) {
        owned.add(object.geometry);
      }
      if (Array.isArray(object.material)) object.material.forEach(material => materials.add(material));
      else if (object.material) materials.add(object.material);
    });
    for (const material of Object.values(this.materials)) materials.add(material);
    // A program is destroyed with its last material. Give the incoming
    // stage a chance to acquire the same programs before dropping the old
    // references. Only keep one owner per linked variant, for one handoff.
    this.retirePrograms();
    const resident = new Set();
    this.outgoing = new Set();
    for (const material of materials) {
      const programs = this.renderer.properties.has(material) && this.renderer.properties.get(material).programs;
      if (programs?.size && Array.from(programs.values()).some(p=>!resident.has(p))) {
        for (const program of programs.values()) resident.add(program);
        this.outgoing.add(material);
      } else material.dispose();
    }
    const carried = this.outgoing;
    setTimeout(() => {
      if (this.outgoing === carried) void waitForRenderIdle().then(() => {
        if (this.outgoing === carried) this.retirePrograms();
      });
    }, 1400);
    // A pending GLB can resolve after a quick return to the chapter picker.
    for (const actor of this.ghosts.values()) actor.retired = true;
    this.scene.remove(this.stage);
    if (inLift) releaseBatches(owned);
    else for (const resource of owned) resource.dispose();
    this.sky = null;
    this.particles = this.rain = this.stationTrace = null;
  }

  retirePrograms() {
    if (!this.outgoing) return;
    // The model cache can supply the very same material object twice.
    this.stage.traverse(({material}) => {
      if (Array.isArray(material)) for (const part of material) this.outgoing.delete(part);
      else if (material) this.outgoing.delete(material);
    });
    for (const material of this.outgoing) material.dispose();
    this.outgoing = null;
  }

  bakeLight(deadline) {
    const ready=developField(this.pendingField,deadline);
    if(!ready)return;
    this.pendingField=null;
    const {light,lens,rect}=ready;
    const fields = [light,lens].map(({data,width,height},i)=>{
      const tex = new THREE.DataTexture(data,width,height);
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = i ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
      tex.generateMipmaps = Boolean(i);
      tex.needsUpdate = true;
      return tex;
    });
    this.localTextures.push(...fields);
    this.lightFields=fields;
    const fallback=new THREE.DataTexture(new Uint8Array([255,255,255,255]),1,1);
    fallback.needsUpdate=true;
    this.localTextures.push(fallback);
    const contact={value:fallback}, stage=this.stage;
    const floor = this.crimson ? 'crimson' : ['boiler','office','roof'][this.theme];
    const atlas = new URL('./assets/surfaces/'+floor+'-occlusion.webp',import.meta.url);
    this.floorLightReady = new THREE.TextureLoader().loadAsync(atlas.href).then(texture=>{
      if(stage!==this.stage){texture.dispose();return false;}
      texture.flipY=false;
      texture.anisotropy=Math.min(8,this.renderer.capabilities.getMaxAnisotropy());
      texture.needsUpdate=true;
      this.localTextures.push(texture);
      fields.push(texture);
      if(this.sealed)this.incoming.textures.add(texture);
      contact.value=texture;
      this.overlayFrame=null;
      return true;
    }).catch(()=>false);
    attachIrradiance(this.materials, fields, this.fieldNight, new THREE.Vector4(...rect),
      this.theme, this.crimson, contact, this.weatherClock, this.footContacts);
  }

  makeMaterials() {
    const surfaces = createSurfaceSet(this.theme, this.palette, Math.min(8, this.renderer.capabilities.getMaxAnisotropy()));
    this.localTextures.push(...surfaces.textures);
    const { normalMap, normalScale } = surfaces.steel;
    const gratingSurface = { normalMap, normalScale };
    return {
      wall: applyWorldWeather(standard(this.palette.wall, surfaces.wall), 'wall', this.theme),
      floor: applyWorldWeather(standard(this.palette.floor, surfaces.floor), 'floor', this.theme),
      ceiling: applyWorldWeather(standard(this.palette.ceiling, surfaces.ceiling), 'ceiling', this.theme),
      low: standard(this.palette.low, { roughness: .92 }),
      steel: standard(this.palette.steel, surfaces.steel),
      edgeMetal: standard(this.theme === 2 ? '#5c6d70' : '#655c53', { ...surfaces.steel, metalness: .57, roughness: .42 }),
      plasterEdge: standard(this.theme === 2 ? '#7b817d' : '#aaa99b', { roughness: .72 }),
      lacquer: standard(this.theme === 1 ? '#4c3c32' : '#51453a', { roughness: .44, metalness: .13 }),
      dark: standard('#202a2c', { roughness: .61, metalness: .20 }),
      accent: standard(this.palette.accent, surfaces.accent),
      copper: standard('#8d5a37', { roughness: .38, metalness: .31 }),
      rust: standard('#89413c', { roughness: .71 }),
      bone: standard('#c4b6a2', { roughness: .7 }),
      brass: standard('#a28c60', { metalness: .36, roughness: .46 }),
      frosted: standard('#507076', { metalness: .18, roughness: .43, emissive: '#39555b', emissiveIntensity: .16 }),
      day: standard('#826032', { ...gratingSurface, metalness: .53, roughness: .47, emissive: '#9a571b', emissiveIntensity: .14 }),
      night: standard('#406877', { ...gratingSurface, metalness: .58, roughness: .39, emissive: '#1e6e93', emissiveIntensity: .27 }),
      dayLine: emit('#ffb649', 1.4), nightLine: emit('#5bc5f5', 1.65),
      unsafe: emit('#d34933', 1.3), lamp: emit('#f6d3a1', 1.4), safe: emit('#72e6bf', 1.35)
    };
  }

  makeWall(tile) {
    const { x, z, col, row } = tile;
    const m = this.materials;
    const b = this.batches.neutral;
    const roof = this.theme === 2;
    const height = roof ? ROOF_WALL_HEIGHT : INTERIOR_WALL_HEIGHT;
    // Leave an actual hole behind a lift portal instead of hiding a solid
    // wall inside the moving cab. Collision stays on the closed landing gate.
    const socket = this.liftPortals.find(({tile, face:[dx,dz]}) => tile.col + dx === col && tile.row + dz === row);
    if (socket) {
      const [dx, dz] = socket.face;
      const angle = Math.atan2(dx, dz);
      for (const side of [-1, 1]) {
        b.box(m.wall, x + dz * side * 1.11, height / 2, z - dx * side * 1.11, .22, height, TILE + .025, angle);
      }
      if (height > 2.62) b.box(m.wall, x, (height + 2.62) / 2, z, TILE, height - 2.62, TILE + .025);
      return;
    }
    b.box(m.wall, x, height / 2 - .13, z, TILE + .025, height + .26, TILE + .025, 0, tint(random(col * 771 + row * 297)()), ['CastWall','PlasterWall','ParapetWall'][this.theme]);
    const exposed = (dx,dz) => {
      const neighbor = this.decoded.get(col+dx,row+dz);
      return Boolean(neighbor && neighbor.kind !== '#');
    };
    if (roof && FACES.some(([dx,dz])=>exposed(dx,dz))) {
      this.junctionPoint('RoofCopingBed',x,height,z,0,1);
      for (const [dx,dz,yaw] of [[1,1,0],[1,-1,Math.PI/2],[-1,-1,Math.PI],[-1,1,-Math.PI/2]]) {
        if (exposed(dx,0) && exposed(0,dz)) {
          this.junctionPoint('RoofCopingCorner',x+dx*HALF,height,z+dz*HALF,Math.sin(yaw),Math.cos(yaw));
        }
      }
    }
    for (let face = 0; face < FACES.length; face++) {
      const [dx, dz] = FACES[face];
      const next = this.decoded.get(col + dx, row + dz);
      if (!next || next.kind === '#') continue;
      const xFace = x + dx * (HALF + .018);
      const zFace = z + dz * (HALF + .018);
      const angle = dx ? Math.PI / 2 : 0;
      if(this.serviceCores.has(tile)){coreFace(this,xFace,zFace,dx,dz);continue;}
      const joint = this.junctionPoint(roof ? 'RoofCoping' : this.theme === 1 ? 'ArchiveJunction' : 'BoilerJunction',
        xFace,roof ? height : 0,zFace,dx,dz);
      if (roof) {
        b.box(m.dark,xFace,1.29,zFace,TILE+.04,.14,.094,angle);
        joint.box(m.steel,xFace,1.44,zFace,TILE,.08,.15,angle);
      } else {
        joint.box(m.dark,xFace,.13,zFace,TILE+.04,.14,.094,angle);
      }
      let trim=b;
      if (this.theme === 1) {
        trim = this.crimson && !next.room && addedArchive(next) ? this.thresholdPoint('WingPanelBay',xFace,0,zFace,Math.atan2(dx,dz)) : b;
        trim.box(m.low, xFace, .54, zFace, TILE, .87, .055, angle);
        trim.box(m.accent, xFace, .983, zFace, TILE, .083, .10, angle);
        trim.box(m.bone, xFace, 2.91, zFace, TILE, .07, .055, angle);
        if (trim!==b && (col+2*row+face)%11===0 && next.kind==='.') {
          const relay=this.thresholdPoint('WingWallRelay',xFace+dz*.58,1.43,zFace-dx*.58,Math.atan2(dx,dz));
          relay.box(m.steel,xFace+dx*.06+dz*.58,1.43,zFace+dz*.06-dx*.58,.29,.43,.13,angle);
        }
      } else if (!roof) {
        b.box(m.low, xFace, .44, zFace, TILE, .63, .055, angle);
        b.box(m.steel, xFace, .76, zFace, TILE, .037, .075, angle);
        b.box(m.dark, xFace, 2.73, zFace, TILE, .13, .11, angle);
      }
      if(!next.room)this.wallFeature(tile, dx, dz, xFace, zFace, angle, next.kind, trim);
    }
  }

  junctionPoint(name,x,y,z,dx,dz) {
    return this.architecturePoint(name,x,y,z,dx,dz,'neutral',this.junctions);
  }

  detailPoint(name,x,y,z,yaw=0) {
    return this.architecturePoint(name,x,y,z,Math.sin(yaw),Math.cos(yaw),'neutral',this.detail);
  }

  utilityPoint(name,x,y,z,yaw,scale = []) {
    return this.architecturePoint(name,x,y,z,Math.sin(yaw),Math.cos(yaw),'neutral',this.utilities,scale);
  }

  architecturePoint(name,x,y,z,dx,dz,phase = 'neutral',collection = this.architecture,scale = []) {
    const batch = this.architectureBatch(name,phase,collection);
    collection.get(name).points.push([x,y,z,Math.atan2(dx,dz),...scale]);
    return batch;
  }

  architectureBatch(name,phase,collection) {
    if (!collection.has(name)) {
      const fallback = new THREE.Group();
      fallback.name = 'Architecture fallback: ' + name;
      (phase === 'neutral' ? this.stage : this.groups[phase]).add(fallback);
      this.batches['architecture-' + name] = new Batch(fallback);
      collection.set(name,{points:[],fallback,phase});
    }
    return this.batches['architecture-' + name];
  }

  wallFeature(tile, dx, dz, x, z, angle, neighbor, trimBatch) {
    const m = this.materials;
    const b = this.batches.neutral;
    const roof = this.theme === 2;
    // The old row coefficient was a multiple of the modulus, producing
    // a run of identical louvres along both sides of the pressure gallery.
    const governor=this.theme===0 && tile.col===1 && tile.row===16 && dx===1;
    const rowPitch=this.theme===0 && dx ? 11 : 19;
    const pattern = governor ? 8 : (tile.row * rowPitch + tile.col * 13 + (dx + 2) * 7 + dz * 17) % 19;
    const panel = (material, offset, y, width, height, depth, u = 0) =>
      b.box(material, x + dx * offset + dz * u, y, z + dz * offset - dx * u, width, height, depth, angle);
    const trim=(batch,material,offset,y,width,height,depth,u=0)=>
      batch.trim(material,x+dx*offset+dz*u,y,z+dz*offset-dx*u,width,height,depth,angle);
    const handoverWall=this.theme===1 && tile.col===9 && tile.row===0 && dz===1;
    let oldPlate=b, plateOffset=0;
    if (pattern % (roof ? 7 : 5) === 0) {
      const [name,u,y]=roof ? ['RoofInspectionCover',.48,.40] : this.theme===1 ?
        ['ArchiveSocketPlate',pattern>=13 ? .994 : .91,1.58] : ['BoilerControlPlate',-.65,1.52];
      // This continuous wall bay also carries the public-register board.
      // Clear its right edge instead of mounting a socket partly behind it.
      // Pattern zero pairs the control with a vertical feed. Keep its junction
      // block and shift the independent plate clear of the drop pipe.
      const fitted=u+(handoverWall ? .194 : this.theme===0 && pattern===0 ? .32 : 0);
      plateOffset=fitted-(roof ? .48 : this.theme===1 ? .91 : -.65);
      oldPlate=this.detailPoint(name,x+dz*fitted,y,z-dx*fitted,Math.atan2(dx,dz));
    }
    dressArchitecture(this.theme,pattern,(...args)=>trim(trimBatch??b,...args),m,
      (material,offset,y,w,h,d,u=0)=>trim(oldPlate,material,offset,y,w,h,d,u+plateOffset));
    if (roof) {
      if (pattern % 3 === 0) {
        panel(m.steel, .02, .66, .072, 1.52, .082, -.92);
        panel(m.dark, .028, .20, .58, .11, .071);
        panel(m.rust, .006, .69, .04, .96, .038, -.85);
      }
      return;
    }
    if (this.theme === 0) {
      const y = 2.40;
      this.boilerPipeRun(tile,dx,dz,x,y,z);
      if (pattern % 4 === 2) this.utilityPoint('CeilingFeed',x+dz*.34,y,z-dx*.34,Math.atan2(dx,dz));
      const ox = -dz * (pattern < 9 ? .74 : -.74);
      const oz = dx * (pattern < 9 ? .74 : -.74);
      const saddle = this.architecturePoint('PipeSaddle',x+ox,y,z+oz,dx,dz);
      saddle.box(m.steel, x + ox, y - .05, z + oz, .105, .205, .202, angle);
      saddle.box(m.rust, x - dx * .018 + ox, y - .28, z - dz * .018 + oz, .049, .38, .028, angle);
      if (pattern < 5) {
        // Carry a visible supply line into the wall instead of ending it at every bay.
        const dropX = x + ox + dx * .053;
        const dropZ = z + oz + dz * .053;
        b.pipe(m.copper, new THREE.Vector3(dropX, .08, dropZ), new THREE.Vector3(dropX, y, dropZ), .066);
        const union = this.architecturePoint('SupplyUnion',x+ox,y,z+oz,dx,dz);
        union.box(m.dark,dropX,2.33,dropZ,.18,.18,.18,angle);
        panel(m.dark, .064, 1.58, .112, .105, .091, pattern < 9 ? -.74 : .74);
      }
      if (pattern % 5 === 0 && neighbor === '.') {
        const vent = this.architecturePoint('BoilerLouvre',x,.68,z,dx,dz);
        vent.box(m.steel,x+dx*.10,.68,z+dz*.10,1.46,1.04,.22,angle);
        vent.box(m.dark,x+dx*.229,.68,z+dz*.229,1.29,.84,.032,angle);
        for (let i = 0; i < 5; i++) vent.box(m.steel,x+dx*.259,.38+i*.14,z+dz*.259,1.23,.055,.053,angle);
      }
    } else {
      panel(m.accent, .016, .54, .050, .76, .10, -.97);
      const occupied=handoverWall || hasArchiveWallSign(tile.col,tile.row,dx,dz) ||
        ARCHIVE_OCCUPIED_FACES.has(`${tile.col}/${tile.row}/${dx}/${dz}`);
      if (occupied) return;
      if (pattern >= 13 && neighbor === '.') {
        const sash = this.architecturePoint('ArchiveWindow',x,1.87,z,dx,dz);
        sash.box(m.accent,x+dx*.046,1.87,z+dz*.046,1.58,1.14,.14,angle);
        sash.box(m.frosted,x+dx*.132,1.89,z+dz*.132,1.38,.93,.034,angle);
        sash.box(m.bone,x+dx*.113,1.29,z+dz*.113,1.64,.074,.17,angle);
      } else if (pattern === 1 || pattern === 7) {
        // The leaf is an interactive door, built with the other scene doors.
      }
    }
  }

  boilerPipeRun(tile,dx,dz,x,y,z) {
    const tx=dz, tz=-dx;
    const wall=(x,z)=>this.decoded.get(x,z)?.kind==='#';
    const pipe=(batch,start,end)=>{
      for (const [height,diameter,material] of [[y,.136,this.materials.copper],[y+.21,.07,this.materials.dark]]) {
        batch.pipe(material,new THREE.Vector3(x+tx*start,height,z+tz*start),new THREE.Vector3(x+tx*end,height,z+tz*end),diameter);
      }
    };
    const endPoints=[-1,1].map(sign=>{
      const floorX=tile.col+dx, floorZ=tile.row+dz;
      const sx=sign*tx, sz=sign*tz;
      if (wall(floorX+sx,floorZ+sz)) {
        const end=sign*(HALF-.270);
        if (dx) {
          // Only the X-facing branch instantiates the mirrored quarter bend.
          // Yaw maps its positive X/Z tangents away from the two wall planes.
          const ix=dx, iz=-sz;
          const yaw=ix>0 ? (iz>0?0:Math.PI/2) : (iz>0?-Math.PI/2:Math.PI);
          this.utilityPoint('PipeCorner',x+sx*(HALF-.018),y,z+sz*(HALF-.018),yaw);
        }
        pipe(this.architectureBatch('PipeCorner','neutral',this.utilities),end,sign*HALF);
        return end;
      }
      if (!wall(tile.col+sx,tile.row+sz)) {
        this.utilityPoint('PipeStop',x+sx*(HALF-.028),y,z+sz*(HALF-.028),Math.atan2(-sz,sx));
      }
      return sign*HALF;
    });
    pipe(this.batches.neutral,...endPoints);
  }

  makeFloor(tile) {
    const { x, z, col, row, kind } = tile;
    if (this.theme===2 && !PHASE[kind]) this.makeRoofInsideReturn(tile);
    const batch = this.batches[PHASE[kind] || 'neutral'];
    const m = this.materials;
    const variant = random(col + 3211 * row + 7001 * this.theme);
    const material = PHASE[kind] ? m[PHASE[kind]] : m.floor;
    if (!PHASE[kind]) {
      const angle = (col * 3 + row * 7) % 3 ? 0 : Math.PI;
      const floorTint = tint(variant());
      if (this.theme === 1 && (col === 10 || row === 11) && row >= 11) {
        floorTint.multiplyScalar(.87);
        floorTint.r *= .87;
        floorTint.b *= 1.06;
      }
      batch.box(material, x, -.14, z, TILE - .013, .28, TILE - .013, angle, floorTint, ['BoilerPaving','ArchiveTile','RoofDeck'][this.theme]);
    }
    if (this.theme !== 2) {
      this.batches.neutral.box(m.ceiling, x, 3.34, z, TILE + .013, .15, TILE + .013);
      if (this.theme === 0 && (col + row * 2) % 4 === 0) {
        this.detailPoint('BoilerCeilingJoist',x,3.022,z+.85).box(m.dark,x,3.12,z+.85,TILE+.025,.2,.16);
      } else if (this.theme === 1 && row % 4 === 2) {
        this.detailPoint('ArchiveCeilingJoist',x,3.071,z+1.10).box(m.low,x,3.163,z+1.10,TILE+.025,.17,.27);
      }
      if (PHASE[kind]) this.batches.neutral.box(m.low, x, -5.8, z, TILE + .012, .2, TILE + .012);
    }
    if (PHASE[kind]) {
      const phase = PHASE[kind];
      const light = m[phase + 'Line'];
      const rail = phase === 'day' ? m.brass : m.steel;
      const deck = this.architecturePoint(phase === 'day' ? 'PhaseDeckDay' : 'PhaseDeckNight',x,0,z,0,1,phase);
      for (let tread = 0; tread < 9; tread++) {
        const u = (tread - 4) * .246;
        deck.box(material, x + u, -.049, z, .172, .098, 2.24, 0, tint(variant()));
        for (const offset of [-.62, .62]) deck.box(m.dark, x + u, -.006, z + offset, .149, .016, .043);
      }
      for (const direction of [-1, 1]) {
        deck.box(rail, x + direction * 1.144, -.043, z, .09, .087, TILE - .015);
        deck.box(rail, x, -.043, z + direction * 1.145, TILE - .017, .086, .087);
        deck.box(m.dark, x, -.14, z + direction * .975, TILE - .04, .085, .1);
        if (this.decoded.get(col + direction, row)?.kind !== kind) {
          batch.box(light, x + direction * 1.144, .005, z, .020, .018, 2.19);
        }
        if (this.decoded.get(col, row + direction)?.kind !== kind) {
          batch.box(light, x, .005, z + direction * 1.145, 2.23, .017, .020);
        }
      }
      return;
    }
    if (this.theme === 2) {
      this.detailPoint('RoofSoffitField',x,0,z).box(m.low,x,-.65,z,TILE-.015,.93,TILE-.015);
      this.makeRoofFascia(tile);
    }
    if (this.theme === 0 && (col + row * 7) % 8 === 0) {
      batch.box(m.accent, x + .9, .006, z, .045, .016, 2.28);
    }
    const archiveCorner = this.theme === 1 && kind === '.' &&
      (col === 9 && row === 10 || col === 21 && row === 9 ||
       row === 2 && (col === 12 || col === 14) || col === 11 && row === 13);
    if(tile.room)return;
    if (kind === 'S' || kind === 'E' || (kind === '.' && (col + row * 3) % 12 === 0) || archiveCorner) {
      this.fixture(x, this.theme === 2 ? 2.74 : 2.98, z, kind === 'E' ? 'safe' : 'general');
    }
  }

  markShortcut(pads) {
    const m = this.materials;
    for (let i = 0; i < pads.length - 1; i++) {
      const here = pads[i], next = pads[i + 1];
      const dx = Math.sign(next.col - here.col), dz = Math.sign(next.row - here.row);
      const direction = Math.atan2(dx, dz);
      const batch = this.batches[here.phase ?? 'neutral'];
      const ink = here.phase ? m[here.phase + 'Line'] : m.lamp;
      // Only the physical pad owns its arrow. A hidden pad cannot mark the void.
      batch.box(ink, here.x + dx * .52, .014, here.z + dz * .52, .063, .017, .45, direction);
      for (const side of [-1, 1]) {
        batch.box(ink, here.x + dx * .70 + dz * side * .138, .014,
          here.z + dz * .70 - dx * side * .138, .063, .017, .38, direction - side * .74);
        batch.box(m.brass, here.x + dx * 1.07 + dz * side * .77, .026,
          here.z + dz * 1.07 - dx * side * .77, .17, .026, .052, direction);
      }
    }
  }

  makeRoofInsideReturn({x,z,col,row}) {
    const kind=(dx,dz)=>this.decoded.get(col+dx,row+dz)?.kind;
    const deck=kind=>kind && !PHASE[kind] && kind!=='#';
    for (const [dx,dz,yaw] of [[1,1,0],[1,-1,Math.PI/2],[-1,-1,Math.PI],[-1,1,-Math.PI/2]]) {
      const gap=kind(dx,dz);
      // Three permanent slabs at a re-entrant edge, with the fourth
      // quadrant absent or phasing. No added crossing or phase marker.
      if (!deck(kind(dx,0)) || !deck(kind(0,dz)) || (gap && !PHASE[gap])) continue;
      this.architecturePoint('RoofDeckInsideCorner',x+dx*HALF,-.081,z+dz*HALF,
        Math.sin(yaw),Math.cos(yaw),'neutral',this.fit);
    }
  }

  makeRoofFascia(tile) {
    const m = this.materials;
    const cell=(dx,dz)=>this.decoded.get(tile.col+dx,tile.row+dz);
    const exposed=(dx,dz)=>{
      const adjacent=cell(dx,dz);
      return !adjacent || Boolean(PHASE[adjacent.kind]);
    };
    for(const [dx,dz,yaw] of [[1,1,0],[1,-1,Math.PI/2],[-1,-1,Math.PI],[-1,1,-Math.PI/2]]) {
      if(!exposed(dx,0)||!exposed(0,dz)) continue;
      // The folded lap sits below its permanent tile, not on either bridge.
      // Keep the original folded edge runs as the low-detail load fallback.
      this.architecturePoint('RoofFasciaCorner',tile.x+dx*HALF,0,tile.z+dz*HALF,
        Math.sin(yaw),Math.cos(yaw),'neutral',this.roofCorners);
    }
    for (const [dx, dz] of FACES) {
      if (!exposed(dx,dz)) continue;
      // Permanent roof edges only. Keep the trim entirely under the neutral slab.
      const x = tile.x + dx * (HALF - .063);
      const z = tile.z + dz * (HALF - .063);
      const angle = dx ? Math.PI / 2 : 0;
      const alongX=Math.abs(dz),alongZ=Math.abs(dx); // Pick one owner per seam.
      const next=cell(alongX,alongZ);
      if(next&&next.kind!=='#'&&!PHASE[next.kind]&&exposed(dx+alongX,dz+alongZ)) {
        this.architecturePoint('RoofFasciaSplice',x+alongX*HALF,0,z+alongZ*HALF,dx,dz,'neutral',this.roofSplices);
      }
      const b = this.architecturePoint('RoofEdge',x,0,z,dx,dz);
      this.junctionPoint('RoofSoffitEdge',x,0,z,dx,dz);
      b.box(m.steel, x, -.235, z, TILE - .021, .13, .10, angle);
      b.box(m.wall, x, -1.34, z, TILE - .028, 1.41, .093, angle);
      if ((tile.row + tile.col) % 3 === 0) {
        b.box(m.dark, x, -1.12, z, .14, 1.52, .101, angle);
      }
    }
  }

  fixture(x, y, z, type) {
    const m = this.materials;
    const lens = type === 'safe' ? m.safe : m.lamp;
    if (this.theme === 2) {
      const exit = type === 'safe';
      const [dx,dz] = exit ? this.exitFace(this.decoded.exit) : [0,1];
      // Keep the exit post beside the new apron rather than in its approach.
      const px=x+dz*(exit?1.052:.33), pz=z-dx*(exit?1.052:.33);
      const yaw=Math.atan2(dx,dz);
      const lamp=this.utilityPoint(exit?'RoofExitLamp':'RoofLamp',px,0,pz,yaw);
      x=px-dz*.29; z=pz+dx*.29;
      lamp.box(m.steel,x,y+.08,z,.68,.14,.36,yaw);
      lamp.box(lens,x,y,z,.52,.052,.18,yaw);
      lamp.box(m.steel,px,y/2,pz,.047,y,.047);
      lamp.box(m.dark,px,.067,pz,.22,.13,.21);
    } else if (this.theme === 1) {
      const { row, col } = this.decoded.at(x, z);
      const narrow = this.decoded.get(col-1,row)?.kind === '#' || this.decoded.get(col+1,row)?.kind === '#';
      const damaged = (col * 19 + row * 7) % 5 < 2 && type !== 'safe';
      const angle = narrow ? Math.PI/2 : 0;
      this.archiveFixtures.push({ x, y, z, angle, damaged });
      this.detailPoint('ArchiveLightFeed',x,y,z,angle);
      this.batches.archiveFixture.box(m.dark, x, y + .07, z, 1.12, .145, .38);
      this.batches.archiveFixture.box(lens, x, y - .029, z, .90, .042, .24);
      this.lightSource(x, y - .11, z, damaged ? 10.8 : 21, type, damaged ? .46 : .64);
      this.ambience.at(-1).vertical=narrow;
      return;
    } else {
      const b=this.detailPoint(type==='safe'?'BoilerExitLight':'BoilerWorkLight',x,y,z);
      b.box(m.dark, x, y + .08, z, .72, .15, .36);
      b.box(m.copper, x, y + .027, z, .67, .07, .27);
      b.box(lens, x, y - .018, z, .52, .062, .18);
      for (const dx of [-.22, .22]) b.box(m.dark, x + dx, y - .056, z, .037, .021, .23);
    }
    this.lightSource(x, y - .11, z, type === 'safe' ? 17 : 15, type, .75);
  }

  edgeOffset(tile, inset = .86) {
    for (const [dx, dz] of FACES) {
      if (this.decoded.get(tile.col + dx, tile.row + dz)?.kind === '#') {
        return { x: tile.x + dx * inset, z: tile.z + dz * inset, dx, dz, angle: dx ? Math.PI / 2 : 0 };
      }
    }
    return { x: tile.x + .76, z: tile.z + .76, dx: 0, dz: 1, angle: 0 };
  }

  makePropClusters() {
    const m = this.materials;
    const place = (key, x, y, z, yaw, light) => {
      if (!this.mapDressing.has(key)) {
        const [file,size] = MAP_DRESSING[key];
        const fallback = new THREE.Group();
        fallback.name = `Dressing fallback: ${key}`;
        this.stage.add(fallback);
        this.batches['dressing-' + key] = new Batch(fallback);
        this.mapDressing.set(key,{file,size,points:[],fallback});
      }
      this.mapDressing.get(key).points.push({x,y,z,yaw,light});
      return this.batches['dressing-' + key];
    };
    // Hand fitted, always mounted beside permanent walkable tiles. Yaw faces
    // the room rather than mounting the controls and service faces to masonry.
    const service=(key,col,row,dx,dz,u,y,gap=.02)=>{
      const tile=this.decoded.get(col,row), floor=this.decoded.get(col+dx,row+dz);
      if(tile?.kind!=='#'||floor?.kind!=='.')return;
      const [,size]=MAP_DRESSING[key];
      const depth=HALF+.025+size[2]/2+gap;
      const x=tile.x+dx*depth+dz*u,z=tile.z+dz*depth-dx*u;
      const yaw=Math.atan2(dx,dz);
      const fallback=place(key,x,y,z,yaw,.96);
      const color=key==='generator'?m.dark:key==='hose'?m.copper:m.steel;
      fallback.trim(color,x,y+size[1]/2,z,...size,yaw);
    };
    if(this.theme===0) {
      service('generator',7,18,0,-1,.43,.005,.037);
      service('generator',4,13,0,1,.20,.005,.037);
    } else if(this.theme===1) {
      service('utilityBox',12,17,0,-1,0,1.10,-.015);
    } else {
      // West face is free of the simulated irrigation valve and grille.
      service('hose',9,7,-1,0,0,.48,-.015);
      service('hose',21,8,0,-1,0,.48,-.015);
    }
    for (const tile of this.decoded.floors) {
      if (tile.room || !PROPS.has(tile.kind)) continue;
      // Hand-placed archive cabinets own these bays. Don't layer random desks over them.
      if (this.theme === 1 && ((tile.col === 9 && tile.row === 16) || (tile.col === 8 && tile.row === 14))) continue;
      const n = (tile.col * 71 + tile.row * 57) % 31;
      const edge = this.edgeOffset(tile);
      if (Math.abs(edge.dx) + Math.abs(edge.dz) === 0 || n > 13) continue;
      const { x, z, angle, dx, dz } = edge;
      const hasWall = this.decoded.get(tile.col + dx, tile.row + dz)?.kind === '#';
      if (!hasWall && this.theme !== 2) continue;
      const yaw = Math.atan2(-dx, -dz);
      const light = .89 + .021 * (n % 8);
      if (this.theme === 0) {
        if (n < 7) {
          const b = place('cylinder',x,0,z,yaw,light);
          b.add(unitCylinder, m.dark, [x, .86, z], [.55, 1.7, .55]);
          b.add(unitSphere, m.steel, [x, 1.72, z], [.54, .30, .54]);
          for (const y of [.20, .64, 1.48]) b.add(unitCylinder, m.copper, [x, y, z], [.57, .055, .57]);
          b.pipe(m.copper, new THREE.Vector3(x, 1.8, z), new THREE.Vector3(x + dx * .36, 2.38, z + dz * .36), .10);
        } else {
          const neutral = this.batches.neutral;
          neutral.box(m.dark, x, .031, z, .45, .062, .37, angle);
          const b = place('toolbox',x,.062,z,yaw,light);
          b.box(m.accent, x, .20, z, .49, .276, .41, angle);
        }
      } else if (this.theme === 1) {
        if (n < 9) {
          const b = place('desk',x,0,z,yaw,light);
          const stationery = place('notepads',x - dx*.024,.821,z - dz*.024,yaw + .045*(n-4),light);
          stationery.box(m.bone,x,.848,z,.27,.035,.24,angle);
          b.box(m.accent, x, .79, z, 1.57, .11, .48, angle);
          for (const side of [-1, 1]) {
            b.box(m.dark, x + dz * side * .65, .39, z - dx * side * .65, .13, .77, .39, angle);
          }
        } else {
          const b = place('cabinet',x,0,z,yaw,light);
          b.box(m.steel, x, .60, z, .52, 1.20, .48, angle);
          for (let d = 0; d < 4; d++) {
            b.box(m.dark, x - dx * .248, .18 + d * .27, z - dz * .248, .455, .048, .026, angle);
            b.box(m.brass, x - dx * .268, .22 + d * .27, z - dz * .268, .12, .036, .028, angle);
          }
        }
      } else if (n > 10) {
        // Keep the entry nursery separate from the wider demonstration trough.
        if (tile.col === 9 && tile.row === 14) this.planter(tile.x - .62, z, angle, n);
        else this.planter(x, z, angle, n);
      }
    }
  }

  makeArrival() {
    if(this.crimson)return;
    const m = this.materials;
    const batch = this.batches.neutral;
    const { x, z } = this.decoded.spawn;
    if (this.theme === 0) {
      for (let i = 0; i < 8; i++) {
        const stripe = m[i % 2 ? 'dark' : 'brass'];
        batch.box(stripe, x - 1.1 + i * .3, .013, z - 5.44, .28, .022, .13);
      }
      this.makeFan(x + 4.91, 1.67, z - 5.74, .69);
    } else if (this.theme === 1) {
      const wallZ = z - 4.81;
      const wallX = x - 2.48;
      const label = spriteText('F4 • PERSONNEL', '#e4dfbe', 'ARCHIVE / LUNCHROOM');
      this.localTextures.push(label);
      for (const side of [-1, 1]) {
        batch.box(m.dark, wallX + side * .70, 2.51, wallZ - .014, .036, 1.10, .035);
      }
      mesh(this.stage, unitPlane, new THREE.MeshBasicMaterial({ map: label }),
        [wallX, 1.97, wallZ], [1.68, .42, 1]);
      this.lightSource(wallX + .18, 2.20, wallZ + .47, 10, 'general', .46);
    }
  }

  makeFan(x, y, z, radius) {
    const m = this.materials;
    const group = new THREE.Group();
    group.name = 'Arrival extractor fallback';
    group.position.set(x, y, z);
    this.stage.add(group);
    const rim = new THREE.TorusGeometry(radius, .035, 8, 29);
    mesh(group, rim, m.steel, [0, 0, .033], [1, 1, 1]);
    const backing = mesh(group, unitCylinder, m.dark, [0, 0, -.015], [radius * 1.94, .074, radius * 1.94]);
    backing.rotation.x = Math.PI / 2;
    const rotor = new THREE.Group();
    group.add(rotor);
    mesh(rotor, unitSphere, m.copper, [0, 0, .05], [.19, .19, .084]);
    for (let i = 0; i < 5; i++) {
      const angle = i * 2 * Math.PI / 5;
      const blade = mesh(rotor, unitBox, m.steel, [Math.sin(angle) * radius * .49,
        Math.cos(angle) * radius * .49, .042], [.155, radius * .77, .04]);
      blade.rotation.z = -angle + .3;
    }
    this.kinetics.push({ rotor, speed: 3.8 + this.theme * 2 });
  }

  planter(x, z, angle, seed) {
    const m = this.materials;
    const b = this.batches.nurseryFallback;
    const rng = random(seed + Math.floor(x * 31));
    this.roofNurseries.push({ x, z, angle, flip: seed % 2, shade: .89 + rng() * .13 });
    b.box(m.accent, x, .17, z, .87, .34, .42, angle);
    b.box(m.low, x, .338, z, .79, .027, .34, angle);
    for (let j = 0; j < 8; j++) {
      const ox = (rng() - .5) * .6;
      const oz = (rng() - .5) * .24;
      const oxWorld = Math.cos(angle) * ox + Math.sin(angle) * oz;
      const ozWorld = -Math.sin(angle) * ox + Math.cos(angle) * oz;
      const h = .2 + rng() * .34;
      b.pipe(m.accent, new THREE.Vector3(x + oxWorld, .35, z + ozWorld), new THREE.Vector3(x + oxWorld * 1.4, .35 + h, z + ozWorld * 1.4), .014);
      b.add(unitSphere, m.accent, [x + oxWorld * 1.38, .36 + h, z + ozWorld * 1.35], [.18, .036, .074], { x: 0, y: rng() * Math.PI, z: rng() - .5 }, tint(.4 + rng() * .6));
    }
  }

  lightSource(x, y, z, strength, type, scale) {
    const color = type === 'safe' ? SAFE : type === 'alarm' ? YELLOW : type === 'bulkhead' ? OFFICE_EMERGENCY :
      this.theme === 1 ? OFFICE_LIGHT : WARM;
    const material = new THREE.SpriteMaterial({
      map: this.glow, color, transparent: true, opacity: .32, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x, y, z);
    sprite.scale.setScalar(scale);
    this.stage.add(sprite);
    this.ambience.push({ x, y, z, strength, type, color, sprite });
    return sprite;
  }

  makeSafeLamp(tile) {
    const m = this.materials;
    const b = this.batches.lampFallback;
    const { x, z, angle } = this.edgeOffset(tile, .72);
    b.box(m.dark, x, .08, z, .38, .16, .34, angle);
    b.box(m.steel, x, .168, z, .31, .035, .28, angle);
    for (const dx of [-.12, .12]) for (const dz of [-.103, .103]) {
      b.add(unitCylinder, m.brass, [x + dx, .20, z + dz], [.046, .025, .046]);
    }
    b.add(unitCylinder, m.steel, [x, .72, z], [.096, 1.08, .096]);
    b.add(unitCylinder, m.dark, [x, .24, z], [.171, .095, .171]);
    b.add(unitCylinder, m.dark, [x, 1.16, z], [.155, .081, .155]);
    b.add(unitCylinder, m.dark, [x, 1.255, z], [.33, .075, .33]);
    b.add(unitCylinder, m.safe, [x, 1.34, z], [.273, .108, .273]);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      b.add(unitCylinder, m.steel, [x + Math.sin(a) * .15, 1.34, z + Math.cos(a) * .15], [.024, .116, .024]);
    }
    b.add(unitCylinder, m.dark, [x, 1.418, z], [.342, .05, .342]);
    b.add(unitCylinder, m.steel, [x, 1.449, z], [.257, .035, .257]);
    const beacon = this.lightSource(x, 1.35, z, 10, 'safe', .73);
    const mat = new THREE.MeshBasicMaterial({
      map: this.glow, color: '#accf95', transparent: true, opacity: .19,
      depthWrite: false, blending: THREE.AdditiveBlending
    });
    const pool = mesh(this.stage, unitPlane, mat, [tile.x, .016, tile.z], [2.3, 2.3, 1]);
    pool.rotation.x = -Math.PI / 2;
    this.safeLamps.push({ tile, pool, beacon, x, z, angle });
  }

  makeCrimsonLatch(tile) {
    const m = this.materials;
    const side = tile.key === 'A' ? -1 : 1;
    // Keep the long sightline and the walkable center lane clear of cabinet geometry.
    const x = tile.x + side*.84, z = tile.z;
    const b = this.thresholdPoint('ArchiveLatchPedestal',x,0,z);
    b.box(m.dark, x,.045,z,.45,.09,.44);
    b.box(m.steel, x,.46,z,.25,.85,.28);
    b.box(m.dark, x,.94,z,.49,.19,.50);
    b.box(m.rust, x,1.043,z,.40,.025,.44);
    for (const a of [-1,1]) for (const c of [-1,1]) {
      b.add(unitCylinder,m.steel,[x+a*.16,1.066,z+c*.16],[.037,.035,.037]);
    }
    const action = new THREE.Group();
    action.position.set(x,1.087,z);
    this.stage.add(action);
    mesh(action,unitBox,m.brass,[0,.045,0],[.073,.104,.21]);
    mesh(action,unitBox,m.dark,[0,.131,0],[.30,.065,.09]);
    const indicator = mesh(this.stage,unitSphere,emit('#f1b457',1.7),[x,1.089,z-.159],[.11,.065,.11]);
    const label = spriteText(tile.key === 'A' ? 'INNER LATCH' : 'OUTER LATCH','#dec498','SEALED RECORDS');
    this.localTextures.push(label);
    const plaque = mesh(this.stage,unitPlane,new THREE.MeshBasicMaterial({map:label}),[x,.96,z-.253],[.39,.11,1]);
    plaque.rotation.y = Math.PI;
    this.objects.set(tile.key,{indicator,action,motion:{},kind:'station'});
  }

  makeStation(tile, power = false) {
    if (this.crimson && !power) return this.makeCrimsonLatch(tile);
    const m = this.materials;
    const id = tile.key || tile.kind;
    const standFallback = power ? null : new THREE.Group();
    const b = standFallback ? (this.batches['station-stand-'+id]=new Batch(standFallback)) : this.batches.neutral;
    if (standFallback) this.stage.add(standFallback);
    const { x, z, dx, dz, angle } = this.edgeOffset(tile, .73);
    b.box(m.dark, x, .06, z, .62, .13, .54, angle);
    const signal = emit('#f1b457', 1.7);
    const indicator = mesh(this.stage, unitSphere, signal, [x, 1.183, z], [.087, .071, .087]);
    b.add(unitCylinder, m.brass, [x, 1.138, z], [.132, .035, .132]);
    const group = new THREE.Group();
    group.position.set(x - dx * .24, .93, z - dz * .24);
    group.rotation.y = angle;
    this.stage.add(group);
    let action, doorLeaf = null;
    if (this.theme === 0) {
      b.box(m.steel, x, .53, z, .42, 1.06, .48, angle);
      b.box(m.copper, x, .80, z, .5, .27, .52, angle);
      b.box(m.dark, x, 1.114, z, .43, .14, .48, angle);
      for (const u of [-.147, .147]) {
        b.box(m.brass, x - dx * .257 + dz * u, .69, z - dz * .257 - dx * u, .065, .064, .029, angle);
      }
      const valve = new THREE.TorusGeometry(.21, .035, 9, 20);
      action = new THREE.Group();
      group.add(action);
      mesh(action, valve, m.rust, [0, 0, 0], [1, 1, 1]);
      mesh(action, unitBox, m.rust, [0, 0, 0], [.38, .04, .05]);
      mesh(action, unitBox, m.rust, [0, 0, 0], [.04, .38, .05]);
      mesh(action, unitSphere, m.brass, [0, 0, .04], [.1, .10, .075]);
    } else if (this.theme === 1) {
      b.box(m.accent, x, .47, z, .58, .92, .53, angle);
      b.box(m.steel, x, .95, z, .64, .11, .58, angle);
      b.box(m.accent, x + dx * .16, 1.065, z + dz * .16, .36, .14, .20, angle);
      b.box(m.steel, x, 1.054, z, .14, .14, .16, angle);
      action = mesh(group, unitBox, m.bone, [0, .085, .19], [.44, .028, .28]);
      for (let i = 0; i < 4; i++) {
        b.box(m.dark, x - dx * .269, .23 + i * .14, z - dz * .269, .33, .014, .012, angle);
        b.box(m.brass, x - dx * .28, .285 + i * .14, z - dz * .28, .105, .035, .023, angle);
      }
      if (id === 'B') {
        // The station is a records cabinet, not a human-sized fake office door.
        b.box(m.steel, x + .24, .72, z + .25, .51, .86, .18, angle);
        for (const y of [.43, .70, .97]) {
          b.box(m.accent, x + .24, y, z + .15, .44, .24, .025, angle);
          b.box(m.brass, x + .24, y, z + .13, .12, .024, .035, angle);
        }
      }
    } else {
      b.box(m.steel, x, .59, z, .47, 1.18, .43, angle);
      b.box(m.dark, x, .97, z, .53, .32, .49, angle);
      for (const u of [-.164, .164]) {
        b.box(m.brass, x - dx * .218 + dz * u, 1.052, z - dz * .218 - dx * u, .054, .044, .065, angle);
      }
      const pipeX = x + dz * .272;
      const pipeZ = z - dx * .272;
      b.pipe(m.copper, new THREE.Vector3(pipeX, .055, pipeZ), new THREE.Vector3(pipeX, .77, pipeZ), .071);
      action = mesh(group, unitBox, m.brass, [0, 0, .09], [.07, .22, .055]);
      action.rotation.z = -.48;
    }
    const label = power
      ? spriteText('POWER', '#a8dfd4', 'EMERGENCY LIGHT')
      : spriteText(`${id} · ${STATION_TITLES[this.theme][id]}`, '#dec498', 'HANDOVER');
    this.localTextures.push(label);
    const front = [.271, .276, .25][this.theme];
    const plate = mesh(this.stage, unitPlane, new THREE.MeshBasicMaterial({ map: label }),
      [x - dx * front, .863, z - dz * front], [.424, .106, 1]);
    plate.rotation.y = Math.atan2(-dx, -dz);
    const record = { indicator, action, doorLeaf, standFallback, motion: {}, kind: power ? 'power' : 'station' };
    if (!power && (this.theme === 2 || (this.theme === 0 && id !== 'C'))) {
      const outletSide = this.theme === 2 ? .272 : .16;
      record.outlet = { x: x - dx * .26 + dz * outletSide, y: this.theme === 2 ? .67 : .69,
        z: z - dz * .26 - dx * outletSide, yaw: Math.atan2(-dx, -dz), source: null };
    }
    this.objects.set(id, record);
  }

  makePhonographMarker(tile) {
    const x = tile.x - .38, z = tile.z;
    // The turntable has engraved lettering and a physical direction card.
    // Let its practical graze the rim rather than bleach the bell from the front.
    this.lightSource(x + .55, 1.46, z + .16, 2.45, 'alarm', .29);
  }

  makeClue(tile) {
    const id = tile.key || tile.kind;
    const { x, z, dx, dz } = this.edgeOffset(tile, .78);
    const m = this.materials;
    const yaw = Math.atan2(-dx,-dz);
    const fallback = new THREE.Group();
    this.stage.add(fallback);
    const stand = this.batches['evidence-' + id] = new Batch(fallback);
    stand.box(m.dark, x, .35, z, .39, .70, .39);
    stand.box(m.steel, x, .71, z, .52, .055, .42);
    this.inspection.push({name:evidenceStand(this.theme),x,y:0,z,yaw,fallback});

    const indicator = new THREE.Group();
    const name = evidenceModel(this.theme,id);
    indicator.name = 'Evidence: ' + name;
    indicator.position.set(x,.7545,z);
    indicator.rotation.y = yaw;
    this.stage.add(indicator);
    const blank = mesh(indicator, unitBox, emit('#e1b88d', .36), [0,.010,0], [.24,.021,.33]);
    this.inspection.push({name,indicator,fallback:blank});
    this.objects.set(id,{indicator,kind:'clue'});
  }

  makeHazard(tile) {
    const phase = tile.kind === '~' ? 'day' : 'night';
    const group = this.groups[phase];
    const { x, z } = tile;
    const m = this.materials;
    const fallback = new THREE.Group();
    group.add(fallback);
    const b = this.batches['outlet-' + tile.col + '/' + tile.row] = new Batch(fallback);
    this.inspection.push({name:phase === 'day' ? 'HeatOutlet' : 'ColdReturn',x,y:0,z,yaw:0,phase,fallback});
    for (let n = -4; n <= 4; n++) {
      b.box(m.dark, x + n * .14, .022, z, .072, .03, .95);
    }
    b.box(m.accent, x, .015, z - .58, 1.53, .024, .055);
    b.box(m.accent, x, .015, z + .58, 1.53, .024, .055);
    const pulse = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.glow, color: phase === 'day' ? '#d6a997' : '#8f9efa', depthWrite: false, transparent: true, opacity: .24
    }));
    pulse.position.set(x, .48, z);
    pulse.scale.set(.95, 1.36, 1);
    group.add(pulse);
    this.objects.set(`hazard-${tile.col}-${tile.row}`, {
      indicator: pulse, kind: 'hazard', tile,
      outlet: { x, y: .093, z, yaw: (tile.col * .27 + tile.row * .22) % (Math.PI * 2), source: pulse }
    });
  }

  thresholdPoint(name,x,y,z,yaw=0) {
    return this.architecturePoint(name,x,y,z,Math.sin(yaw),Math.cos(yaw),'neutral',this.thresholdDetail);
  }

  makeArchiveWing() {
    const m=this.materials;
    for (const tile of this.decoded.floors) {
      if (tile.room || !addedArchive(tile)) continue;
      const {x,z,col,row}=tile;
      const east=this.decoded.get(col+1,row), west=this.decoded.get(col-1,row);
      const across=east?.kind!=='#' && west?.kind!=='#';
      if ((col+2*row)%3===0) {
        const b=this.thresholdPoint('WingBusway',x,3.07,z,across?0:Math.PI/2);
        b.box(m.dark,x,3.18,z,across?2.405:.18,.13,across?.18:2.405);
        b.box(m.steel,x,3.102,z,across?2.38:.055,.026,across?.055:2.38);
        for(const sign of [-1,1])b.add(unitCylinder,m.brass,
          [x+(across?.85*sign:0),3.08,z+(across?0:.85*sign)],[.046,.023,.046]);
      }
      if ((2*col+row)%7===0) {
        const b=this.thresholdPoint('WingReturnGrille',x+.54,3.02,z+.54);
        b.box(m.dark,x+.54,3.14,z+.54,.50,.18,.39);
        for(let i=0;i<5;i++)b.box(m.steel,x+.39+i*.074,3.038,z+.54,.023,.027,.29);
      }
    }
    const {col,row,step,run,height}=ARCHIVE_STAIR;
    const landingX=(col+.5)*TILE,landingZ=(row+.5)*TILE;
    const stairs=this.thresholdPoint('WingDoglegStairs',landingX,0,landingZ);
    stairs.box(m.dark,landingX,height/2,landingZ,TILE-.027,height,TILE);
    for(const sign of [-1,1])for(let i=0;i<4;i++) {
      const h=height-i*step;
      stairs.box(m.steel,landingX,h/2,landingZ+sign*(TILE/2+(i+.5)*run),TILE-.027,h,run);
    }
    for(const door of createArchiveDoors(true)) {
      const {x,z,id}=door;
      this.batches.neutral.box(m.wall,x,3,z,TILE,.56,.33);
      for(const side of [-1,1]){
        this.batches.neutral.box(m.edgeMetal,x+side*1.15,1.39,z,.102,2.78,.46);
        for(const y of [.18,1.06,2.28])this.batches.neutral.box(m.brass,x+side*1.15,y,z,.126,.064,.48);
      }
      const frame=this.thresholdPoint('WingRoomFrame',x,0,z);
      for(const side of [-1,1])frame.box(m.steel,x+side*1.155,1.257,z,.094,2.514,.196);
      frame.box(m.dark,x,2.647,z,2.397,.228,.246);
      const holder=new THREE.Group();
      holder.position.set(x,0,z);this.stage.add(holder);
      const plan='WingRoomLeaf-'+id;
      const leaf=this.thresholdPoint(plan,0,0,0);
      const mount=this.thresholdDetail.get(plan);
      mount.sourceName='WingRoomLeaf';mount.parent=holder;
      holder.add(mount.fallback);
      leaf.box(m.accent,0,1.24,0,2.23,2.48,.095);
      this.roomLeaves.push(holder);
      this.poseArchiveLeaf(holder,door.progress);
    }
  }

  poseArchiveLeaf(holder,progress) {
    if(holder.userData.progress===progress)return;
    holder.userData.progress=progress;
    holder.visible=progress<.999;
    holder.position.y=progress*2.52;
    holder.scale.y=1-progress;
  }

  makeSceneDoors(level, map) {
    const specs = sceneDoorPlans(level, map);
    if (!specs?.length) return;
    const m = this.materials;
    for (const spec of specs) {
      const kind = spec.finish === 'wood' ? 'wood' : 'shutter';
      const hinge = sceneDoorFrame(spec);
      const frame = this.thresholdPoint(`SceneDoor-${spec.id}`, hinge.x, 0, hinge.z, hinge.yaw);
      if(!spec.aperture && !level.backrooms)frame.box(m.wall,hinge.x,2.93,hinge.z,2*hinge.halfSpan,.71,.31,hinge.yaw);
      if (spec.aperture) {
        const width = spec.wallSpan - hinge.halfSpan;
        for (const side of [-1, 1]) {
          const offset = side * (hinge.halfSpan + width / 2);
          frame.box(m.wall, hinge.x + hinge.tangentX * offset, 1.64,
            hinge.z + hinge.tangentZ * offset, width, INTERIOR_WALL_HEIGHT, .32, hinge.yaw);
        }
        frame.box(m.wall, hinge.x, 2.96, hinge.z, hinge.halfSpan * 2, .64, .32, hinge.yaw);
      }
      for (const side of [-1, 1]) {
        frame.box(m.low,
          hinge.x + hinge.tangentX * side * hinge.halfSpan, 1.22,
          hinge.z + hinge.tangentZ * side * hinge.halfSpan,
          .1, 2.48, .22, hinge.yaw);
      }
      frame.box(m.steel, hinge.x, 2.52, hinge.z, hinge.halfSpan * 2 + .12, .12, .28, hinge.yaw);
      const holder = new THREE.Group();
      holder.position.set(hinge.x, 0, hinge.z);
      holder.rotation.y = hinge.yaw;
      this.stage.add(holder);
      const leaf = new THREE.Group();
      leaf.name = 'leaf';
      if (kind === 'wood') leaf.position.set(-hinge.width / 2, 0, 0);
      holder.add(leaf);
      const width = hinge.width;
      const center = kind === 'shutter' ? 0 : width / 2;
      mesh(leaf, unitBox, m.steel, [center, 1.18, 0], [width, 2.32, .07]);
      mesh(leaf, unitBox, kind === 'wood' ? m.accent : m.dark, [center, 1.05, -.04], [width - .12, 1.86, .02]);
      if (kind === 'wood') mesh(leaf, unitBox, m.brass, [width - .16, .98, -.05], [.045, .22, .04]);
      holder.userData.doorId = spec.id;
      holder.userData.kind = kind;
      holder.userData.leafWidth = width;
      holder.userData.swing = Math.PI / 2 * 0.96 * (spec.swingSign ?? 1);
      holder.userData.top = 2.4;
      if(kind==='wood'){
        // Mount on the hinge carrier, not the fallback leaf which the GLB replaces.
        const side=Math.sign(holder.userData.swing),pin=-width/2;
        const rail=new THREE.Group();rail.position.x=pin;holder.add(rail);
        mesh(rail,unitBox,m.edgeMetal,[.37,2.211,side*.096],[.53,.103,.101]);
        mesh(rail,unitCylinder,m.brass,[.52,2.29,side*.103],[.065,.091,.065]);
        const link=mesh(holder,unitBox,m.steel,[0,2.338,0],[1,.028,.045]);
        mesh(holder,unitBox,m.brass,[pin+.13,2.39,side*.185],[.11,.138,.074]);
        const bolt=mesh(rail,unitBox,m.brass,[width,.996,0],[.083,.046,.043]);
        holder.userData.closer={rail,link,bolt,side,pin};
      }else{
        const flags=[];
        for(const side of [-1,1])flags.push(mesh(holder,unitBox,m.dayLine,[0,2.511,side*.152],[.48,.035,.019]));
        holder.userData.flags=flags;
      }
      this.sceneDoorHolders.push(holder);
    }
  }

  makeDoorRooms(map) {
    const m = this.materials, used = new Set();
    for (const room of map.rooms ?? []) {
      const spec = map.doorways.find(door => door.id === room.id);
      if (!spec) continue;
      // The landing and the centre line stay clear; furnishings live at a real
      // back/side wall and cannot pretend to be another human-sized doorway.
      this.roomPerformances.push(dressRoom(this,room,unitBox,unitCylinder,unitSphere));
      const label = spriteText(room.secret?'——':room.title[0], '#ded0b7', room.secret?'17 : 59':room.title[1]);
      this.localTextures.push(label);
      const plate = mesh(this.stage, unitPlane, new THREE.MeshBasicMaterial({ map: label }),
        [spec.x + spec.dx * .19, 2.80, spec.z + spec.dz * .19], [1.28, .27, 1]);
      plate.rotation.y = Math.atan2(spec.dx, spec.dz);
      const candidates = room.cells.map(([col,row]) => map.get(col,row)).filter(Boolean);
      const far = candidates.sort((a,b) => Math.hypot(b.x-spec.x,b.z-spec.z)-Math.hypot(a.x-spec.x,a.z-spec.z))[0];
      if (!far || used.has(`${far.col}/${far.row}`)) continue;
      used.add(`${far.col}/${far.row}`);
      this.fixture(far.x, 2.98, far.z, 'general');
      const center=map.get(...room.cells.find(([c,r])=>{const t=map.get(c,r);return t.u===0 && t.v===1;}));
      const line=this.batches.neutral;
      for(const side of [-1,1]){
        const u=side*.78;
        line.box(m.brass,center.x+spec.dz*u,.006,center.z-spec.dx*u,.026,.009,2.34,Math.atan2(spec.dx,spec.dz));
      }
      // The pressed strip bridges the floor joint without covering a phase gap.
      line.box(m.edgeMetal,spec.x,.009,spec.z,1.39,.016,.256,Math.atan2(spec.dx,spec.dz));
      if (room.kind !== 'room') continue;
      const edge = room.child ? cabinetWall(room,TILE) : this.edgeOffset(far, .95);
      const yaw = Math.atan2(edge.dx, edge.dz);
      const b = this.thresholdPoint('FurnishedDoorRoom', edge.x, 0, edge.z, yaw);
      const x = edge.x, z = edge.z;
      for (const y of [.16,.82,1.48,2.14]) b.box(m.accent,x,y,z,1.32,.045,.34,yaw);
      for (const side of [-1,1]) b.box(m.steel,x+edge.dz*side*.64,1.13,z-edge.dx*side*.64,.035,2.30,.34,yaw);
      for (let i=0;i<7;i++) {
        const offset=(i-3)*.16;
        b.box(i%3 ? m.bone : m.dark,x+edge.dz*offset,.99,z-edge.dx*offset,.13,.28,.25,yaw);
      }
    }
  }

  poseSceneDoor(holder, progress) {
    if (holder.userData.pose === progress && holder.userData.curtainReady) return;
    holder.userData.pose = progress;
    const eased = progress * progress * (3 - 2 * progress);
    if (holder.userData.kind === 'shutter') {
      const curtain = holder.userData.curtain || holder.getObjectByName('leaf');
      if (!curtain) return;
      const scale = Math.max(0.04, 1 - eased * 0.94);
      curtain.scale.y = scale;
      curtain.position.y = (holder.userData.top || 2.4) * (1 - scale);
      curtain.visible = scale > 0.05;
      for(const flag of holder.userData.flags??[]){
        flag.scale.x=.09+.44*eased;
        flag.material=progress>=.86?this.materials.safe:this.materials.dayLine;
      }
      return;
    }
    const leaf = holder.getObjectByName('leaf');
    if (!leaf) return;
    leaf.rotation.y = -eased * holder.userData.swing;
    const closer=holder.userData.closer;
    if(closer){
      const {rail,link,bolt,side,pin}=closer;
      rail.rotation.y=leaf.rotation.y;
      bolt.position.x=holder.userData.leafWidth-.064*THREE.MathUtils.smoothstep(progress,0,.12);
      const c=Math.cos(rail.rotation.y),s=Math.sin(rail.rotation.y);
      const vx=.52*c+side*.103*s-.13,vz=-.52*s+side*(.103*c-.185);
      link.position.x=pin+.13+vx/2;link.position.z=side*.185+vz/2;
      link.rotation.y=Math.atan2(-vz,vx);link.scale.x=Math.hypot(vx,vz);
    }
  }

  exitFace(tile) {
    return FACES.find(([dx,dz])=>{
      const next=this.decoded.get(tile.col+dx,tile.row+dz);
      return !next || next.kind==='#';
    }) ?? [0,1];
  }

  makeDoor(tile) {
    const { x, z } = tile;
    const m = this.materials;
    const [dx,dz] = exitLiftFace(this.decoded);
    const g = new THREE.Group();
    const portal = liftPortal(tile, [dx, dz]);
    g.position.set(portal.x, 0, portal.z);
    g.rotation.y = Math.atan2(dx, dz);
    this.stage.add(g);
    this.doorMount = g;
    for(const side of [-1,1]) {
      const px=g.position.x+dz*side*1.031-dx*.265,pz=g.position.z-dx*side*1.031-dz*.265;
      const bollard=this.thresholdPoint('LiftPortalBollard',px,0,pz,Math.atan2(dx,dz));
      bollard.box(m.dark,px,.49,pz,.148,.98,.134,Math.atan2(dx,dz));
    }
    this.junctionPoint('LiftApron',x+dx*.461,0,z+dz*.461,-dx,-dz);
    const oldGate = new THREE.Group();
    g.add(oldGate);
    const frame = new Batch(oldGate);
    for (const edge of [-1, 1]) {
      frame.box(m.dark, .89 * edge, 1.22, 0, .19, 2.44, .24);
      frame.box(m.steel, .90 * edge, 1.25, -.131, .115, 2.18, .042);
      frame.box(m.copper, .827 * edge, 1.23, -.155, .032, 2.21, .038);
      for (const y of [.16, .38, 2.17, 2.36]) {
        frame.add(unitCylinder, m.brass, [.902 * edge, y, -.161], [.028, .026, .028],
          { x: Math.PI / 2, y: 0, z: 0 });
      }
    }
    frame.box(m.dark, 0, 2.49, 0, 1.96, .23, .31);
    frame.box(m.steel, 0, 2.463, -.153, 1.81, .171, .082);
    frame.box(m.dark, 0, .035, 0, 1.80, .07, .25);
    frame.box(m.brass, 0, .071, -.116, 1.52, .021, .048);
    frame.build();
    this.door = new THREE.Group();
    oldGate.add(this.door);
    const shutter = new Batch(this.door);
    shutter.box(m.steel, 0, 1.22, 0, 1.55, 2.42, .125);
    for (let i = 0; i < 10; i++) {
      const y = .17 + i * .227;
      shutter.box(m.dark, 0, y, -.07, 1.55, .044, .030);
      shutter.box(m.copper, 0, y + .04, -.082, 1.43, .014, .018);
    }
    shutter.box(m.dark, 0, .106, -.078, 1.53, .083, .04);
    shutter.build();
    this.liftReady = mountServiceLift(this, g, oldGate).catch(error => console.warn('Service lift asset unavailable', error));
    const label = spriteText(this.theme === 2 ? 'EXIT' : 'SERVICE LIFT', '#9ce6cf', 'EMERGENCY ACCESS');
    this.localTextures.push(label);
    const panel = mesh(g, unitPlane, new THREE.MeshBasicMaterial({ map: label }), [0, 2.47, -.196], [.68, .17, 1]);
    panel.rotation.y = Math.PI;
    this.doorLight = this.lightSource(x - dx * .18, 2.37, z - dz * .18, 13, 'safe', .83);
  }

  makeArrivalLift(spec, departure = false) {
    const m = this.materials;
    const [dx, dz] = spec.face;
    const x = spec.tileX, z = spec.tileZ;
    const g = new THREE.Group();
    g.name = `ArrivalLift:${spec.code}`;
    g.position.set(x + dx * .76, 0, z + dz * .76);
    g.rotation.y = Math.atan2(dx, dz);
    this.stage.add(g);
    if (!departure) this.arrivalDoorMount = g;

    const frameGroup = new THREE.Group();
    frameGroup.name = 'Landing metalwork';
    g.add(frameGroup);
    const frame = new Batch(frameGroup);
    // Steel jambs, lintel, sill and warm interior cab recess.
    for (const edge of [-1, 1]) {
      frame.box(m.dark, .90 * edge, 1.24, 0, .20, 2.48, .28);
      frame.box(m.steel, .91 * edge, 1.25, -.145, .11, 2.24, .048);
      frame.box(m.brass, .83 * edge, 1.24, -.172, .028, 2.22, .034);
    }
    frame.box(m.dark, 0, 2.52, 0, 2.02, .24, .34);
    frame.box(m.steel, 0, 2.48, -.165, 1.84, .16, .08);
    frame.box(m.dark, 0, .032, -.03, 1.86, .064, .32);
    frame.box(m.brass, 0, .066, -.15, 1.56, .016, .052);
    // Open recess: the real cab sits behind these leaves during boarding.
    // No decorative backboard may cut through the passenger at the threshold.
    // Brass floor-call button box mounted on the right jamb.
    frame.box(m.dark, -1.06, 1.18, -.15, .16, .34, .06);
    frame.box(m.brass, -1.06, 1.18, -.185, .11, .26, .022);
    frame.box(m.safe, -1.06, 1.23, -.198, .042, .042, .014);
    frame.box(m.lamp, -1.06, 1.13, -.198, .042, .042, .014);

    frame.build();
    let headhouse = null;
    if (spec.outdoorHeadhouse) {
      headhouse = new THREE.Group(); g.add(headhouse);
      const house = new Batch(headhouse);
      house.box(m.wall, -1.16, 1.48, 1.14, .24, 2.96, 2.62);
      house.box(m.wall, 1.16, 1.48, 1.14, .24, 2.96, 2.62);
      house.box(m.wall, 0, 1.48, 2.40, 2.56, 2.96, .24);
      house.box(m.steel, 0, 2.98, 1.14, 2.68, .18, 2.74);
      house.box(m.dark, 0, 3.16, .74, 1.24, .24, .92);
      house.box(m.unsafe, 0, 3.36, .74, .14, .18, .14);
      house.build();
    }

    const makeLeaf = side => {
      const leaf = new THREE.Group();
      leaf.position.set(side * .395, 0, -.02);
      g.add(leaf);
      const b = new Batch(leaf);
      b.box(m.steel, 0, 1.22, 0, .775, 2.38, .078);
      b.box(m.dark, -side * .37, 1.22, -.042, .045, 2.36, .026);
      for (const y of [.46, 1.22, 1.94]) {
        b.box(m.dark, 0, y, -.044, .66, .036, .022);
      }
      b.box(m.brass, -side * .28, 1.16, -.052, .032, .26, .024);
      b.build();
      return leaf;
    };
    const left = makeLeaf(-1), right = makeLeaf(1);
    const stage = this.stage;
    dressLanding(frameGroup,left,right,headhouse,()=>this.stage===stage).catch(error=>console.warn('Landing retains fallback',error));
    if (departure) this.departureLift = { mount: g, left, right };
    else { this.arrivalDoorLeft = left; this.arrivalDoorRight = right; }

    const signTex = spriteText(`${spec.code} · LIFT`, '#f2d99b', 'ALL FLOORS CONNECTED');
    this.localTextures.push(signTex);
    const panel = mesh(g, unitPlane, new THREE.MeshBasicMaterial({ map: signTex }), [0, 2.50, -.208], [.82, .20, 1]);
    panel.rotation.y = Math.PI;
    this.arrivalDoorLight = this.lightSource(x - dx * .16, 2.36, z - dz * .16, 11, 'general', .72);
  }

  makeSkyline() {
    const skyMaterial = new THREE.ShaderMaterial({
      uniforms: { night: { value: 0 }, blood: { value: 0 }, time: { value: 0 } },
      vertexShader: SKY_VERTEX, fragmentShader: SKY_FRAGMENT,
      side: THREE.BackSide, depthWrite: false, fog: false
    });
    this.sky = mesh(this.stage, new THREE.SphereGeometry(126, 36, 19), skyMaterial, [0, 0, 0], [1, 1, 1]);
    this.sky.castShadow = false;
    this.sky.receiveShadow = false;
    // Run procedural sky shading only where opaque geometry left depth clear.
    // Transparent surfaces still blend over the completed sky.
    this.sky.renderOrder = 100;
    this.sky.frustumCulled = false;
    const rng = random(3197);
    const towerFootprints=[];
    const mx = this.decoded.width * TILE / 2;
    const mz = this.decoded.depth * TILE / 2;
    const city = standard('#4c5456', { roughness: .86, fog: false });
    const concrete = standard('#596063', { roughness: .88, fog: false });
    const glass = standard('#283944', { metalness: .3, roughness: .24, fog: false });
    const distant = standard('#676a70', { roughness: 1, fog: false });
    const windows = new THREE.MeshBasicMaterial({ color: '#b3a076', fog: false });
    const street = new THREE.MeshBasicMaterial({ color: '#453738', fog: false });
    for (const material of [city, concrete, glass, distant]) material.userData.castShadow = false;
    Object.assign(this.materials, { city, concrete, glass, distant, windows, street });
    this.cityGroundFallback=new THREE.Group();
    this.cityGroundFallback.name='Distant grade fallback';
    this.stage.add(this.cityGroundFallback);
    this.batches.cityGrade=new Batch(this.cityGroundFallback);
    this.batches.cityGrade.box(street,mx,-22,mz,216,.1,216);
    for (let i = 0; i < 68; i++) {
      const a = i / 68 * Math.PI * 2 + rng() * .09;
      const radius = 73 + rng() * 24;
      const width = 2.3 + rng() * 5.4;
      const height = 5.0 + rng() ** 2 * 21.5;
      const x = mx + Math.cos(a) * radius;
      const z = mz + Math.sin(a) * radius;
      const yaw=.13+rng()*.18, tone=tint(rng());
      const name=['FarCityOffice','FarCityBrick','FarCityService'][i%3];
      towerFootprints.push({x,z,width,depth:width,turn:yaw,far:true});
      const far=this.utilityPoint(name,x,-22,z,yaw,[width,height,width]);
      far.box(distant,x,height/2-22,z,width,height,width,yaw,tone);
      if (i%3===0) far.box(distant,x,height-21.3,z,width*.64,1.4,width*.55,.15);
    }
    const fallback = new THREE.Group();
    fallback.name = 'Midground skyline fallback';
    this.stage.add(fallback);
    this.skyline = { fallback, sites: [], lights: [],cx:mx,cz:mz };
    const near = this.batches.skylineFallback = new Batch(fallback);
    for (let i = 0; i < 48; i++) {
      const angle = i / 48 * Math.PI * 2 + rng() * .073;
      const radius = 48 + rng() * 18;
      const x = mx + Math.cos(angle) * radius;
      const z = mz + Math.sin(angle) * radius;
      const width = 2.9 + rng() * 5.4;
      const depth = 3.1 + rng() * 5.3;
      const height = 10 + rng() ** 1.8 * 24;
      const top = height - 22;
      const facade = tint(.3 + rng() * .65);
      const facingX = mx > x ? 1 : -1;
      const facingZ = mz > z ? 1 : -1;
      const front = z + facingZ * (depth / 2 + .018);
      const side = x + facingX * (width / 2 + .018);
      this.skyline.sites.push({ x,z,width,depth,height,style:(i*5 + Math.floor(i/7)) % 3,
        turn: i % 2 ? 0 : Math.PI, light: facade.r });
      towerFootprints.push(this.skyline.sites.at(-1));
      near.box(city, x, height / 2 - 22, z, width, height, depth, 0, facade);
      near.box(concrete, x, top + .095, z, width + .17, .19, depth + .17, 0, facade);
      if (i % 2 === 0) near.box(city, x - width * .13, top + .55, z, width * .52, 1.1, depth * .55, 0, facade);
      if (i % 4 === 0) near.box(concrete, x, top + 1.23, z, .09, 2.2, .09);
      const activity = .61 + rng() * .35;
      const columns = Math.floor(width / .89);
      const rows = Math.floor(depth / .89);
      const step = i % 3 === 0 ? 1.18 : .92;
      for (let y = top - .72; y > Math.max(-13, top - 13); y -= step) {
        near.box(concrete, x, y + .31, front, width, .066, .08, 0, facade);
        for (let column = 0; column < columns; column++) {
          const u = (column / columns - .5 + .5 / columns) * width;
          const open = rng() > activity;
          near.box(open ? windows : glass, x + u, y, front, .45, .36, .026, 0, open ? tint(rng()) : facade);
        }
        for (let column = 0; column < rows; column++) {
          const u = (column / rows - .5 + .5 / rows) * depth;
          const open = rng() > activity + .075;
          near.box(open ? windows : glass, side, y, z + u, .026, .34, .44, 0, open ? tint(rng()) : facade);
        }
      }
    }
    for(const [name,points] of planCityGround(mx,mz,towerFootprints)) {
      for(const [x,y,z,yaw,sx,sy,sz] of points) {
        if(underPlant(name,x,z,mx,mz))continue;
        this.architecturePoint(name,x,y,z,Math.sin(yaw),Math.cos(yaw),'neutral',this.cityGround,[sx,sy,sz]);
      }
    }
  }

  makeParticles() {
    const count = this.theme === 2 ? 190 : 95;
    const positions = new Float32Array(count * 3);
    const rng = random(200 + this.theme);
    this.flakes = Array.from({ length: count }, () => [rng(), rng(), rng(), .25 + rng()]);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particles = new THREE.Points(geometry, new THREE.PointsMaterial({
      color: this.theme === 2 ? '#c8deed' : '#e2c6a4', map: this.glow, size: .036,
      transparent: true, depthWrite: false, opacity: .44, blending: THREE.AdditiveBlending
    }));
    this.particles.frustumCulled = false;
    this.stage.add(this.particles);
    if (this.theme === 2) {
      this.rain=roofRain(this.fieldNight,this.weatherClock);
      this.stage.add(this.rain);
    }
  }

  updateGhosts(state, dt, reduced, execution = null, view = null) {
    this.footContacts.clear();
    const lifeTime = view?.lifeTimer ?? state.lifeTimer;
    const seen = new Set();
    let faceExposure = 1;
    for (const [index, ghost] of (state.ghosts || []).entries()) {
      const key = ghost.key ?? ghost.id ?? index;
      seen.add(key);
      const visible = ghost.active !== false && (ghost.phase !== 'night' || state.night) &&
        (ghost.phase !== 'day' || !state.night) &&
        (ghost.kind !== 'mourning' || !mourningHiddenByPartition(this.decoded, state, ghost, TILE));
      let actor = this.ghosts.get(key);
      if (!visible || this.opening?.pending) {
        if (actor) actor.group.visible = false;
        continue;
      }
      if (!actor) actor = this.addCreature(key, index, ghost.kind);
      const wasVisible = actor.group.visible;
      actor.group.visible = true;
      const last = actor.logicalPosition ??= {};
      const continuous = wasVisible && actor.placed && last.source === ghost;
      const { x: px, y: py, z: pz, time: previousTime } = last;
      const { x, y, z, time } = sampleGhost(last, view, index, ghost, state.time || 0);
      last.source = ghost;
      const step = continuous && time >= previousTime && state.mode !== 'menu'
        ? Math.min(.1, time - previousTime) : dt;
      const eye = view || state;
      const toward = Math.atan2(eye.x - x, eye.z - z);
      const threat = typeof ghost.alert === 'number' ? ghost.alert : Number(Boolean(ghost.chase || ghost.state === 'chase'));
      const distance = Math.hypot(eye.x - x, eye.z - z);
      const relativeBearing = -toward - (state.yaw || 0);
      const inView = THREE.MathUtils.smoothstep(Math.cos(relativeBearing), .70, .93);
      const proximity = 1 - THREE.MathUtils.smoothstep(distance, .96, 3.22);
      faceExposure = Math.min(faceExposure, 1 - .79 * proximity * inView);
      const attacking = state.life === 'dying' && (state.deathCause === 'ghost' || state.deathCause === 'gaze') && ghost === state.pursuer;
      const capture = attacking && ghost.kind === 'mourning' ? execution : null;
      const attack = capture?.reach ?? (attacking ? THREE.MathUtils.smoothstep(lifeTime, 0, .18) *
        (1 - .44 * THREE.MathUtils.smoothstep(lifeTime, .47, .93)) : 0);
      const dx = continuous ? x - px : 0;
      const dz = continuous ? z - pz : 0;
      const { climb } = last;
      const surface = climb?.surface;
      const travel = Math.hypot(dx, dz, surface && continuous ? y - py : 0);
      const moving = step > 0 && travel > .08 * step;
      const bearing = moving && threat < .33 && !attack ? Math.atan2(dx, dz) : toward;
      const turn = bearing - actor.group.rotation.y;
      clerkPreviousRotation.copy(actor.group.quaternion);
      if (this.crimson && !attack) actor.group.rotation.y = ghost.facing ?? 0;
      else actor.group.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) *
        (continuous ? 1 - Math.exp(-step * (attack ? 20 : 8.6)) : 1);
      const stagger = state.reduceMotion ? 0 : (ghost.stagger ?? 0);
      actor.group.rotation.x = -.22 * Math.min(1, stagger * 2);
      actor.group.rotation.z = .13 * Math.sin(stagger * 14) * stagger;
      if(surface&&!attack){
        const {right,up,forward}=clerkSurfaceBasis(last);
        [right,up,forward].forEach((v,i)=>clerkSurfaceAxes[i].fromArray(v));
        actor.group.quaternion.setFromRotationMatrix(clerkSurfaceMatrix.makeBasis(...clerkSurfaceAxes));
      }
      if (this.crimson && continuous && !attack && surface !== 'drop') {
        clerkTargetRotation.copy(actor.group.quaternion);
        actor.group.quaternion.copy(clerkPreviousRotation);
        if (!ghost.watching) {
          const angle = actor.group.quaternion.angleTo(clerkTargetRotation);
          const turn = angle * (1 - Math.exp(-step * 18));
          // As the soles leave the wall, coordinate the new bearing with
          // the push across the ceiling. No lateral snap on the first tile.
          const rate = surface === 'ceiling' ? 8 * THREE.MathUtils.smoothstep(climb.age, 0, .021) : 8;
          actor.group.quaternion.rotateTowards(clerkTargetRotation, Math.min(turn, step * rate));
        }
      }
      actor.group.position.set(x, y, z);
      // The fitted nurse no longer needs the old red dress/hair berth. Leave
      // room for bent knees when seeking, then let contact IK own the crawl.
      if (this.crimson && climb?.normal && climb.mode !== 'overhead') {
        const [nx, nz] = climb.normal;
        const leave = climb.surface === 'corner' ? THREE.MathUtils.smoothstep(climb.age, 0, CORNER_SECONDS) : 0;
        // Keep the wide seek berth, then close in so a four-limb crawl can actually plant.
        const flatten = climb.mode === 'seek' ? 0 : climb.mode === 'climb' ? THREE.MathUtils.smoothstep(climb.age, 0, .28) : 1;
        const extra = (.10 - .08 * flatten) * (1 - leave);
        if (extra > 0 && (climb.mode === 'seek' || surface === 'wall' || surface === 'corner')) {
          actor.group.position.x += nx * extra;
          actor.group.position.z += nz * extra;
        }
      }
      actor.placed = true;
      const surfaceContact=clerkSurfaceContact(last);
      updateCreature(actor, { time, threat, attack, night: state.night, distance, reduced,
        moving, dt: step, travel, gazeLock: ghost.gaze || 0, watching: ghost.watching, charging: ghost.charging, capture, stagger,
        surface, surfaceContact, surfaceWeight: crawlWeight(climb), flinch:ghost.flinch,
        transfer: state.chase ? {
          danger: state.chase.danger, vault: y, started: state.chase.started,
          stride: last.stride, elapsed: state.chase.elapsed + time - state.time
        } : null });
      if (!surface) this.footContacts.include(actor, distance);
      this.air.breathe(actor, distance, state, this.theme, reduced);
    }
    for (const [key, actor] of this.ghosts) if (!seen.has(key)) actor.group.visible = false;
    return faceExposure;
  }

  resize(quality = 'high') {
    const width = Math.max(1, this.canvas.clientWidth || this.canvas.width || 1280);
    const height = Math.max(1, this.canvas.clientHeight || this.canvas.height || 720);
    const rawRatio = globalThis.devicePixelRatio || 1;
    const {ratio,width:rw,height:rh}=renderResolution(width,height,quality,rawRatio,this.frameBudget.scale,this.renderer.capabilities.maxTextureSize);
    // UHD gets native pixel coverage without the multi-sample HDR attachment's
    // extra memory and resolve. Lower resolutions keep their existing MSAA.
    const samples=quality==='ultra'&&rw*rh>5_000_000?0:this.maxFrameSamples;
    if (this.size[0] === width && this.size[1] === height && this.size[2] === ratio && this.frameTarget.samples===samples) return false;
    this.size = [width, height, ratio];
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    if (this.frameTarget.samples !== samples) {
      for (const target of [this.frameTarget, this.bindingTarget]) {
        if (!target) continue;
        target.dispose();
        target.samples = samples;
      }
    }
    this.frameTarget.setSize(rw, rh);
    this.atmosphere.target.setSize(Math.max(1, Math.round(rw / 3)), Math.max(1, Math.round(rh / 3)));
    this.grade.uniforms.texel.value.set(1 / rw, 1 / rh);
    return true;
  }

  updateLights(state, time, night, exposure, dt) {
    const roof = this.theme === 2;
    this.fieldNight.value=night;
    const office = this.theme === 1;
    const steady = state.reduceMotion || state.reducedMotion;
    this.fill.color.set(state.chase ? '#eee1b0' : office ? '#b9c9bf' : roof ? '#dbe5f4' : '#cdd8e2').lerp(COLD, night * .8);
    // Leave the player/task lamps and bridge strips legible; pull broad
    // night fill off the roof so backlit figures are silhouettes, not grey fog.
    this.fill.intensity = state.chase ? 1.3 - night * .3 : roof ? 1.50 - night * .80 : office ? .55 - night * .22 : .94 - night * .22;
    if (office) {
      this.materials.frosted.emissiveIntensity = .09 + night * .13;
      if (this.archiveTube) this.archiveTube.emissiveIntensity = 2.15 - night * 1.20;
      if (this.archiveBulkhead) this.archiveBulkhead.emissiveIntensity = .70 + night * 2.45;
    }
    if (this.crimson) {
      this.fill.intensity *= .43;
      if (this.archiveTube) this.archiveTube.emissiveIntensity *= .42;
      if (this.archiveBulkhead) this.archiveBulkhead.emissiveIntensity *= .68;
    }
    this.scene.environmentIntensity = this.crimson ? .105 : roof ? .63 - night * .31 : office ? .34 - night * .09 : .57 - night * .19;
    this.rim.color.set(roof ? '#ffd0a6' : '#ffd8a5').lerp(roof ? BLOOD : COLD, night);
    this.rim.intensity = roof ? 1.98 - night * .56 : office ? .22 - night * .08 : .66 - night * .12;
    if (roof) {
      const sunX = THREE.MathUtils.lerp(-26, 16, night);
      const sunY = THREE.MathUtils.lerp(24, 34, night);
      const sunZ = THREE.MathUtils.lerp(-32, -28, night);
      this.rim.position.set(state.x + sunX, sunY, state.z + sunZ);
      this.rim.target.position.set(state.x, 0, state.z);
    }
    this.lamp.color.copy(WARM).lerp(PALE, night);
    this.lamp.position.copy(this.camera.position);
    // Mount the beam beside the left temple. Off-axis highlights reveal the
    // bridge of the nose, finger joints and hardware even in a frontal encounter.
    const offset = .17 + .085 * (1 - exposure);
    const x = this.camera.position.x + this.view.z * offset;
    const z = this.camera.position.z - this.view.x * offset;
    if (this.decoded.at(x, z)?.kind !== '#') {
      this.lamp.position.x = x;
      this.lamp.position.z = z;
    }
    this.lamp.position.y += .10;
    this.lamp.target.position.copy(this.camera.position).addScaledVector(this.view, 18);
    this.lamp.intensity = ((roof ? 5.8 : office ? 7.6 : 13.8) +
      night * (office ? 16.2 : 13.5) + (steady ? 0 : Math.sin(time * 18) * .15 * night)) * exposure;
    this.eyeFill.position.copy(this.camera.position);
    this.eyeFill.intensity = ((office ? .24 : .55) + night * .66) * exposure;
    const atm = this.atmosphere.uniforms;
    atm.lampPos.value.copy(this.lamp.position);
    atm.lampDir.value.copy(this.view);
    atm.lampColor.value.copy(this.lamp.color);
    atm.lampStrength.value = (this.crimson ? .91 : roof ? (.35 + night * .55) : office ? (.52 + night * .51) : (.46 + night * .54)) * exposure;
    const near = this.fixtureSlots;
    const jumped=!this.fixtureOrigin || Math.abs(state.x-this.fixtureOrigin.x)+Math.abs(state.z-this.fixtureOrigin.z)>4;
    if (jumped || time < this.fixtureSearchTime || time - this.fixtureSearchTime >= .095) {
      this.fixtureOrigin = {x:state.x,z:state.z};
      this.fixtureSearchTime = time;
      const sorted = this.ambience
        .map(source => ({ source, distance: (source.x - state.x) ** 2 + (source.z - state.z) ** 2,
          held:near.some(slot=>slot.source===source&&slot.want) }))
        .filter(({ source, distance }) => distance < (office ? 14 : 20) ** 2 &&
          (roof || (state.chase
            ? state.canSee({x:state.x,z:state.z,y:0}, {x:source.x,z:source.z,y:source.y-1.32})
            : !firstSightWall(this.decoded, state.x, state.z, source.x, source.z, TILE))))
        .sort((a, b) => a.distance*(a.held?.90:1) - b.distance*(b.held?.90:1))
        .slice(0, near.length).map(entry=>entry.source);
      selectSockets(near,sorted);
    }
    for (let i = 0; i < this.nearLights.length; i++) {
      const light = this.nearLights[i];
      const entry = near[i];
      const source = stepSocket(entry,dt,jumped);
      if (!source) {
        light.intensity = 0;
        continue;
      }
      const distance = (state.x-source.x)**2+(state.z-source.z)**2;
      light.position.set(source.x, source.y, source.z);
      this.backroomsSet?.space.place(light.position);
      const seed = source.x * 33 + source.z * 5;
      const pulse = source.warmup ?? (steady ? 1 : office ? .96 + .04 * Math.sin(time * 2 + seed) :
        .84 + .13 * Math.sin(time * 4 + seed) + .03 * Math.sin(time * 15 + seed));
      const power = source.type === 'bulkhead' ? .23 + night * 1.03 :
        (office && source.type === 'general' ? 1 - night * .69 : 1);
      light.distance = office ? (source.type === 'bulkhead' ? 6.4 : 9.5) : 12;
      light.decay = office ? 2 : 1.7;
      light.color.copy(source.color);
      if (source.type === 'general') light.color.lerp(COLD, night * .91);
      light.intensity = source.strength * power * pulse * (1 - Math.min(1, distance / 400) ** 1.4) *
        entry.level*entry.level*(3-2*entry.level);
    }
    const { bulbs, tints } = this.atmosphere.uniforms;
    for (let i = 0; i < bulbs.value.length; i++) {
      const entry = near[i];
      if (!entry.source) {
        bulbs.value[i].set(0, 0, 0, 0);
        continue;
      }
      const { source } = entry;
      const scattering = this.nearLights[i].intensity * (office ? .067 : .103);
      const ceilingSource = source.y > 2.3 || source.type === 'bulkhead';
      const {x,y,z}=this.nearLights[i].position;
      bulbs.value[i].set(x, y, z, ceilingSource ? scattering : 0);
      tints.value[i].copy(this.nearLights[i].color);
    }
    for (const source of this.ambience) {
      if (source.type === 'general') source.sprite.material.color.copy(source.color).lerp(COLD, night * .9);
      const variation = steady ? 0 : .05 * Math.sin(time * 1.75 + source.x * .4);
      source.sprite.material.opacity = source.type === 'bulkhead' ? .06 + night * .27 :
        (office && source.type === 'general' ? .19 + variation - night * .085 : .23 + variation + night * .08);
    }
    for (const { tile, pool, beacon } of this.safeLamps) {
      const active = state.checkpoint === tile || state.checkpoint === `${tile.col}/${tile.row}` ||
        (state.checkpoint?.col===tile.col&&state.checkpoint?.row===tile.row);
      const age=time-(state.lampLitAt??-Infinity);
      const rise=active && !steady && age>=0 && age<1.25 ? Math.sin(Math.PI*Math.sqrt(age/1.25))**2 : 0;
      pool.scale.setScalar(2.3+.66*rise);
      pool.material.opacity = active ? .31 + (steady?0:.06*Math.sin(time*3))+.19*rise : .12;
      if(active)beacon.material.opacity += .15+.29*rise;
    }
  }

  render(state, dt, elapsed = dt, shot = null, interpolated = null, menuBackdrop = false) {
    if (!this.stage) return;
    const quality = typeof state.quality === 'string' ? state.quality.toLowerCase() : 'high';
    const reduced = state.reducedMotion || state.reduceMotion || state.reducedEffects;
    const playing = state.mode === 'playing';
    if (playing) {
      if (!this.wasPlaying) this.frameBudget.resetMeasurement();
      this.frameBudget.observe(elapsed, state.autoResolution !== false);
    }
    this.wasPlaying = playing;
    const resized = this.resize(quality);
    if (!this.incoming.finishLanding(state.liftRide)) {
      // The car, lens and its shadow map keep moving as the next room is built.
      this.applyLiftRide(state, reduced, state.time);
      this.renderer.shadowMap.needsUpdate = true;
      this.drawScene(state, state.time, isDetailedQuality(quality));
      return;
    }
    if (!menuBackdrop && (!shot || shot.settled) && this.desktopPointer.matches && (state.mode === 'paused' || state.mode === 'won')) {
      const previous = this.overlayFrame;
      this.overlayFrame = { mode: state.mode, quality, reduced };
      // The first paused frame already exists. Rebuilding it would remove bob
      // and shift the view just as the player presses Escape.
      if (!resized && (!previous || previous.quality === quality && previous.reduced === reduced)) return;
      dt = 0;
    } else this.overlayFrame = null;
    // Give the archives' first shift and its own surfaces priority. Once a
    // station is finished, the transfer set can load during a later idle frame.
    if (this.preloadTransfer && state.completed?.size > 0) {
      this.preloadTransfer = false;
      const stage = this.stage;
      void waitForRenderIdle().then(() => { if (this.stage === stage) void preloadBackroomsSet(); });
    }
    this.officeExpress=state.liftRide?.to==='office' && !state.liftRide.swapped;
    if (!this.waitingOffice && (this.officeExpress || (state.level.id === 'boiler' && state.completed?.size))) {
      this.prepareOfficeCast();
    }
    if (menuBackdrop && !reduced) this.menuTime += dt;
    const time = (state.time || 0) + (menuBackdrop && !reduced ? this.menuTime : 0);
    const lifeTime = interpolated?.lifeTimer ?? state.lifeTimer ?? state.lifeTime ?? 0;
    const dying = ['dying', 'dead'].includes(state.life);
    const revival = ['respawning', 'reviving'].includes(state.life);
    const target = state.night ? 1 : 0;
    // Contact and geometry change on the same simulation tick. The practicals
    // take exactly the 180 ms relay stroke to settle, independent of refresh.
    const flash = THREE.MathUtils.smoothstep(state.shiftFx||0,0,1);
    this.nightBlend = target ? 1-flash : flash;
    const night = this.nightBlend;
    const shift = Math.min(1, Math.max(0, state.shiftFx || 0));
    const completion = this.decoded?.stations?.length
      ? Math.min(1, (state.completed?.size ?? 0) / this.decoded.stations.length) : 0;
    const vision = visionState({ hp: state.hp, hitTime: state.hitTime, reduced });
    this.moonBlood = night * (this.theme === 2 ? .86 + .14 * completion : .30);
    this.groups.day.visible = !state.night;
    this.groups.night.visible = Boolean(state.night);
    this.scene.background.copy(this.fogWarm).lerp(this.fogCold, night);
    this.scene.fog.color.copy(this.scene.background);
    if (night > .04) this.scene.fog.color.lerp(this.bloodFog, Math.min(.92, this.moonBlood * (this.theme === 2 ? 1.15 : 1.25)));
    // Keep the far architecture readable in both phases; colour conveys the
    // blood moon without putting a blanket of fog across the player's route.
    this.scene.fog.density = this.crimson ? .016 : state.chase ? .012 + night * .004 :
      (this.theme === 2 ? .005 : .009) + night * (this.theme === 2 ? .003 : .005);

    const position = interpolated ?? state;
    this.backroomsSet?.space.update(position.z,reduced);
    const fold=state.chase?.fold;
    // Stay upright in the deck frame. The helix is visible ahead, not
    // replayed as a second revolution around the player's line of sight.
    const bankLean=fold && !reduced ? .045*fold.side*fold.warp : 0;
    const continuous = playing && state.life === 'alive' && this.last?.life === 'alive' &&
      this.last.level === state.level && this.last.playing;
    const distance = continuous ? Math.hypot(position.x - this.last.x, position.z - this.last.z) : 0;
    this.last = { x: position.x, z: position.z, life: state.life, level: state.level, time: state.time, playing };
    const body=this.bodyMotion.update(state,dt,reduced,continuous && distance<=1);
    this.walk=body.phase*2;
    this.velocity=body.speed*4;
    const bob=this.crimson?0:body.bob;
    const lean=this.crimson?0:body.roll;
    const caught = dying && (state.deathCause === 'ghost' || state.deathCause === 'gaze');
    const capture = clerkCaptureFrame(state, reduced, lifeTime);
    const lifeShot = capture ? null : ordinaryLifeShot(state.life, state.deathCause, lifeTime, reduced);
    const descent = capture?.stretch ?? lifeShot?.descent ?? 0;
    const logicalY=position.y||0;
    if (this.crimson && state.grounded && !reduced && !capture && state.life==='alive' &&
        (logicalY>0||this.stairCameraY>0) && Math.abs((this.stairCameraY??logicalY)-logicalY)<.25) {
      this.stairCameraY=THREE.MathUtils.lerp(this.stairCameraY??logicalY,logicalY,1-Math.exp(-dt*24));
      if(Math.abs(this.stairCameraY-logicalY)<.001)this.stairCameraY=logicalY;
    } else this.stairCameraY=logicalY;
    this.camera.position.set(position.x, this.stairCameraY + EYE + (capture ? 0 : bob) - descent, position.z);
    let yaw = state.yaw || 0;
    // A runner looking ahead tracks the road centre, not the tangent of
    // the wall. Never move the collision body or change the input yaw.
    if(fold?.warp && !reduced && !caught){
      const follow=Math.max(0,Math.cos(yaw))**4*fold.warp;
      yaw+=follow*THREE.MathUtils.clamp((BACKROOMS_TRACK.centerX-position.x)*.075+.04*fold.side,-.20,.20);
    }
    if (menuBackdrop && !reduced) yaw += Math.sin(this.menuTime * .13) * .085;
    let pitch = (state.pitch || 0) + (shot?.pitch ?? 0) + (capture ? (reduced ? 0 : -.26 * descent) : lifeShot?.pitch ?? 0);
    if (menuBackdrop && !reduced) pitch += Math.sin(this.menuTime * .17) * .022;
    const faceExposure = this.updateGhosts(state, dt, reduced, capture, interpolated);
    if (caught && state.pursuer && !reduced) {
      const { pursuer } = state;
      const actor = this.ghosts.get(pursuer.key ?? pursuer.id);
      const target = this.captureTarget.set(pursuer.x, capture ? 1.69 : 1.76, pursuer.z);
      if (actor?.head) {
        actor.head.getWorldPosition(target);
        target.y += capture ? .065 : .158;
      }
      const hold = capture?.aim ?? (THREE.MathUtils.smoothstep(lifeTime, .015, .165) *
        (1 - THREE.MathUtils.smoothstep(lifeTime, .57, .99)));
      const angle = Math.atan2(target.x - state.x, state.z - target.z);
      const recoil = capture?.recoil ?? .41 * hold;
      const slide = capture?.slide ?? 0;
      const eye = this.camera.position;
      recoilView(eye, state,
        -Math.sin(angle) * recoil + Math.cos(angle) * slide,
         Math.cos(angle) * recoil + Math.sin(angle) * slide);
      const dx = target.x - eye.x, dz = target.z - eye.z;
      const bearing = Math.atan2(pursuer.x - state.x, state.z - pursuer.z);
      yaw = contactYaw(yaw, bearing, Math.atan2(dx, -dz), hold);
      const head = Math.atan2(target.y - eye.y, Math.max(.25, Math.hypot(dx, dz)));
      pitch = THREE.MathUtils.lerp(pitch, THREE.MathUtils.lerp(head, -.49, capture?.drop ?? 0), hold);
    }
    const activeDoorMount = (state.pendingTransit?.source === 'arrival' && this.arrivalDoorMount)
      ? this.arrivalDoorMount : this.doorMount;
    if (shot?.target && activeDoorMount) {
      const dx=activeDoorMount.position.x-state.x, dz=activeDoorMount.position.z-state.z;
      const distance=Math.hypot(dx,dz);
      if (distance>.24) {
        const angle=Math.atan2(dx,-dz)-yaw;
        yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*shot.target;
        pitch=THREE.MathUtils.lerp(pitch,Math.atan2(1.27-EYE,Math.max(1,distance))*.35,shot.target);
      }
    }
    this.view.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    if (shot?.forward) {
      const x = this.camera.position.x + this.view.x * shot.forward;
      const z = this.camera.position.z + this.view.z * shot.forward;
      if (!state.blocks(x, z, .12)) {
        this.camera.position.x = x;
        this.camera.position.z = z;
      }
    }
    this.camera.lookAt(delta.copy(this.camera.position).add(this.view));
    this.camera.rotateZ(lean + bankLean + (reduced ? 0 : capture?.roll ?? lifeShot?.roll ?? shot?.roll ?? 0));
    const fov = this.crimson ? CRIMSON_FOV : 65 + (state.sprint || state.sprinting ? 4 : 0) + shift * (reduced ? 0 : 2.5) +
      (reduced ? 0 : capture?.lens ?? 0);
    if (Math.abs(this.camera.fov - fov) > .01) {
      this.camera.fov = this.crimson ? fov : THREE.MathUtils.lerp(this.camera.fov, fov, 1 - Math.exp(-dt * 9));
      this.camera.updateProjectionMatrix();
    }
    this.janitorHands.update(state, dt, this.walk, this.velocity, capture, shot, lifeShot, body);
    if (caught && capture && state.pursuer && dt > 0) {
      const actor = this.ghosts.get(state.pursuer.key ?? state.pursuer.id);
      catchGuard(actor, this.janitorHands, capture);
    }
    // Prevent the flashlight from flattening a face at arm’s length.
    this.creatureExposure = THREE.MathUtils.lerp(this.creatureExposure, faceExposure, Math.min(1, dt * 13));
    const exposure = capture ? (capture.lamp ?? 1) * (1 - .71 * (capture.grip ?? 0)) * (this.crimson ? .61 : .80) :
      caught ? 1 - .94 * THREE.MathUtils.smoothstep(lifeTime, .015, .19) : this.creatureExposure;
    this.applyLiftRide(state, reduced, time);
    serviceMotion(this.serviceKit,state,time,night,reduced);
    for(const perform of this.roomPerformances)perform(state);
    const crossing=time-(state.thresholdAt??-Infinity);
    const adaptation= !reduced && !caught && crossing>0 && crossing<.82 ? Math.sin(crossing*Math.PI/.82)**2 : 0;
    // A corridor-strength beam at arm's length blows out the porcelain
    // and ceiling grille. Fade to the car's own light as we cross the sill.
    const aboard=state.liftRide ? THREE.MathUtils.smoothstep(this.cabDepth,-.70,.36) : 0;
    this.updateLights(state, time, night, exposure*(1-.09*adaptation)*(1-.954*aboard), dt);
    this.interiorBatches?.update(this.camera.position, this.lamp.position);
    for(const [i,holder] of this.roomLeaves.entries())this.poseArchiveLeaf(holder,state.roomDoors[i]?.progress??0);
    for (const [i, holder] of this.sceneDoorHolders.entries()) {
      const door = state.sceneDoors?.[i];
      if (door) this.poseSceneDoor(holder, door.progress);
    }
    if (!state.liftRide && !state.liftArrival) {
    const usingArrival = state.pendingTransit?.source === 'arrival';
    const arrivalSettle = shot?.kind === 'threshold' && state.entryPoint !== 'exit'
      ? Math.max(0, 1 - (shot.progress ?? 1) * 1.45) : 0;
    const exitSettle = shot?.kind === 'threshold' && state.entryPoint === 'exit'
      ? Math.max(0, 1 - (shot.progress ?? 1) * 1.45) : 0;
    const door = Math.min(1, Math.max(0, usingArrival ? exitSettle : Math.max(state.door || 0, exitSettle)));
    const arrivalOpen = Math.min(1, Math.max(0, usingArrival ? (state.door || 0) : arrivalSettle));
    const slide = door * door * (3 - 2 * door);
    if (this.liftLeaves) poseServiceLift(this.liftLeaves, door);
    if (this.arrivalDoorLeft && this.arrivalDoorRight) {
      const aSlide = arrivalOpen * arrivalOpen * (3 - 2 * arrivalOpen);
      this.arrivalDoorLeft.position.x = -.395 - aSlide * .68;
      this.arrivalDoorRight.position.x = .395 + aSlide * .68;
      this.arrivalDoorLight?.scale.setScalar(.72 + aSlide * .18);
    }
    if (this.door?.userData.curtain) {
      const scale = Math.max(0.04, 1 - slide * 0.94);
      const curtain = this.door.userData.curtain;
      curtain.scale.y = scale;
      curtain.position.y = 2.4 * (1 - scale);
      curtain.visible = slide < 0.98;
      this.door.position.y = 0;
      this.door.scale.y = 1;
      this.door.visible = true;
      this.doorLight.scale.setScalar(.78 + slide * .12);
    } else if (this.door) {
      this.door.position.y = slide * 2.28;
      this.door.scale.y = 1 - slide * .91;
      this.door.visible = door < .99;
      this.doorLight.scale.setScalar(.78 + slide * .12);
    }
    }
    this.backroomsSet?.update(state, dt);
    updatePlantSets(this, time, state.night, reduced);
    this.updateProps(state, time, reduced);
    this.air.update(state, this.doorMount, reduced);
    if (this.sky) {
      this.sky.position.copy(this.camera.position);
      this.sky.material.uniforms.night.value = night;
      this.sky.material.uniforms.blood.value = this.moonBlood;
      this.sky.material.uniforms.time.value = reduced ? 0 : time;
      updateBloodMoon(this.bloodMoon, {
        night, blood: this.theme === 2 ? Math.min(1, this.moonBlood * 1.1) : this.moonBlood * .55,
        camera: this.camera, time, reduced,
      });
      this.materials.street.color.set('#463938').lerp(this.fogCold, night);
      if(this.cityLamp)this.cityLamp.emissiveIntensity=.37+night*1.28;
      this.materials.windows.color.setRGB(.29 + night * .95, .21 + night * .66, .11 + night * .25);
      updateRoofSkyline(this.skyline,night);
      this.skyline.district?.(time,night,reduced);
      this.materials.distant.color.copy(this.scene.background).lerp(COLD, .15 + .08 * night);
    }
    for (const motor of this.kinetics) {
      motor.rotor.rotateZ(rotorStep(motor, dt, state.night, reduced));
    }
    this.updateParticles(state, time, quality, night, reduced);
    const detailed=isDetailedQuality(quality);
    if (quality !== this.renderQuality) {
      this.renderQuality = quality;
      this.renderer.shadowMap.enabled = detailed;
      this.lamp.castShadow = detailed;
      this.rim.castShadow = detailed && this.theme === 2;
      this.frameTarget.resolveDepthBuffer = detailed;
      this.shadowTime = -1;
    } else if (this.rim.castShadow !== (detailed && this.theme === 2)) {
      this.rim.castShadow = detailed && this.theme === 2;
      this.shadowTime = -1;
    }
    const shadowAge = time - this.shadowTime;
    const lightMoved = this.camera.position.distanceToSquared(this.shadowPosition) > .00001 ||
      Math.abs(yaw - this.shadowYaw) > .001 || Math.abs(pitch - this.shadowPitch) > .001;
    const movingCaster = state.liftRide || state.liftArrival || state.ghosts?.some(g => g.active && Math.hypot(g.x-state.x, g.z-state.z) < 14) ||
      state.sceneDoors?.some(d => d.progress > 0 && d.progress < 1) || state.roomDoors?.some(d => d.progress > 0 && d.progress < 1);
    if (detailed && (shadowAge < 0 || this.shadowPhase !== state.night ||
      (shadowAge > 0 && (lightMoved || movingCaster)) || shadowAge >= .13)) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowTime = time;
      this.shadowPhase = state.night;
      this.shadowYaw = yaw;
      this.shadowPitch = pitch;
      this.shadowPosition.copy(this.camera.position);
    }
    const uniforms = this.grade.uniforms;
    uniforms.night.value = night;
    uniforms.shift.value = shift * (reduced ? .14 : 1);
    uniforms.life.value = capture ? .3 * capture.veil : (dying || revival ? .7 : 0) * (reduced ? .35 : 1);
    uniforms.lifeJitter.value = capture ? (reduced ? 0 : (capture.grit ?? 0) * .007) :
      .018 * uniforms.life.value * Math.sin(time * 23);
    uniforms.blood.value = Math.min(1, this.moonBlood + (this.theme === 2 && state.night ? .22 : night * .34));
    uniforms.bloodMoon.value = this.moonBlood;
    uniforms.bloodEdge.value = vision.bloodEdge;
    uniforms.hitPulse.value = vision.impact;
    this.drawScene(state, time, detailed);
  }

  drawScene(state, time, cinematic) {
    const uniforms = this.grade.uniforms;
    this.renderer.setRenderTarget(this.frameTarget);
    const sealed=behindDoors(state.liftRide);
    if (!this.incoming.assembly) this.linkIncomingMaterials(state.liftRide,sealed);
    if(this.sealed!==sealed)this.renderer.shadowMap.needsUpdate=true;
    this.sealed=sealed;
    this.stage.visible=!sealed;
    const space=this.backroomsSet?.space;
    try {
      if(!sealed)space?.before(this.stage);
      this.renderer.render(this.scene, this.camera);
    } finally { space?.after();this.stage.visible=true; }
    const mist = this.atmosphere;
    const hasShafts = cinematic && !state.liftRide && (mist.uniforms.bulbs.value.some(bulb => bulb.w !== 0) || mist.uniforms.lampStrength.value > .001);
    if (hasShafts) {
      mist.uniforms.sceneDepth.value = this.frameTarget.depthTexture;
      mist.uniforms.inverseProjection.value.copy(this.camera.projectionMatrixInverse);
      mist.uniforms.cameraToWorld.value.copy(this.camera.matrixWorld);
      mist.uniforms.time.value = time;
      mist.uniforms.outdoors.value = this.theme === 2 ? 1 : 0;
      this.renderer.setRenderTarget(mist.target);
      this.renderer.render(mist.scene, mist.camera);
    }
    uniforms.effects.value = cinematic ? 1 : 0;
    uniforms.shafts.value = hasShafts ? 1 : 0;
    this.renderer.setRenderTarget(null);
    this.renderer.render(this.postScene, this.postCamera);
    if (cinematic && !this.incoming.assembly && !this.pendingField) this.preparePhasePrograms();
  }

  applyLiftRide(state, reduced, time) {
    const arrival = state.liftArrival;
    const ride = state.liftRide ?? arrival?.ride;
    if (!ride) {
      this.liftMotion = 0;
      this.liftCab.hide();
      return;
    }
    const destination = Boolean(ride.swapped);
    const useArrival = destination ? ride.entry !== 'exit' : ride.source === 'arrival';
    const landing = useArrival ? this.arrivalDoorMount : this.departureLift?.mount ?? this.doorMount;
    const mount = this.incoming.assembly ? this.liftCab.group : landing;
    if (!mount) { this.liftCab.hide(); return; }
    const portal = { x: mount.position.x, z: mount.position.z, yaw: mount.rotation.y };
    const passenger = liftPassenger(ride, portal, reduced);
    const pose = arrival ? liftLandingPose(arrival, reduced) : passenger.pose;
    this.cabDepth=pose.localZ;
    this.liftCab.attachTo(mount.position, portal.yaw);
    this.liftCab.update(pose, ride, time, this.moonBlood, reduced);
    if (!arrival) {
      this.camera.position.set(passenger.x, passenger.y, passenger.z);
      this.view.set(Math.sin(passenger.yaw) * Math.cos(passenger.pitch), Math.sin(passenger.pitch),
        -Math.cos(passenger.yaw) * Math.cos(passenger.pitch));
      this.camera.lookAt(delta.copy(this.camera.position).add(this.view));
      this.camera.rotateZ(passenger.roll);
    }
    if (this.incoming.assembly) return;
    const slide = pose.doorOpen * pose.doorOpen * (3 - 2 * pose.doorOpen);
    const leaves = useArrival ? {left: this.arrivalDoorLeft, right: this.arrivalDoorRight} : this.departureLift;
    if (leaves?.left) {
      leaves.left.position.x = -.395 - slide * .68;
      leaves.right.position.x = .395 + slide * .68;
    } else {
      if (this.liftLeaves) poseServiceLift(this.liftLeaves, pose.doorOpen);
      if (this.door?.userData.curtain) {
        const curtain = this.door.userData.curtain;
        const scale = Math.max(.04, 1 - slide * .94);
        curtain.scale.y = scale;
        curtain.position.y = 2.4 * (1 - scale);
        curtain.visible = slide < .98;
      }
    }
    this.liftMotion = !reduced && pose.moving ? 1 : 0;
  }

  updateProps(state, time, reduced) {
    for (const [key, object] of this.objects) {
      if (object.kind === 'hazard') {
        const visible = hazardInPhase(object.tile, state.night);
        object.indicator.visible = visible;
        if (!visible) continue;
        const pressure = hazardPressure(hazardBeat(object.tile, time));
        object.indicator.material.opacity = .058 + pressure * (reduced ? .12 : .24);
        object.indicator.position.y = .21 + pressure * .26;
        object.indicator.scale.y = .59 + pressure * .78;
        if (!reduced && object.tile.kind === '~') this.air.discharge(object, state, 'steam', pressure);
      } else if (object.kind === 'clue') {
        const taken=state.hasRecord?.(key) || state.clues?.has?.(key) || state.evidence?.has?.(key);
        const age=time-(state.map?.clues?.find(c=>c.key===key)?.takenAt??-Infinity);
        const lift=taken&&!reduced?THREE.MathUtils.smoothstep(age,0,.48):0;
        const tuck=taken&&!reduced?THREE.MathUtils.smoothstep(age,.26,.62):0;
        const item=object.indicator;
        item.visible=!taken || (!reduced && age>=0 && age<.62);
        item.position.y=.7545+.39*lift-.22*tuck;
        item.rotation.x=-.38*lift;
        item.rotation.z=.16*lift;
        item.scale.setScalar(1-.97*tuck);
      } else {
        const done = object.kind === 'power' ? state.powered ?? state.progress?.powered : state.completed?.has?.(key);
        const age = stationAge(object.motion, Boolean(done), time);
        const pose = stationPose(this.theme, age, reduced);
        updateWorkstation(object, pose, time, reduced);
        const material = object.indicator.material;
        material.color.set(done ? '#71d9ad' : '#e8b262');
        material.emissive.copy(material.color);
        material.emissiveIntensity = done ? 1.4 : 1.15 + (reduced ? 0 : Math.sin(time * 4) * .27);
        object.action.rotation[this.theme === 1 ? 'x' : 'z'] = pose.action;
        if (object.doorLeaf) object.doorLeaf.rotation.y = pose.leaf;
        if (!reduced && object.outlet) {
          this.air.discharge(object, state, this.theme === 2 ? 'water' : 'steam', pose.discharge * .85);
        }
      }
    }
  }

  updateParticles(state, time, quality, night, reduced) {
    if (!this.particles) return;
    const shown = quality !== 'low';
    this.particles.visible = shown;
    if (this.rain) {
      this.rain.visible = shown && !reduced && night > .01;
      this.rain.material.uniforms.texelHeight.value=this.frameTarget.height;
      this.weatherClock.value=shown&&!reduced?time:0;
    }
    if (!shown) return;
    const attribute = this.particles.geometry.getAttribute('position');
    const wrap = x => x - Math.floor(x);
    const t=reduced?0:time;
    for (const [i, [a, b, c, speed]] of this.flakes.entries()) {
      attribute.setXYZ(
        i, state.x + (wrap(a + t * .014 * speed-state.x/29) - .5) * 29,
        wrap(b + t * (this.theme === 2 ? -.29 : .037) * speed) * (this.theme === 2 ? 7 : 3.13),
        state.z + (wrap(c + t * .009 * speed-state.z/27) - .5) * 27
      );
    }
    attribute.needsUpdate = true;
  }
}
