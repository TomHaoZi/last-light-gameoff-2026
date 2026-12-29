import * as THREE from 'three';

// The missing mitten. Distances from the lift in metres, wall (-1 left),
// mounting height. Solid bays only; leave the intake door sweeps, service
// recesses, bulkhead lamps, shelving and unsupported spans alone.
const sockets = [
  [8.6,    1, 1.90, lostProperty],
  [27.8,  -1, 1.92, timekeeper],
  [43.2,  -1, 1.90, punchIn],
  [64,     1, 1.87, callHome],
  [84.7,  -1, 1.77, returnAir],
  [99.8,   1, 1.78, coldTea],
  [120.5, -1, 1.78, borrowedTime],
  [146.8,  1, 1.76, severance],
  [171.8, -1, 1.92, rewind],
  [181.4,  1, 1.84, exposure],
  [206.1, -1, 1.94, witness],
  [218.5,  1, 1.86, crossedLines],
  [242.1, -1, 1.95, recursion],
  [253.4,  1, 1.81, silentAlarm],
  [276.3, -1, 1.92, release],
  [293.6,  1, 1.89, halfFloor],
  [325.4,  1, 1.83, found]
];

const { sin, cos, PI, hypot } = Math;
const turn = PI * 2;
const ink = 0x100f14, iron = 0x303538, enamel = 0x416361, verdigris = 0x78a49a;
const brass = 0xb08352, honey = 0xe5b969, paper = 0xe4d5ae, chalk = 0xffedc9;
const wool = 0xbd4034, stitch = 0xff8460, smoke = 0x879090;
const pair = [-1, 1];

// Shallow cast reliefs. Local centimetres, +Z out of the wall. Bake rim
// shading into vertex colours; one buffer per rigid assembly, not per rivet.
function relief() {
  const vertices = [], colours = [];
  const tint = new THREE.Color();
  function vertex(x, y, z, shade) {
    vertices.push(x * .01, y * .01, z * .01);
    colours.push(tint.r * shade, tint.g * shade, tint.b * shade);
  }
  // Convex face, with a dark return at the edge for grazing views.
  function face(colour, z, points, depth = 1) {
    tint.setHex(colour);
    const shade = y => .86 + .0018 * y;
    const [x0, y0] = points[0];
    for (let i = 0; i < points.length; i++) {
      const [x, y] = points[i], [u, v] = points[(i + 1) % points.length];
      if (i > 0 && i + 1 < points.length) {
        vertex(x0, y0, z, shade(y0));
        vertex(x, y, z, shade(y));
        vertex(u, v, z, shade(v));
      }
      if (!depth) continue;
      const edge = .36 + .19 * (x - u) / (hypot(u - x, v - y) || 1);
      vertex(x, y, z, edge); vertex(u, v, z, edge); vertex(u, v, z - depth, .12);
      vertex(u, v, z - depth, .12); vertex(x, y, z - depth, .12); vertex(x, y, z, edge);
    }
  }
  function box(c, x, y, z, w, h, depth) {
    const a = w / 2, b = h / 2;
    face(c, z, [[x-a,y-b],[x+a,y-b],[x+a,y+b],[x-a,y+b]], depth);
  }
  function line(c, x, y, u, v, z, width, depth = .4) {
    const k = width / (2 * hypot(u - x, v - y) || 1);
    const a = (v - y) * k, b = (x - u) * k;
    face(c, z, [[x+a,y+b],[u+a,v+b],[u-a,v-b],[x-a,y-b]], depth);
  }
  function cord(c, z, width, points) {
    for (let i = 1; i < points.length; i++) line(c, ...points[i-1], ...points[i], z, width);
  }
  function oval(c, x, y, z, rx, ry = rx, depth = .65) {
    const n = Math.max(rx, ry) > 22 ? 32 : 14;
    face(c, z, Array.from({length:n}, (_, i) => [x+rx*cos(turn*i/n), y+ry*sin(turn*i/n)]), depth);
  }
  function screw(x, y, z) {
    oval(brass, x, y, z, 2.6);
    line(ink, x-1.4, y-1, x+1.4, y+1, z+.2, 1, 0);
  }
  function plate(c, x, y, z, w, h) {
    box(ink, x, y-1, z-1, w+3, h+4, 2);
    box(c, x, y, z, w, h);
    box(smoke, x, y+h/2-1, z+.1, w-3, 1, 0);
    for (const a of pair) for (const b of pair) screw(x+a*(w/2-5), y+b*(h/2-5), z+.5);
  }
  function mesh(material) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colours, 3));
    return new THREE.Mesh(geometry, material);
  }
  return { face, box, line, cord, oval, screw, plate, mesh };
}

