import * as THREE from 'three';
import { mergeGeometries } from './vendor/utils/BufferGeometryUtils.js';
import { paintedTexture } from './cab-instruments.js';

// A ribbed glass shade in front of two tubes. Modulate the actual lamp's
// emission so it still dims with the cab, rather than overlaying a white decal.
export function diffuser() {
  return paintedTexture(512, 144, ctx => {
    const tubes = ctx.createLinearGradient(0, 0, 0, 144);
    for (const [y, colour] of [[0,'#695d47'], [.23,'#fff9e9'], [.5,'#9d9381'], [.77,'#fff9e9'], [1,'#695d47']]) {
      tubes.addColorStop(y, colour);
    }
    ctx.fillStyle = tubes;
    ctx.fillRect(0, 0, 512, 144);
    for (let x = 0; x < 512; x += 8) {
      ctx.fillStyle = 'rgba(55,41,21,.24)'; ctx.fillRect(x, 0, 2, 144);
      ctx.fillStyle = 'rgba(255,245,214,.35)'; ctx.fillRect(x + 2, 0, 1, 144);
    }
  });
}

function inspectionPlate(ctx) {
  // Capacity casting and the last handover ticket still under its spring clip.
  ctx.fillStyle = '#152022'; ctx.fillRect(0, 0, 768, 512);
  ctx.strokeStyle = '#b49057'; ctx.lineWidth = 5; ctx.strokeRect(12, 12, 744, 488);
  ctx.fillStyle = '#f5e6c4'; ctx.font = 'bold 62px monospace';
  ctx.fillText('SERVICE LIFT', 45, 91);
  ctx.fillStyle = '#b49057'; ctx.font = 'bold 46px monospace';
  ctx.fillText('CAR 05', 552, 86);
  ctx.fillRect(44, 120, 676, 5);
  ctx.fillStyle = '#f5e6c4'; ctx.font = 'bold 81px monospace';
  ctx.fillText('630 kg', 40, 227); ctx.fillText('8 人', 419, 227);
  ctx.font = 'bold 36px monospace'; ctx.fillText('PERSONS', 570, 224);
  ctx.fillStyle = '#dfcea5'; ctx.fillRect(61, 275, 646, 186);
  ctx.fillStyle = '#383934'; ctx.font = 'bold 34px monospace';
  ctx.fillText('交班  /  SHIFT OUT', 92, 344); ctx.fillText('RETURN  ________', 92, 419);
  for (let y = 282; y < 452; y += 21) ctx.fillRect(477, y, 3, 11);
  ctx.translate(591, 367); ctx.rotate(-.085); ctx.strokeStyle = ctx.fillStyle = '#923d2a';
  ctx.strokeRect(-95, -43, 190, 86); ctx.font = 'bold 56px monospace'; ctx.fillText('17:59', -84, 18);
}

