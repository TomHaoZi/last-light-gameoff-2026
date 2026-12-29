import test from 'node:test';
import assert from 'node:assert/strict';
import {lastMinute,reelCues,REEL} from '../dist/3d/last-minute.js';
import {impression} from '../dist/3d/carbon-copy.js';

test('the six filing holes represent the same real records in either edition; a still is never a seventh',()=>{
  const three=['0/1','0/2','1/1','1/2','2/1','2/2'];
  const classic=['fire-order','gary-lamp','public-list','handover','evacuation','emergency-circuit'];
  for(let mask=0;mask<64;mask++){
    const select=a=>a.filter((_,i)=>mask&(1<<i));
    const snap={evidence:select(three), powered:true, complete:false};
    const base=impression(snap);
    assert.deepEqual(base.marks,impression({...snap,evidence:select(classic)}).marks);
    for(const frame of [0,47,48,66,71,72,239]){
      const result=impression({...snap,prints:new Map([['03',{frame}]])});
      assert.deepEqual(result.marks,base.marks);
      assert.equal(result.line.includes('17:59:59'),frame>=48&&frame<72);
      assert.doesNotMatch(result.line,/ALL CLEAR/);
    }
  }
  assert.match(impression({lang:'zh',complete:true,evidence:three}).line,/18:01.*全员撤离/);
});

test('contact insert uses only the tail of the resolved exchange and preserves the live branch',()=>{
  const photo={image:{},frame:66};
  for(const [kind,end] of [['complete',29.25],['normal',22.05]]){
    for(const reduced of [false,true])for(const power of [false,true]){
      const take=t=>lastMinute(kind,t,reduced,'zh',power,3,photo);
      const board=take(end-1.37);assert.ok(board.board);assert.equal(board.board.pull,0);
      const shot=take(end-.5);assert.equal(shot.contact,photo);assert.equal(shot.shot,'contact');
      assert.equal(shot.board,null);assert.equal(shot.caption,'');assert.equal(shot.street,false);
      assert.equal(shot.powered,kind==='complete'||power);
      assert.equal(shot.evidenceCount,kind==='complete'?6:3);
      if(reduced)assert.equal(shot.travel,.5);
      assert.equal(take(end).contact,null);assert.ok(take(end).street);
      assert.ok(lastMinute(kind,end-.5).board);
    }
  }
});

test('carbon foley is crossing-triggered once per reel, never via pause or beyond the end',()=>{
  for(const [kind,at] of [['opening',5.18],['normal',5.09],['complete',16.74]]){
    assert.deepEqual(reelCues(kind,at-.01,at),['carbon']);
    assert.deepEqual(reelCues(kind,at,at),[]);
    assert.equal(reelCues(kind,0,REEL[kind]).filter(name=>name==='carbon').length,1);
  }
});