// One folded paper star turns up as a patch, a punch mark, then a keepsake.
function star(p, x, y, z, size, light = chalk, shadow = honey) {
  const point = i => {
    const r = i % 2 ? size * .44 : size, angle = PI/2 + i*PI/5;
    return [x+r*cos(angle), y+r*sin(angle)];
  };
  for (let i = 0; i < 10; i++) p.face(i % 2 ? shadow : light, z, [[x,y],point(i),point(i+1)], 0);
}

function mitten(p, side) {
  p.oval(wool, 0, 1, 6, 21, 28);
  p.box(wool, 0, -13, 6.2, 39, 25);
  p.line(wool, side*14, -15, side*30, 4, 6.4, 16);
  p.oval(wool, side*30, 4, 6.5, 8, 9);
  p.box(iron, 0, -28, 7, 44, 13);
  for (let i = -18; i <= 18; i += 6) p.box(i ? stitch : paper, i, -28, 7.5, 3, 11);
  for (let i = 0; i < 7; i++) p.oval(stitch, 17*cos(.4+i*.38), 22*sin(.4+i*.38), 6.8, 1.4);
  star(p, 0, 3, 7.2, 13);
}

function lostProperty(p, part) {
  p.plate(enamel, 0, 40, 2, 156, 24);
  for (const x of [-40, 40]) {
    p.oval(iron, x, 39, 3, 10);
    p.cord(honey, 5, 4, [[x,40],[x,24],[x+7,20],[x+12,26]]);
  }
  const glove = part(-40, 27, m => {
    m.cord(stitch, 6, 2, [[-8,-31],[-6,-40],[0,-42],[5,-37],[3,-31]]);
    mitten(m, 1);
  });
  // Hang by the cuff; the bare hook still has the torn end of its yarn.
  p.cord(wool, 6, 3, [[43,27],[35,8],[46,-4],[34,-23],[43,-38]]);
  for (const s of pair) p.line(stitch, 43, -38, 43+s*6, -46, 6.2, 1.5);
  return (t, near) => {
    const angle = .24*sin(t*2.8) + .35*near;
    glove.rotation.z = PI + angle;
    glove.position.set(-.4+.36*sin(angle), .27-.36*cos(angle), 0);
  };
}

function timekeeper(p, part) {
  p.oval(iron, 0, 0, 2, 64, 62, 4);
  p.oval(brass, 0, 0, 3, 61, 59);
  p.oval(paper, 0, 0, 4, 56);
  for (let i = 0; i < 60; i++) {
    const x = cos(turn*i/60), y = sin(turn*i/60), r = i%5 ? 49 : 41;
    p.line(ink, x*r, y*r, x*53, y*53, 4.3, i%5 ? 1 : 4, 0);
  }
  p.cord(iron, 4.5, 1, [[-39,39],[-22,24],[-31,18],[-15,2],[-17,-10]]);
  p.box(ink, 1, -16, 5, 7, 34);
  const hand = part(0, 0, m => {
    m.box(wool, 0, 17, 6, 4, 66);
    m.oval(wool, 0, -13, 6.1, 6);
    m.oval(ink, 0, 0, 7, 5);
    m.screw(0, 0, 8);
  });
  return (t, near) => { hand.rotation.z = near*turn + .105 * (1 + sin(t*2.1)); };
}

function punchIn(p, part) {
  p.plate(iron, 0, -7, 2, 139, 93);
  p.box(ink, 0, 12, 3, 99, 14);
  const card = part(0, 0, m => {
    m.face(paper, 4, [[-37,-25],[37,-25],[37,36],[26,47],[-37,47]]);
    for (let i = -3; i <= 3; i++) {
      m.box(brass, i*9, 10, 4.2, 1, 62, 0);
      m.box(ink, i*9, 28-(i*i%5)*10, 4.4, 5, 8, 0);
    }
    star(m, -22, 33, 4.6, 11, wool, iron);
  });
  p.box(enamel, 0, -17, 6, 115, 55);
  p.box(honey, 0, 9, 7, 110, 4);
  for (let i = -2; i <= 2; i++) {
    p.oval(ink, i*19, -18, 7, 8);
    p.oval(i === 1 ? wool : paper, i*19, -16, 8, 6);
  }
  return (t, near) => { card.position.y = .09 - .31*near + .018*sin(9*t); };
}