// Persistent trim on both the load fallback and workshop shell. Collect the
// rigid metalwork by finish: screws, guards, duct and collars cost three draws.
export function installFittings(group, buttons, {steel, brass, darkIron}) {
  const parts = new Map([[steel, []], [brass, []], [darkIron, []]]);
  function block(mat, x, y, z, w, h, d) {
    parts.get(mat).push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  }
  function stud(mat, x, y, z, radius, depth, axis) {
    const g = new THREE.CylinderGeometry(radius, radius, depth, 16);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    if (axis === 'z') g.rotateX(Math.PI / 2);
    parts.get(mat).push(g.translate(x, y, z));
  }

  // Extend the workshop's cast station towards the rear, leaving the original
  // bronze edges, bottom fixings and returned handrail exposed. The lowest
  // collar ends above the rail; its lip stays behind even a depressed key.
  block(darkIron, -.836, 1.262, .671, .066, .556, .281);
  block(brass, -.808, 1.26, .663, .014, .527, .282);
  block(darkIron, -.799, 1.256, .544, .005, .504, .484);
  for (const {center} of buttons) {
    const g = new THREE.CylinderGeometry(1, 1, .008, 32).rotateZ(Math.PI / 2);
    parts.get(darkIron).push(g.scale(1, .039, .063).translate(-.794, center.y, center.z));
    // Rolled brass over a dark gasket. The bore clears the moving 34 × 56 mm radii.
    const lip = new THREE.TorusGeometry(.0365, .0017, 6, 32).scale(1.64, 1, 1);
    parts.get(brass).push(lip.rotateY(Math.PI / 2).translate(-.790, center.y, center.z));
  }
  // Narrow folded edges outside the directory's printed hairline.
  for (const z of [.306, .782]) block(brass, -.796, 1.256, z, .006, .5, .004);
  for (const y of [1.008, 1.504]) block(brass, -.796, y, .544, .006, .004, .472);
  for (const y of [1.018, 1.487]) for (const z of [.294, .794]) {
    stud(steel, -.798, y, z, .007, .009, 'x');
    block(darkIron, -.793, y, z, .0015, .002, .010);
  }

  // Mid-span saddles on the straight runs of the returned workshop rails.
  // The mounting posts reach through the boxier fallback to the same walls.
  for (const side of [-1, 1]) {
    const x = side * .774, rearX = side * .36;
    stud(steel, side * .824, .96, 1.03, .015, .08, 'x');
    stud(steel, rearX, .96, 1.84, .015, .09, 'z');
    for (const [mat, r, length] of [[darkIron, .026, .056], [steel, .028, .042]]) {
      stud(mat, x, .96, 1.03, r, length, 'z');
      stud(mat, rearX, .96, 1.785, r + .001, length, 'x');
    }
    for (const offset of [-.018, .018]) {
      stud(brass, x, .96, 1.03 + offset, .029, .004, 'z');
      stud(brass, rearX + offset, .96, 1.785, .030, .004, 'x');
    }
  }

  // Recess above the nine workshop louvres, not a second grille below them.
  block(darkIron, 0, 2.527, 1.61, .70, .009, .352);
  for (const side of [-1, 1]) {
    block(steel, 0, 2.509, 1.61 + side * .171, .736, .044, .029);
    block(steel, side * .351, 2.509, 1.61, .034, .044, .313);
    block(brass, side * .316, 2.504, 1.61, .007, .037, .313);
    block(darkIron, 0, 2.481, 1.02 + side * .14, .935, .025, .021);
    block(steel, side * .46, 2.477, 1.02, .027, .035, .26);
    for (const sign of [-1, 1]) {
      stud(brass, side * .349, 2.485, 1.61 + sign * .169, .009, .007);
      stud(brass, side * .485, 2.484, 1.02 + sign * .116, .011, .009);
    }
  }
  for (const x of [-.365, -.115, .115, .365]) {
    block(steel, x, 2.457, 1.02, .009, .009, .301);
    for (const z of [.876, 1.164]) block(brass, x, 2.47, z, .017, .035, .015);
  }
  // Metal conduit follows the rear panel seam down to the call box.
  block(steel, -.55, 2.506, 1.446, .026, .025, .817);
  block(steel, -.55, 2.015, 1.851, .026, 1.00, .025);
  for (const y of [1.578, 2.09, 2.473]) {
    block(darkIron, -.55, y, 1.85, .084, .034, .054);
    for (const x of [-.58, -.52]) stud(brass, x, y, 1.821, .007, .008, 'z');
  }
  block(brass, -.55, 1.356, 1.800, .178, .007, .012);
  stud(steel, -.55, 1.27, 1.800, .037, .012, 'z');
  // Retain the eight speaker blades above; fit a separate round mic beside CALL.
  for (const x of [-.621, -.479]) block(brass, x, 1.4445, 1.797, .006, .108, .017);
  const micX = -.481, micY = 1.27;
  stud(darkIron, micX, micY, 1.801, .024, .012, 'z');
  parts.get(brass).push(new THREE.TorusGeometry(.021, .003, 8, 24).translate(micX, micY, 1.795));
  for (let i = -3; i <= 3; i++) {
    const dy = i * .005;
    const chord = 2 * Math.sqrt(.020 ** 2 - dy ** 2);
    block(steel, micX, micY + dy, 1.794, chord, .0024, .003);
  }
  for (const x of [-.635, -.465]) for (const y of [1.22, 1.497]) stud(brass, x, y, 1.803, .006, .009, 'z');

  block(darkIron, .535, 1.535, 1.86, .437, .302, .045);
  block(brass, .535, 1.535, 1.836, .421, .286, .011);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.399, .266),
    new THREE.MeshBasicMaterial({map: paintedTexture(768, 512, inspectionPlate)}));
  plate.rotation.y = Math.PI;
  plate.position.set(.535, 1.535, 1.829);
  group.add(plate);
  block(steel, .582, 1.524, 1.824, .084, .026, .014);
  for (const x of [.332, .738]) for (const y of [1.405, 1.665]) stud(steel, x, y, 1.829, .006, .006, 'z');
  stud(brass, .60, 2.39, .132, .046, .023, 'z');
  for (const [mat, geometries] of parts) {
    const mesh = new THREE.Mesh(mergeGeometries(geometries), mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
