import assert from 'node:assert/strict';
import test from 'node:test';
import { CHASE_OBSTACLES, CHASE_SPEED, poseRunner } from '../dist/backrooms.js';
import { drawPursuer } from '../dist/classic-pursuer.js';
import { callAt, cryWeight } from '../dist/3d/annex-calls.js';
import { cameraPosition, cameraSnapshot, sampleGhost } from '../dist/3d/camera-motion.js';
import { footArc, stepIndex, strideAngle } from '../dist/3d/stride.js';
import { Simulation3D, STEP } from '../dist/3d/simulation.js';

test('both paces clear the actual rectangle of every solid Classic prop, even with the coat trailing', () => {
  const props = CHASE_OBSTACLES.filter((part) => part.h);
  for (const speed of [CHASE_SPEED * 0.93, CHASE_SPEED * 1.025]) {
    const actor = { active: true, elapsed: 0, ghostX: -44, stride: 0, footfall: 0, danger: 0.6 };
    let dx, dy, prop;
    const seen = new Set();
    // Same integer snapping as Art. Include the last pixel of the rear boot.
    const art = {
      cam: 0,
      c: {
        save() {},
        restore() {},
        translate(x, y) {
          dx = x;
          dy = y;
        }
      },
      line(x, y, w, colour) {
        this.rect(x, y, w, 1, colour);
      },
      rect(x, y, w, h) {
        const left = dx + Math.round(x);
        if (left + Math.ceil(w) <= prop.x || left >= prop.x + prop.w) return;
        seen.add(prop);
        assert.ok(dy + Math.round(y) + Math.ceil(h) <= prop.y - prop.h, prop.id);
      }
    };
    let vaults = 0;
    for (let frame = 0; frame < 6200; frame++) {
      const flying = actor.vault > 0;
      actor.elapsed += 1 / 120;
      actor.ghostX += speed / 120;
      poseRunner(actor, speed, 1 / 120);
      if (!flying && actor.vault > 0) vaults++;
      prop = props.find((o) => actor.ghostX > o.x - 18 && actor.ghostX < o.x + o.w + 45);
      if (prop) drawPursuer(art, actor, false);
    }
    assert.equal(seen.size, props.length);
    assert.equal(vaults, CHASE_OBSTACLES.length);
  }
});

test('a sole plants at every new footfall and rendering follows the fractional tick', () => {
  for (const speed of [5.9, 6.51, 7.3, 7.91, 9.6]) {
    let angle = 0,
      foot = 0;
    for (let i = 0; i < 720; i++) {
      angle += strideAngle(speed * STEP, STEP);
      const hit = stepIndex(angle, speed);
      if (hit === foot) continue;
      assert.equal(hit, ++foot);
      const support = footArc(angle / (2 * Math.PI) + (hit % 2) * 0.5, speed, {});
      assert.ok(support.stance && support.lift === 0);
    }
    assert.ok(foot > 10);
  }
  const sim = new Simulation3D({ progress: { schema: 1, chapter: 1, backrooms: true } });
  sim.mode = 'playing';
  const ghost = sim.ghosts[0];
  for (let i = 0; i < Math.floor(1 / STEP); i++) sim.step({ forward: 1 });
  assert.equal(ghost.stride, 0, 'no running sound behind the closed gate');
  for (let i = 0; i < Math.floor(0.4 / STEP); i++) sim.step({ forward: 1 });
  assert.ok(ghost.footfall >= 1);
  const previous = cameraSnapshot(sim, []),
    from = ghost.stride;
  sim.step({ forward: 1 });
  const view = cameraPosition(sim, previous, 0.375);
  const pose = sampleGhost({}, view, 0, ghost, sim.time);
  assert.ok(pose.stride > from && pose.stride < ghost.stride);
  assert.equal(pose.stride, from + (ghost.stride - from) * 0.375);
});

test('each cry opens and closes the jaw and the double cry leaves a catch of breath', () => {
  const calls = new Set();
  for (let i = 0; i < 45 * 120; i++) {
    const time = i / 120,
      mark = callAt(time);
    const jaw = cryWeight(time);
    assert.ok(jaw >= 0 && jaw <= 1);
    if (mark) calls.add(mark);
  }
  assert.equal(calls.size, 12);
  for (const mark of calls) {
    assert.equal(cryWeight(mark.at), 0);
    assert.ok(cryWeight(mark.at + mark.peak) > 0.49);
    assert.ok(cryWeight(mark.at + mark.duration + 0.01) === 0);
  }
  const cries = [...calls].filter((mark) => mark.kind === 'scream');
  assert.equal(new Set(cries.map((mark) => mark.file + '/' + mark.offset)).size, 3);
  const start = cries.at(-1).at;
  assert.ok(cryWeight(start + 0.435) < 0.28);
  assert.ok(cryWeight(start + 0.74) > 0.65);
});
