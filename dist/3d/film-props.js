// Period print shop. Artwork lives on the glass, porcelain, nameplate and
// moving card in 3D. The workshop and its hardware are in last-minute.blend.
import * as T from 'three';

import { artwork, stock, print, dial, microfinish, age, clockCrystal } from './cast-finish.js';
function attendanceCards() {
  const blank = artwork(1024, 572, (c, w, h) => {
    stock(c, w, h, '#eed7a9');
    c.fillStyle = '#6b452d';
    c.lineWidth = 5;
    c.strokeStyle = '#97684a';
    c.strokeRect(48, 32, 928, 498);
    for (let i = 0; i < 13; i++) {
      c.fillStyle = '#472e1d';
      for (const x of [21, 1003]) {
        c.beginPath();
        c.arc(x, 43 + 40 * i, 8, 0, 6.284);
        c.fill();
      }
    }
    print(c, 'WEST  /  ATTENDANCE    •    052', 512, 82, 40, '#5b3222', 'monospace');
    c.fillRect(48, 117, 928, 4);
    print(c, 'G A R Y', 304, 196, 88, '#18282a', 'Georgia');
    print(c, 'MAINTENANCE', 744, 197, 43, '#15343a', 'monospace');
    for (const y of [257, 462]) c.fillRect(48, y, 928, 4);
    print(c, 'SHIFT    02          SIGNED    E. H.', 512, 499, 31, '#5f422d', 'monospace');
  });
  const stamped = (mark) =>
    artwork(1024, 572, (c) => {
      c.drawImage(blank.image, 0, 0);
      c.save();
      c.translate(512, 358);
      c.rotate(mark === 2 ? -0.028 : 0.027);
      c.globalCompositeOperation = 'multiply';
      c.strokeStyle = mark === 2 ? '#135840' : '#ab2519';
      c.lineWidth = 9;
      c.strokeRect(-408, -73, 816, 146);
      c.lineWidth = 2;
      c.strokeRect(-390, -58, 780, 116);
      print(
        c,
        mark === 2 ? '18:01   ALL CLEAR' : '17:59    OUT',
        0,
        6,
        mark === 2 ? 74 : 90,
        c.strokeStyle,
        'monospace'
      );
      c.restore();
    });
  return [blank, stamped(1), stamped(2)];
}
function label(parent, name, map, x, y, z, width, height, opt = {}) {
  const mat = opt.lit
    ? new T.MeshBasicMaterial({ map })
    : new T.MeshStandardMaterial({
        map,
        roughness: opt.paper ? 0.86 : 0.48,
        metalness: opt.paper ? 0.02 : 0.18
      });
  const mesh = new T.Mesh(new T.PlaneGeometry(width, height), mat);
  mesh.name = name;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

// The pressed lid is a 76 × 96 mm half ellipse. Its neighbouring faces
// share the same tangent, while the rolled rim still has its own bevel.
export function rollLid({ attributes: { position, normal } }) {
  const ratio = (.096 / .076) ** 2;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i) + .118, z = position.getZ(i);
    if (y < -.0001 || Math.abs(Math.hypot(y / .076, z / .096) - 1) > .052) continue;
    const arc = Math.hypot(y * ratio, z);
    const side = normal.getX(i);
    const dot = normal.getY(i) * y * ratio + normal.getZ(i) * z;
    if (dot < .12 * arc) continue;
    const blend = Math.sqrt(Math.max(0, 1 - side * side)) / arc;
    normal.setXYZ(i, side, y * ratio * blend, z * blend);
  }
  normal.needsUpdate = true;
}

