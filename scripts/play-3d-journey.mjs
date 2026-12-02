import assert from 'node:assert/strict';
import { TILE } from '../dist/3d/levels.js';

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
    complete: `N2 W6 N4 W2 @1 N3 @B
      S E10! @A S2 E10! N3! @C N2 * N3 W11! @P W3 @2 E6 @E`,
    normal: `N2 W6 N7 W2 @B
      S E10! @A S2 E10! N3! @C N2 * N3 W8! @E`,
  },
];

const directions = {
  N: [0, -1, 'KeyW'], E: [1, 0, 'KeyD'], S: [0, 1, 'KeyS'], W: [-1, 0, 'KeyA'],
};
const centre = tile => (tile + .5) * TILE;

export async function walkCrimson({snapshot,whenPlaying,moveTo,tap}, onStage) {
  const start = await whenPlaying(s=>s.scene==='crimson-archive','office lift opens into the Red Archive');
  assert.equal(start.phase,'night');
  for (const [row,station] of [[6,'A'],[8,'B'],[11,null]]) {
    await moveTo('z',centre(row));
    await onStage?.(station??'exit',await snapshot());
    await tap('KeyE');
    if(station)await whenPlaying(s=>s.work.includes(station),'release Red Archive latch '+station);
  }
  const escaped=await whenPlaying(s=>s.chase && !s.chase.started,'Red Archive exit opens onto Annex');
  assert.equal(escaped.deaths,start.deaths);
  return {latches:2,backwardsToExit:true,nightOnly:true};
}

// This circuit stays on the regular corridors. It shares the trusted-input
// browser session with the separate shortcut and recovery checks.
async function walkChapter({ snapshot, whenPlaying, moveTo, hold, tap, aim, readHud, pauseAndReadGuide,
  showOfficeNote, showOfficeNurse, inspectRecord, inspectExit, recordRoofBeat, runTransfer }, ending, chapter, route) {
  const start = await snapshot();
  assert.equal(start.chapter, chapter);
  assert.ok(Math.abs(start.yaw) < .01);
  let col = Math.floor(start.x / TILE);
  let row = Math.floor(start.z / TILE);
  const proof = { chapter, tilesWalked: 0, phaseChanges: [], interactions: [] };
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
        if(hudBefore) assert.match(hudBefore.prompt,/Open door/,'the closed shutter is within ordinary interaction reach');
        await tap('KeyE');
        await whenPlaying(state=>state.simulationTime>=before.simulationTime+1.5,'passage shutter finishes opening',4000);
        proof.interactions.push({door:command.slice(6),x:before.x,z:before.z,hudBefore});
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
        const hudAfter = await readHud?.();
        if ('ABC'.includes(marker)) {
          assert.ok(state.work.includes(marker), 'Station worked');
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
            proof.crimson = await walkCrimson({snapshot,whenPlaying,moveTo,tap});
            proof.transfer = await runTransfer();
          }
          if (chapter < journeys.length - 1) {
            await whenPlaying(progress => progress.chapter === chapter + 1, 'exit to next chapter');
          } else await whenPlaying(progress => progress.mode === 'won', 'exit to ending');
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
      await hold(sprint ? ['ShiftLeft', key] : [key], () => whenPlaying(state =>
        dx * (centre(col) - state.x) + dz * (centre(row) - state.z) <= .07,
      'walk to ' + col + '/' + row, Number(count) * 740 + 1000));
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
  const exited = await browser.whenPlaying(state => state.scene === 'crimson-archive', 'Office lift reaches the next chapter', 12000);
  assert.equal(exited.deaths,start.deaths);
  return { ...proof, work:worked.work, records:worked.evidence, exit:exited.scene, deaths:exited.deaths-start.deaths };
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
        if (stopped.deaths <= start.deaths || attempt === 2) throw error;
        const revived = await browser.until(async () => {
          const state = await browser.snapshot();
          return state.life === 'alive' && state;
        }, 'local checkpoint revival', 5000);
        assert.ok(Math.hypot(revived.x - start.x, revived.z - start.z) < .35, 'Respawn must return to the route’s start');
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
