import * as THREE from 'three';
import { dressCab } from './lift-workshop.js';
import { installControls, stampCode, updateControls } from './cab-instruments.js';
import { diffuser, installFittings } from './cab-fittings.js';
import { LIFT_RIDE_DURATION, LIFT_SWAP_TIME } from './building-lift.js';
import { liftRidePose } from './lift-ride.js';

export { LIFT_RIDE_DURATION, LIFT_SWAP_TIME, liftRidePose };

function makeDisplayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx, texture };
}

function paintDisplay(ctx, width, height, code, direction, moving, arrived) {
  ctx.fillStyle = '#090d10';
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#6f5c41';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, width - 8, height - 8);
  ctx.strokeStyle = '#243036';
  ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, width - 28, height - 28);

  // Subtle amber/green indicator glow
  const glow = arrived ? '#98dfca' : '#ffbb63';
  const dim = '#3d3326';

  // Up / Down arrows on left side
  ctx.font = '700 44px monospace';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = direction === 'up' && (moving || arrived) ? glow : dim;
  ctx.fillText('▲', 84, 56);
  ctx.fillStyle = direction === 'down' && (moving || arrived) ? glow : dim;
  ctx.fillText('▼', 84, 108);

  // Active floor code
  ctx.fillStyle = glow;
  ctx.shadowColor = glow;
  ctx.shadowBlur = moving ? 16 : 10;
  stampCode(ctx, code, 251, 86, 113, 210);
  ctx.shadowBlur = 0;

  // Status tag on right
  ctx.font = 'bold 26px monospace';
  ctx.fillStyle = arrived ? glow : '#c8ad82';
  ctx.fillText(arrived ? 'STOP' : moving ? 'MOVE' : 'LIFT', 432, 84);
}

export class LiftCab {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = 'PhysicalLiftCab';
    this.group.visible = false;

    const steel = new THREE.MeshStandardMaterial({ color: '#4c5457', metalness: 0.42, roughness: 0.56 });
    const darkIron = new THREE.MeshStandardMaterial({ color: '#1d2326', metalness: 0.35, roughness: 0.64 });
    const panelWall = new THREE.MeshStandardMaterial({ color: '#5b564b', metalness: 0.22, roughness: 0.68 });
    const floorMat = new THREE.MeshStandardMaterial({ color: '#242728', metalness: 0.32, roughness: 0.72 });
    const brass = new THREE.MeshStandardMaterial({ color: '#b49057', metalness: 0.62, roughness: 0.36 });
    const ceilingLightMat = new THREE.MeshStandardMaterial({
      color: '#524f42', emissive: '#ffdfaa', emissiveMap: diffuser(), emissiveIntensity: 1.9, roughness: 0.56
    });
    const shaftLightMat = new THREE.MeshBasicMaterial({ color: '#f2c882' });

    const bodyFallback = new THREE.Group();
    bodyFallback.name = 'Cab load fallback';
    this.group.add(bodyFallback);
    const box = (mat, x, y, z, w, h, d, parent = bodyFallback) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // Floor, ceiling, back wall, side walls (z from 0.04 to 1.92)
    box(floorMat, 0, -0.04, 0.98, 1.84, 0.08, 1.96);
    box(darkIron, 0, 2.58, 0.98, 1.88, 0.10, 2.00);
    box(panelWall, 0, 1.28, 1.92, 1.84, 2.56, 0.08);
    box(panelWall, -0.90, 1.28, 0.98, 0.08, 2.56, 1.94);
    box(panelWall, 0.90, 1.28, 0.98, 0.08, 2.56, 1.94);

    // Front inner header & jambs framing the doors
    box(darkIron, -0.82, 1.26, 0.06, 0.16, 2.52, 0.12);
    box(darkIron, 0.82, 1.26, 0.06, 0.16, 2.52, 0.12);
    box(darkIron, 0, 2.44, 0.06, 1.80, 0.24, 0.14);

