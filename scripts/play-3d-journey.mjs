import { playDuct } from './play-duct.mjs';
import assert from 'node:assert/strict';
import { setTimeout as delay } from 'node:timers/promises';
import { TILE, LEVELS, decodeLevel } from '../dist/3d/levels.js';

const journeys = [
  `* N6 * W N W N @A
    N4 @1
    S E S E S E S E S E S E11 @B
    S W2 * @door:duty-annex S3 E S E @2
    W N W N W N11 E N E @C
    E3 @E`,
  `N E N12 @A
    * W3 @1
    E2 S * S3! * W S W7 @C
    E5 S E6 E! E2! * N2 E4 S2 * @B
    N * E @2
    N W N3 E N @E`,
  {
    complete: `N2 W6 N4 W2 @1 * N3 @B S * E5! * E5! @A @guard:night N E10! * @C N2 * N2 @guard:outer N W8! S W @lamp @guard:west W2 N @P W3 @2 E6 @E`,
    normal: `N2 W6 N7 W2 @B
      S E5! * E5! @A @guard:night N E10! * @C N2 * N2 @guard:outer N W8! @E`,
  },
];

const directions = {
  N: [0, -1, 'KeyW'], E: [1, 0, 'KeyD'], S: [0, 1, 'KeyS'], W: [-1, 0, 'KeyA'],
};
const centre = tile => (tile + .5) * TILE;

export async function walkCrimson({snapshot,whenPlaying,input,tap}, onStage) {
  const start = await whenPlaying(s=>s.scene==='crimson-archive' && !s.lift,'office lift opens into the Red Archive',45000);
  assert.equal(start.phase,'night');
  const held = new Set();
  const started = Date.now();
  let col = Math.floor(start.x / TILE), row = Math.floor(start.z / TILE), steps = 0;
  async function keys(wanted) {
    for (const key of [...held]) if (!wanted.has(key)) { await input(key,false); held.delete(key); }
    for (const key of wanted) if (!held.has(key)) { await input(key,true); held.add(key); }
  }
  async function move(x,z) {
    const deadline = Date.now() + 5000;
    let state;
    while (Date.now() < deadline && Date.now() - started < 110000) {
      state = await snapshot();
      assert.equal(state.life,'alive',JSON.stringify({at:[x,z],state}));
      const dx=x-state.x,dz=z-state.z,distance=Math.hypot(dx,dz);
      if (distance < .15) {
        await keys(new Set(['ShiftLeft']));
        return;
      }
      const ghost=state.gaze.figures.find(figure=>figure.active);
      assert.ok(ghost,'the archive pursuer is visible to the route controller');
      const toward=Math.atan2(ghost.x-state.x,state.z-ghost.z);
      const turn=Math.atan2(Math.sin(toward-state.yaw),Math.cos(toward-state.yaw));
      const forward=(dx*Math.sin(state.yaw)-dz*Math.cos(state.yaw))/distance;
      const side=(dx*Math.cos(state.yaw)+dz*Math.sin(state.yaw))/distance;
      const wanted=new Set(['ShiftLeft']);
      if (Math.abs(turn)>.045) wanted.add(turn>0?'ArrowRight':'ArrowLeft');
      if (Math.abs(forward)>.28) wanted.add(forward>0?'KeyW':'KeyS');
      if (Math.abs(side)>.28) wanted.add(side>0?'KeyD':'KeyA');
      await keys(wanted);
      await delay(16);
    }
    throw Error('Timed out crossing the Red Archive: '+JSON.stringify({target:[x,z],state}));
  }
  async function walk(direction,count=1) {
    const [dx,dz]=directions[direction];
    for(let i=0;i<count;i++) {
      col+=dx;row+=dz;
      await move(centre(col),centre(row));
      steps++;
    }
  }
  async function latch(name) {
    await onStage?.(name,await snapshot());
    await tap('KeyE');
    await whenPlaying(s=>s.work.includes(name),'release Red Archive latch '+name);
  }
  try {
    if(col!==4 || row!==9) {
      assert.equal(row,9,'the Red Archive lift opens onto the witness corridor');
      await move(centre(4),centre(9));
      col=4;
    }
    await walk('N',3);await latch('A');
    await walk('S',2);await walk('E',5);await walk('S',4);
    await walk('E',4);await walk('N',2);await walk('E');await latch('B');
    await walk('E',3);await walk('S');
    await move(17.5*TILE,11.78*TILE);
    const before=await snapshot();
    await tap('KeyE');
    await whenPlaying(s=>s.simulationTime>=before.simulationTime+.9,'service shutter opens',2000);
    await walk('S',4);await walk('W',2);await walk('N');await walk('W',5);await latch('C');
    await walk('E');await walk('N',2);await walk('W',2);await walk('N',4);
    await walk('W',5);await walk('S',3);
    await onStage?.('exit',await snapshot());
    await tap('KeyE');
    const escaped=await whenPlaying(s=>s.chase && !s.chase.started && !s.lift,'Red Archive exit opens onto Annex',45000);
    assert.equal(escaped.deaths,start.deaths);
    return {latches:3,tilesWalked:steps,serviceShutter:true,nightOnly:true};
  } finally { await keys(new Set()); }
}

