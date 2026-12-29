import {test} from 'node:test';
import assert from 'node:assert/strict';
import {verifySavedEnding} from '../scripts/expanded-evidence.mjs';
import {CHAPTERS} from '../dist/chapters.js';
import {Simulation} from '../dist/simulation.js';
import {freshSave} from '../dist/save.js';
import {buildSector} from '../dist/world.js';

const sectors=CHAPTERS.flatMap((c,i)=>c.map((_,j)=>buildSector(i,j)));
const mechanisms=sectors.map(s=>s.id);
for(const ending of ['normal','complete']){
 test(`Classic ${ending}: recorded branch, escaped chase and evidence survive a full save readback`,()=>{
  const full=ending==='complete';
  const saved={...freshSave(),floor:2,sector:5,finished:true,ending,mechanisms,
    events:['record-corrected','backrooms-escaped',...(full?['emergency-light']:[])],
    evidence:full?sectors.flatMap(s=>s.evidence.map(e=>e.id)):[]};
  const win=new Simulation(structuredClone(saved)).snapshot();
  verifySavedEnding(saved,win,ending,mechanisms);
  for(const invalid of [null,{...saved,finished:false},{...saved,ending:full?'normal':'complete'},
    {...saved,mechanisms:mechanisms.slice(1)}, {...saved,events:saved.events.filter(e=>e!=='backrooms-escaped')},
    {...saved,evidence:['wrong',...saved.evidence.slice(1)]}]){
   assert.throws(()=>verifySavedEnding(invalid,win,ending,mechanisms));
  }
  assert.throws(()=>verifySavedEnding(saved,{...win,mode:'menu'},ending,mechanisms));
  assert.throws(()=>verifySavedEnding(saved,win,full?'normal':'complete',[]));
 });
}
