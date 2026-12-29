// A dry close channel and one directional return. The basement machinery
// is the clue, so it never shares the creature's panner or a delayed send.
import { DUCT_FORKS, DUCT_LENGTH, ductActor, ductBearing } from './duct-run.js';

const base=[34,34,35,34,31,31,30,33];
const iron=[12,0,null,7,1,null,0,0,null,12,null,1,7,null,0,null];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const pitch=n=>440*2**((n-69)/12);
const set=(param,v,t,d=.033)=>param.setTargetAtTime(v,t,d);
const levels={
  print:.32,     // Midrange double knock, readable on laptop speakers.
  plate:.18,     // Dry grate impacts sit below the directional clues.
  fall:.61,      // Short impact, with headroom for the sheet-metal release.
  jaw:.53,       // Very close bite; leave space for the sub layer.
  scrape:.21,    // The first sound to arrive above the player.
  breath:.23,    // A human breath between every few junctions.
  strings:.078   // Pitched returns belong behind the travelling accents.
};

export class DuctMix {
  constructor(c,{fx,music,noise,takes,samples}){
    this.c=c;this.fx=fx;this.music=music;this.noise=noise;
    this.takes=takes;this.samples=samples;
  }

  start(d,now){
    const c=this.c;
    const tap=bus=>{const b=c.createGain();b.connect(bus);return b;};
    const s=this.live={run:d,stamp:d.tick,steps:d.nextStep,
      fx:tap(this.fx),score:tap(this.music),beds:[],next:now,bar:Math.floor(d.runTime/.103),
      rattle:now+.06,drink:now+.21,breath:now+5,call:now+3.8,signal:now,mode:null};
    s.foe=c.createStereoPanner();s.foe.connect(s.fx);
    s.wind=c.createStereoPanner();s.wind.connect(s.fx);
    s.signalBus=tap(s.wind);s.fan=tap(s.fx);s.claws=tap(s.foe);
    s.fx.gain.setValueAtTime(.0001,now);
    s.fx.gain.linearRampToValueAtTime(1,now+.09);
    s.signalBus.gain.value=.002;
    s.score.gain.value=0;
    const bed=(freq,amp,bus,kind)=>{
      const g=tap(bus);
      const source=kind==='air'?c.createBufferSource():c.createOscillator();
      if(kind==='air') {
        source.buffer=this.noise;source.loop=true;
        const filter=c.createBiquadFilter();
        filter.type='bandpass';filter.frequency.value=freq;filter.Q.value=1.8;
        source.connect(filter).connect(g);
      } else {
        source.type=kind;source.frequency.value=freq;source.connect(g);
      }
      g.gain.value=amp;source.start(now);s.beds.push(source);
    };
    bed(47.5,.043,s.fan,'sine');bed(48.1,.032,s.fan,'sine');
    bed(252,.038,s.fan,'air');bed(1230,.019,s.fan,'air');
    bed(116,.091,s.signalBus,'triangle');bed(174.1,.04,s.signalBus,'sine');
    bed(510,.14,s.signalBus,'air');
    if(d.mode==='arrival')this.sample('archive-mechanism',now,s.fx,.21,.67,.09,1.51);
    return s;
  }
  stop() {
    const s=this.live;
    if(!s)return;
    const t=this.c.currentTime;
    for(const node of [s.fx,s.score]){
      node.gain.cancelScheduledValues(t);
      node.gain.setValueAtTime(node.gain.value,t);
      node.gain.linearRampToValueAtTime(0,t+.055);
    }
    for(const node of s.beds)node.stop(t+.061);
    this.live=null;
  }
  envelope(source,at,length,bus,vol,attack=.006) {
    const g=this.c.createGain();
    source.connect(g);g.connect(bus);
    g.gain.setValueAtTime(.00001,at);
    g.gain.exponentialRampToValueAtTime(Math.max(.0001,vol),at+Math.min(attack,length*.62));
    g.gain.exponentialRampToValueAtTime(.00001,at+length);
  }
  tone(at,length,f,end,vol,bus,type='sine',attack) {
    const osc=this.c.createOscillator();
    osc.type=type;osc.frequency.setValueAtTime(f,at);
    osc.frequency.exponentialRampToValueAtTime(end,at+length);
    this.envelope(osc,at,length,bus,vol,attack);
    osc.start(at);osc.stop(at+length+.003);
  }
  sand(at,length,f,end,amp,bus,q=.85,attack=.004) {
    const source=this.c.createBufferSource(),filter=this.c.createBiquadFilter();
    source.buffer=this.noise;source.loop=true;
    filter.type='bandpass';filter.Q.value=q;
    filter.frequency.setValueAtTime(f,at);filter.frequency.exponentialRampToValueAtTime(end,at+length);
    source.connect(filter);this.envelope(filter,at,length,bus,amp,attack);
    source.start(at,Math.random()*.48);source.stop(at+length+.003);
  }
  sample(name,t,bus,gain,rate,offset,length){
    const buffer=this.takes?.get(name);
    if(!buffer)return false;
    const len=Math.min((buffer.duration-offset)/rate,length);
    if(len<.028)return false;
    const source=this.c.createBufferSource(),level=this.c.createGain();
    source.buffer=buffer;source.playbackRate.value=rate;
    level.gain.setValueAtTime(0,t);
    level.gain.linearRampToValueAtTime(gain,t+.012);
    level.gain.setValueAtTime(gain,t+Math.max(.012,len*.6));
    level.gain.linearRampToValueAtTime(0,t+len);
    source.connect(level).connect(bus);
    source.start(t,offset,len*rate);
    return true;
  }
  knock(t,amount,bus) {
    this.tone(t,.34,166,47,.127*amount,bus);
    this.tone(t+.008,.17,678,441,.052*amount,bus,'triangle');
    this.sand(t,.19,3400,230,.21*amount,bus,.66);
    this.samples?.play('plate',t,bus,levels.plate*amount,{rate:.81+Math.random()*.21});
  }
  event(id,t,d,s) {
    const fx=s.fx,foe=s.foe;
    switch(id){
      case 'scrape':case 'ambush':
        this.samples?.play('rasp',t,foe,.33,{rate:.71,duration:1.05});
        this.sand(t,.94,670,3200,levels.scrape,foe,5,.22);
        this.tone(t+.12,.62,220,111,.05,foe,'triangle',.17);
        if(id==='ambush')this.sample('creature-growl',t+.09,foe,.37,.87,.42,1.08);
        break;
      case 'grille':
        this.sample('door-steel',t,fx,.32,1.19,.06,.91);
        this.knock(t,1.3,fx);this.knock(t+.185,.72,fx);
        this.sand(t+.04,.52,1750,680,.126,fx,2.7);
        break;
      case 'drop':case 'brake':
        this.knock(t,1.59,fx);this.knock(t+.104,.89,fx);
        this.tone(t,.69,102,31,.32,fx);
        this.sample('boiler-release',t+.056,fx,levels.fall,.85,.092,1.19);
        if(id==='brake')this.sample('creature-exhale',t+.2,fx,.51,.69,.01,1.58);
        break;
      case 'hiss':case 'vault':
        this.sample(id==='hiss'?'creature-exhale':'creature-alert',t,foe,id==='hiss'?.41:.34,.73,.02,1.06);
        this.sand(t,.79,460,4680,.167,foe,1.6,.113);
        this.tone(t,.68,141,64,.053,foe,'triangle',.085);
        break;
      case 'draft':
        this.tone(t,.47,235,92,.049,fx);
        this.sand(t,.55,1850,213,.139,fx,.82,.068);
        this.samples?.play('sleeve',t,fx,.11);
        break;
      case 'jump':
        this.samples?.play('sleeve',t,fx,.21);
        this.sand(t,.39,1532,210,.09,fx);
        this.tone(t,.18,73,144,.069,fx);
        break;
      case 'land':case 'stumble':
        this.knock(t,id==='land'?.89:1.8,fx);
        if(id==='stumble')this.sample('eli-catch',t+.024,fx,.46,1,.01,.91);
        break;
      case 'steam':
        this.sand(t,.63,1405,4550,.12,fx,1,.085);
        this.sand(t+.052,.33,3960,531,.18,fx);
        this.tone(t,.23,827,752,.026,fx);
        break;
      case 'relay':case 'purge':
        this.knock(t,.79,fx);
        this.sand(t,.42,1010,6335,.176,fx,1.3);
        if(id==='purge') {
          this.sample('boiler-release',t+.02,fx,.41,d.night?.91:1.25,.27,.97);
          this.tone(t+.05,.8,d.night?172:36,d.night?42:170,.117,fx,'triangle',.1);
          this.sand(t+.065,.87,210,1548,.33,fx,.61,.157);
        }
        break;
      case 'blackout':
        this.tone(t,.189,144,31,.165,fx);
        this.sand(t,.13,5600,329,.139,fx);
        break;
      case 'bite':
        this.sample('creature-grab',t,fx,levels.jaw,.76,.018,1.17);
        this.sand(t,.94,383,2850,.286,fx,.83,.18);
        this.tone(t+.082,1.03,127,29,.28,fx,'triangle',.12);
        this.knock(t+.475,1.48,fx);
        break;
      case 'seal':case 'breaker':
        this.knock(t,id==='seal'?1.54:.49,fx);
        this.sample('door-steel',t,fx,.42,.88,.056,1);
        if(id==='seal')this.samples?.instrument('felt',57,t+.273,1.88,.086,s.fx);
        break;
    }
  }
  measure(d,s,at) {
    // Original eight-bar return figure. Metallic 3+3+2 becomes a bowed
    // ostinato, then drops out entirely for the final damper impact.
    const bar=Math.floor(s.bar/16)%8, beat=s.bar%16, n=base[bar];
    const stress=d.distance/DUCT_LENGTH;
    const f=pitch(n+(iron[beat]||0));
    const length=15/(149+stress*38);
    if(!beat){
      this.samples?.instrument('bow',n+12,at,14*length,levels.strings,s.score);
      this.tone(at,length*14,pitch(n),pitch(n)*.99,.069,s.score,'triangle',.042);
      if(bar%2===1)this.samples?.instrument('felt',n+25,at+.07,12*length,.032,s.score);
    }
    if(iron[beat]!==null && (!d.night||beat%2===0||beat===3)){
      this.tone(at,.26,f,f*.977,.053,s.score,'triangle',.012);
      this.sand(at,.09,316+f,130,.041,s.score);
      if(stress>.4 && beat%3===0)this.tone(at+.01,.21,f*4,f*4.01,.023,s.score,'triangle',.018);
    }
    if(beat===0 || beat===6 || beat===12 || beat===15 && d.pressure>.62) {
      this.tone(at,.29,107,32,.173,s.score);
      this.sand(at,.147,432,98,.124,s.score);
    }
    if(beat%4===2)this.sand(at,.19,1586,269,.077,s.score,1.83);
    s.bar++;s.next+=length;
  }
  update(d) {
    if(!d){this.stop();return;}
    const now=this.c.currentTime;
    if(this.live && this.live.run!==d)this.stop();
    const s=this.live||this.start(d,now);
    const running=d.mode==='run';
    for(let i=Math.max(s.stamp,d.tick-d.cues.length);i<d.tick;i++)
      this.event(d.cues[i%d.cues.length],now+.004,d,s);
    s.stamp=d.tick;
    const p=ductActor(d);
    const behind=p.ahead<0;
    const {pan}=ductBearing(d);
    const aim=DUCT_FORKS[d.next]-d.distance;
    const active=running && aim>0 && aim<18.7;
    const side=d.route[d.next]||0;
    set(s.wind.pan,clamp(.83*side*Math.cos(pan),-1,1),now);
    set(s.foe.pan,clamp(.25*(p.x-d.x)*Math.cos(pan)+(behind?.71:-.52)*Math.sin(pan),-.92,.92),now);
    set(s.signalBus.gain,active?.44+.79*(1-aim/19):.002,now,.091);
    set(s.claws.gain,clamp(1-p.rise*.25)*(.36+d.pressure*.67),now,.04);
    set(s.fan.gain,d.mode==='capture'?.028:running?1.13:d.mode==='release'?.32:.75,now,.06);
    if(s.mode!==d.mode) {
      s.mode=d.mode;
      if(!running || s.next<now)s.next=now+.014;
      set(s.score.gain,running?1:0,now,d.mode==='capture'?.012:.19);
      if(d.mode==='ready'){s.bar=Math.floor(d.distance*.992);s.breath=now+4;s.call=now+2.7;}
    }
    if(s.drink<now) {
      this.tone(now,.174,652,1118,.032,s.fan);
      this.sand(now+.014,.23,2385,1243,.046,s.fan,3.8);
      s.drink=now+3.7+Math.random()*3.6;
    }
    if(!running)return;
    if(s.signal<=now && active){
      this.knock(now,levels.print,s.signalBus);
      this.tone(now+.105,.26,218,165,.048,s.signalBus);
      s.signal=now+.754;
    }
    if(s.steps!==d.nextStep){
      s.steps=d.nextStep;
      this.samples?.footfall('grate',false,now,s.fx,1.08);
      this.sand(now,.105,970,215,.082,s.fx);
      this.tone(now,.1,97+Math.random()*13,69,.069,s.fx);
    }
    if(s.rattle<now) {
      this.knock(now,.67,s.claws);
      this.sand(now+.083,.195,729,2940,.127,s.claws,2.91);
      this.tone(now+.113,.099,502,226,.047,s.claws,'triangle');
      s.rattle=now+.28-d.pressure*.061+Math.random()*.057;
    }
    if(s.breath<now){
      this.sample('eli-breath',now,s.fx,levels.breath,1.06,Math.random()*.49,2.17);
      s.breath=now+5.41+Math.random()*2.17;
    }
    if(s.call<now && !active) {
      const cry=d.next%3===1;
      this.sample(cry?'creature-howl':'creature-growl',now,s.foe,cry?.31:.38,.79+Math.random()*.21,.09,1.48);
      this.sand(now,.47,369,1573,.22,s.claws,2.74,.1);
      s.call=now+4.41+Math.random()*2.19;
    }
    // A suspended tab never repays missed music as a burst of late notes.
    if(s.next<now-.055)s.next=now+.01;
    while(s.next<now+.096)this.measure(d,s,Math.max(now,s.next));
  }
}

export function ductSound(engine,run) {
  if(!run && !engine.ductMixer)return;
  const c=engine.context||engine.ctx;
  if(!c || !engine.noiseBuffer)return;
  const classic=!!engine.ctx;
  engine.ductMixer??=new DuctMix(c,{
    fx:classic?engine.sfxVolume:engine.closeBus,
    music:classic?engine.musicVolume:engine.scoreBus,
    noise:engine.noiseBuffer,takes:engine.recordings||engine.foley,samples:engine.samples
  });
  engine.ductMixer.update(engine.muted?null:run);
}