async function clearRoofGuard({snapshot,whenPlaying,hold,tap,quickAimYaw}, key, stopX = null) {
  const figure = state => state.roofCombat?.figures.find(ghost => ghost.key === key);
  const range = state => {
    const ghost = figure(state);
    assert.ok(ghost, 'upper-corridor guard exists');
    return Math.hypot(ghost.x - state.x, ghost.z - state.z);
  };
  let state = await snapshot();
  assert.equal(state.scene, 'roof');
  if (key === '14/6') assert.equal(state.phase, 'night');
  if (figure(state).banished) return { key, alreadyBanished: true };
  if (stopX !== null && range(state) > 7.7 && state.x > stopX + .07) {
    const limit = Math.max(3500, (state.x - stopX) * 600 + 1000);
    await hold(['ShiftLeft', 'KeyA'], () => whenPlaying(s => range(s) <= 7.7 || s.x <= stopX + .07,
      'approach upper-corridor guard with a retreat margin', limit));
    state = await snapshot();
  }
  if (key === '25/1' && range(state) > 2.85) {
    // The wind screen at 24/1–2 can keep the lookout out of sight even
    // at 3.5 m. Step out into the clear lane, stopping early if it charges.
    await hold(['KeyD'], () => whenPlaying(s => range(s) <= 2.85 || s.x >= centre(25) - .32,
      'approach outer lookout guard along supported night floor', 4000));
    state = await snapshot();
  }
  if (range(state) > 7.7) return { key, deferred: true, range: range(state) };
  const initialRange = range(state);
  const facing = s => Math.atan2(figure(s).x - s.x, s.z - figure(s).z);
  await quickAimYaw(facing(state));
  const near = await whenPlaying(s => range(s) <= 2.30, 'upper guard enters pipe-wrench range', key === '25/1' ? 8000 : 3500);
  assert.ok(range(near) > 1.15, 'swing must begin before contact');
  await quickAimYaw(facing(near));
  console.log(JSON.stringify({stage:'roof-guard-approach',key,range:range(near),yaw:near.yaw,
    player:[near.x,near.z],ghost:[figure(near).x,figure(near).z]}));
  await tap('KeyF');
  const first = await whenPlaying(s => figure(s).strikes >= 1 ||
    (!s.roofCombat.swinging && s.roofCombat.feedback === 'miss'), 'upper guard first swing resolves', 900);
  assert.ok(figure(first).strikes >= 1, JSON.stringify({ key, feedback:first.roofCombat.feedback,
    range:range(first),yaw:first.yaw,player:[first.x,first.z],ghost:[figure(first).x,figure(first).z] }));
  await whenPlaying(s => !s.roofCombat.swinging, 'wrench completes its first swing', 900);
  await quickAimYaw(facing(await snapshot()));
  await tap('KeyF');
  const second = await whenPlaying(s => figure(s).banished, 'upper guard banished by second strike', 850);
  await quickAimYaw(0);
  return { key, initialRange, firstRange: range(first), secondRange: range(second),
    strikes: figure(second).strikes, banished: figure(second).banished, hp: second.hp, deaths: second.deaths };
}

