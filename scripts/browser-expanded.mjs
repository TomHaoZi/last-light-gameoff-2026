import {clickVisible} from './browser-click.mjs';
import {playDuct} from './play-duct.mjs';
import { CHASE_START, CHASE_DOOR, CHASE_LAMP, CHASE_OBSTACLES } from '../dist/backrooms.js';
import { FOLDS } from '../dist/3d/transfer-fold.js';
import {playAnnex} from './play-annex.mjs';
import {playOfficeGaze} from './play-office-gaze.mjs';
import {installMixTap,saveMix} from './record-browser-mix.mjs';
import {freshSave} from '../dist/save.js';
import {join,resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
// Expanded-world normal-input navigation. Browser mutations are ONLY mouse/key
// input, navigation/reload and screenshots. Physics planning runs outside Chrome.
import {spawn} from 'node:child_process';import {mkdir,readFile,writeFile,readdir,access,mkdtemp,rm} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {buildSector} from '../dist/world.js';import {stepPlayer,updateMovingPlatforms} from '../dist/core.js';import {doorColliders} from '../dist/doors.js';import {CollisionIndex} from '../dist/spatial.js';
import {createGhost,updateGhost} from '../dist/enemies.js';
import {exploreGeometry} from './audit-space.mjs';
import {ExpandedEvidence,verifySavedEnding} from './expanded-evidence.mjs';
import {playExpandedRelay} from './play-expanded-relay.mjs';
const complete=process.env.ENDING==='complete',limit=Number(process.env.MAX_SECTORS||18),out=process.env.EVIDENCE_DIR||`docs/evidence/expanded/${complete?'complete':'normal'}-${limit}`;
const replayAnnex=process.env.CHECK_ANNEX_REPLAY==='1',checkAnnex=replayAnnex||process.env.CHECK_ANNEX==='1';
const checkOfficeGaze=process.env.CHECK_OFFICE_GAZE==='1';
const checkRelays=process.env.CHECK_RELAYS==='1';
const checkRecovery=process.env.CHECK_RELAY_RECOVERY==='1';
const sceneStills=process.env.SCENE_STILLS==='1';
const fullStory=process.env.ALL_STORY==='1';
const storyFrameTimes={clock:[.68,.36,1.62],'ending-normal':[.9,2.25,2.3,3,2.95],'ending-complete':[.9,2.25,1.45,2.3,3,1.68]};
if(!Number.isInteger(limit)||limit<1||limit>18)throw Error('MAX_SECTORS must be between 1 and 18');
await mkdir(out,{recursive:true});
const servedRoot=resolve(process.env.SERVE_DIR||'dist'),pagePath=process.env.PLAYTEST_URL_PATH||'/';
const assetDir=resolve(servedRoot,'.'+(pagePath.endsWith('/')?pagePath:dirname(pagePath)));
const hashes={};for(const name of (await readdir(assetDir,{withFileTypes:true})).filter(entry=>entry.isFile()).map(entry=>entry.name))hashes[name]=createHash('sha256').update(await readFile(join(assetDir,name))).digest('hex');
// Plan against the served build, not the old local audit. Prepare before Chrome
// starts so planner CPU time never advances ghosts while input is suspended.
const graphs=new Map(),expectedRooms=[];
for(let index=0;index<(checkAnnex||checkOfficeGaze?0:process.env.CHROME_PROFILE?18:limit);index++){
 const floor=Math.floor(index/6),sector=index%6,world=buildSector(floor,sector);
 expectedRooms.push(world.id);
 const worked=buildSector(floor,sector,[world.id]);
 const before=exploreGeometry(world.platforms,world.walls,world.width);
 const after=exploreGeometry(worked.platforms.filter(platform=>!platform.motion),worked.walls,worked.width);
 graphs.set(world.id,{...before,id:world.id,afterWork:after});
}
const port=Number(process.env.PORT||8793),debug=Number(process.env.DEBUG_PORT||9233),sleep=ms=>new Promise(r=>setTimeout(r,ms));
const server=process.env.QA_PREVIEW==='1'?null:spawn('python3',['-m','http.server',String(port),'--bind','127.0.0.1','-d',servedRoot],{stdio:'ignore'});
const profile=process.env.CHROME_PROFILE||await mkdtemp(join(tmpdir(),'last-light-expanded-'));
const continuation=!!process.env.CHROME_PROFILE&&await access(profile).then(()=>true,error=>{if(error.code!=='ENOENT')throw error;return false;});
const chrome=spawn(process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',['--headless=new','--disable-component-update','--disable-background-networking','--disable-sync','--no-first-run','--disable-gpu','--mute-audio','--autoplay-policy=no-user-gesture-required',`--remote-debugging-port=${debug}`,`--user-data-dir=${profile}`,'--window-size=1280,1100','about:blank'],{stdio:'ignore'});
let ws,id=0,error,passed=false;const wait=new Map(),keys=new Set(),actions=[],log=[],errors=[],shots=new Set(),routeEvidence=new ExpandedEvidence(),completedRelays=new Set();
const send=(method,params={})=>new Promise((resolve,reject)=>{const n=++id,timer=setTimeout(()=>{wait.delete(n);reject(Error(`CDP timeout ${method}`));},method==='Page.navigate'?60000:10000);wait.set(n,{resolve,reject,timer});ws.send(JSON.stringify({id:n,method,params}));});
const evaluate=async expression=>{const r=await send('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
const key=async(code,on)=>{if(keys.has(code)===on)return;if(on)keys.add(code);else keys.delete(code);actions.push({ms:Date.now(),code,on});await send('Input.dispatchKeyEvent',{type:on?'keyDown':'keyUp',code,key:code==='Space'?' ':code});};
const tap=async code=>{await key(code,true);await sleep(13);await key(code,false);};
const stop=async()=>{for(const k of [...keys])await key(k,false);};
const snapshot=async()=>{const state=await evaluate('window.lastLight.snapshot()');routeEvidence.observe(state);return state;};
const readSave=()=>evaluate("JSON.parse(localStorage.getItem('last-light-v3'))");
const click=(selector='#start')=>clickVisible(evaluate,send,selector);
const screenshot=async name=>{
 if(shots.has(name))return;
 shots.add(name);
 const image=checkOfficeGaze
  ?(await evaluate("document.getElementById('game').toDataURL('image/png')")).split(',')[1]
  :(await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true})).data;
 await writeFile(out+'/'+name+'.png',Buffer.from(image,'base64'));
};
const adjacency=new WeakMap(),distanceCache=new WeakMap();
function adjacencyFor(edges){if(!adjacency.has(edges)){const m=new Map();for(const e of edges){if(!m.has(e.from))m.set(e.from,[]);m.get(e.from).push(e);}adjacency.set(edges,m);}return adjacency.get(edges);}
function distances(edges,goal){let cache=distanceCache.get(edges);if(!cache){cache=new Map();distanceCache.set(edges,cache);}if(cache.has(goal))return cache.get(goal);const reverse=new Map();for(const e of edges){if(!reverse.has(e.to))reverse.set(e.to,new Set());reverse.get(e.to).add(e.from);}const dist=new Map([[goal,0]]),q=[goal];for(let i=0;i<q.length;i++)for(const from of reverse.get(q[i])||[])if(!dist.has(from)){dist.set(from,dist.get(q[i])+1);q.push(from);}cache.set(goal,dist);return dist;}
function shortest(edges,start,goal){if(start===goal)return [];const queue=[start],prior=new Map([[start,null]]),incoming=new Map();for(let i=0;i<queue.length;i++){for(const e of adjacencyFor(edges).get(queue[i])||[])if(!prior.has(e.to)){prior.set(e.to,e.from);incoming.set(e.to,e);queue.push(e.to);if(e.to===goal){const path=[];let x=goal;while(prior.get(x)!=null){path.unshift(incoming.get(x));x=prior.get(x);}return path;}}}return null;}
function predicts(s,data,target,dir,jump,desiredNight,walk=false){
 const p={...s.player},night=s.phase==='night';const platforms=data.platforms.map(q=>({...q,motion:q.motion?{...q.motion}:undefined}));const index=new CollisionIndex(platforms);let airborne=false;
 const solids=[...data.walls,...doorColliders(s.doors)];
 p.eyesDown=s.floor===1&&walk;
 const ghosts=data.ghosts.map((config,i)=>{const actual=s.ghosts.find(g=>g.id===config.id),g=createGhost(config,i);if(actual)Object.assign(g,actual,{xNow:actual.x,yNow:actual.y,prevX:actual.x,prevY:actual.y});return g;});
 for(let t=0;t<300;t++){
  updateMovingPlatforms(platforms,s.time+t/120,1/120);if(t===0)for(const q of platforms)q.dx=q.dy=0;
  stepPlayer(p,{left:dir<0,right:dir>0,jump:jump&&t===0,walk},index.query(p.x-40,p.y-20,p.x+60,p.y+65),t>10?desiredNight:night,1/120,{width:data.width,solids});
  const predictionWorld={player:p,night:t>10?desiredNight:night,events:s.events,checkpoints:data.checkpoints,walls:data.walls,gazeBlockers:solids,platforms,collisionIndex:index,difficulty:s.difficulty,time:s.time+t/120};
  if(ghosts.some(g=>updateGhost(g,predictionWorld,1/120,walk?.1:.7)))return false;
  if(!p.grounded)airborne=true;if(p.grounded&&p.supportId!==s.player.supportId)return p.supportId===target;if(jump&&airborne&&p.grounded||p.y>1740)return false;
 }
 return false;
}
try{
 let tabs;for(let i=0;i<50;i++){try{tabs=await(await fetch(`http://127.0.0.1:${debug}/json`)).json();if(tabs.some(t=>t.type==='page'))break;}catch{}await sleep(100);}
 ws=new WebSocket(tabs.find(t=>t.type==='page').webSocketDebuggerUrl);await new Promise((r,j)=>{ws.onopen=r;ws.onerror=j;});ws.onmessage=e=>{const m=JSON.parse(e.data),w=wait.get(m.id);if(w){clearTimeout(w.timer);wait.delete(m.id);m.error?w.reject(Error(JSON.stringify(m.error))):w.resolve(m.result);}else if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails);};
 await send('Runtime.enable');await send('Page.enable');
 await send('Emulation.setFocusEmulationEnabled',{enabled:true});
 await send('Page.addScriptToEvaluateOnNewDocument',{source:`(() => {
  window.qaFocus=[];
  function record(event) {
   const events=window.qaFocus;
   events.push({type:event.type,at:performance.now(),hidden:document.hidden,focused:document.hasFocus()});
   if(events.length>40)events.shift();
  }
  window.addEventListener('focus',record);
  window.addEventListener('blur',record);
  document.addEventListener('visibilitychange',record);
 })()`});
 if(process.env.RECORD_MIX)await installMixTap(send);
 for(let n=0;n<40;n++){try{if((await fetch(`http://127.0.0.1:${port}/`)).ok)break;}catch{}await sleep(100);}
 await send('Page.navigate',{url:`http://127.0.0.1:${port}${pagePath}`});
 // Let Chrome finish one cold navigation, including when serving from an external disk.
 let ready=false;
 for(let n=0;n<400;n++){
  ready=await evaluate("document.readyState==='complete'&&typeof window.lastLight?.snapshot==='function'&&!!document.getElementById('start')");
  if(ready)break;
  await sleep(150);
 }
 if(!ready){log.push({event:'startup-diagnostic',page:await evaluate("({url:location.href,ready:document.readyState,title:document.title,body:document.body?.textContent?.slice(0,180)})")});throw Error('Game module readiness timed out');}if(checkAnnex||checkOfficeGaze){
  const fixture=freshSave();
  if(checkOfficeGaze){
   Object.assign(fixture,{floor:1,sector:0,lang:'en'});
   fixture.settings.reducedEffects=process.env.REDUCED_OFFICE==='1';
  }
  else if(replayAnnex)Object.assign(fixture,{floor:2,sector:5,finished:true,ending:'complete',mechanisms:['1/archive'],evidence:['night-letter']});
  else Object.assign(fixture,{floor:1,sector:2,mechanisms:['1/archive'],events:['backrooms-entered']});
  const module = new URL('save.js',`http://127.0.0.1:${port}${pagePath}`).href;
  const result = await send('Runtime.evaluate',{awaitPromise:true,returnByValue:true,expression:`import(${JSON.stringify(module)}).then(async ({openSave,commitSave}) =>
    commitSave(localStorage,${JSON.stringify(fixture)},await openSave(localStorage)))`});
  if(result.exceptionDetails||result.result.value!==null)throw Error('Private chapter fixture could not be committed');
  await send('Page.reload');await sleep(300);
  if(checkAnnex&&!replayAnnex&&!(await snapshot()).backrooms)throw Error('Entry lamp save did not load');
 }
 if(process.env.QA_LANG==='zh'&&await evaluate("document.documentElement.lang!=='zh'")){
   await click('#language');await sleep(150);
   if(!(await evaluate("document.documentElement.lang==='zh'")))throw Error('Language did not switch');
 }
 await sleep(550);await click();
 for(let i=0;i<40&&(await snapshot()).mode==='menu';i++)await sleep(75);
 if(replayAnnex){
  const selector='#visit-entries [data-chapter-id=annex]';
  if(!(await evaluate("document.querySelector('#visit-entries [data-chapter-id=annex]')?.textContent.includes('Backrooms')")))throw Error('Missing chapter replay button for an old ending');
  await click(selector);await sleep(100);
 }
 let room='',data,graph,action=null,lastDeath=0,lastScene='',lastAdvance=0,lastProgress=Date.now(),lastSupport='',stuck=0,goalWatch=null,navigation=null;
 const deadline=Date.now()+Number(process.env.PLAYTEST_MS||900000);
 let focusResumes=0;
 if(checkOfficeGaze){
  const receipt=await playOfficeGaze({snapshot,key,tap,stop,sleep,screenshot,evaluate});
  if(process.env.RECORD_MIX)console.log(JSON.stringify({liveMix:await saveMix(send,process.env.RECORD_MIX,5)}));
  log.push({event:'office-gaze-complete',receipt});passed=true;
 }
 while(!checkOfficeGaze&&Date.now()<deadline){
  const s=await snapshot();
  if(s.duct){
   await stop();
   const receipt=await playDuct({snapshot,input:key,classic:true,readSave});
   log.push({event:'last-duct',receipt});console.log('The Last Duct cleared in '+receipt.duration.toFixed(2)+' s');
   lastProgress=Date.now();action=null;continue;
  }
  if(s.backrooms){
   if(checkAnnex)await screenshot('start');
   const capture=checkAnnex?async state=>{
    const firstBridge=CHASE_OBSTACLES.find(obstacle=>obstacle.phase);
    const rack=CHASE_OBSTACLES.find(obstacle=>obstacle.kind==='rack');
    const frames=[['pursuit',370],['bridge-in-air',firstBridge.x+8],['night',firstBridge.x+66],['lamp',CHASE_LAMP+10],
      ['exit',CHASE_DOOR-200],['door-moving',CHASE_DOOR-38],['door-open',CHASE_DOOR-10]];
    if(process.env.FOLD_STILLS)for(const {index,centre} of FOLDS)frames.push([`turn-${index+1}`,CHASE_START+centre*(CHASE_DOOR-CHASE_START)]);
    if(state.backrooms?.ghostX>=rack.x+10 && state.backrooms.ghostX<=rack.x+rack.w)frames.push(['vault',-1]);
    if(state.death?.kind==='ghost'&&state.death.time>.25)frames.push(['captured',-1]);
    if(state.player.lifeState==='respawning')frames.push(['revived',-1]);
    for(const [name,x] of frames){
     if(!shots.has(name)&&state.player.x>x){
      shots.add(name);
      const uri=await evaluate("document.getElementById('game').toDataURL('image/png')");
      await writeFile(out+'/'+name+'.png',Buffer.from(uri.split(',')[1],'base64'));
     }
    }
   }:null;
   const receipt=await playAnnex({snapshot,key,tap,stop,sleep},{capture,failFirst:checkAnnex});
   log.push({event:'backrooms-complete',receipt});console.log('Backrooms clear',receipt.seconds.toFixed(2),'s');
   if(checkAnnex){
    if(receipt.jumps.length!==CHASE_OBSTACLES.length||receipt.switches.length!==CHASE_OBSTACLES.filter(obstacle=>obstacle.phase).length||!receipt.checkpoint||!receipt.failedAndRetried||errors.length)throw Error('Chase input/console check failed');
    const after=await snapshot();if(after.sector!==3||after.floor!==1)throw Error('Chase exit did not lead to pantry');
    if(replayAnnex&&(after.ending!=='complete'||!after.evidence.includes('night-letter')))throw Error('Chapter replay lost prior ending or evidence');
    if(process.env.RECORD_MIX)console.log(JSON.stringify({liveMix:await saveMix(send,process.env.RECORD_MIX,40)}));
    passed=true;break;
   }
   room='';data=null;action=null;lastSupport='';navigation=null;goalWatch=null;lastProgress=Date.now();continue;
  }
  if(s.mode==='won'){
   log.push({event:'ending',snapshot:s});await screenshot('ending');
   if(!continuation)routeEvidence.verifyEnding(s,complete?'complete':'normal',expectedRooms,checkRelays);
   else if(complete&&s.ending!=='complete')throw Error('Full evidence run did not reach complete ending');
   if(process.env.RECORD_MIX)console.log(JSON.stringify({liveMix:await saveMix(send,process.env.RECORD_MIX)}));
   passed=true;console.log(`${s.ending} ending reached`);break;
  }
  if(limit<18&&routeEvidence.rooms.filter(item=>item.cleared).length>=limit){
   passed=true;log.push({event:'bounded-section-goal',completed:limit,snapshot:s});break;
  }
  if(s.mode==='between'){await stop();log.push({event:'chapter-complete',snapshot:s});await click();await sleep(300);room='';continue;}
  if(s.mode==='paused'){
   await stop();
   log.push({event:'focus-resume',at:s.time,room:s.room,focus:await evaluate('window.qaFocus')});
   if(++focusResumes>3)throw Error('Headless browser repeatedly lost focus');
   await click();
   await sleep(300);
   action=null;
   lastProgress=Date.now();
   continue;
  }
  if(s.mode!=='playing')throw Error(`Unexpected mode ${s.mode}`);
  if(s.worldRevision!==2)throw Error('Expected expanded world, not retained-map save');
  const current=`${s.floor}/${s.sector}`;
  if(current!==room){room=current;data=buildSector(s.floor,s.sector,s.mechanisms);graph=graphs.get(data.id);action=null;lastSupport='';lastProgress=Date.now();console.log('Section',room,graph.id);log.push({event:'section',snapshot:s});}
  if(s.deaths>lastDeath){lastDeath=s.deaths;log.push({event:'death',snapshot:s});console.log(`Death ${lastDeath}/3`,s.player.x,s.player.y);if(lastDeath>=3)throw Error('Stopped after three deaths');await stop();action=null;goalWatch=null;await sleep(1750);continue;}
  if(s.scene){
   await stop();action=null;
   const sceneKey=`${s.scene.id}/${s.scene.beat}`;
   const shotName=`scene-${s.floor}-${s.sector}-${s.scene.id}-${s.scene.beat}`;
   if(sceneKey!==lastScene){lastScene=sceneKey;log.push({event:'scene',snapshot:s});await screenshot(shotName);}
   const stillAt=sceneStills?(storyFrameTimes[s.scene.id]?.[s.scene.beat]??(fullStory?1.71:undefined)):undefined;
   if(stillAt!==undefined&&s.scene.time>=stillAt)await screenshot(shotName+'-action');
   if(!fullStory&&!stillAt&&s.scene.time>1.1&&Date.now()-lastAdvance>500){await tap('KeyE');lastAdvance=Date.now();}
   lastProgress=Date.now();await sleep(60);continue;
  }
  if(!['alive','hurt'].includes(s.player.lifeState)){await stop();action=null;await sleep(30);lastProgress=Date.now();continue;}
  if(checkRelays&&!completedRelays.has(data.id)){
   if(!data.relay)throw Error(`Missing relay layout in ${data.id}`);
   const result=await playExpandedRelay(data,{snapshot,key,tap,stop,sleep,readSave},checkRecovery);
   routeEvidence.recordRelay(result);completedRelays.add(data.id);
   await screenshot(`relay-${s.floor}-${s.sector}`);
   console.log(`Passed relay ${data.id}: ${result.jumps.length} ordered landings, ${result.jumps.filter(jump=>jump.shiftedInAir).length} airborne shifts and persisted lamp`);
   lastProgress=Date.now();continue;
  }
  const p=s.player;if(p.supportId!==lastSupport){lastProgress=Date.now();lastSupport=p.supportId;stuck=0;}
  if(Date.now()-lastProgress>11000)throw Error(`No route progress for 11 seconds at ${room} / ${p.supportId}`);
  if(s.station.done&&!data.done){data=buildSector(s.floor,s.sector,s.mechanisms);graph={...graph,...graph.afterWork};}
  if(s.camera.y>650)await screenshot(`vertical-${s.floor}-${s.sector}`);
  const travel=action?.dir||(keys.has('ArrowRight')?1:keys.has('ArrowLeft')?-1:p.dir);
  const closeGhost=p.grounded&&s.ghosts.find(g=>g.spawned&&(g.phase==null||g.phase===s.phase)&&(g.x-(p.x+7))*travel>0&&Math.abs(g.x-p.x-7)<42&&Math.abs(g.y-p.y-14)<48);
  if(closeGhost&&(!action||!action.emergency)){await key('Space',false);await key('KeyC',false);await key('ArrowLeft',travel<0);await key('ArrowRight',travel>0);await key('Space',true);action={from:p.supportId,to:null,dir:travel,emergency:true,started:Date.now(),night:s.phase==='night',shiftAt:0};log.push({event:'ghost-evasion',room,x:p.x,ghost:closeGhost.id});await sleep(25);continue;}
  if(action){
   if(action.emergency&&p.grounded&&Date.now()-action.started>430){await stop();action=null;continue;}
   if(action.shiftAt&&Date.now()>=action.shiftAt){if((s.phase==='night')!==action.night)await tap('ShiftLeft');action.shiftAt=0;}
   if(keys.has('Space')&&(p.vy>-65||Date.now()-action.started>460))await key('Space',false);
   if(p.grounded&&p.supportId!==action.from){log.push({event:'landing',room,to:p.supportId,expected:action.to,x:p.x,y:p.y});await stop();action=null;continue;}
   if(Date.now()-action.started>2700){await stop();action=null;stuck++;if(stuck>2)throw Error('Three failed controller launches at one support');continue;}
   await sleep(25);continue;
  }
  const evidence=complete?data.evidence.find(e=>!s.evidence.includes(e.id)):null;
  const light=complete&&s.floor===2&&s.sector===5&&s.station.done&&!s.events.includes('emergency-light');
  const goal=evidence||(!s.station.done?s.station:light?{x:data.exit.x-100+7,y:data.exit.y+14,light:true}:{x:data.exit.x+7,y:data.exit.y+14,exit:true});
  const goalPlatform=data.platforms.find(q=>q.phase==null&&q.x<=goal.x&&q.x+q.w>=goal.x&&Math.abs(q.y-goal.y-14)<1);
  if(!goalPlatform)throw Error(`No goal support for ${JSON.stringify(goal)}`);
  const door=s.doors.find(d=>d.phase==='closed'&&!d.locked&&Math.abs(d.x-p.x)<35&&Math.abs(d.y-p.y)<65);
  if(door){await stop();await tap('KeyE');await sleep(460);continue;}
  if(p.grounded&&p.supportId===goalPlatform.id){
   await key('KeyC',false);
   if(Math.abs(p.x+7-goal.x)<(goal.exit?15:23)){await stop();await tap('KeyE');await sleep(goal.exit?180:60);continue;}
   const dir=p.x+7<goal.x?1:-1;await key('ArrowLeft',dir<0);await key('ArrowRight',dir>0);await sleep(25);continue;
  }
  // A sector transition places the janitor before the next physics tick
  // identifies the support. Wait for that tick before planning the route.
  if(!p.grounded||p.supportId==null){await sleep(25);continue;}
  const unsafe=new Set();for(const g of s.ghosts)if(g.spawned&&(g.phase==null||g.phase===s.phase))for(const q of [...data.platforms,...data.walls])if(q.id!==goalPlatform.id&&Math.abs(q.y-14-g.y)<45&&q.x<g.x+60&&q.x+q.w>g.x-60)unsafe.add(q.id);
  const mask=[...unsafe].sort().join('|');if(!navigation||navigation.base!==graph.edges||navigation.mask!==mask)navigation={base:graph.edges,mask,edges:graph.edges.filter(e=>!unsafe.has(e.to))};
  let navEdges=navigation.edges,support=p.supportId,path=shortest(navEdges,support,goalPlatform.id);if(!path){navEdges=graph.edges;path=shortest(navEdges,support,goalPlatform.id);}

  if(!path?.length){
   // A newly powered lift can intercept a descent. Walk off onto a recorded
   // static landing; never reposition the browser's player or mutate its state.
   if(data.platforms.find(q=>q.id===support)?.motion){await key('ArrowRight',true);await sleep(100);continue;}
   throw Error(`No graph route from ${support} to ${goalPlatform.id}`);
  }
  const goalKey=`${room}/${evidence?.id||(!s.station.done?'work':light?'light':'exit')}`,goalDistance=distances(navEdges,goalPlatform.id).get(support);
  if(!goalWatch||goalWatch.key!==goalKey)goalWatch={key:goalKey,best:Infinity,since:Date.now()};if(goalDistance<goalWatch.best){goalWatch.best=goalDistance;goalWatch.since=Date.now();}if(Date.now()-goalWatch.since>30000)throw Error(`Goal distance has not improved for 30 seconds: ${goalKey}`);
  const edge=path[0],target=data.platforms.find(q=>q.id===edge.to)||data.walls.find(q=>q.id===edge.to);if(!target)throw Error('Unknown graph target');
  const source=data.platforms.find(q=>q.id===support)||data.walls.find(q=>q.id===support);
  const want=edge.change?!edge.night:edge.night;
  if(source.phase==null&&(s.phase==='night')!==edge.night){await stop();await tap('ShiftLeft');await sleep(270);continue;}
  const distance=distances(navEdges,goalPlatform.id),remaining=distance.get(support);
  const candidates=(adjacencyFor(navEdges).get(support)||[]).filter(e=>distance.get(e.to)===remaining-1).sort((a,b)=>Math.abs(a.x-p.x)-Math.abs(b.x-p.x)).slice(0,16).map(edge=>({edge}));
  let chosen=null;for(const c of candidates){const e=c.edge;if(e.night!==(s.phase==='night'))continue;if(predicts(s,data,e.to,e.dir,e.jump,e.change?!e.night:e.night,e.walk)){chosen=e;break;}}
  if(chosen){const e=chosen;await key('KeyC',!!e.walk);await key('ArrowLeft',e.dir<0);await key('ArrowRight',e.dir>0);if(e.jump)await key('Space',true);action={from:support,to:e.to,dir:e.dir,started:Date.now(),night:e.change?!e.night:e.night,shiftAt:e.change?Date.now()+95:0};await sleep(25);continue;}
  await key('KeyC',!!edge.walk);
  let jump=[edge.jump,!edge.jump].find(j=>predicts(s,data,edge.to,edge.dir,j,want,edge.walk));
  if(jump!==undefined){await key('ArrowLeft',edge.dir<0);await key('ArrowRight',edge.dir>0);if(jump)await key('Space',true);action={from:support,to:edge.to,dir:edge.dir,started:Date.now(),night:want,shiftAt:(s.phase==='night')!==want?Date.now()+95:0};}
  else{
   const delta=edge.x-p.x;if(Math.abs(delta)<2&&Math.abs(p.vx)<25){const alternative=navEdges.find(e=>e.from===support&&e.to===edge.to&&predicts(s,data,e.to,e.dir,e.jump,e.change?!e.night:e.night,e.walk));if(alternative){await key('KeyC',!!alternative.walk);await key('ArrowLeft',alternative.dir<0);await key('ArrowRight',alternative.dir>0);if(alternative.jump)await key('Space',true);action={from:support,to:alternative.to,dir:alternative.dir,started:Date.now(),night:alternative.change?!alternative.night:alternative.night,shiftAt:alternative.change?Date.now()+95:0};}else{await key('ArrowLeft',edge.dir<0);await key('ArrowRight',edge.dir>0);}}
   else{await key('ArrowLeft',delta<0);await key('ArrowRight',delta>0);}
  }
  await sleep(25);
 }
 if(!passed)throw Error('Bounded timeout before requested ending/section goal');if(errors.length)throw Error('Runtime exceptions recorded');
}catch(e){error=String(e);passed=false;console.error(error);if(ws?.readyState===1){try{log.push({event:'stopped',snapshot:await evaluate('window.lastLight.snapshot()')});await screenshot('stopped');}catch{}}}
finally{
 if(ws?.readyState===1){
  try{
   let stored=await readSave();
   if(passed&&checkAnnex){
    // The sector changes immediately. The compatibility mirror updates only
    // after the IndexedDB transaction completes. Never write from the observer.
    const escaped=s=>s?.sector===3&&s.floor===1&&s.events.includes('backrooms-escaped');
    for(let i=0;i<50&&!escaped(stored);i++){await sleep(50);stored=await readSave();}
    if(!escaped(stored))throw Error('Chase exit was not committed to localStorage');
    await send('Page.reload',{ignoreCache:true});
    let loaded;
    for(let i=0;i<80;i++){
     await sleep(100);
     loaded=await evaluate("performance.getEntriesByType('navigation')[0]?.type==='reload' && window.lastLight?.snapshot()");
     if(loaded?.floor===1&&loaded.sector===3&&!loaded.backrooms)break;
    }
    if(loaded?.floor!==1||loaded.sector!==3||loaded.backrooms)throw Error('Reload lost the pantry checkpoint');
    log.push({event:'pantry-reloaded',floor:loaded.floor,sector:loaded.sector});
   }
   log.push({event:'stored-save-readback',data:stored});
   if(passed&&!checkAnnex&&!checkOfficeGaze&&limit===18){
    const expected=complete?'complete':'normal';
    const win=log.find(e=>e.event==='ending')?.snapshot;
    verifySavedEnding(stored,win,expected,continuation?[]:expectedRooms);
    await send('Page.reload',{ignoreCache:true});
    // Wait for the new document and the asynchronous save read, just as on
    // first launch. Inspect the first restored mode, even when it is wrong.
    const reloadStarted=Date.now();
    let reopened;
    while(Date.now()-reloadStarted<60000){
     await sleep(100);
     const state=await evaluate("performance.getEntriesByType('navigation')[0]?.type==='reload' && window.lastLight?.snapshot()");
     if(state?.mode){reopened=state;break;}
    }
    log.push({event:'reload-ready',elapsedMs:Date.now()-reloadStarted,mode:reopened?.mode,ending:reopened?.ending,warnings:reopened?.warnings});
    if(!reopened){
     const page=await evaluate("({ready:document.readyState,navigation:performance.getEntriesByType('navigation')[0]?.type,resources:performance.getEntriesByType('resource').length})");
     throw Error('No Classic snapshot after reload: '+JSON.stringify(page));
    }
    verifySavedEnding(stored,reopened,expected,continuation?[]:expectedRooms);
    log.push({event:'ending-reloaded',ending:reopened.ending,evidence:reopened.evidence});
    if(errors.length)throw Error('Runtime exceptions on ending reload');
   }
  }catch(e){passed=false;error??=String(e);console.error(e);log.push({event:'save-check-failed',detail:String(e)});}
  try{
   await send('Browser.close');
   for(let n=0;n<100&&chrome.exitCode==null&&chrome.signalCode==null;n++)await sleep(100);
   log.push({event:'browser-exit',exitCode:chrome.exitCode,signal:chrome.signalCode});
  }catch(e){log.push({event:'browser-close',detail:String(e)});}
 }else if(passed){passed=false;error='Browser disconnected before save readback';}
 await writeFile(`${out}/attempt.json`,JSON.stringify({kind:checkOfficeGaze?'office gaze real keyboard test':replayAnnex?'old ending chapter selection and chase keyboard test':checkAnnex?'saved entrance chase keyboard test':limit<18?'bounded partial expanded-section keyboard test':'whole expanded-game keyboard test',limit,complete,checkRelays,checkRecovery,profile,port,continuation,passed,error,hashes,errors,rooms:routeEvidence.rooms,log,actions},null,2));ws?.close();if(chrome.exitCode==null&&chrome.signalCode==null)chrome.kill();server?.kill();if(!process.env.CHROME_PROFILE)await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});if(!passed)process.exitCode=1;}
