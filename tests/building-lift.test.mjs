import {walkDuct} from './walk-duct.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { Simulation3D, STEP } from '../dist/3d/simulation.js';
import {
  BUILDING_FLOORS,
  LIFT_DIRECTORY_ORDER,
  arrivalLiftFor,
  arrivalLiftBlocks,
  liftPortal,
  floorById,
  floorProgressSummary,
  transitBanner,
  travelDirection,
} from '../dist/3d/building-lift.js';
import { LEVELS, decodeLevel } from '../dist/3d/levels.js';
import { CRIMSON_ARCHIVE } from '../dist/3d/crimson-archive.js';
import { BACKROOMS_LEVEL } from '../dist/3d/backrooms-track.js';

function advance(sim, seconds) {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) sim.step();
}

test('every playable floor exposes a valid physical arrival lift clear of solid walls', () => {
  for (const [level, id] of [
    [LEVELS[0], 'boiler'],
    [LEVELS[1], 'office'],
    [CRIMSON_ARCHIVE, 'crimson-archive'],
    [BACKROOMS_LEVEL, 'backrooms'],
    [LEVELS[2], 'roof'],
  ]) {
    const map = decodeLevel(level);
    const lift = arrivalLiftFor(level, map);
    assert.ok(lift, `arrival lift present on ${id}`);
    assert.equal(lift.floorId, id);
    assert.notEqual(map.get(lift.col, lift.row)?.kind, '#');
    assert.equal(lift.outdoorHeadhouse, id === 'roof');
  }
  assert.equal(BUILDING_FLOORS.length, 5);
  assert.equal(LIFT_DIRECTORY_ORDER.length, 5);
});

test('closed landing leaves block walking through the modeled plane on every floor', () => {
  for (const floor of BUILDING_FLOORS) {
    const sim = new Simulation3D();
    sim.load(floor.chapter, floor.backrooms, floor.crimson, { entry: 'lift' });
    const lift = sim.arrivalLift;
    const portal = liftPortal({ x: lift.tileX, z: lift.tileZ }, lift.face);
    assert.equal(sim.blocks(portal.x, portal.z, .29), true, floor.id);
    assert.equal(sim.blocks(lift.tileX, lift.tileZ, .29), false, floor.id + ' safe landing');
    assert.equal(arrivalLiftBlocks(lift, portal.x, portal.z, .29, 1), false, 'open leaves clear the centre');
    assert.equal(arrivalLiftBlocks(lift, portal.x, portal.z, .29, 0), true, 'closed leaves share the visual plane');
  }
});

test('travelDirection and bilingual lift banners reflect vertical floor order', () => {
  assert.equal(travelDirection('boiler', 'office'), 'up');
  assert.equal(travelDirection('office', 'boiler'), 'down');
  assert.equal(travelDirection('office', 'crimson-archive'), 'down');
  assert.equal(travelDirection('backrooms', 'roof'), 'up');
  const zh = transitBanner({ from: 'boiler', to: 'office', direction: 'up' }, 'zh');
  const en = transitBanner({ from: 'roof', to: 'boiler', direction: 'down' }, 'en');
  assert.match(zh, /电梯上行.*B2.*F4/);
  assert.match(en, /LIFT DESCENDING.*R3.*B2/);
});