    // Kickplates & vertical ribs for industrial realism
    box(steel, -0.85, 0.16, 0.98, 0.02, 0.32, 1.86);
    box(steel, 0.85, 0.16, 0.98, 0.02, 0.32, 1.86);
    box(steel, 0, 0.16, 1.87, 1.72, 0.32, 0.02);
    for (const zRib of [0.46, 0.98, 1.50]) {
      box(darkIron, -0.855, 1.28, zRib, 0.025, 2.46, 0.045);
      box(darkIron, 0.855, 1.28, zRib, 0.025, 2.46, 0.045);
    }

    // Brass handrails along three walls
    box(brass, -0.80, 0.96, 1.04, 0.04, 0.045, 1.62);
    box(brass, 0.80, 0.96, 1.04, 0.04, 0.045, 1.62);
    box(brass, 0, 0.96, 1.82, 1.56, 0.045, 0.04);

    // Overhead fluorescent diffuser + real warm cab PointLight
    box(darkIron, 0, 2.51, 1.02, 1.02, 0.05, 0.38);
    this.overheadLamp = box(ceilingLightMat, 0, 2.48, 1.02, 0.90, 0.03, 0.26, this.group);
    // The lamp lives on the persistent lighting rig. Switching the whole
    // inventory of point lights would recompile every surface on boarding.
    this.cabLight = new THREE.PointLight('#ffe4b8', 0, 5.2, 1.5);

    // Stand-ins follow the workshop's mounting planes so nothing moves when
    // its metalwork arrives. Look towards the doors (-Z): the station is left.
    box(darkIron, -.836, 1.22, .40, .066, .64, .27);
    box(brass, -.807, 1.22, .40, .012, .592, .239);
    box(darkIron, -.55, 1.36, 1.84, .222, .335, .072);
    box(brass, -.55, 1.27, 1.790, .043, .043, .021);
    for (let i = 0; i < 8; i++) box(steel, -.55, 1.49 - i * .013, 1.797, .14, .006, .016);
    for (let i = 0; i < 9; i++) box(steel, -.28 + i * .07, 2.511, 1.61, .032, .029, .31);
    this.floorButtons = installControls(this.group);
    installFittings(this.group, this.floorButtons, {steel, brass, darkIron});

    // Black rubber floor mat, worn through at the door lane.
    box(floorMat, 0, 0.006, 0.86, 1.26, 0.012, 1.40);
    box(new THREE.MeshStandardMaterial({ color: '#121313', roughness: .92 }), 0, 0.014, 0.72, 1.08, 0.008, 0.46);

    // Grab handle beside the door and a red travel lamp under the header.
    box(brass, 0.735, 1.18, 0.10, 0.025, 0.62, 0.025);
    box(brass, 0.735, 0.88, 0.10, 0.045, 0.03, 0.045);
    box(brass, 0.735, 1.48, 0.10, 0.045, 0.03, 0.045);
    this.alertLamp = box(new THREE.MeshStandardMaterial({
      color: '#5b1812', emissive: '#c22a18', emissiveIntensity: .15, roughness: .28
    }), .60, 2.39, .148, .05, .05, .022, this.group);

