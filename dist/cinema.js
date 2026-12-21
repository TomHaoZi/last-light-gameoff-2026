import {SCENES} from './chapters.js';

const SOUND_BEATS={
 clock:[[[.50,'clock-step']],[[.08,'clock-trip']],[[1.35,'clock-key']]],
 'duty-signoff':[[[.12,'ending-page']],[[.31,'nib'],[.77,'nib'],[1.28,'nib']],[[.25,'aux-relay']]],
 freight:[[[.69,'hook'],[1.42,'valve']],[[.37,'latch-slide'],[1.73,'iron-hit']]],
 relief:[[[.18,'iron-hit'],[.46,'iron-hit'],[.87,'iron-hit']],[[.29,'ending-air']]],
 coolant:[[[.29,'water'],[2.51,'pump']],[[.42,'latch-slide']]],
 bridge:[[[.42,'latch-slide'],[2.49,'hook']],[[.18,'aux-relay']]],
 'main-valve':[[[.15,'valve'],[1.17,'hook'],[1.69,'hook'],[2.23,'hook']],[[.28,'ending-page']]],
 register:[[[.33,'nib'],[.79,'nib'],[1.3,'nib']],[[.08,'ending-page']]],
 'public-list':[[[.17,'ending-page']],[[.49,'latch-slide']]],
 record:[[[.11,'ending-page']],[[.23,'ink-line'],[.71,'ink-line']],[[.28,'clock-step']]],
 phone:[[[.09,'phone-scene'],[.81,'receiver']],[[.14,'line-open']],[[2.52,'receiver']]],
 'fire-door':[[[.54,'latch-slide'],[1.39,'hook']],[[.1,'doorOpen'],[.8,'clock-step'],[1.64,'clock-step'],[2.44,'clock-step']],[[.48,'ending-air']]],
 lunchbox:[[[1.25,'porcelain']],[[.29,'slide-box'],[1.62,'ending-lunch']],[[.83,'slide-box']]],
 'roof-power':[[[1.19,'aux-relay']],[[.28,'ending-air']]],
 reservoir:[[[.28,'water'],[2.36,'hook']],[[.36,'drip']]],
 plants:[[[.23,'water'],[1.31,'drip'],[2.23,'water']],[[.35,'latch-slide'],[1.7,'hook']]],
 evacuation:[[[.35,'ending-page']],[[.38,'nib'],[1.18,'nib'],[2.14,'hook']]],
 circuit:[[[1.19,'aux-relay']],[[.17,'ending-air']]],
 'last-door':[[[.17,'warningBell'],[1.87,'latch-slide']],[[.59,'hook'],[.84,'doorOpen']],[[.22,'ending-air']]],
 'ending-normal':[[[.56,'ending-latch']],[[.18,'ending-air']],[[.48,'line-open'],[1.61,'line-open']],[[.81,'aux-relay'],[2.89,'line-open']],[[.57,'clock-step']]],
 'ending-complete':[[[.56,'ending-latch']],[[.18,'ending-air']],[[.84,'ending-lunch']],[[.48,'line-open'],[1.61,'line-open']],[[.81,'aux-relay'],[1.08,'receiver'],[1.67,'receiver']],[[.49,'ending-page']]]
};

export function beginScene(world,id,purpose='work'){
 const beats=SCENES[id];if(!beats)return false;
 world.scene={id,purpose,beat:0,time:0,total:0,beats:beats.length,origin:{x:world.player.x,y:world.player.y},actors:[]};
 world.player.vx=0;world.player.vy=0;world.player.anim=['lunchbox','plants'].includes(id)?'interact':'door';
 world.player.lifeState='cinematic';world.emit('clear-input');world.emit('scene-beat',{id,beat:0});return true;
}
export function updateScene(world,input,dt){
 const s=world.scene;if(!s)return false;
 const previous=s.time;s.time+=dt;s.total+=dt;
 for(const [at,name] of SOUND_BEATS[s.id]?.[s.beat]??[]){
  if(previous<at&&s.time>=at)world.emit('sound',{name});
 }
 const ending=s.id.startsWith('ending-'),duration=ending?4.2:3.6;
 const minimum=ending?3.9:s.id==='lunchbox'&&s.beat===1?2.1:.9;
 // Carry fractional ticks, but never carry a negative offset from a skip.
 if(s.time+1e-9>=duration||(input.interact&&s.time>minimum)){
  s.beat++;s.time=Math.max(0,s.time-duration);if(s.beat>=s.beats){world.scene=null;world.player.lifeState='alive';world.player.anim='idle';world.emit('scene-finished',{id:s.id,purpose:s.purpose});return true;}
  world.emit('scene-beat',{id:s.id,beat:s.beat});
 }
 s.actorTime??=0;s.garyTime??=0;if(s.beat>=1)s.actorTime+=dt;if(s.beat>=2)s.garyTime+=dt;
 const p=s.origin,walk=(offset,speed=25,elapsed=s.actorTime)=>({x:p.x+offset+elapsed*speed,y:p.y,pose:'walk',shade:'echo'});
 s.actors=[];
 if(s.id==='fire-door'){
  s.actors.push({x:p.x+72,y:p.y,pose:'hold',shade:'gary'});
  if(s.beat>=1)for(let i=0;i<4;i++)s.actors.push({...walk(-130+i*35,52),style:i});
 }else if(s.id==='lunchbox')s.actors.push({x:p.x+92,y:p.y,pose:'receive',shade:'gary'});
 else if(ending){
  if(s.id==='ending-complete'&&s.beat>=1){for(let i=0;i<4;i++)s.actors.push(walk(-240+i*42,31));if(s.beat>=2)s.actors.push({...walk(-75,22,s.garyTime),shade:'gary',lunch:true});}
  if(s.beat===s.beats-1)world.player.x=p.x+s.time*22;
 }
 return false;
}
export function sceneText(world){
 const s=world.scene, zh=world.lang==='zh';
 if(s?.id==='ending-normal' && s.beat===1){
  const records=world.progress.evidence.length, light=world.events.includes('emergency-light');
  return zh ? `交班簿里有 ${records}/6 份证据。${light?'出口灯还亮着，名单却没补齐。':'总闸一断，出口灯就灭了。'}`
    : `${records}/6 records. ${light?'The exit stayed lit, but the list was incomplete.':'The exit went dark with the mains.'}`;
 }
 return s?SCENES[s.id][s.beat][zh?1:0]:'';
}
