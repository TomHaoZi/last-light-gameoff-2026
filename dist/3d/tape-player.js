import {tapeLine} from './dialogue.js';
import {startTransport} from './tape-transport.js';
import {drawSignal} from './tape-signal.js';
import {drawScene as boiler} from './tape-boiler.js';
import {drawScene as exchange} from './tape-exchange.js';
import {drawScene as door} from './tape-door.js';

const pictures={'01':boiler,'02':exchange,'03':door};
const length=10, fps=24;
function print(c,tape,frame,lang,reduced,paused){
  const t=frame/fps;
  c.save();pictures[tape.number](c,t,reduced);c.restore();
  drawSignal(c,t,reduced,tape,lang,paused);
}

// The capstan moves a constant length of tape per second. Area transfers
// linearly; integrating 1/r gives hub turns without accumulating frame drift.
function mountTransport(before,rail){
  function part(name){
    const node=document.createElement('span');
    node.className=`transport-${name}`;
    return node;
  }
  function reel(){
    const well=part('reel'),pack=part('pack'),hub=part('hub');
    well.setAttribute('aria-hidden','true');
    well.append(pack,hub);
    return {well,pack,hub};
  }
  const housing=part('window'),index=part('index'),left=reel(),right=reel();
  index.setAttribute('role','timer');
  housing.append(left.well,index,right.well);
  before.before(housing);
  const core=.58,area=1-core*core;
  function wind(reel,fraction,supply){
    const radius=Math.sqrt(core*core+area*fraction);
    const turns=4*(supply?1-radius:radius-core)/(1-core);
    reel.pack.style.setProperty('--transport-radius',radius);
    reel.hub.style.setProperty('--transport-angle',`${turns}turn`);
  }
  return s=>{
    const second=Math.floor(s.t);
    if(second!==s.second){
      index.textContent=`00:${String(second).padStart(2,'0')}`;
      rail.style.setProperty('--transport-step',second/length);
      s.second=second;
    }
    if(!s.reduced){
      const progress=s.t/length;
      wind(left,1-progress,true);
      wind(right,progress,false);
      rail.style.setProperty('--transport-progress',progress);
    }
  };
}