    // Dynamic LED floor indicator mounted above the door inside the cab (facing +z)
    this.display = makeDisplayTexture();
    paintDisplay(this.display.ctx, 512, 160, 'B2', 'up', false, false);
    this.display.texture.needsUpdate = true;
    const screen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.23),
      new THREE.MeshBasicMaterial({ map: this.display.texture })
    );
    // Tilt the readout down towards the passenger. A flush plane behind
    // the workshop's return lip loses the top half of the digits up close.
    const housing = new THREE.Group();
    housing.name = 'Recessed floor annunciator';
    housing.position.set(0, 2.367, .215);
    housing.rotation.x = .34;
    box(darkIron, 0, 0, -.054, .808, .252, .106, housing);
    box(brass, 0, 0, 0, .78, .244, .008, housing);
    screen.position.z = .005;
    housing.add(screen);
    this.group.add(housing);

    // Dual sliding heavy steel cab doors
    const makeDoorLeaf = side => {
      const leaf = new THREE.Group();
      leaf.position.set(side * 0.38, 0, 0.02);
      this.group.add(leaf);
      box(steel, 0, 1.18, 0, 0.76, 2.34, 0.055, leaf);
      box(darkIron, -side * 0.365, 1.18, 0.01, 0.032, 2.32, 0.062, leaf);
      for (const y of [0.45, 1.18, 1.88]) {
        box(darkIron, 0, y, 0.032, 0.66, 0.03, 0.015, leaf);
      }
      // Subtle vertical vision slit window with wire glass feel
      box(darkIron, -side * 0.20, 1.56, 0.03, 0.12, 0.46, 0.02, leaf);
      return leaf;
    };
    this.doorLeft = makeDoorLeaf(-1);
    this.doorRight = makeDoorLeaf(1);

    // Passing shaft light bars visible right behind the door seam during travel
    this.shaftBars = new THREE.Group();
    this.shaftBars.position.set(0, 0, -0.05);
    this.shaftBars.visible = false;
    this.group.add(this.shaftBars);
    this.bars = [];
    for (let i = 0; i < 4; i++) {
      const bar = box(shaftLightMat, 0, i * 0.9, 0, 0.36, 0.08, 0.02, this.shaftBars);
      this.bars.push(bar);
    }

    // Renderer objects above stay independent and animate even while artwork is loading.
    this.requestArt = () => {
      if (!this.artReady && (this.artAttempts ?? 0) < 2) {
        this.artAttempts = (this.artAttempts ?? 0) + 1;
        this.artReady = dressCab(this,bodyFallback).catch(error => {
          this.artReady = null;
          console.warn('Passenger lift model unavailable; retaining functional cab.',error);
        });
      }
    };
    this.requestArt();
    this.lastDisplayKey = '';
  }

  attachTo(anchorPosition, anchorYaw) {
    this.requestArt();
    this.group.position.copy(anchorPosition);
    this.group.rotation.set(0, anchorYaw, 0);
    this.group.visible = true;
    this.group.updateMatrixWorld(true);
    this.cabLight.position.set(0, 2.34, .98).applyMatrix4(this.group.matrixWorld);
  }

  hide() {
    this.group.visible = false;
    this.cabLight.intensity = 0;
  }

  update(pose, ride, time, blood = 0, reduced = false) {
    const slide = pose.doorOpen * pose.doorOpen * (3 - 2 * pose.doorOpen);
    this.doorLeft.position.x = -0.38 - slide * 0.66;
    this.doorRight.position.x = 0.38 + slide * 0.66;

    // Flicker overhead cab tube slightly during heavy travel, and dim through
    // the floor-throat seam where the new stage is built behind the doors.
    const flicker = pose.moving && !reduced ? .985 + .015 * Math.sin(time * 3) : 1;
    const darkness = 1 - (pose.shaftDark ?? 0) * .82;
    this.cabLight.intensity = (5.4 + blood * 0.9) * flicker * darkness;
    this.overheadLamp.material.emissiveIntensity = 1.9 * flicker * darkness;
    this.alertLamp.material.emissiveIntensity = 0.12 + blood * (pose.moving ? 2.4 : 0.7) +
      (pose.moving && !reduced ? 0.06 * Math.sin(time * 5) : 0) + (pose.shaftDark ?? 0) * .6;

    // Animate passing shaft light bars outside the closed door slit
    this.shaftBars.visible = pose.moving && pose.doorOpen < 0.05;
    if (this.shaftBars.visible) {
      for (let i = 0; i < this.bars.length; i++) {
        const y = ((i * 0.85 - pose.shaftScroll * 0.85) % 3.4 + 3.4) % 3.4 - 0.3;
        this.bars[i].position.y = y;
      }
    }

    updateControls(this.floorButtons, pose, ride, reduced);

    // Repaint LED floor indicator only when state changes
    const key = `${pose.currentCode}|${ride.direction}|${pose.moving}|${pose.arrived}|${Math.round(blood * 4)}`;
    if (key !== this.lastDisplayKey) {
      this.lastDisplayKey = key;
      paintDisplay(this.display.ctx, 512, 160, pose.currentCode, ride.direction, pose.moving, pose.arrived);
      if (blood > .35) {
        const { ctx } = this.display;
        ctx.fillStyle = `rgba(150, 18, 12, ${(.13 * blood).toFixed(3)})`;
        ctx.fillRect(0, 0, 512, 160);
      }
      this.display.texture.needsUpdate = true;
    }
  }
}
