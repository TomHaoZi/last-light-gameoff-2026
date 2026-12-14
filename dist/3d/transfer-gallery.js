import * as T from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { age, artwork, microfinish, print, randomStream } from './cast-finish.js';

const url = new URL('./assets/env/transfer-gallery.glb', import.meta.url).href;
const { sin, cos, PI } = Math;

// Ceiling anchors are offset from the troffers, doors and room seams. These
// sockets are independent of the phases and never reference a jump or pit.
export function galleryStations(track) {
  const list = [];
  for (const [section, distances] of [
    [0, [4.5, 17.9, 45.7, 64.8]],
    [1, [82.7, 111.6, 145.7]],
    [2, [174.4, 202.8, 232.1]],
    [3, [256.3, 275.8, 294.9, 313.6, 325.4]]
  ])
    for (const [i, d] of distances.entries()) {
      const side = (i + section) % 2 ? 1 : -1;
      const y = [3.3, 4.15, 4.85, 3.6][section];
      list.push({
        section,
        i,
        side,
        y,
        z: track.startZ - d,
        x: track.centerX,
        name: ['DispatchLoom', 'ReturnPlenum', 'NegativeTrack', 'StairMain'][section]
      });
    }
  return list;
}

function badges(v, index) {
  const map = artwork(512, 80, (ctx, w, h) => {
    ctx.fillStyle = '#1c3734';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#ac9c6b';
    ctx.lineWidth = 3;
    ctx.strokeRect(4, 4, w - 8, h - 8);
    print(
      ctx,
      ['OUTGOING   /   17:59', 'KEEP MOVING', 'TRANSFER   /   NIGHT', 'AIR RETURN   ↑'][index],
      256,
      43,
      38,
      '#f7e0ad',
      'monospace'
    );
  });
  v.localTextures.push(map);
  return new T.MeshBasicMaterial({ map, toneMapped: false });
}

function carrier(set, kit, name, x, y, z) {
  const part = kit.getObjectByName(name).clone(true);
  part.position.set(x, y, z);
  set.add(part);
  return part;
}

// Torn reflective transit tape on the outward face of solid shipping crates.
// There are no decals on a gap, rack opening or switchable span.
function cartonTape(v, track) {
  const texture = artwork(1024, 64, (ctx) => {
    const next = randomStream(301);
    ctx.fillStyle = '#e7ab56';
    ctx.fillRect(0, 0, 1024, 64);
    for (let x = -80; x < 1060; x += 128) {
      ctx.fillStyle = '#362c27';
      ctx.beginPath();
      ctx.moveTo(x, 62);
      ctx.lineTo(x + 50, 2);
      ctx.lineTo(x + 96, 2);
      ctx.lineTo(x + 46, 62);
      ctx.fill();
    }
    for (let k = 0; k < 1420; k++) {
      ctx.fillStyle = next() < 0.51 ? '#ffdf955e' : '#291b1766';
      ctx.fillRect(next() * 1024, next() * 64, 1 + next() * 4, 0.3 + next() * 1.6);
    }
    ctx.fillStyle = '#faeab1';
    ctx.fillRect(0, 1, 1024, 2);
    ctx.fillRect(0, 61, 1024, 1);
  });
  v.localTextures.push(texture);
  const paint = new T.MeshStandardMaterial({
    map: texture,
    emissiveMap: texture,
    emissive: 0xffffff,
    emissiveIntensity: 0.225,
    metalness: 0.29,
    roughness: 0.4
  });
  const bars = track.obstacles.filter((ob) => ob.kind === 'hurdle');
  const strips = new T.InstancedMesh(new T.PlaneGeometry(1, 0.086), paint, 4 * bars.length);
  strips.name = 'Reflective dispatch tape';
  let i = 0;
  for (const part of bars) {
    const w = (part.right - part.left) / 4;
    for (let n = 0; n < 4; n++)
      strips.setMatrixAt(
        i++,
        new T.Matrix4()
          .makeScale(w - 0.082, 1, 1)
          .setPosition(
            track.centerX + part.left + w * (n + 0.5),
            part.height - 0.075,
            track.startZ - part.at + 0.005
          )
      );
  }
  strips.receiveShadow = true;
  v.stage.add(strips);
}

