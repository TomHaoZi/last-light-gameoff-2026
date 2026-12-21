import test from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import { Art } from '../dist/art.js';
import { beginScene, updateScene, sceneText } from '../dist/cinema.js';
import { Simulation } from '../dist/simulation.js';
import { drawStoryScene } from '../dist/cinematic-art.js';
import { switchboardAt } from '../dist/switchboard.js';
import { lastMinute, reelCues, REEL } from '../dist/3d/last-minute.js';
import { storyEndingCopy } from '../dist/3d/story-records.js';

for (const kind of ['normal', 'complete']) {
  const full = kind === 'complete', start = full ? 20.85 : 13.65;
  test(kind + ': separate calls, continuous reset lever, and an exterior final still', () => {
    const frame = t => lastMinute(kind, start+t, false, 'zh');
    assert.equal(frame(.4).board.left, 0);
    assert.equal(frame(1).board.left, 1);
    assert.equal(frame(1).board.right, 0);
    assert.equal(frame(2).board.right, 1);
    assert.equal(frame(5.05).board.pull, 1);
    assert.equal(frame(5.85).board.left, full ? 0 : 1);
    assert.equal(frame(5.85).board.right, 1);
    assert.equal(frame(7).board.right, full ? 0 : 1);
    assert.equal(frame(7).board.needle, full ? 0 : .79);
    assert.equal(frame(9).board, null);
    assert.equal(frame(13).street, true);
    for (let i=1;i<840;i++) {
      const p = frame(i/100).board;
      const q = switchboardAt(i/100,full,true);
      for (const k of ['left','right','pull']) assert.ok(Math.abs(p[k]-q[k])<1e-9);
      assert.ok(Math.abs(p.needle - frame((i-1)/100).board.needle) < .05);
    }
    const calls = reelCues(kind,start,REEL[kind]);
    assert.equal(calls.filter(c=>c==='drop').length,full?2:3);
    assert.equal(calls.some(c=>c.startsWith('!')),false);
  });
  test(kind + ': Classic plays both switchboard beats even without the sprite sheet', () => {
    const s = new Simulation(), art = new Art(createCanvas(480,270));
    s.mode='playing'; s.lang='zh';
    beginScene(s,'ending-'+kind,'ending');
    const images=[];
    for(let tick=0;tick<3300 && s.scene;tick++) {
      const {beat,beats,time}=s.scene;
      if(beat>=beats-3 && beat<beats-1 && [20,310].includes(Math.round(time*120))) {
        assert.ok(drawStoryScene(art,s));
        images.push(art.c.getImageData(40,30,400,160).data);
      }
      updateScene(s,{},1/120);
    }
    assert.equal(images.length,4);
    assert.notDeepEqual(images[0],images[1]);
    assert.equal(Buffer.from(images[1]).equals(Buffer.from(images[3])),!full);
    assert.equal(s.scene,null);
  });
}

test('incomplete endings distinguish an unpowered route from lost names in both editions', () => {
  for (const lang of ['zh','en']) {
    const endings = new Set();
    for (const [powered,n] of [[true,4],[false,6],[false,0]]) {
      const frame = lastMinute('normal',24,false,lang,powered,n);
      endings.add(frame.caption);
      const s = new Simulation(); s.lang=lang;
      s.progress.evidence=Array(n).fill('test');
      if(powered)s.events.push('emergency-light');
      beginScene(s,'ending-normal','ending'); s.scene.beat=1;
      assert.ok(sceneText(s).includes(`${n}/6`));
      const copy = storyEndingCopy('normal',lang,{powered,evidence:s.progress.evidence});
      assert.match(copy,powered?/stayed lit|一直亮着/:/went dark|熄灭/);
    }
    assert.equal(endings.size,3);
    assert.ok(lastMinute('complete',11.7,false,lang).caption.includes('灯') || lang==='en' && lastMinute('complete',11.7).caption.includes('light'));
  }
});
