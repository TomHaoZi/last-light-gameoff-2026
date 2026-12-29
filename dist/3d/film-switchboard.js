import * as T from 'three';
import { artwork, print, stock } from './cast-finish.js';

// Tabletop insert. The lamp is behind a hinged brass drop, not a decal
// swapped on a timer. All transforms are absolute for skip, rewind and pause.
export function makeSwitchboard(scene) {
  const panel = new T.Group();
  panel.name = 'West / unanswered extensions';
  panel.position.set(0, 1.4, 1);
  scene.add(panel);
  const metal = (color, metalness = .54) => new T.MeshStandardMaterial({color, metalness, roughness: .41});
  const brass = metal(0xb8894d), enamel = metal(0x193b3b, .3), rim = metal(0x453827), black = metal(0x100f0e, .17);
  const cube = new T.BoxGeometry(), disc = new T.CylinderGeometry(1, 1, 1, 40).rotateX(Math.PI / 2);
  function part(parent, material, x, y, z, w, h, d, geo = cube) {
    const mesh = new T.Mesh(geo, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  function plate(label, x, y, z, w, h) {
    const map = artwork(512, 112, (c, width, height) => {
      stock(c, width, height, '#ebd5a0');
      print(c, label, 256, 61, 61, '#25251c', 'monospace');
    });
    part(panel, brass, x,y,z-.002,w+.006,h+.005,.003);
    part(panel, new T.MeshStandardMaterial({map}), x,y,z,w,h,.001);
  }
  part(panel, black, 0,0,-.046,1.6,1.6,.04);
  part(panel, rim, 0,0,-.014,.363,.305,.026);
  part(panel, brass, 0,0,0,.349,.297,.004);
  part(panel, enamel, 0,0,.003,.344,.292,.003);
  // The sisters' plugs are mended with the same red thread. Wind from the
  // plug along the curved rubber, burying both cut ends under the jacket.
  const thread = new T.MeshStandardMaterial({color: 0xa63725, roughness: .88});
  function binding(cord, side) {
    const turns = side < 0 ? 5 : 7, steps = turns * 12;
    const length = cord.getLength(), points = [];
    for (let i = 0; i <= steps; i++) {
      const u = 1 - (.009 + .0023 * i / 12) / length;
      const axis = cord.getTangentAt(u);
      const radial = new T.Vector3(1, 0, 0).cross(axis).normalize();
      const radius = .0045 * Math.min(1, i / 3, (steps - i) / 3);
      radial.applyAxisAngle(axis, side * i * Math.PI / 6);
      points.push(cord.getPointAt(u).addScaledVector(radial, radius));
    }
    const wrap = new T.CatmullRomCurve3(points);
    panel.add(new T.Mesh(new T.TubeGeometry(wrap, steps, .00125, 6), thread));
  }
  const drops = [-1, 1].map(side => {
    const x = side * .091;
    for (const y of [-.128, .127]) {
      part(panel,brass,side*.154,y,.006,.005,.005,.003,disc);
      part(panel,black,side*.154,y,.008,.007,.0009,.001).rotation.z = side * .42;
    }
    plate(side < 0 ? '04 OFFICE' : '03 FILES', x,.083,.009,.116,.024);
    part(panel, rim,x,.038,.008,.122,.05,.008);
    const lamp = metal(0x7c3010, .07);
    lamp.emissive.set(0xff780e);
    part(panel,lamp,x,.038,.013,.105,.035,.003);
    for(let i=-3;i<=3;i++) part(panel, rim,x+i*.013,.038,.015,.002,.036,.001);
    const hinge = new T.Group();
    hinge.position.set(x,.017,.018);
    panel.add(hinge);
    part(hinge,brass,0,.021,0,.112,.041,.003);
    part(hinge,rim,0,.021,.002,.096,.031,.001);
    part(hinge,brass,0,.023,.004,.035,.004,.003);
    part(panel,brass,x,.017,.018,.004,.004,.124,disc).rotation.y = Math.PI/2;
    for(const dx of [-.018,.018]) {
      part(panel,brass,x+dx,-.061,.011,.013,.013,.01,disc);
      part(panel,black,x+dx,-.061,.019,.009,.009,.012,disc);
    }
    const cord = new T.CatmullRomCurve3([new T.Vector3(x,-.19,.075), new T.Vector3(x+side*.022,-.111,.064), new T.Vector3(x+side*.018,-.066,.046), new T.Vector3(x+side*.018,-.061,.024)]);
    panel.add(new T.Mesh(new T.TubeGeometry(cord,28,.004,10), black));
    part(panel, brass, x+side*.018,-.061,.0275,.006,.006,.006,disc);
    binding(cord, side);
    return {hinge, lamp};
  });
  part(panel,brass,0,-.042,.012,.039,.039,.011,disc);
  part(panel,metal(0xead5a2,.05),0,-.042,.018,.034,.034,.004,disc);
  for(let n=-5;n<=5;n++) {
    const r = n*.19;
    part(panel,black,.027*Math.sin(r),-.042+.027*Math.cos(r),.021,.001,.005,.001).rotation.z=-r;
  }
  const needle = new T.Group();
  needle.position.set(0,-.042,.023);
  panel.add(needle);
  part(needle,metal(0x981d0f),0,.013,0,.002,.026,.001);
  part(panel,black,0,-.042,.025,.005,.005,.005,disc);
  const key = new T.Group();
  key.position.set(0,-.104,.013);
  panel.add(key);
  part(key,brass,0,0,.02,.004,.004,.04,disc);
  part(key,black,0,0,.045,.014,.014,.024,disc);
  part(key,brass,0,0,.058,.009,.009,.003,disc);
  // Reuse the stage bounce so the cut doesn't change the light count
  // and trigger a new set of shader programs halfway through the reel.
  panel.visible = false;
  return { update(pose) {
    panel.visible = !!pose;
    if (!pose) return;
    drops.forEach(({hinge,lamp}, i) => {
      const amount = i ? pose.right : pose.left;
      hinge.rotation.x = 2.78 * amount;
      lamp.emissiveIntensity = 2.5 * amount;
    });
    needle.rotation.z = .92 - pose.needle * 2;
    key.rotation.x = .44 - 1.06 * pose.pull;
  } };
}