export function mountTransferGallery(v, track) {
  cartonTape(v, track);
  const records = galleryStations(track);
  let live = true;
  const loose = new T.Group();
  loose.name = 'Night dispatch | 333.6 m';
  const jobs = [];
  const ready = new GLTFLoader()
    .loadAsync(url)
    .then(({ scene }) => {
      if (!live) return false;
      const texture = microfinish();
      v.localTextures.push(texture);
      const treated = new Set();
      let lens;
      scene.traverse((node) => {
        if (!node.isMesh) return;
        node.castShadow = node.receiveShadow = true;
        const m = node.material;
        if (treated.has(m)) return;
        treated.add(m);
        if (m.name === 'Signal') {
          lens = m;
          m.emissive.set(0xff220d);
          m.emissiveIntensity = 2;
        } else if (m.name !== 'Soft') age(m, texture);
      });
      const prints = new T.PlaneGeometry(1.22, 0.189);
      for (const record of records) {
        const { x, y, z, i, side, name, section } = record;
        const bay = new T.Group();
        bay.position.set(x, y, z);
        bay.name = name + ' / ' + (i + 1);
        loose.add(bay);
        const ox = section === 1 ? side * 1.16 : 0;
        carrier(bay, scene, name, ox, 0, 0);
        const moving = [];
        if (section === 0) {
          const mesh = new T.Mesh(prints, badges(v, i));
          mesh.position.set(0.09, -0.317, 0.194);
          bay.add(mesh);
        }
        if (section === 1) {
          const fan = carrier(bay, scene, 'ReturnRotor', ox, -0.451, 0.204);
          moving.push((t) => {
            fan.rotation.z = t * 0.84 + side * i;
          });
        }
        if (section === 2) {
          for (const edge of [-1, 1]) {
            const box = carrier(bay, scene, 'NegativeCarrier', edge * 1.5, -0.469, 0);
            moving.push((t, p) => {
              box.position.x = edge * (1.74 + 0.77 * sin(t * 0.281 + i * 1.97 + edge));
              box.rotation.x = 0.032 * sin(3.38 * t + i) + p * 0.027 * cos(t * 5);
            });
          }
        }
        const beacon = carrier(bay, scene, 'PostBeacon', side * (section === 1 ? 2.58 : 2.33), 0, 0.754);
        const px = x + beacon.position.x,
          py = y - 0.38,
          pz = z + 0.754;
        v.lightSource(px, py, pz, 4, 'post', 0.75);
        const bulb = v.ambience.at(-1);
        bulb.color = new T.Color(section === 0 ? 0xff7737 : 0xff3521);
        bulb.sprite.material.color.copy(bulb.color);
        const power = section === 3 ? 14 : section === 0 ? 7.4 : 8.1;
        const glass = lens.clone();
        beacon.traverse((node) => {
          if (node.material === lens) node.material = glass;
        });
        // Phase and pressure alter emission, never the number of shadow lamps.
        jobs.push({ bay, moving, bulb, glass, power, phase: i * 1.53 + section * 0.78 });
      }
      // The original lens is no longer referenced by any placed mesh.
      lens.dispose();
      v.stage.add(loose);
      v.renderer.shadowMap.needsUpdate = true;
      return true;
    })
    .catch((error) => {
      console.warn('Transfer ceiling set unavailable', error);
      return false;
    });
  let turning = 0,
    speed = 0;
  return {
    ready,
    update(state, dt) {
      const quiet = state.reduceMotion || state.reducedMotion || state.reducedEffects;
      const clock = quiet ? 0 : state.time;
      const pressure = state.chase?.danger || 0;
      const target = state.night ? 0.39 : 7.35;
      speed += (target - speed) * (1 - Math.exp(-Math.max(0, dt) * 2.1));
      if (!quiet) turning = (turning + speed * dt) % (200 * PI);
      for (const { bay, moving, bulb, glass, power, phase } of jobs) {
        const range = Math.abs(bay.position.z - state.z);
        bay.visible = range < 55;
        bulb.sprite.visible = bay.visible;
        if (!bay.visible) continue;
        const pulse = quiet ? 0.62 : 0.11 + 0.89 * (0.5 + 0.5 * sin(4.86 * clock + phase)) ** 2;
        glass.emissiveIntensity = 0.6 + 2.7 * pulse;
        bulb.strength = power * (0.27 + pulse * 0.91 + pressure * 0.14);
        bulb.sprite.material.opacity = 0.12 + 0.24 * pulse;
        for (const fn of moving) fn(bay.name.startsWith('ReturnPlenum') ? turning : clock, pressure);
      }
    },
    dispose() {
      live = false;
      jobs.length = 0;
    }
  };
}
