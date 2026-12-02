import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { constants } from 'node:fs';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer } from 'node:http';
import { dirname, join, resolve, delimiter, sep } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

// These fixtures need AudioParam.value at the real suspension time. Chromium's
// OfflineAudioContext runs the production audio graph without a game or GPU scene.
const fixture = `
import { HorrorAudio } from '/dist/3d/audio.js';
async function renderTimeline(context, events) {
  const transitions = events.map(([time, action]) => context.suspend(time).then(() => {
    action();
    return context.resume();
  }));
  const rendering = context.startRendering();
  await Promise.all(transitions);
  return rendering;
}
function energy(buffer, channel, start, end) {
  const samples = buffer.getChannelData(channel);
  const first = Math.round(start * buffer.sampleRate), last = Math.round(end * buffer.sampleRate);
  let total = 0;
  for (let i = first; i < last; i++) total += samples[i] ** 2;
  return total / (last - first);
}
export async function run() {
  const rate = 24000;
  const context = new OfflineAudioContext(2, 3 * rate, rate);
  const audio = new HorrorAudio();
  audio.initialize(context);
  audio.roomBus.disconnect();
  audio.scoreBus.gain.value = 0;
  audio.wet.disconnect();
  const ghost = { x: 11, z: 0, key: 'ghost-0', active: true };
  let cooldownEmitters;
  const howl = await renderTimeline(context, [
    [.16, () => { audio.update({ghosts:[ghost]}); audio.cue('howl',ghost); }],
    [.41, () => { audio.cue('howl',ghost); cooldownEmitters=audio.vocalEmitters.size; }],
    [1.18, () => audio.update({yaw:Math.PI,ghosts:[ghost]})],
    [1.83, () => { ghost.active=false; audio.update({yaw:Math.PI,ghosts:[ghost]}); }],
    [2.08, () => { ghost.active=true; audio.update({yaw:Math.PI,ghosts:[ghost]}); }]
  ]);
  const howlMetrics = {
    cooldownEmitters,
    rightBefore:energy(howl,1,.66,.95),leftBefore:energy(howl,0,.66,.95),
    leftAfter:energy(howl,0,1.39,1.66),rightAfter:energy(howl,1,1.39,1.66),
    inactive:energy(howl,0,1.98,2.07),reactivated:energy(howl,0,2.23,2.40)
  };
  const roomContext = new OfflineAudioContext(2, 2 * rate, rate);
  const sound = new HorrorAudio();
  sound.initialize(roomContext);
  sound.roomBus.disconnect();
  sound.wet.disconnect();
  const drone = roomContext.createBuffer(2, rate, rate);
  for (let channel=0;channel<2;channel++) {
    const samples=drone.getChannelData(channel);
    for(let i=0;i<samples.length;i++) samples[i]=.09*Math.sin(i*2*Math.PI*260/rate);
  }
  sound.attachRoomRecording(0,drone);
  const line=roomContext.createBuffer(1,rate,rate);
  let source,started=false;
  const room=await renderTimeline(roomContext,[
    [.62,()=>{source=sound.playDialogue(line);started=Boolean(source);}],
    [1.15,()=>sound.stopDialogue(source)]
  ]);
  const roomMetrics={started,before:Math.sqrt(energy(room,0,.55,.60)),
    during:Math.sqrt(energy(room,0,.78,1.10)),after:Math.sqrt(energy(room,0,1.60,1.90))};
  return {backend:'Chromium OfflineAudioContext',howl:howlMetrics,room:roomMetrics};
}
`;
const project = resolve(dirname(fileURLToPath(import.meta.url)), '..');
async function chromeBinary() {
  const names = process.env.CHROME ? [process.env.CHROME] : [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ...[process.env.PROGRAMFILES, process.env['PROGRAMFILES(X86)'], process.env.LOCALAPPDATA]
      .filter(Boolean).map(folder => join(folder,'Google','Chrome','Application','chrome.exe')),
    'google-chrome','google-chrome-stable','chromium','chromium-browser'
  ];
  for (const name of names) {
    const candidates = name.includes('/') || name.includes('\\') ? [name] :
      (process.env.PATH || '').split(delimiter).map(folder => join(folder,name));
    for (const candidate of candidates) {
      if (await access(candidate,constants.X_OK).then(()=>true,()=>false)) return candidate;
    }
  }
  throw Error('Chrome or Chromium is required for live audio automation tests. Set CHROME to its executable.');
}
const binary = await chromeBinary();
const profile = await mkdtemp(join(tmpdir(),'last-light-audio-regression-'));
const server = createServer(async (req,res) => {
  try {
    const pathname = new URL(req.url,'http://localhost').pathname;
    if(pathname==='/') {res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Audio regression</title>');return;}
    if(pathname==='/fixture.js') {res.setHeader('Content-Type','text/javascript');res.end(fixture);return;}
    const path=resolve(project,'.'+pathname);
    assert.ok(path.startsWith(join(project,'dist')+sep));
    res.setHeader('Content-Type','text/javascript');res.end(await readFile(path));
  } catch {res.writeHead(404).end();}
});
let browser, socket, exitPromise, nextId=0;
const pending=new Map();
let stderr='';
const deadline=Date.now()+60000;
function send(method,params={}) {
  return new Promise((accept,reject)=>{
    const id=++nextId;
    const timer=setTimeout(()=>{pending.delete(id);reject(Error('Audio browser timed out: '+method));},Math.max(1,Math.min(20000,deadline-Date.now())));
    pending.set(id,{accept,reject,timer});
    socket.send(JSON.stringify({id,method,params}));
  });
}
try {
  await new Promise(done=>server.listen(0,'127.0.0.1',done));
  browser=spawn(binary,['--headless=new','--disable-gpu','--mute-audio','--no-first-run','--no-default-browser-check',
    '--remote-debugging-port=0','--user-data-dir='+profile,'about:blank'],{stdio:['ignore','ignore','pipe']});
  browser.stderr.on('data',chunk=>{stderr=(stderr+chunk.toString()).slice(-1500);});
  exitPromise=new Promise(done=>{browser.once('exit',done);browser.once('error',done);});
  let target;
  while(Date.now()<deadline&&!target) {
    if(browser.exitCode!==null||browser.signalCode)throw Error('Audio browser exited: '+stderr);
    const port=await readFile(join(profile,'DevToolsActivePort'),'utf8').catch(()=>'');
    if(port)target=await fetch('http://127.0.0.1:'+port.split('\n')[0]+'/json/list',
      {signal:AbortSignal.timeout(2500)}).then(r=>r.json()).then(tabs=>tabs.find(tab=>tab.type==='page')).catch(()=>null);
    if(!target)await delay(40);
  }
  assert.ok(target,'Audio browser debugger never became ready');
  socket=new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((done,reject)=>{
    const timer=setTimeout(()=>reject(Error('Audio debugger connection timed out')),10000);
    socket.onopen=()=>{clearTimeout(timer);done();};socket.onerror=error=>{clearTimeout(timer);reject(error);};
  });
  socket.onmessage=({data})=>{
    const message=JSON.parse(data),item=pending.get(message.id);
    if(!item)return;
    clearTimeout(item.timer);pending.delete(message.id);
    message.error?item.reject(Error(JSON.stringify(message.error))):item.accept(message.result);
  };
  await send('Page.enable');await send('Runtime.enable');
  const origin='http://127.0.0.1:'+server.address().port;
  await send('Page.navigate',{url:origin+'/'});
  let ready=false;
  while(!ready&&Date.now()<deadline) {
    ready=(await send('Runtime.evaluate',{expression:'document.title === "Audio regression"',returnByValue:true})).result.value;
    if(!ready)await delay(25);
  }
  assert.ok(ready,'Audio fixture page never loaded');
  const result=await send('Runtime.evaluate',{expression:'import("/fixture.js").then(module=>module.run())',awaitPromise:true,returnByValue:true});
  assert.equal(result.exceptionDetails,undefined,JSON.stringify(result.exceptionDetails));
  assert.ok(result.result.value?.howl&&result.result.value?.room,'Audio fixture returned no metrics');
  process.stdout.write(JSON.stringify(result.result.value)+'\n');
} finally {
  if(socket?.readyState===WebSocket.OPEN)await send('Browser.close').catch(()=>{});
  for(const item of pending.values())clearTimeout(item.timer);
  socket?.close();
  if(browser&&browser.exitCode===null&&!browser.signalCode)browser.kill();
  if(exitPromise)await Promise.race([exitPromise,delay(2000)]);
  if(browser&&browser.exitCode===null&&!browser.signalCode){browser.kill('SIGKILL');await exitPromise;}
  server.closeAllConnections();await new Promise(done=>server.close(done));
  await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
