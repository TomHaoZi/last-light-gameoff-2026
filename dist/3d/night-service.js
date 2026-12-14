// All fixtures match the hardware in night-service.blend. Coordinates are
// relative to the arrival seam except for the governor on the B2 west wall.
import * as T from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { age, dial, microfinish } from './cast-finish.js';
const uri = new URL('./assets/env/night-service.glb', import.meta.url).href;
const { PI, sin, cos } = Math;

export function serviceLighting(v) {
  v.serviceKit = null;
  const { x, z } = v.decoded.spawn;
  if (v.theme === 2) return;
  const kit = (v.serviceKit = { lamps: [], updates: [] });
  // Register before the floor atlas is computed. Leave these fixtures in
  // the same five-socket lighting budget as the rest of the stage.
  const bulb = (type, dx, y, dz, intensity, colour, size) => {
    v.lightSource(x + dx, y, z + dz, intensity, type, size);
    const source = v.ambience.at(-1);
    source.color = new T.Color(colour);
    source.sprite.material.color.copy(source.color);
    kit.lamps.push(source);
  };
  if (v.theme === 0) {
    bulb('service', -3.8, 2.39, -4.19, 4.7, 0xffad59, 1.07);
  } else if (v.crimson) {
    bulb('recordCall', 1.392, 1.973, -3.069, 2.72, 0xff391a, 1.15);
  }
}
function ground(x, z, v) {
  const tile = v.decoded.at(x, z);
  return tile && !['#', ' ', 'n', 'd'].includes(tile.kind);
}
function lampHalo(source) {
  source.sprite.material.opacity = 0.4;
  source.sprite.position.set(source.x, source.y + 0.024, source.z);
}
export async function mountNightService(v) {
  const kit = v.serviceKit;
  if (!kit) return 0;
  const { stage } = v,
    { x, z } = v.decoded.spawn;
  let scene;
  try {
    ({ scene } = await new GLTFLoader().loadAsync(uri));
  } catch (e) {
    console.warn('Service fittings unavailable', e);
    return 0;
  }
  if (stage !== v.stage) return 0;
  const { lamps, updates } = kit;
  const set = new T.Group();
  set.name = 'West shift service fittings';
  const install = (name, dx, y, dz, azimuth = 0) => {
    const piece = scene.getObjectByName(name);
    if (!piece) throw Error('Missing ' + name);
    piece.position.set(x + dx, y, z + dz);
    piece.rotation.y = azimuth;
    set.add(piece);
    return piece;
  };
  if (v.theme === 0) {
    install('B2SteamHeader', 0, 0, 0);
    const light = install('CagePendant', -3.8, 3.24, -4.19);
    const governor = install('ReturnGovernor', -8.36, 1.13, -1.2, PI / 2);
    governor.scale.x = 0.91;
    const [source] = lamps;
    const a = { outlet: { x: x - 4.45, y: 0.877, z: z - 2.91, yaw: 0.71 } };
    const b = { outlet: { x: x - 8.04, y: 1.8, z: z - 1.56, yaw: PI / 2 } };
    updates.push((s, t, n, quiet) => {
      const decay = quiet ? 0 : sin(s.shiftFx * 6.2) * s.shiftFx * 0.053;
      light.rotation.z = quiet ? 0 : 0.048 * sin(3.17 * t) + 0.015 * cos(4.855 * t) + decay;
      light.rotation.x = quiet ? 0 : 0.024 * cos(3.94 * t);
      source.x = x - 3.8 + 0.705 * sin(light.rotation.z);
      source.z = z - 4.19 - 0.705 * sin(light.rotation.x);
      lampHalo(source);
      const dim = (1 - 0.78 * n) * (1 - 0.46 * Math.abs(decay) * 20);
      source.strength = 4.6 * dim;
      kit.bulb.emissiveIntensity = 4.91 * dim;
      if (!quiet && s.mode === 'playing' && !s.liftRide) {
        v.air.discharge(a, s, 'steam', (0.41 + 0.29 * sin(2.16 * t)) * (1 - 0.61 * n));
        v.air.discharge(b, s, 'steam', Math.max(0, 0.42 * cos(1.8 * t)) * (1 - 0.61 * n));
      }
      governor.visible = (s.x - x + 8.36) ** 2 + (s.z - z + 1.2) ** 2 < 22 ** 2;
    });
  } else if (v.crimson) {
    install('ArchiveCall', 1.392, 1.87, -3.402);
    install('Sprinkler', 0, 3.254, -2.92);
    const [source] = lamps;
    updates.push((s, t, n, quiet) => {
      const signal = quiet ? 0.77 : 0.52 + 0.48 * Math.pow(0.5 + 0.5 * cos(t * 2.42), 3);
      kit.beacon.emissiveIntensity = 1.75 * signal;
      source.strength = 3.37 * signal;
      source.sprite.material.opacity = 0.44 * signal;
    });
  } else {
    install('Sprinkler', 0, 3.254, -3.011);
    const tray = install('DispatchDesk', -3.386, 0.867, -4.965);
    tray.scale.x = -1;
    if (!ground(tray.position.x, tray.position.z, v)) tray.visible = false;
    const clock = install('DeptClock', 2.42, 2.031, -4.807);
    const hands = ['DeptHour', 'DeptMinute', 'DeptDeadbeat'].map((name, i) =>
      install(name, 2.42, 2.031, -4.807 + [0.061, 0.073, 0.082][i])
    );
    const map = dial();
    v.localTextures.push(map);
    const enamel = new T.Mesh(
      new T.CircleGeometry(0.277, 72),
      new T.MeshStandardMaterial({ map, roughness: 0.44 })
    );
    enamel.position.z = 0.053;
    enamel.receiveShadow = true;
    clock.add(enamel);
    const minute = PI / 30;
    updates.push((s, t, n, quiet) => {
      const flyback = quiet ? 0 : 0.038 * Math.sin(t * 6.68) + 0.71 * s.shiftFx * sin(s.shiftFx * PI * 2);
      hands[0].rotation.z = (-(359 + n) * PI) / 360;
      hands[1].rotation.z = minute * (1 - n + 0.11 * flyback);
      hands[2].rotation.z = minute * (1 - n + flyback);
    });
  }
  const metals = new Set(),
    finish = microfinish();
  v.localTextures.push(finish);
  set.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    o.castShadow = true;
    const mat = o.material;
    if (metals.has(mat) || !mat.vertexColors) return;
    metals.add(mat);
    if (mat.name === 'Glow') {
      kit.bulb = mat;
      mat.emissive.set(0xffc276);
    } else if (mat.name === 'Signal') {
      kit.beacon = mat;
      mat.emissive.set(0xff3013);
    } else if (mat.name !== 'Soft') age(mat, finish);
  });
  stage.add(set);
  return set.children.length;
}
export function serviceMotion(kit, state, time, night, reduced) {
  if (!kit) return;
  for (const step of kit.updates) step(state, time, night, reduced);
}