// One clock drives the frame, transport, speech offset and bilingual captions.
// Playback borrows decoded takes, not Dialogue's queue or heard flags.
export function createTapeDeck(panel,dialogue,{ejected,mute,pin}) {
  const sound=dialogue.sound;
  const find=id=>panel.querySelector(id);
  const c=find('canvas').getContext('2d',{alpha:false});
  const title=find('#tape-title'),speaker=find('.tape-words strong'),words=find('.tape-words span');
  const rail=find('.tape-rail i'),play=find('#tape-toggle'),volume=find('#tape-mute'),exit=find('#tape-eject');
  const jog=find('#tape-jog'),clip=find('#tape-pin');
  const updateTransport=mountTransport(volume,rail);
  let session=null,source=null,stopMotor=null;
  function silence(){
    stopMotor?.();stopMotor=null;
    if(source)sound.stopDialogue(source);
    source=null;
  }
  function labels(){
    const {zh,paused,t}=session;
    clip.hidden=!paused || t>=length;
    clip.textContent=session.pinned===session.frame ? (zh?'已夹进日志 · 仅本次':'Filed · this session') : (zh?'夹进日志':'Pin to journal');
    jog.setAttribute('aria-label',zh?'拖动倒带，方向键逐帧查看':'Drag to seek, arrow keys to step frames');
    panel.dataset.transport=t>=length?'end':paused?'paused':'play';
    volume.toggleAttribute('data-muted',sound.muted);
    volume.textContent=sound.muted?(zh?'取消静音':'Unmute'):(zh?'静音':'Mute');
    play.textContent=t>=length?(zh?'重放':'Replay'):paused?(zh?'继续':'Resume'):(zh?'暂停':'Pause');
    exit.textContent=zh?'退带':'Eject';
  }
  function run(){
    const s=session;
    s.paused=false;s.cue=null;
    if(s.t>=length)s.t=0;
    stopMotor=startTransport(sound,s.t);
    s.start=s.now()-s.t;
    labels();tick();
  }
  function toggle(){
    if(!session)return;
    if(session.paused)run();
    else seek(session.frame);
  }
  function toggleMute(){
    mute();silence();labels();
    if(!session.paused&&!sound.muted){
      stopMotor=startTransport(sound,session.t);
      session.cue=null;
    }
  }
  // The thumb is a frame index. Scrubbing parks both audio buses; releasing
  // the pointer does not play a word unless the player resumes explicitly.
  function seek(frame){
    if(!session)return;
    silence();session.paused=true;session.cue=null;
    session.t=frame/fps;
    expose(session,true);labels();
  }
  jog.oninput=()=>seek(jog.valueAsNumber);
  clip.onclick=()=>{
    if(!session?.paused||session.t>=length)return;
    const image=document.createElement('canvas');image.width=640;image.height=360;
    image.getContext('2d').drawImage(c.canvas,0,0);
    pin({tape:session.tape,frame:session.frame,image});session.pinned=session.frame;labels();
  };
  function tick(){
    const s=session;
    if(!s||s.paused)return;
    s.t=Math.min(length,Math.max(0,s.now()-s.start));
    expose(s,false);
  }
  function expose(s,parked){
    const {tape,lang,zh,reduced}=s;
    const frame=Math.floor(s.t*fps);
    if(s.frame!==frame||s.parked!==parked){
      print(c,tape,frame,lang,reduced,parked);
      updateTransport(s);
      s.frame=frame;s.parked=parked;
      jog.value=frame;
      jog.setAttribute('aria-valuetext',`${Math.floor(frame/fps)} s · ${frame%fps} / 24`);
      rail.style.setProperty('--jog-position',frame/(length*fps));
    }
    const cue=s.cues.find(q=>s.t>=q.at && s.t<q.at+Math.max(2,q.line.seconds+.25));
    if(cue!==s.cue){
      s.cue=cue;
      speaker.textContent=cue?.line.speaker[+zh]??'';
      words.textContent=cue?.line.words[+zh]??'';
      if(!parked&&cue?.buffer&&!sound.muted)source=sound.playDialogue(cue.buffer,'vhs',undefined,s.t-cue.at);
    }
    if(s.t>=length){
      silence();s.paused=true;labels();
      speaker.textContent=zh?'带尾':'End of tape';words.textContent=s.note;
    }
  }
  function open(tape,note,lang,reduced){
    const zh=lang==='zh',clock=sound.context;
    const cues=tape.cues.map(([at,id])=>({at,id,line:tapeLine(id)}));
    const s=session={tape,note,lang,zh,reduced,cues,t:0,
      now:clock?.state==='running'?()=>clock.currentTime:()=>performance.now()/1000};
    panel.toggleAttribute('data-transport-still',reduced);
    title.textContent=`VHS ${tape.number} / ${tape.title[+zh]}`;
    dialogue.pause();
    for(const q of cues)void dialogue.bufferFor(q.id).then(buffer=>{
      // A late decode may join its own line, never a later shot or a new cassette.
      q.buffer=buffer;
      if(session===s&&s.cue===q&&buffer&&!s.paused&&!sound.muted)s.cue=null;
    });
    panel.showModal();run();
  }
  function close(){
    if(!session)return;
    const {note}=session;
    silence();session=null;panel.close();ejected(note);
  }
  exit.onclick=close;play.onclick=toggle;volume.onclick=toggleMute;
  panel.oncancel=event=>{event.preventDefault();close();};
  return {open,close,tick,toggle,toggleMute,get active(){return !!session;},
    snapshot:()=>session&&({number:session.tape.number,time:session.t,paused:session.paused,
      cue:session.cue?.id??null,voice:!!source&&sound.currentDialogue?.source===source})};
}
