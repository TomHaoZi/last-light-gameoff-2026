// This is a second 3D set rendered with the game's renderer, render target
// and quality selection. No video decoder, second WebGL context or save data.
import * as T from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { makeSwitchboard } from './film-switchboard.js';
import { finishSet } from './film-props.js';
import { randomStream } from './cast-finish.js';
import { makeStreet } from './film-street.js';
import { buildCast } from './film-performance.js';
import { setLens, makePrint } from './film-lens.js';
import { makeReflectionProbe } from './lighting.js';
import { lastMinute } from './last-minute.js';
import { TextureBatch } from './texture-transfer.js';
import { isDetailedQuality } from './render-resolution.js';

// A real 20 cm print on top of the ninth intake file. Use the actual parked
// raster (including its language and optics), not a newly staged replay.
function contactPrint(interior) {
  const sheet = document.createElement('canvas');
  sheet.width=686; sheet.height=438;
  const c=sheet.getContext('2d');
  const map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace;
  const picture=new T.Mesh(new T.PlaneGeometry(.2,.128),new T.MeshStandardMaterial({
    map, roughness:.76, emissiveMap:map, emissive:0x888178
  }));
  picture.position.set(-.913,.947,.18);
  picture.rotation.set(-Math.PI/2,-.04,0,'YXZ');
  picture.name='West door / contact print';
  interior.add(picture);
  let negative,seal;
  return f=>{
    picture.visible=!!f.contact;
    if(!picture.visible || (negative===f.contact && seal===f.complete))return;
    negative=f.contact;seal=f.complete;
    c.fillStyle='#ebdab7';c.fillRect(0,0,686,438);
    c.drawImage(negative.image,23,19);
    c.font='bold 27px monospace';c.fillStyle='#382824';
    c.fillText(`052  //  VHS 03   +${String(negative.frame).padStart(3,'0')}`,24,417);
    c.strokeStyle=seal?'#156451':'#932d21';c.lineWidth=3;
    c.strokeRect(470,387,191,39);c.fillStyle=c.strokeStyle;
    c.fillText(seal?'18:01   OUT':'17:59   OUT',478,416);
    map.needsUpdate=true;
  };
}