function callHome(p, part) {
  p.plate(enamel, 10, 4, 2, 108, 90);
  p.oval(ink, 15, 3, 3, 38);
  p.oval(brass, 15, 3, 4, 33);
  p.oval(paper, 15, 3, 5, 15);
  for (let i = 0; i < 10; i++) p.oval(ink, 15+24*cos(.4+i*.54), 3+24*sin(.4+i*.54), 5, 5);
  p.line(chalk, 31, -8, 46, -19, 6, 4);
  for (const y of [-21, 29]) p.box(brass, -43, y, 4, 32, 8);
  const phone = part(-57, 32, m => {
    m.box(iron, -6, -30, 6, 15, 60);
    m.box(verdigris, -11, -30, 7, 3, 43);
    for (const y of [0, -60]) {
      m.oval(ink, 0, y, 7, 19, 14);
      m.box(verdigris, 13, y, 8, 7, 32);
    }
    for (let i = 0; i < 15; i++) m.oval(paper, 4*i, -73-9*sin(PI*i/14), 6, 3, 5);
  });
  return (t, near) => { phone.rotation.z = -.06 - .22*near + .08*sin(t*5); };
}

function returnAir(p, part) {
  p.plate(iron, 0, 0, 2, 163, 99);
  p.oval(ink, 0, 0, 3, 56, 47);
  const rotor = part(0, 0, m => {
    for (let i = 0; i < 5; i++) {
      const a = turn*i/5;
      m.face(verdigris, 4, [[0,0],[43*cos(a),43*sin(a)],[43*cos(a+.56),43*sin(a+.56)],[23*cos(a+.8),23*sin(a+.8)]]);
    }
    m.oval(brass, 0, 0, 5, 10);
  });
  for (let i = -3; i <= 3; i++) p.box(smoke, 0, i*14, 6, 141, 4);
  for (const s of pair) for (let i = 0; i < 4; i++) {
    const x = s*(40+i*8), y = 9-2*i;
    p.oval(paper, x, y, 7, 4, 13-i);
    p.oval(brass, x, y-6+i, 8, 2.6, 4);
  }
  return (t, near) => { rotor.rotation.z = t*1.7 - 4.5*near; };
}

function coldTea(p, part) {
  p.box(iron, 0, -40, 2, 151, 9, 3);
  p.oval(brass, 1, -31, 3, 61, 7);
  p.oval(paper, 40, -8, 4, 24, 18);
  p.oval(ink, 41, -8, 5, 16, 11);
  p.face(paper, 6, [[-30,-30],[25,-30],[39,9],[-44,9]]);
  p.oval(ink, -2, 9, 7, 41, 6);
  p.cord(brass, 7.2, 2, [[-18,10],[-11,2],[-16,-7],[-8,-16]]);
  p.line(iron, 14, 9, 20, -10, 7.5, 1.5);
  p.box(wool, 20, -12, 8, 12, 14);
  const drops = [-20, 0, 14].map(x => part(x, 0, m => {
    m.oval(verdigris, 0, 0, 7, 6, 8);
    m.face(verdigris, 7.2, [[-5,-3],[0,-14],[5,-3]]);
    m.oval(chalk, -2, 3, 7.5, 2);
  }));
  return t => drops.forEach((drop, i) => {
    const f = (t*.73 + i/3) % 1;
    drop.position.y = .11+.47*f;
    drop.scale.setScalar(sin(PI*f));
  });
}

function borrowedTime(p, part) {
  for (const s of pair) {
    p.box(brass, 0, s*51, 3, 121, 8);
    p.box(iron, s*51, 0, 2, 6, 99);
    p.face(enamel, 3, [[-41,s*46],[41,s*46],[3,s*2],[-3,s*2]]);
    for (const a of pair) p.line(verdigris, a*41, s*46, a*3, s*2, 4, 3);
  }
  const piles = pair.map(s => part(0, s*45, m => {
    m.face(honey, 5, [[-35,0],[35,0],[0,-s*34]]);
    m.line(chalk, -29, -s*3, 0, -s*32, 6, 2);
  }));
  const grains = part(0, 0, m => {
    for (let i = -4; i <= 4; i++) m.oval(chalk, sin(i*3)*2, i*5, 6, 1.8);
  });
  return (t, near) => {
    piles[0].scale.y = 1-.85*near;
    piles[1].scale.y = .15+.85*near;
    grains.position.y = .025*sin(t*8);
  };
}

