import * as THREE from 'three';
import { floorById, LIFT_DIRECTORY_ORDER } from './building-lift.js';

const enamel = '#152022', brass = '#b49057', ivory = '#f5e6c4';
const amber = '#ffbb63', glass = '#98dfca';
const register = '"Courier New", monospace';
const stations = {
  roof: ['ROOF', '屋顶'], office: ['OFFICE', '办公室'], 'crimson-archive': ['ARCHIVE', '档案室'],
  backrooms: ['TRANSFER', '中转通道'], boiler: ['BOILER', '锅炉房'],
};

export function paintedTexture(width, height, paint) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  paint(canvas.getContext('2d'));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

// Stamp the fraction at full cap height. Some mobile monospace fonts substitute
// a tiny, hairline ½ (or a missing glyph) next to an otherwise bold B.
export function stampCode(ctx, code, x, y, size, width) {
  ctx.save();
  ctx.translate(x, y);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `bold ${size}px ${register}`;
  if (code === 'B½') {
    ctx.fillText('B', -size * .39, 0);
    ctx.font = `bold ${size * .64}px ${register}`;
    ctx.fillText('1', size * .11, -size * .15);
    ctx.fillText('2', size * .57, size * .15);
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineWidth = size * .06;
    ctx.beginPath();
    ctx.moveTo(size * .11, size * .31);
    ctx.lineTo(size * .53, -size * .36);
    ctx.stroke();
  } else ctx.fillText(code, 0, 0, width);
  ctx.restore();
}

// The +X face reads right-to-left in cab Z. Two texels per mm, with the
// paint registered to the actual five bushing axes, not a second list of stops.
function directory(buttons) {
  const top = 1.506, left = .784;
  const map = paintedTexture(960, 1000, ctx => {
    const coat = ctx.createLinearGradient(0, 0, 350, 1000);
    coat.addColorStop(0, '#304042'); coat.addColorStop(.45, enamel); coat.addColorStop(1, '#0e1719');
    ctx.fillStyle = coat;
    ctx.fillRect(0, 0, 960, 1000);
    ctx.lineWidth = 4;
    ctx.strokeStyle = brass;
    ctx.strokeRect(13, 13, 934, 974);
    ctx.fillStyle = brass;
    ctx.fillRect(42, 38, 234, 66);
    ctx.textBaseline = 'middle';
    ctx.fillStyle = enamel;
    ctx.font = `bold 60px ${register}`;
    ctx.fillText('17:59', 69, 75);
    ctx.font = `bold 41px ${register}`;
    ctx.fillStyle = ivory;
    ctx.fillText('SERVICE  /  勤务电梯', 308, 74, 487);
    ctx.fillStyle = brass;
    for (let i = 0; i < 5; i++) ctx.fillRect(816 + i * 21, 49, 10, 41);
    for (const { id, code, center } of buttons) {
      const y = Math.round((top - center.y) * 2000);
      const x = Math.round((left - center.z) * 2000);
      const [en, zh] = stations[id];
      ctx.fillStyle = '#8b744f';
      ctx.fillRect(40, y - 85, 878, 3);
      ctx.fillRect(253, y - 44, 4, 88);
      ctx.fillRect(533, y - 3, x - 533, 6);
      ctx.fillRect(x, y - 3, 893 - x, 6);
      ctx.fillRect(889, y - 12, 9, 24);
      // Contact shade beneath the 63 × 39 mm oval bushing, not on the lit key.
      ctx.save();
      ctx.translate(x, y + 2);
      ctx.scale(126, 78);
      const shade = ctx.createRadialGradient(0, 0, .94, 0, 0, 1.07);
      shade.addColorStop(0, 'rgba(0, 0, 0, .85)');
      shade.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = shade;
      ctx.fillRect(-1.07, -1.07, 2.14, 2.14);
      ctx.restore();
      ctx.fillStyle = ivory;
      stampCode(ctx, code, 140, y + 6, 131, 200);
      ctx.font = `bold 45px ${register}`;
      ctx.fillText(en, 284, y - 20, 226);
      ctx.fillStyle = '#dcc18e';
      ctx.font = 'bold 39px sans-serif';
      ctx.fillText(zh, 284, y + 29);
    }
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.48, .50), new THREE.MeshBasicMaterial({map}));
  plate.name = '17:59 • service directory';
  plate.rotation.y = Math.PI / 2;
  plate.position.set(-.796, top - .25, left - .24);
  return plate;
}