function fixture(scene, colour, at, distance) {
  const lamp = new T.PointLight(colour, 0, distance, 2);
  lamp.position.fromArray(at);
  scene.add(lamp);
  return lamp;
}
function spot(scene, colour, at, aim, angle) {
  const lamp = new T.SpotLight(colour, 0, 13, angle, 0.71, 1.8);
  lamp.position.fromArray(at);
  lamp.target.position.fromArray(aim);
  scene.add(lamp, lamp.target);
  lamp.castShadow = true;
  lamp.shadow.mapSize.set(1024, 1024);
  lamp.shadow.bias = -0.00019;
  lamp.shadow.normalBias = 0.0016;
  lamp.shadow.radius = 2.4;
  lamp.shadow.camera.near = 0.04;
  lamp.shadow.camera.far = 11;
  return lamp;
}
function floatingDust(scene, texture) {
  const rand = randomStream(879),
    points = [];
  for (let i = 0; i < 541; i++) points.push(rand() * 5 - 2.5, 0.16 + rand() * 3.25, rand() * 4.3 - 2.85);
  const buffer = new T.BufferGeometry();
  buffer.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  const material = new T.PointsMaterial({
    map: texture,
    size: 0.019,
    transparent: true,
    opacity: 0.37,
    depthWrite: false,
    color: 0xffe6bc,
    blending: T.AdditiveBlending
  });
  const dust = new T.Points(buffer, material);
  scene.add(dust);
  return dust;
}
async function hallFloor(scene) {
  const maps = await Promise.all(
    ['color', 'arm', 'normal'].map(async (channel) => {
      const url = new URL('./assets/surfaces/archive-floor-' + channel + '.webp', import.meta.url).href;
      if (typeof createImageBitmap !== 'function') return new T.TextureLoader().loadAsync(url);
      const response = await fetch(url);
      if (!response.ok) throw Error('Street floor map unavailable');
      const image = await createImageBitmap(await response.blob(), {
        imageOrientation: 'flipY',
        colorSpaceConversion: 'none'
      });
      const map = new T.Texture(image);
      map.needsUpdate = true;
      return map;
    })
  );
  for (const map of maps) {
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(2.75, 2.75);
    map.anisotropy = 8;
  }
  maps[0].colorSpace = T.SRGBColorSpace;
  const mat = new T.MeshStandardMaterial({
    map: maps[0],
    roughnessMap: maps[1],
    normalMap: maps[2],
    roughness: 0.56,
    metalness: 0.26,
    normalScale: new T.Vector2(0.47, 0.47),
    color: 0x858985
  });
  const floor = new T.Mesh(new T.PlaneGeometry(9, 9), mat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 0.45;
  floor.receiveShadow = true;
  floor.name = 'Wet terrazzo';
  scene.add(floor);
}
// The lift already owns a 1px target with the same HDR format. Rehearse
// there with the time office's own lights. No player pose, clock or
// gameplay shadow map participates in this draw.
export function bindFilmSet(view, scene, camera) {
  const { renderer, bindingTarget } = view;
  if (!bindingTarget || renderer.getContext().isContextLost()) return;
  const target = renderer.getRenderTarget();
  const { enabled, needsUpdate } = renderer.shadowMap;
  try {
    renderer.setRenderTarget(bindingTarget);
    renderer.shadowMap.enabled = isDetailedQuality(view.renderQuality);
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  } finally {
    renderer.setRenderTarget(target);
    renderer.shadowMap.enabled = enabled;
    renderer.shadowMap.needsUpdate = needsUpdate;
  }
}

// compileAsync finishes linking, but Three reads uniforms lazily. Resolve
// shared layouts once while the meshes are still off screen.
function linkedPrograms(renderer, roots) {
  const programs = new Set();
  for (const root of roots) {
    root.traverse(({ material }) => {
      if (!material) return;
      const variants = renderer.properties.get(material).programs;
      if (variants) for (const variant of variants.values()) programs.add(variant);
    });
  }
  return programs;
}

export async function stageLastMinute(view, whenActive) {
  const next = () => new Promise(requestAnimationFrame).then(whenActive);
  const scene = new T.Scene();
  scene.name = 'The last minute';
  const camera = new T.PerspectiveCamera(35, 1, 0.02, 110);
  const [loaded, cast] = await Promise.all([
    new GLTFLoader().loadAsync(new URL('./assets/env/last-minute.glb', import.meta.url).href),
    buildCast(scene, next),
    hallFloor(scene)
  ]);
  const interior = loaded.scene;
  const props = await finishSet(interior, next);
  const expose = contactPrint(interior);
  scene.add(interior);
  await next();
  const board = makeSwitchboard(scene);
  const street = makeStreet(scene);
  const print = makePrint(view.frameTarget);
  const sky = new T.Color(0x6f94a4),
    blue = new T.Color(0x183441);
  scene.fog = new T.FogExp2(0x43697d, 0.054);
  if (!view.probes.has(false)) view.probes.set(false, makeReflectionProbe(false));
  scene.environment = view.probes.get(false);
  scene.environmentIntensity = 0.245;
  scene.background = sky;
  const fill = new T.HemisphereLight(0xb1dbf1, 0x4b3624, 0.42);
  scene.add(fill);
  const streetKey = new T.DirectionalLight(0xa0d2eb, 0.63);
  streetKey.position.set(-12, 24, 4);
  scene.add(streetKey);
  const bank = spot(scene, 0xffc479, [-1.991, 1.514, 0.498], [-1.337, 0.974, 0.165], 1.22);
  const windowLight = spot(scene, 0xbfeaff, [0.82, 2.351, -4.975], [0.344, 1.256, 0.589], 0.99);
  const practical = fixture(scene, 0xffc582, [-1.87, 1.508, 0.574], 2.44);
  const warning = fixture(scene, 0xff3819, [-0.183, 2.021, -0.051], 4.2);
  const streetlight = fixture(scene, 0xefba79, [2.636, 2.114, -1.508], 4.2);
  const green = fixture(scene, 0x6fffc2, [0.99, 2.81, -2.25], 2.8);
  const rim = fixture(scene, 0x86c7f1, [-1.18, 1.86, -0.171], 3.15);
  const bounce = fixture(scene, 0xffcd94, [-1.051, 1.556, 1.012], 2.35);
  const dust = floatingDust(scene, street.halo);
  const glow = street.glow(1, 2.89, -2.265, 0x6bffd1, 2.15, 0.41);
  const red = street.glow(-0.227, 2.04, -0.081, 0xff3713, 2.1, 0);
  const amber = street.glow(-2.067, 1.484, 0.56, 0xffb95a, 1.52, 0.17);
  function pose(frame, aspect) {
    expose(frame);
    props.update(frame);
    cast.update(frame, props);
    const { blackout, alarm, sign, time } = frame;
    const outside = frame.street;
    interior.visible = !outside && !frame.board;
    board.update(frame.board);
    street.update(frame);
    const focus = setLens(camera, frame, aspect, cast.players[0].head);
    print.update(frame, focus);
    scene.background = outside ? sky : blue;
    scene.fog.color.set(outside ? 0x43616d : 0x7395a0);
    scene.fog.density = outside ? 0.024 : 0.067;
    scene.environmentIntensity = outside ? 0.22 : 0.22 - 0.084 * blackout;
    fill.intensity = outside ? 0.42 : 0.36 - 0.15 * blackout;
    const reaction = frame.shot === 'decision' || frame.shot === 'relief';
    streetKey.intensity = outside ? 1.12 : reaction ? 0.36 : 0.18;
    practical.intensity = 0.685 * (1 - 0.7 * blackout);
    bounce.intensity = outside ? 0 : reaction ? 2.24 : 0.95 - 0.27 * blackout;
    bounce.position.set(-1.051, 1.556, 1.012);
    if (frame.board) {
      bounce.position.set(-.09,1.547,1.24);
      bounce.intensity = .33;
    }
    if (frame.shot === 'decision') bounce.position.set(-0.51, 1.92, -0.45);
    if (frame.shot === 'relief') {
      const u = frame.progress;
      bounce.position.set(-0.85 + 0.93 * u, 1.82, 1.364 + 1.34 * u);
      bounce.intensity = 2.56 + 0.39 * u;
    }
    if (frame.shot === 'evacuate') {
      bounce.position.set(1.19 + 0.38 * frame.progress, 1.83, 1.04 + frame.progress * 1.37);
      bounce.intensity = 4.04;
      streetlight.position.set(2.56, 2.34, 1.11);
      streetlight.intensity = 2.62;
    } else {
      streetlight.position.set(2.636, 2.114, -1.508);
      streetlight.intensity = 1.85 * (1 - 0.92 * blackout) + (frame.people ? 2.08 : 0);
    }
    bank.intensity = 2.21 * (1 - 0.66 * blackout);
    windowLight.intensity = outside ? 0 : 46;
    green.intensity = sign * 2.62;
    rim.intensity = frame.people ? 2.08 : 0.91 + 0.16 * blackout;
    warning.intensity = alarm * (reaction ? 2.57 : 6.31);
    dust.visible = !frame.reduced && !outside && !frame.board;
    dust.position.set(
      0.082 * Math.sin(time * 0.69),
      0.188 * Math.cos(time * 0.23),
      0.161 * Math.cos(time * 0.41)
    );
    red.material.opacity = alarm * 0.67;
    glow.material.opacity = sign * 0.47;
    amber.material.opacity = 0.11 * (1 - 0.72 * blackout);
  }
  function render(frame, quality) {
    const { renderer, frameTarget: target } = view;
    pose(frame, target.width / target.height);
    const high = isDetailedQuality(quality);
    renderer.shadowMap.enabled = high;
    renderer.shadowMap.needsUpdate = high;
    target.resolveDepthBuffer = true;
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(print.scene, print.camera);
    view.shadowTime = -1;
  }
  // Link the actual HDR and print variants asynchronously in the title
  // screen. Restore the render target synchronously so the live game never
  // inherits it. Split larger map uploads between display frames.
  const { renderer } = view;
  if (renderer.extensions.has('KHR_parallel_shader_compile')) {
    await next();
    pose(lastMinute('complete', 4.28), 16 / 9);
    await view.opening?.ready;
    await whenActive?.();
    const target = renderer.getRenderTarget();
    const shadows = renderer.shadowMap.enabled;
    const landing = view.firstShiftModels();
    let stagePrograms, printProgram, entryPrograms;
    try {
      renderer.shadowMap.enabled = isDetailedQuality(view.renderQuality);
      renderer.setRenderTarget(view.frameTarget);
      stagePrograms = renderer.compileAsync(scene, camera);
      entryPrograms = renderer.compileAsync(landing, view.camera, view.scene);
      renderer.setRenderTarget(null);
      printProgram = renderer.compileAsync(print.scene, print.camera);
    } finally {
      renderer.shadowMap.enabled = shadows;
      renderer.setRenderTarget(target);
    }
    const canUpload = () => !renderer.getContext().isContextLost();
    const reflect = entryPrograms.then(async (root) => {
      for (const program of linkedPrograms(renderer, [root])) {
        await next();
        if (!canUpload()) return;
        if (program.program && program.isReady()) program.getUniforms();
      }
    });
    const maps = new TextureBatch();
    landing.traverse(maps.collect);
    scene.traverseVisible(maps.collect);
    await Promise.all([stagePrograms, printProgram, reflect, maps.upload(renderer, canUpload, next)]);
    await next();
    if (view.bindingTarget && canUpload()) {
      for (const program of linkedPrograms(renderer, [scene, print.scene])) {
        if (program.program && program.isReady()) program.getUniforms();
      }
      await next();
      bindFilmSet(view, scene, camera);
    }
  }
  return { render, scene, camera, props, pose, print, cast };
}