test('all building floors are bidirectionally connected by lift while preserving tasks, records and power', () => {
  const sim = new Simulation3D();
  sim.reset();
  sim.drain();

  // Record progress on B2 Boiler Room.
  sim.progress.work[0] = ['A'];
  sim.completed.add('A');
  sim.progress.evidence.push('0/1');

  // Walk to B2 arrival lift and trigger the lift panel event.
  sim.x = sim.arrivalLift.tileX;
  sim.z = sim.arrivalLift.tileZ;
  assert.equal(sim.getInteraction()?.type, 'arrival-lift');
  assert.equal(sim.ghostSanctuary(sim.x, sim.z), true, 'arrival lift doorway shields the player');
  sim.step({ interact: true });
  assert.ok(sim.drain().some(e => e.type === 'lift-panel' && e.floor === 'boiler'));

  // Ride lift UP from B2 -> F4 Office: arrives at F4 arrival doorway.
  assert.equal(sim.travelTo('office', { source: 'arrival' }), true);
  assert.equal(sim.departing, true);
  assert.equal(sim.pendingTransit.direction, 'up');
  assert.ok(sim.drain().some(e => e.type === 'sound' && e.name === 'lift-travel'));
  advance(sim, 4.1);
  assert.equal(sim.floorId(), 'office');
  assert.equal(sim.entryPoint, 'lift');
  assert.equal(sim.map.at(sim.x, sim.z)?.col, sim.arrivalLift.col);
  assert.equal(sim.map.at(sim.x, sim.z)?.row, sim.arrivalLift.row);
  assert.deepEqual(sim.progress.work[0], ['A']);
  assert.deepEqual(sim.progress.evidence, ['0/1']);

  // Collect F4 progress, then ride lift UP to R3 Rooftop.
  sim.progress.work[1] = ['B'];
  sim.completed.add('B');
  sim.progress.evidence.push('1/2');
  assert.equal(sim.travelTo('roof', { source: 'arrival' }), true);
  advance(sim, 4.1);
  assert.equal(sim.floorId(), 'roof');
  sim.progress.powered = true;

  // Ride lift DOWN from R3 -> B2: the same cab opens onto B2's landing.
  assert.equal(sim.travelTo('boiler', { source: 'arrival' }), true);
  assert.equal(sim.pendingTransit.direction, 'down');
  advance(sim, 4.1);
  assert.equal(sim.floorId(), 'boiler');
  assert.equal(sim.entryPoint, 'lift');
  assert.equal(sim.map.at(sim.x, sim.z)?.col, sim.arrivalLift.col);
  assert.equal(sim.map.at(sim.x, sim.z)?.row, sim.arrivalLift.row);
  assert.deepEqual([...sim.completed], ['A'], 'B2 station progress survives round-trip lift travel');
  assert.equal(sim.progress.powered, true, 'rooftop power survives lift travel');
  assert.deepEqual(sim.progress.evidence, ['0/1', '1/2']);

  // After clearing a floor, the lift landing calls the same cab directory
  // instead of silently choosing a destination.
  sim.load(1);
  sim.mode = 'playing';
  sim.x = sim.arrivalLift.tileX;
  sim.z = sim.arrivalLift.tileZ;
  sim.step({ interact: true });
  assert.ok(sim.drain().some(e => e.type === 'lift-panel' && e.source === 'arrival'));
  assert.equal(sim.liftRide, null);
  assert.equal(sim.travelTo('boiler', { source: 'arrival' }), true);
  assert.equal(sim.liftRide.to, 'boiler');
  assert.equal(sim.liftRide.stops[0], 'F4');
  assert.equal(sim.liftRide.stops.at(-1), 'B2');
  assert.equal(sim.liftRide.source, 'arrival');
  advance(sim, 1.6);
  assert.equal(sim.floorId(), 'boiler', 'the cab changes floors while the doors are shut');
  assert.equal(sim.liftRide.swapped, true);
  advance(sim, 2.5);
  assert.equal(sim.departing, false);
  assert.equal(sim.map.at(sim.x, sim.z)?.col, sim.arrivalLift.col, 'the doors open onto the previous floor landing');
  assert.equal(sim.map.at(sim.x, sim.z)?.row, sim.arrivalLift.row);
  assert.deepEqual(sim.progress.work[0], ['A']);

  // Ride directly to Red Archive and Annex Transfer Corridor as well.
  assert.equal(sim.travelTo('crimson-archive', { immediate: true }), true);
  assert.equal(sim.floorId(), 'crimson-archive');
  sim.completed.add('A');
  sim.progress.crimsonWork = ['A'];
  const savedCrimson = sim.saveData();
  const restoredCrimson = new Simulation3D({ progress: savedCrimson });
  assert.equal(restoredCrimson.floorId(), 'crimson-archive');
  assert.deepEqual([...restoredCrimson.completed], ['A']);

  assert.equal(sim.travelTo('backrooms', { immediate: true }), true);
  assert.equal(sim.floorId(), 'backrooms');
  assert.ok(sim.chase);

  // Progress summary reports live counts for the lift directory panel.
  const b2Summary = floorProgressSummary(floorById('boiler'), sim.progress, LEVELS);
  const f3mSummary = floorProgressSummary(floorById('crimson-archive'), sim.progress, LEVELS);
  assert.equal(b2Summary.done, 1);
  assert.equal(b2Summary.cluesFound, 1);
  assert.equal(f3mSummary.done, 1);
  assert.equal(f3mSummary.total, 3);
});

test('early rooftop lift visits cannot complete an unfinished building or create a false finished save', () => {
  const sim = new Simulation3D();
  sim.reset();
  sim.travelTo('roof', { immediate: true });
  sim.completed = new Set(sim.map.stations.map(tile => tile.key));
  sim.x = sim.map.exit.x;
  sim.z = sim.map.exit.z;
  sim.drain();
  assert.equal(sim.getInteraction()?.type, 'door');
  sim.interact();
  assert.equal(sim.departing, false);
  assert.equal(sim.progress.finished, false);
  assert.ok(sim.drain().some(event => event.id === 'buildingLocked'));
  LEVELS.forEach((level, index) => { sim.progress.work[index] = decodeLevel(level).stations.map(tile => tile.key); });
  sim.interact();
  assert.equal(sim.departing, true);
  advance(sim, 1.4);
  walkDuct(sim);
  assert.equal(sim.mode, 'won');
  assert.equal(new Simulation3D({ progress: sim.saveData() }).mode, 'won');
});

test('after finishing the rooftop ending, reenterBuilding returns to the lift network', () => {
  const sim = new Simulation3D();
  sim.reset();
  sim.mode = 'won';
  sim.progress.finished = true;
  assert.equal(sim.reenterBuilding('roof'), true);
  assert.equal(sim.mode, 'playing');
  assert.equal(sim.floorId(), 'roof');
  assert.equal(sim.entryPoint, 'exit', 'the player walks back in through the exit door, not a teleport to the lift');
  assert.equal(sim.travelTo('office', { immediate: true }), true);
  assert.equal(sim.floorId(), 'office');
});