// Four preprinted faces per actuator. Switching rows changes UVs only: no
// canvas repaints or new texture uploads while the car passes intermediate stops.
const states = ['idle', 'destination', 'current', 'arrived'];
function keyFace(code) {
  const map = paintedTexture(288, 176 * states.length, ctx => {
    states.forEach((state, i) => {
      const filled = state === 'destination' || state === 'arrived';
      const edge = state === 'idle' ? brass : state === 'destination' ? amber : glass;
      ctx.save();
      ctx.translate(144, 88 + i * 176);
      ctx.fillStyle = edge;
      ctx.fillRect(-144, -88, 288, 176);
      ctx.fillStyle = '#080d0e';
      ctx.beginPath(); ctx.ellipse(0, 0, 134, 79, 0, 0, Math.PI * 2); ctx.fill();
      const lens = ctx.createLinearGradient(0, -72, 0, 72);
      lens.addColorStop(0, filled ? ivory : '#364245');
      lens.addColorStop(.42, filled ? edge : enamel);
      lens.addColorStop(1, filled ? edge : '#080e10');
      ctx.fillStyle = lens;
      ctx.beginPath(); ctx.ellipse(0, 0, 127, 72, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = filled ? '#0c1516' : state === 'current' ? glass : ivory;
      stampCode(ctx, code, 0, 4, 119, 212);
      // Directional witness, position pip and arrival tick also work without colour.
      ctx.beginPath();
      if (state === 'destination') {
        ctx.moveTo(-17, 49); ctx.lineTo(17, 49); ctx.lineTo(0, 65); ctx.fill();
      } else if (state === 'current') {
        ctx.arc(0, 56, 10, 0, 2 * Math.PI); ctx.fill();
      } else if (state === 'arrived') {
        ctx.lineWidth = 8; ctx.strokeStyle = ctx.fillStyle;
        ctx.moveTo(-15, 52); ctx.lineTo(-4, 62); ctx.lineTo(17, 47); ctx.stroke();
      }
      ctx.restore();
    });
  });
  map.repeat.y = 1 / states.length;
  map.offset.y = 1 - map.repeat.y;
  const face = new THREE.Mesh(new THREE.CircleGeometry(.0216, 32), new THREE.MeshBasicMaterial({map}));
  face.name = `Engraved key ${code}`;
  face.rotation.y = Math.PI / 2;
  face.position.x = .0096; // +0.6 mm above the workshop cap, even at full travel
  return face;
}

export function installControls(group) {
  const buttons = LIFT_DIRECTORY_ORDER.map((id, index) => {
    const { code } = floorById(id);
    // Same local origin and envelope as ButtonCap, including during an async swap.
    const shell = new THREE.CylinderGeometry(.022, .022, .018, 32).rotateZ(-Math.PI / 2);
    const mesh = new THREE.Mesh(shell, new THREE.MeshStandardMaterial({
      color: brass, metalness: .55, roughness: .32, emissive: amber, emissiveIntensity: .08,
    }));
    mesh.name = `Lift button ${code}`;
    mesh.position.set(-.787, 1.40 - index * .085, .42);
    mesh.scale.set(1, 1.54, 2.55);
    const face = keyFace(code);
    mesh.add(face);
    group.add(mesh);
    // Persistent cab-local centre for look hints. face.getWorldPosition(out)
    // yields the corresponding world point at any landing or press depth.
    const center = mesh.position.clone().add(face.position);
    return {id, code, mesh, face, center, restX: mesh.position.x, press: 0, state: 'idle'};
  });
  group.add(directory(buttons));
  return buttons;
}

export function updateControls(buttons, pose, ride, reduced) {
  const destination = floorById(ride.to)?.code ?? ride.stops?.at(-1);
  for (const button of buttons) {
    const target = button.code === destination;
    const current = button.code === pose.currentCode;
    // A stop can appear on the transom before braking is complete. Retain
    // the amber latch until the ride clock, not the floor counter, says arrived.
    const state = pose.arrived && current ? 'arrived' : target ? 'destination' : current ? 'current' : 'idle';
    if (state !== button.state) {
      button.state = state;
      const map = button.face.material.map;
      map.offset.y = 1 - (states.indexOf(state) + 1) * map.repeat.y;
      const material = button.mesh.material;
      material.emissive.set(state === 'current' || state === 'arrived' ? glass : amber);
      material.emissiveIntensity = state === 'idle' ? .08 : state === 'current' ? .85 : 1.65;
    }
    const t = ride.elapsed ?? 0;
    button.press = target && !reduced ? THREE.MathUtils.smoothstep(t, 1.48, 1.68) *
      (1 - THREE.MathUtils.smoothstep(t, 3.04, 3.23)) : 0;
    button.mesh.position.x = button.restX - button.press * .007;
    button.center.x = button.mesh.position.x + button.face.position.x;
  }
}