function severance(p, part) {
  p.plate(iron, 0, 0, 2, 160, 96);
  const ends = pair.map(s => part(26, 43*s, m => {
    m.line(stitch, 0, 0, 0, -43*s, 4, 4);
    m.screw(0, 0, 5);
  }));
  const shears = pair.map((s, i) => part(-9, 0, m => {
    m.oval(s > 0 ? wool : paper, -43, 0, 5, 22, 14);
    m.oval(ink, -43, 0, 6, 14, 8);
    m.face(s > 0 ? chalk : smoke, 7+i, [[-27,-5],[12,-7],[77,3],[-27,5]]);
    if (s > 0) for (let j = 0; j < 4; j++) m.line(paper, -64+j*4, 4, -60+j*4, 14, 7, 3);
  }));
  p.screw(-9, 0, 10);
  return (t, near) => {
    for (let i = 0; i < 2; i++) {
      shears[i].rotation.z = pair[i]*(.49-.52*near);
      ends[i].rotation.z = Math.max(0, near-.7)*(1.24+.19*sin(t*4));
    }
  };
}

function rewind(p, part) {
  p.plate(enamel, 0, -10, 2, 161, 74);
  p.box(ink, 0, -32, 3, 128, 24);
  for (let i = -8; i <= 8; i++) for (const y of [-41,-23]) p.box(paper, i*7, y, 4, 3, 3);
  const reels = pair.map(s => part(s*40, 15, m => {
    m.oval(ink, 0, 0, 5, 37);
    m.oval(paper, 0, 0, 6, 34);
    for (let j = 0; j < 5; j++) m.oval(iron, 20*cos(turn*j/5), 20*sin(turn*j/5), 7, 9);
    m.oval(brass, 0, 0, 7, 6);
    m.box(wool, 0, 30, 7, 6, 8);
  }));
  const splice = part(0, -32, m => m.box(stitch, 0, 0, 5, 8, 21));
  return (t, near) => {
    reels[0].rotation.z = -2*t - 3*near;
    reels[1].rotation.z = -3*t - 2*near;
    splice.position.x = .52-1.04*near;
  };
}

function exposure(p, part) {
  p.cord(iron, 2, 3, [[-85,54],[0,45],[85,54]]);
  for (const s of pair) {
    p.box(paper, s*42, -4, 3, 77, 96);
    p.box(enamel, s*42, 1, 4, 66, 74);
    p.box(brass, s*42, 44, 5, 8, 26);
    p.screw(s*42, 46, 6);
    p.line(smoke, s*16, -28, s*68, 18, 4.3, 3, 0);
  }
  p.oval(ink, -54, 13, 5, 12, 15);
  p.face(ink, 5.2, [[-73,-36],[-34,-36],[-41,-4],[-65,-1]]);
  p.line(paper, -49, -7, -29, -19, 6, 5);
  const child = part(-24, -30, m => {
    m.oval(ink, 0, 27, 7, 9, 11);
    m.face(ink, 7.3, [[-13,-6],[13,-6],[8,16],[-8,16]]);
    m.box(wool, 0, 17, 8, 22, 6);
    m.line(wool, -9, 17, -19, 5, 8, 5);
  });
  return (t, near) => {
    child.position.x = -.24+.67*near;
    child.position.y = -.30+.045*sin(PI*near)*sin(near*PI*5);
  };
}

function witness(p, part) {
  p.oval(iron, 0, 0, 2, 86, 48);
  p.oval(brass, 0, 0, 3, 79, 44);
  p.oval(ink, 0, 0, 4, 75, 40);
  p.oval(paper, 0, 0, 5, 61, 31);
  const eye = part(0, 0, m => {
    m.oval(enamel, 0, 0, 6, 29);
    for (let i = 0; i < 16; i++) {
      const x = cos(i*turn/16), y = sin(i*turn/16);
      m.line(verdigris, x*18, y*18, x*26, y*26, 6.3, 2, 0);
    }
    m.oval(ink, 0, 0, 7, 18);
    m.oval(chalk, -9, 9, 8, 6);
    m.oval(paper, -1, 14, 8, 2);
  });
  const lids = pair.map(s => part(0, 0, m => {
    m.box(iron, 0, 0, 9, 131, 32);
    m.box(brass, 0, -14*s, 10, 123, 3);
    for (let i = -2; i <= 2; i++) m.box(smoke, 24*i, 0, 10, 2, 22);
  }));
  return (t, near) => {
    eye.position.x = -.25+.5*near;
    const gap = .16 + .26*(1 - sin(near*PI)**20);
    lids[0].position.y = -gap;
    lids[1].position.y = gap;
  };
}

