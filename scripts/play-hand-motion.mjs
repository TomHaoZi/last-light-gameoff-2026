// Observe the exported pair in the live game. The exercise uses the normal
// Chapter 1 and roof fixtures, then only keyboard and pointer events.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

async function observe() {
  const {JanitorHands} = await import('./janitor-hands.js');
  const tick = JanitorHands.prototype.update;
  window.wrists = [];
  JanitorHands.prototype.update = function (...args) {
    tick.apply(this,args);
    const s = args[0];
    if (s.mode !== 'playing' || !this.fingers.length || window.wrists.length >= 1800) return;
    window.wrists.push({
      right:this.group.visible, left:this.counterHand.visible, tool:this.wrench.visible,
      ry:this.group.position.y, ly:this.counterHand.position.y, air:s.grounded === false,
      shift:s.shiftFx, action:this.action, moving:s.moving, running:s.sprint, quiet:s.quiet,
      strike:!!s.roofCombat?.swinging
    });
  };
}

export async function checkHands(browser, directory) {
  const {startChapter,hold,tap,until,read,send,moveTo,snapshot,tileCentre} = browser;
  const review = {}, captures = new Map();
  await mkdir(directory, { recursive:true });
  async function start(chapter) {
    await startChapter(chapter);
    if ((await snapshot()).film) await tap('Enter');
    const probe = await send('Runtime.evaluate', {expression:'('+observe.toString()+')()',awaitPromise:true});
    assert.equal(probe.exceptionDetails,undefined);
    await until(()=>read('window.wrists.length>6 && window.lastLight3D.snapshot().creatureAssets?.status==="ready"'),
      'loaded janitor and scene',65000);
    // The short watch check on arrival is an intended action.
    await delay(2800);
  }
  async function photo(label) {
    const frame = await send('Page.captureScreenshot',{format:'jpeg',quality:91});
    captures.set(label,Buffer.from(frame.data,'base64'));
  }
  async function check(label, act, expectation) {
    await read('window.wrists.length = 0');
    await act();
    const frames=await read('window.wrists');
    const count=f=>frames.filter(f).length;
    const summary=review[label]={
      frames:frames.length, right:count(f=>f.right), left:count(f=>f.left),
      moving:count(f=>f.moving), sprint:count(f=>f.running), quiet:count(f=>f.quiet),
      tool:count(f=>f.tool), jump:count(f=>f.air), action:count(f=>f.action>0),
    };
    const detail = label+' '+JSON.stringify(summary);
    assert.ok(frames.length>=4,detail);
    assert.ok(frames.every(f=>!f.tool || (f.strike && f.right)),detail);
    if (expectation==='down') {
      assert.equal(summary.right+summary.left+summary.tool,0,detail);
      if (label.includes('walk')) assert.ok(summary.moving>3 && !summary.sprint,detail);
      if (label.includes('quiet')) assert.ok(summary.quiet>3,detail);
    } else {
      assert.ok(summary.right+summary.left>0,detail);
      if (expectation==='stride') {
        assert.ok(summary.sprint>5 && frames.some(f=>f.right && f.ry>-.35) && frames.some(f=>f.left && f.ly>-.35), detail);
        assert.ok(frames.every(f=>!(f.right && f.left && f.ry>-.36 && f.ly>-.36)),detail);
      }
      if (expectation==='strike') assert.ok(summary.tool>2,detail);
      if (expectation==='jump') assert.ok(summary.jump>3 && summary.left>0 && summary.right>0,detail);
      if (expectation==='phase') assert.ok(frames.some(f=>f.shift>0 && f.right),detail);
      if (expectation==='operate') assert.ok(summary.action>3,detail);
    }
  }
  async function settled(label) {
    await delay(650);
    await check(label,async()=>{await delay(350);await photo(label);},'down');
  }
  try {
    await start(0);
    await settled('idle');
    await check('walk',()=>hold(['KeyW'],async()=>{
      await delay(350);await photo('walk');await delay(100);
    }),'down');
    await moveTo('z',tileCentre(15));
    await check('light',async()=>{
      await tap('KeyE');await delay(163);await photo('light');await delay(443);
    },'operate');
    await check('quiet-walk',()=>hold(['KeyC','KeyS'],async()=>{
      await delay(400);await photo('quiet-walk');await delay(120);
    }),'down');
    await check('phase',async()=>{
      await tap('MouseRight');await delay(40);await photo('phase');await delay(450);
    },'phase');
    await check('jump',async()=>{
      await tap('Space');await delay(194);await photo('jump');await delay(700);
    },'jump');
    await settled('landed');
    await check('sprint',()=>hold(['ShiftLeft','KeyA'],async()=>{
      // Capture both peaks at opposite heel strikes.
      for(const arm of ['right','left']) {
        const y=arm==='right'?'ry':'ly';
        await until(()=>read('window.wrists.at(-1)?.'+arm+' && window.wrists.at(-1).'+y+'<-.30 && window.wrists.at(-1).'+y+'>-.35'),
          arm+' swing',2000);
        await photo('sprint-'+arm);
      }
    }),'stride');
    await settled('stopped');
    await check('return-walk',()=>hold(['KeyD'],async()=>{await delay(480);await photo('return-walk');}),'down');
    assert.equal((await snapshot()).deaths,0);
    await start(2);
    await settled('roof-idle');
    await check('roof-walk',()=>hold(['KeyW'],async()=>{await delay(378);await photo('roof-walk');}),'down');
    await check('wrench',async()=>{await tap('KeyF');await delay(100);await photo('wrench');await delay(650);},'strike');
    await settled('roof-lowered');
    assert.equal((await snapshot()).deaths,0);
    review.passed=true;
  } finally {
    for(const [name,bytes] of captures)await writeFile(join(directory,name+'.jpg'),bytes);
    await writeFile(join(directory,'report.json'),JSON.stringify(review,null,2)+'\n');
    console.log(JSON.stringify(review));
  }
}

// Count actual rendered states across a whole journey, excluding the settling
// half-second after each deliberate action. No per-frame screenshots or IO.
export async function observeJourneyHands() {
  const {JanitorHands} = await import('./janitor-hands.js');
  const tick = JanitorHands.prototype.update;
  const rooms = window.handSamples = {};
  let elapsed = 0, last;
  JanitorHands.prototype.update = function (...args) {
    tick.apply(this,args);
    const [s, dt, , , capture, shot, life] = args;
    if(s.mode !== 'playing' || !this.fingers.length) return;
    const id = s.level?.id || 'duct';
    const room = rooms[id] ??= {frames:0,walk:0,idle:0,leaks:0,tools:0,gestures:0};
    room.frames++;
    if(this.wrench.visible)room.tools++;
    if(this.action>0 && (this.group.visible || this.counterHand.visible))room.gestures++;
    const busy = s.life!=='alive' || s.grounded===false || s.sprint || capture || life ||
      s.shiftFx>0 || s.hitTime>0 || shot?.wrist>0 || s.roofCombat?.swinging || this.action>0;
    elapsed = busy || id!==last ? 0 : elapsed+dt;
    last = id;
    if(elapsed<.55) return;
    if(s.moving) room.walk++; else room.idle++;
    if(this.group.visible || this.counterHand.visible || this.wrench.visible) room.leaks++;
  };
}
