import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import { createBriefing } from '../dist/3d/time-office.js';

function fixture() {
  const updates=[];
  const state={time:0, level:{id:'boiler'}, life:'alive', night:false};
  const step=createBriefing({toggleAttribute(name,on){
    assert.equal(name,'data-brief');
    updates.push(on);
  }});
  return {updates,state,at:(time,task='Read the clock')=>step({...state,time},task)};
}

test('the objective retires on simulation time and not on a Shift or pause',()=>{
  const {at,state,updates}=fixture();
  at(0);
  for (let i=0;i<150;i++) at(3);
  state.night=true;
  at(8.99);
  assert.deepEqual(updates,[true]);
  at(9);
  state.night=false;
  at(13);
  assert.deepEqual(updates,[true,false]);
  at(14,'Leave the building');
  assert.deepEqual(updates,[true,false,true]);
});

test('death, recovery and a new floor each give the player time to read again',()=>{
  const {at,state,updates}=fixture();
  at(0);at(16);
  state.life='dying';at(17);
  state.life='alive';at(21);at(26);at(28);
  state.level={id:'office'};at(0);at(8.6);
  assert.deepEqual(updates,[true,false,true,false,true]);
});

test('pursuit never places the long introduction over an active run',()=>{
  const {at,state,updates}=fixture();
  state.chase={started:false};
  at(0);at(85);state.chase.started=true;
  for(let i=0;i<700;i++)at(86+.1*i,'Fire door');
  assert.deepEqual(updates,[true,false]);
  state.chase=null;state.liftRide={};at(165);
  assert.equal(updates.at(-1),true);
});

test('the print sheet assets are local, complete and fit a single small download budget',async()=>{
  const base=new URL('../dist/3d/',import.meta.url);
  const css=await readFile(new URL('time-office.css',base),'utf8');
  const files=new Set([...css.matchAll(/url\("(print\/[^"]+\.webp)"\)/g)].map(m=>m[1]));
  let bytes=0;
  for(const name of ['watch','title','hand','hours','fuses','chapters','thumbwheel','cinders','drybrush']){
    assert.ok(files.has('print/'+name+'.webp'),name);
  }
  for(const path of files){
    const file=await readFile(new URL(path,base));
    assert.equal(file.toString('ascii',8,12),'WEBP',path);
    bytes+=file.length;
  }
  assert.ok(bytes<1.5*1024*1024);
});