function crossedLines(p, part) {
  p.plate(iron, 0, 0, 2, 166, 105);
  for (let i = -2; i <= 2; i++) for (const y of [4, 31]) {
    p.oval(brass, i*30, y, 3, 10);
    p.oval(ink, i*30, y, 4, 6);
    p.box(paper, i*30, y-12, 4, 13, 2);
  }
  p.cord(verdigris, 5, 5, [[-60,31],[-54,-16],[-27,-37],[12,-27],[60,4]]);
  p.cord(wool, 6, 5, [[-30,4],[-25,-20],[14,-41],[53,-30],[60,31]]);
  for (const [x,y] of [[-60,31],[-30,4],[60,4],[60,31]]) p.oval(honey, x, y, 7, 6);
  const jack = part(0, 0, m => {
    m.cord(stitch, 8, 4, [[0,-16],[-2,-32],[-25,-40],[-60,-30],[-60,4]]);
    m.box(brass, 0, -3, 9, 6, 20);
    m.box(wool, 0, -15, 10, 13, 16);
    m.oval(chalk, 0, 6, 10, 4);
  });
  return (t, near) => {
    jack.position.y = .24*near;
    jack.rotation.z = .25*(1-near)*sin(4*t);
  };
}

function recursion(p, part) {
  p.oval(ink, 0, 0, 2, 61);
  const frames = [];
  for (let i = 0; i < 5; i++) {
    const r = 42-i*7;
    frames.push(part(0, 0, m => {
      for (const s of pair) {
        m.box(i%2 ? verdigris : paper, s*r, 0, 3+i, 4, 2*r+4);
        m.box(i%2 ? brass : honey, 0, s*r, 3+i, 2*r-4, 4);
      }
      m.oval(wool, r, r, 3.6+i, 3);
    }));
  }
  star(p, 0, 0, 9, 10);
  return (t, near) => frames.forEach((frame, i) => {
    frame.rotation.z = i*(.06+.55*near) + .12*sin(t+i*.7);
  });
}

function silentAlarm(p, part) {
  p.oval(iron, -15, 4, 2, 51);
  p.oval(wool, -15, 4, 4, 46, 46, 2);
  p.oval(stitch, -20, 11, 5, 38);
  p.oval(wool, -16, 6, 6, 39);
  p.oval(iron, -15, 4, 7, 11);
  p.screw(-15, 4, 8);
  p.plate(iron, 49, -31, 2, 48, 30);
  const hammer = part(53, -31, m => {
    m.box(brass, 0, 23, 4, 6, 49);
    m.oval(ink, 0, 47, 5, 14);
    for (let i = -2; i <= 2; i++) m.line(paper, -12, 43+i*4, 12, 51+i*4, 6, 4);
    m.cord(chalk, 6.2, 3, [[10,48],[18,33],[12,24],[21,11]]);
    m.screw(0, 0, 5);
  });
  return (t, near) => { hammer.rotation.z = -.15 + .39*near + .13*sin(6*t); };
}

function release(p, part) {
  p.cord(brass, 2, 5, [[-76,-40],[-76,19],[-56,44],[-27,53],[2,44],[22,19],[22,-40]]);
  p.box(iron, -27, -42, 3, 111, 13);
  p.line(brass, -75, 17, 21, 17, 3, 4);
  for (let i = -3; i <= 3; i++) {
    p.box(honey, -27+i*12, i>0 ? 10 : -10, 4, 3, i>0 ? 14 : 54);
    p.line(honey, -27+i*12, 17, -27+i*4, 48, 4, 2);
  }
  const bird = part(-30, -17, m => {
    m.face(paper, 6, [[-32,4],[18,4],[2,-13]]);
    m.face(honey, 6.3, [[4,-9],[16,17],[22,16],[14,0]]);
    m.face(chalk, 6.6, [[16,17],[25,16],[31,10]]);
    m.face(chalk, 7, [[-11,-2],[-19,27],[6,-8]]);
    m.face(brass, 7.3, [[-11,-2],[6,-8],[1,-13]]);
    m.oval(ink, 20, 15, 8, 1.4);
  });
  return (t, near) => {
    bird.position.set(-.30+.85*near, -.17+.36*near+.04*sin(4*t), 0);
    bird.rotation.z = .16*sin(5*t);
  };
}