// This circuit stays on the regular corridors. It shares the trusted-input
// browser session with the separate shortcut and recovery checks.
async function walkChapter({ snapshot, whenPlaying, moveTo, hold, tap, aim, quickAimYaw, input, readHud, pauseAndReadGuide,
  showOfficeNote, showOfficeNurse, inspectRecord, inspectExit, recordRoofBeat, runTransfer, readSave }, ending, chapter, route) {
  const start = await snapshot();
  assert.equal(start.chapter, chapter);
  assert.ok(Math.abs(start.yaw) < .01);
  const spawn = decodeLevel(LEVELS[chapter]).spawn;
  const arrival = [Math.floor(start.x / TILE), Math.floor(start.z / TILE)];
  if (arrival[0] !== spawn.col) await moveTo('x', centre(spawn.col));
  if (arrival[1] !== spawn.row) await moveTo('z', centre(spawn.row));
  let col = spawn.col;
  let row = spawn.row;
  const proof = { chapter, arrival, tilesWalked: 0, phaseChanges: [], interactions: [] };
  if (pauseAndReadGuide) proof.pauseGuide = await pauseAndReadGuide();
  if (start.gaze) {
    await showOfficeNote?.();
    // The current clerk rule includes her torso, not only her face. Keep the
    // ordinary camera aimed at the floor while crossing the crowded office.
    await aim('pitch', -.9);
    proof.officeLookPitch = (await snapshot()).pitch;
  }
  const started = performance.now();
  for (const command of route.trim().split(/\s+/)) {
    assert.ok(performance.now() - started < 85000, 'Chapter reached its time limit');
    const before = await snapshot();
    try {
      assert.equal(before.life, 'alive');
      if (command === '*') {
        await tap('MouseRight');
        const shifted = await whenPlaying(state => state.phase !== before.phase, 'accepted phase switch');
        proof.phaseChanges.push({ x: shifted.x, z: shifted.z, phase: shifted.phase });
        if (chapter === 2) await recordRoofBeat?.('north-night-crossing', shifted);
        continue;
      }
      if (command.startsWith('@door:')) {
        const hudBefore=await readHud?.();
        if(hudBefore) assert.match(hudBefore.prompt,/Open door|开门/,'the closed shutter is within ordinary interaction reach');
        await tap('KeyE');
        await whenPlaying(state=>state.simulationTime>=before.simulationTime+1.5,'passage shutter finishes opening',4000);
        proof.interactions.push({door:command.slice(6),x:before.x,z:before.z,hudBefore});
        continue;
      }
      if (command === '@lamp') {
        await tap('KeyE');
        const healed = await snapshot();
        assert.equal(healed.hp, 3, 'roof lamp restores full integrity before the upper guard');
        proof.interactions.push({lamp:true,x:healed.x,z:healed.z});
        continue;
      }
      if (command === '@guard:west' || command === '@guard:night' || command === '@guard:outer') {
        const west = command === '@guard:west';
        const outer = command === '@guard:outer';
        const fight = await clearRoofGuard({snapshot,whenPlaying,hold,tap,quickAimYaw},
          west ? '8/1' : outer ? '25/1' : '14/6', west ? (col >= 14 ? centre(12) + .5 : centre(9) + 1) : null);
        (proof.guardFights ??= []).push(fight);
        console.log(JSON.stringify({stage:'roof-guard',...fight}));
        if (outer) {
          assert.ok(fight.banished || fight.alreadyBanished, 'outer lookout guard must be cleared before crossing west');
          await moveTo('x', centre(col));
          await moveTo('z', centre(row));
        }
        if (west && row === 3) {
          assert.ok(fight.banished || fight.alreadyBanished, 'upper guard must be cleared before leaving the lamp corridor');
          await moveTo('x', centre(col));
        }
        continue;
      }
      if (command.startsWith('@')) {
        const marker = command[1];
        if (ending === 'normal' && '12P'.includes(marker)) continue;
        if ('12'.includes(marker)) await inspectRecord?.(chapter,marker,before);
        if (marker==='E') await inspectExit?.(chapter,before);
        const hudBefore = await readHud?.();
        await tap('KeyE');
        const state = await snapshot();
        // The record is committed on E, then its mesh lifts and folds away.
        // Observe simulation time, not a wall-clock delay or the initial input frame.
        if ('12'.includes(marker) && hudBefore?.cluePapers) {
          assert.equal(hudBefore.cluePapers[marker],true,'record was visible before pickup');
          await whenPlaying(s=>s.simulationTime>=state.simulationTime+.65,'record finishes folding away',3500);
        }
        const hudAfter = await readHud?.();
        if ('12'.includes(marker) && hudBefore?.cluePapers)
          assert.equal(hudAfter.cluePapers[marker],false,'collected record settled off the stand');
        if ('ABC'.includes(marker)) {
          assert.ok(state.work.includes(marker), JSON.stringify({ station:marker,
            before:{x:before.x,z:before.z,yaw:before.yaw,phase:before.phase},
            after:{x:state.x,z:state.z,yaw:state.yaw,phase:state.phase},
            prompt:hudBefore?.prompt,work:state.work }));
          if (chapter === 2) await recordRoofBeat?.('station-'+marker.toLowerCase(), state);
        }
        if (chapter === 1 && marker === 'A') await showOfficeNurse?.();
        if ('12'.includes(marker)) {
          assert.ok(state.evidence.includes(chapter + '/' + marker), 'Record found');
          if (inspectRecord) {
            assert.equal(hudBefore.clueModels[marker].visible,true);
            assert.ok(hudBefore.clueModels[marker].parts>=2 && hudBefore.clueModels[marker].fallbackHidden,
              'the authored page assembly replaced its fallback before reading it');
            assert.equal(hudAfter.clueModels[marker].visible,false,'the collected mesh itself is hidden');
          }
        }
        if (marker === 'E') {
          if (chapter === 1) {
            proof.crimson = await walkCrimson({snapshot,whenPlaying,input,tap});
            proof.transfer = await runTransfer();
          }
          if (chapter < journeys.length - 1) {
            await whenPlaying(progress => progress.chapter === chapter + 1 && !progress.lift, 'lift arrives at next chapter', 45000);
          } else {
            await whenPlaying(progress => Boolean(progress.duct), 'exit to ventilation gallery', 18000);
            proof.duct = await playDuct({snapshot,input,readSave});
            await whenPlaying(progress => progress.mode === 'won', 'exit to ending');
          }
        }
        proof.interactions.push({ marker, x: before.x, z: before.z, work: state.work, records: state.evidence, hudBefore, hudAfter });
        continue;
      }
      const [, direction, count = '1', sprint] = /^([NESW])(\d+)?(!)?$/.exec(command);
      proof.tilesWalked += Number(count);
      const [dx, dz, key] = directions[direction];
      if (dx) await moveTo('z', centre(row));
      else await moveTo('x', centre(col));
      col += dx * Number(count);
      row += dz * Number(count);
      await hold(sprint ? ['ShiftLeft', key] : [key], () => whenPlaying(state => {
        // The outer lookout patrols onto the bridge. Stop to face it on
        // approach instead of walking blindly to the centre of its tile.
        // @guard:outer finishes the interrupted walk after the encounter.
        if (chapter===2 && col===23 && row===3 && direction==='N' && state.phase==='night') {
          const sentry=state.roofCombat.figures.find(f=>f.key==='25/1');
          if(sentry.active && Math.hypot(state.x-sentry.x,state.z-sentry.z)<3.35) return true;
        }
        return dx * (centre(col) - state.x) + dz * (centre(row) - state.z) <= .07;
      }, 'walk to ' + col + '/' + row, Number(count) * 740 + 1000));
    } catch (error) {
      throw Error(`Chapter ${chapter + 1}, ${command}, tile ${col}/${row}: ${error.message}`, { cause: error });
    }
  }
  proof.durationMs = Math.round(performance.now() - started);
  return proof;
}