export async function finishSet(stage, next) {
  const part = (name) => {
    const n = stage.getObjectByName(name);
    if (!n) throw Error('Missing film assembly ' + name);
    return n;
  };
  const films = new Set(),
    grain = microfinish();
  const castings = new Set();
  part('GaryLunch').traverse(o => {
    if (!o.isMesh) return;
    // Isolate the lunch box from identical enamel elsewhere in the room.
    if (o.material.name === 'Casting') rollLid(o.geometry);
    o.material = o.material.clone();
    castings.add(o.material);
  });
  let beacon, bulb;
  stage.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    const m = o.material;
    if (films.has(m)) return;
    films.add(m);
    m.envMapIntensity = 0.54;
    if (m.name === 'Signal') {
      beacon = m;
      m.emissive.set(0xff4417);
    } else if (m.name === 'Glow') {
      bulb = m;
      m.emissive.set(0xffd599);
    } else if (m.name.startsWith('Lamp')) {
      m.emissive.set(0x0a4a34);
      m.emissiveIntensity = 0.61;
    } else age(m, grain, castings.has(m));
  });
  await next();
  const face = new T.Mesh(
    new T.CircleGeometry(0.218, 128),
    new T.MeshStandardMaterial({ map: dial(), roughness: 0.5 })
  );
  face.position.set(-1.43, 1.495, 0.283);
  face.receiveShadow = true;
  stage.add(face);
  const lens = new T.Mesh(
    new T.SphereGeometry(0.222, 72, 18, 0, Math.PI * 2, 0, Math.PI * 0.5),
    new T.MeshStandardMaterial({
      color: 0xbfdedb,
      metalness: 0.49,
      roughness: 0.22,
      transparent: true,
      opacity: 0.082,
      depthWrite: false
    })
  );
  lens.rotation.x = Math.PI * 0.5;
  lens.scale.y = 0.061;
  lens.position.set(-1.43, 1.495, 0.307);
  clockCrystal(lens.material, grain);
  stage.add(lens);
  await next();
  const cardMaps = attendanceCards();
  const card = label(stage, 'Clock card', cardMaps[0], -1.43, 1.056, 0.321, 0.261, 0.146, { paper: true });
  const tag = label(
    part('GaryLunch'),
    'Enamel GARY badge',
    artwork(512, 180, (c, w, h) => {
      stock(c, w, h, '#f5dfa9', 1.4);
      c.lineWidth = 6;
      c.strokeStyle = '#693d1c';
      c.strokeRect(5, 6, 501, 168);
      print(c, 'G A R Y', 256, 98, 96, '#1e271e');
    }),
    0,
    -0.201,
    0.104,
    0.136,
    0.049
  );
  const sign = label(
    stage,
    'Independent feed',
    artwork(1024, 256, (c, w, h) => {
      stock(c, w, h, '#085640', 0.3);
      c.strokeStyle = '#dedbb1';
      c.lineWidth = 9;
      c.strokeRect(12, 12, 1000, 232);
      print(c, 'E X I T', 512, 141, 175, '#f6ffdb', 'Arial');
      for (const x of [123, 901]) print(c, '◆', x, 131, 52, '#ccdfc2');
    }),
    1,
    2.925,
    -2.446,
    0.923,
    0.265,
    { lit: true }
  );
  label(
    stage,
    'Terminal ID',
    artwork(768, 122, (c, w, h) => {
      stock(c, w, h, '#231f1a');
      print(c, 'M E R I D I A N    /    0 6', 384, 67, 49, '#efd59a', 'Georgia');
    }),
    -1.43,
    1.186,
    0.3674,
    0.239,
    0.038
  );
  await next();
  const paper = label(
    stage,
    'Promise',
    artwork(690, 498, (c, w, h) => {
      stock(c, w, h, '#d9c8a6');
      for (let y = 120; y < 480; y += 56) {
        c.fillStyle = '#7e877b8c';
        c.fillRect(0, y, 690, 1.8);
      }
      print(c, 'W E S T      •      N I G H T   S H I F T', 345, 43, 19);
      c.rotate(-0.033);
      for (const [line, y] of [
        ['Eli,', 107],
        ['Keep the light on.', 212],
        ['I’ll be right back.', 296],
        ['— Gary', 404]
      ]) {
        print(c, line, line === 'Eli,' ? 104 : y === 404 ? 481 : 312, y, 61, '#183743', 'cursive', 500);
      }
    }),
    -0.738,
    0.881,
    0.514,
    0.353,
    0.211,
    { paper: true }
  );
  paper.rotation.order = 'YXZ';
  paper.rotation.x = -Math.PI / 2;
  paper.rotation.y = -0.19;
  const lunch = part('GaryLunch'),
    origin = lunch.position.clone().add(new T.Vector3(0.094, 0, 0));
  const levers = Object.fromEntries(
    ['Minute', 'Hour', 'Second', 'TimeLever', 'StrikeBar', 'EastDoor', 'WestDoor'].map((k) => [k, part(k)])
  );
  return {
    lunch,
    origin,
    sign,
    card,
    tag,
    levers,
    beacon,
    bulb,
    update(frame) {
      const { minute, second, pulse, leaf, alarm, sign: power } = frame;
      levers.Minute.rotation.z = (-minute * Math.PI) / 30;
      levers.Second.rotation.z = (-second * Math.PI) / 30;
      levers.Hour.rotation.z = (-(5 + minute / 60) * Math.PI) / 6;
      levers.TimeLever.rotation.x = pulse * 1.09;
      levers.StrikeBar.position.y = 1.15 - pulse * 0.024;
      levers.WestDoor.rotation.y = leaf * 1.29;
      levers.EastDoor.rotation.y = -Math.max(0, (leaf - 0.038) / 0.962) * 1.37;
      card.material.map = cardMaps[frame.stamp ? (frame.complete ? 2 : 1) : 0];
      card.position.y = 1.056 + frame.feed * 0.028;
      sign.material.color.setScalar(0.12 + 2.82 * power);
      beacon.emissiveIntensity = 0.05 + alarm * 4.16;
      bulb.emissiveIntensity = 1.33 * (1 - 0.59 * frame.blackout);
      lunch.position.copy(origin);
      lunch.rotation.set(0, -0.34, 0);
    }
  };
}
