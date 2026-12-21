// Render the actual exploration patch alone. Increase gain only on the preview.
import {OfflineAudioContext} from 'node-web-audio-api';
import {writeFile} from 'node:fs/promises';
import {WestLine, PERIOD} from '../dist/3d/west-line.js';
const rate=44100, seconds=PERIOD+4;
const audio=new OfflineAudioContext(2,seconds*rate,rate);
let time=0;
const ctx=new Proxy(audio,{get(o,k){if(k==='currentTime')return time;const v=o[k];return typeof v==='function'?v.bind(o):v;}});
const score=new WestLine(ctx,audio.destination);
for(let i=0;i<seconds*25;i++) {
  time=i/25;
  score.update({level:time<40?0:time<88?1:2,night:(time>=12&&time<32)||(time>=48&&time<80)||(time>=104&&time<119),archive:time>=64&&time<80,active:time<PERIOD});
}
const mix=await audio.startRendering();
const channels=[mix.getChannelData(0),mix.getChannelData(1)];
const bytes=Buffer.alloc(44+mix.length*4);
bytes.write('RIFF');bytes.writeUInt32LE(bytes.length-8,4);bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16);
bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(2,22);bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*4,28);bytes.writeUInt16LE(4,32);bytes.writeUInt16LE(16,34);bytes.write('data',36);bytes.writeUInt32LE(bytes.length-44,40);
let peak=0,energy=0,delta=0;
for(let i=0;i<mix.length;i++) for (let k=0;k<2;k++) {
  const sample=channels[k][i];
  if(!Number.isFinite(sample)||Math.abs(sample)>=1)throw Error('Bad PCM');
  peak=Math.max(peak,Math.abs(sample));energy+=sample**2;
  if(i)delta=Math.max(delta,Math.abs(sample-channels[k][i-1]));
}
const scale=.78/peak;
for(let i=0;i<mix.length;i++)for(let k=0;k<2;k++)bytes.writeInt16LE(Math.round(32767*channels[k][i]*scale),44+i*4+k*2);
await writeFile(process.argv[2] || 'West-Line.wav',bytes);
console.log(JSON.stringify({rate,seconds,peak,rms:Math.sqrt(energy/(mix.length*2)),maxAdjacentDelta:delta,previewOnlyGain:scale,firstNight:12,archive:64,clipped:0,nonFinite:0}));