function halfFloor(p, part) {
  p.plate(iron, 0, 0, 2, 129, 108);
  p.oval(paper, 0, 14, 3, 47, 35);
  for (let i = -2; i <= 2; i++) {
    const x = sin(.57*i), y = cos(.57*i);
    p.line(ink, 33*x, 14+23*y, 42*x, 14+31*y, 4, 4);
  }
  p.box(ink, 0, -21, 5, 106, 58);
  const needle = part(0, 14, m => {
    m.face(wool, 5, [[-5,0],[5,0],[0,29]]);
    m.screw(0, 0, 6);
  });
  const leaves = pair.map(s => {
    p.oval(paper, s*8, -23, 6, 7, 11);
    for (let i = 0; i < 4; i++) p.oval(paper, s*(3+i*3), -12-i, 6.3, 1.4, 6);
    return part(s*24, -21, m => {
      m.box(enamel, 0, 0, 7, 48, 55);
      m.box(brass, -s*22, 0, 8, 3, 55);
      m.line(smoke, -16, -16, 16, 21, 8, 2);
    });
  });
  return (t, near) => {
    needle.rotation.z = -1.1 + 2.5*near;
    leaves.forEach((leaf, i) => { leaf.position.x = pair[i]*(.24+.19*near); });
  };
}

function found(p, part) {
  p.cord(wool, 2, 4, [[-89,44],[-69,19],[-74,-10],[-46,-33],[12,-40],[42,-24]]);
  p.face(enamel, 3, [[-81,-50],[-67,-6],[-28,9],[-12,-33]]);
  p.line(verdigris, -39, 4, -24, -36, 4, 7);
  p.oval(paper, -12, -10, 4, 22, 21);
  for (let i = 0; i < 4; i++) p.line(paper, -16, i*8-24, 19-i*3, i*9-16, 5, 7);
  p.screw(-47, -23, 5);
  const glove = part(47, 3, m => mitten(m, -1));
  const keepsake = part(3, 23, m => star(m, 0, 0, 9, 16));
  return (t, near) => {
    glove.position.set(.59-.31*near, .12-.12*near, 0);
    glove.rotation.z = -.64 + .32*near;
    keepsake.position.y = .35-.24*near+.02*sin(t*3);
    keepsake.rotation.z = near*1.3;
  };
}

export function mountTransferSecrets(visual, track) {
  const material = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const exhibits = sockets.map(([distance, side, height, build]) => {
    // Direct stage children: fold each anchor once, never its animated parts.
    const anchor = new THREE.Group();
    anchor.name = 'Transfer trace / ' + build.name;
    anchor.position.set(track.centerX + side*(track.width/2-.085), height, track.startZ-distance);
    anchor.rotation.y = -side*(PI/2-.045);
    anchor.visible = false;
    function part(x, y, draw) {
      const model = relief();
      draw(model);
      const mesh = model.mesh(material);
      mesh.position.set(x*.01, y*.01, 0);
      anchor.add(mesh);
      return mesh;
    }
    const base = relief();
    const pose = build(base, part);
    anchor.add(base.mesh(material));
    visual.stage.add(anchor);
    return { anchor, distance, pose };
  });
  return {
    update(state, reduced) {
      const quiet = reduced || state.reduceMotion || state.reducedMotion || state.reducedEffects;
      const d = track.startZ - state.z;
      const t = quiet ? 0 : (state.time ?? 0);
      material.color.setHex(state.night ? 0xabc4cc : 0xffecd2);
      for (const { anchor, distance, pose } of exhibits) {
        const range = Math.abs(distance-d);
        anchor.visible = range < 34;
        if (!anchor.visible) continue;
        // Simulation time only. Fixed, legible tableaux in reduced motion;
        // proximity choreography also plays backwards when retracing a bay.
        pose(t, quiet ? .85 : 1-THREE.MathUtils.smoothstep(range, 3, 13));
      }
    },
    dispose() {
      if (!exhibits.length) return;
      for (const { anchor } of exhibits) {
        anchor.removeFromParent();
        for (const mesh of anchor.children) mesh.geometry.dispose();
        anchor.clear();
      }
      exhibits.length = 0;
      material.dispose();
    }
  };
}
