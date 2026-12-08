import test from 'node:test';
import assert from 'node:assert/strict';
import { Simulation3D, STEP, floorActive } from '../dist/3d/simulation.js';
import { LEVELS, decodeLevel, TILE } from '../dist/3d/levels.js';
import { CRIMSON_ARCHIVE } from '../dist/3d/crimson-archive.js';
import { WALL_PORTALS } from '../dist/3d/door-topology.js';
import { sceneGateBlocks } from '../dist/3d/scene-doors.js';

const tick = (sim, seconds, input = {}) => { for (let i=0;i<seconds/STEP;i++) sim.step(input); };
const authored = [LEVELS[1], CRIMSON_ARCHIVE];

test('all 39 formerly blind wall doors now have real, enclosed, supported space behind them', () => {
  let count = 0;
  for (const level of authored) {
    const map = decodeLevel(level);
    assert.equal(map.doorways.length, WALL_PORTALS[level.id].length);
    for (const door of map.doorways) {
      count++;
      for (const offset of [-2.0,-.8,.8]) {
        const x = door.x + door.dx * offset, z = door.z + door.dz * offset;
        const tile = map.at(x,z);
        assert.ok(tile && tile.kind !== '#', `${level.id}/${door.id}: floor at ${offset}`);
      }
      const hole = map.get(door.col,door.row);
      assert.ok(hole.doorRoute);
    }
    // Not just a paper-thin cutout: the enclosing floor/ceiling/walls use the
    // same decoded cells as the player, including north-of-grid staff rooms.
    for (const tile of map.floors.filter(t=>t.doorRoute)) {
      assert.equal(map.at(tile.x,tile.z),tile);
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        assert.ok(map.get(tile.col+dx,tile.row+dz), `${level.id}: enclosed room ${tile.col}/${tile.row}`);
      }
    }
  }
  assert.equal(count,39);
});

test('every formerly fake door can be opened, walked through for two metres and walked back', () => {
  for (const level of authored) for (const anchor of WALL_PORTALS[level.id]) {
    const sim = new Simulation3D();
    sim.load(1,false,level.crimson===true);
    sim.mode='playing'; sim.ghosts=[]; sim.shield=999;
    const id=`wall-${anchor.join('-')}`;
    const door=sim.sceneDoors.find(d=>d.id===id);
    assert.ok(door,id);
    // Isolated movement fixture; the route through this door itself is real
    // normal step()/E input, not a teleport across its plane or a campaign run.
    for (const other of sim.sceneDoors) { other.open=true;other.progress=1; }
    door.open=false;door.progress=0;
    sim.x=door.x+door.dx*1.18;sim.z=door.z+door.dz*1.18;
    sim.yaw=Math.atan2(-door.dx,door.dz);
    const near=sim.map.at(sim.x,sim.z);
    sim.night=level.fixedNight||near?.phase==='night';
    assert.ok(floorActive(near,sim.night),id+' supported approach');
    tick(sim,.8,{forward:1});
    const signed=()=> (sim.x-door.x)*door.dx+(sim.z-door.z)*door.dz;
    assert.ok(signed()>.28,id+' closed door stops actual input');
    assert.equal(sim.getInteraction()?.id,id,id+' E addresses the actual door');
    sim.step({interact:true}); tick(sim,1.5);
    assert.equal(door.progress,1,id+' opens fully');
    assert.equal(sceneGateBlocks([door],door.x,door.z,.28),false);
    tick(sim,.85,{forward:1});
    assert.ok(signed() < -1.7,`${id} crossed to rear space: ${signed()}`);
    assert.equal(sim.life,'alive',id+' no unsupported void behind door');
    tick(sim,.85,{forward:-1});
    assert.ok(signed()>.25,id+' returns through the same physical opening');
  }
});

test('phase pads, legacy markers and shortcut gaps are not overwritten by the new rooms', () => {
  for (const level of [...LEVELS,CRIMSON_ARCHIVE]) {
    const map=decodeLevel(level);
    level.rows.forEach((line,row)=>[...line].forEach((kind,col)=>{
      if (!'dnSELABC12GHJN~!P'.includes(kind))return;
      assert.equal(map.get(col,row)?.kind,kind,`${level.id}/${col}/${row}`);
    }));
    const pads=level.shortcut?.pads??[];
    for(let i=1;i<pads.length;i++) assert.equal(map.get((pads[i-1][0]+pads[i][0])/2,(pads[i-1][1]+pads[i][1])/2),null);
  }
});

test('opened door states survive a lift return and reload without accepting unknown door keys', () => {
  const sim=new Simulation3D({progress:{schema:1,chapter:1,work:{}}});sim.mode='playing';
  const door=sim.sceneDoors.find(d=>d.id.startsWith('wall-'));
  door.open=true;door.progress=1;
  const id=door.id;
  sim.travelTo('boiler',{immediate:true});sim.travelTo('office',{immediate:true});
  assert.equal(sim.sceneDoors.find(d=>d.id===id).open,true);
  const save=sim.saveData();save.doors.office.nonexistent=true;
  const restored=new Simulation3D({progress:save});
  assert.equal(restored.sceneDoors.find(d=>d.id===id).open,true);
  assert.equal(restored.progress.doors.office.nonexistent,undefined);
  restored.reset();
  assert.deepEqual(restored.progress.doors,{});
});