export async function playOfficeChapter(browser, ending = 'complete') {
  const start = await browser.snapshot();
  assert.equal(start.scene, 'office');
  const proof = await walkChapter(browser, ending, 1, journeys[1].replace(/\s*@E\s*$/, ''));
  const worked = await browser.snapshot();
  assert.deepEqual([...worked.work].sort(), ['A','B','C']);
  if (ending === 'complete') assert.ok(['1/1','1/2'].every(id => worked.evidence.includes(id)));
  await browser.tap('KeyE');
  const exited = await browser.whenPlaying(state => state.scene === 'crimson-archive' && !state.lift, 'Office lift opens in the next chapter', 45000);
  assert.equal(exited.deaths,start.deaths);
  return { ...proof, work:worked.work, records:worked.evidence, exit:exited.scene, deaths:exited.deaths-start.deaths };
}

export async function playRoofChapter(browser, ending = 'complete') {
  assert.ok(['complete', 'normal'].includes(ending));
  const route = journeys[2][ending].replace(/\s*@E\s*$/, '');
  return walkChapter(browser, ending, 2, route);
}

export async function play3DJourney(browser, ending) {
  assert.ok(['complete', 'normal'].includes(ending));
  const chapters = [];
  const recoveries = [];
  for (const [chapter, routes] of journeys.entries()) {
    const route = typeof routes === 'string' ? routes : routes[ending];
    for (let attempt = 0; attempt < 3; attempt++) {
      const start = await browser.snapshot();
      try {
        browser.onChapter?.(chapter, attempt ? `retry ${attempt}` : 'started');
        chapters.push(await walkChapter(browser, ending, chapter, route));
        browser.onChapter?.(chapter, 'completed');
        break;
      } catch (error) {
        const stopped = await browser.snapshot();
        browser.onChapter?.(chapter, `failed ${attempt + 1}: ${error.message}; life=${stopped.life}, cause=${stopped.deathCause}, at=${stopped.x.toFixed(2)}/${stopped.z.toFixed(2)}`);
        if (stopped.deaths <= start.deaths || attempt === 2) throw error;
        const revived = await browser.until(async () => {
          const state = await browser.snapshot();
          return state.life === 'alive' && state;
        }, 'local checkpoint revival', 5000);
        if (Math.hypot(revived.x - start.x, revived.z - start.z) >= .35) throw error;
        assert.ok(stopped.work.every(work => revived.work.includes(work)), 'Revival retains completed stations');
        assert.ok(stopped.evidence.every(record => revived.evidence.includes(record)), 'Revival retains records');
        recoveries.push({ chapter, x: stopped.x, z: stopped.z, phase: stopped.phase, reason: error.message });
      }
    }
  }
  const end = await browser.snapshot();
  assert.equal(end.ending, ending);
  assert.equal(end.deaths, recoveries.length);
  assert.deepEqual([...end.evidence].sort(), ending === 'complete' ? ['0/1','0/2','1/1','1/2','2/1','2/2'] : []);
  return { ending, deaths: end.deaths, records: end.evidence, chapters, recoveries };
}
