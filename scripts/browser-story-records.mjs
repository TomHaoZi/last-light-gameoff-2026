import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdtemp, mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, join, extname } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

// Narrative UI acceptance only. A private Chrome profile loads valid completed
// save fixtures; no gameplay state, inventory or simulation is changed in memory.
const root = resolve(process.env.TEST_DIST ?? 'dist');
const out = resolve(process.env.EVIDENCE_DIR ?? 'docs/evidence/rc49/story');
const nested = await readFile(join(root, '3d/index.html')).then(() => true, () => false);
const entry = nested ? '/3d/' : '/';
await mkdir(out, { recursive: true });
const profile = await mkdtemp(join(tmpdir(), 'last-light-story-ui-'));
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.m4a': 'audio/mp4' };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (pathname === '/__story-fixture__.html') {
      res.setHeader('Content-Type', 'text/html');
      res.end('<!doctype html><meta charset="utf-8"><title>Private narrative fixture</title>');
      return;
    }
    const file = resolve(root, '.' + pathname, pathname.endsWith('/') ? 'index.html' : '');
    assert.ok(file.startsWith(root + '/'));
    res.setHeader('Content-Type', mime[extname(file)] ?? 'application/octet-stream');
    res.end(await readFile(file));
  } catch (error) { res.writeHead(404).end(error.message); }
});
await new Promise(done => server.listen(0, '127.0.0.1', done));
const origin = 'http://127.0.0.1:' + server.address().port;
const chrome = spawn(process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', [
  '--headless=new', '--disk-cache-size=1048576', '--mute-audio', '--no-first-run', '--no-default-browser-check',
  '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'
], { stdio: 'ignore' });
const exited = new Promise(done => { chrome.once('exit', done); chrome.once('error', done); });
let socket, sequence = 0, failure;
const pending = new Map(), errors = [], checks = [];
function send(method, params = {}) {
  return new Promise((accept, reject) => {
    const id = ++sequence;
    const timer = setTimeout(() => { pending.delete(id); reject(Error('CDP timeout ' + method)); }, 20000);
    pending.set(id, { accept, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
async function read(expression) {
  const result = await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
  assert.equal(result.exceptionDetails, undefined, JSON.stringify(result.exceptionDetails));
  return result.result.value;
}
async function until(expression) {
  for (let attempt = 0; attempt < 200; attempt++) {
    if (await read(expression)) return;
    await delay(75);
  }
  throw Error('Not ready: ' + expression);
}
async function click(selector) {
  const point = await read(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    element.scrollIntoView({block:'center'});
    const rect = element.getBoundingClientRect(), x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
    const hit = document.elementFromPoint(x, y);
    return {x,y,reachable:rect.width>0&&rect.height>0&&(hit===element||element.contains(hit))};
  })()`);
  assert.ok(point.reachable, 'Pointer reaches ' + selector);
  await send('Input.dispatchMouseEvent', { type: 'mousePressed', x: point.x, y: point.y, button: 'left', clickCount: 1 });
  await send('Input.dispatchMouseEvent', { type: 'mouseReleased', x: point.x, y: point.y, button: 'left', clickCount: 1 });
}
async function screenshot(name) {
  const shot = await send('Page.captureScreenshot', { format: 'jpeg', quality: 78 });
  await writeFile(join(out, name + '.jpg'), Buffer.from(shot.data, 'base64'));
}
async function textReachable(selector, last = false) {
  const result = await read(`(() => {
    const element = document.querySelector(${JSON.stringify(selector)});
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = []; while(walker.nextNode())if(walker.currentNode.textContent.trim())nodes.push(walker.currentNode);
    const node = ${last} ? nodes.at(-1) : nodes[0];
    if(!node)return {visible:false,reason:'missing text'};
    const range = document.createRange(), start = ${last} ? node.length-1 : 0;
    range.setStart(node,start); range.setEnd(node,start+1);
    const ancestors = []; for(let parent=element.parentElement;parent;parent=parent.parentElement)ancestors.push(parent);
    for(const parent of ancestors){
      if(!/(auto|scroll)/.test(getComputedStyle(parent).overflowY)||parent.scrollHeight<=parent.clientHeight)continue;
      const r=range.getBoundingClientRect(),p=parent.getBoundingClientRect();
      parent.scrollTop+=r.top-p.top-parent.clientHeight/2;
    }
    const r=range.getBoundingClientRect();
    const clipping = ancestors.filter(parent=>/(auto|scroll|hidden|clip)/.test(getComputedStyle(parent).overflowY));
    const contained = clipping.every(parent=>{const p=parent.getBoundingClientRect();return r.top>=p.top-1&&r.bottom<=p.bottom+1&&r.left>=p.left-1&&r.right<=p.right+1;});
    const hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);
    return {visible:r.height>0&&r.top>=0&&r.bottom<=innerHeight&&r.left>=0&&r.right<=innerWidth&&contained&&element.contains(hit),
      text:range.toString(),rect:{x:r.x,y:r.y,width:r.width,height:r.height},hit:hit?.id||hit?.tagName,
      scroll:ancestors.filter(parent=>parent.scrollHeight>parent.clientHeight).map(parent=>({id:parent.id,top:parent.scrollTop,height:parent.clientHeight,content:parent.scrollHeight}))};
  })()`);
  assert.ok(result.visible, selector + ' ' + (last ? 'last' : 'first') + ' character ' + JSON.stringify(result));
  return result;
}

try {
  let port;
  for (let attempt = 0; attempt < 80; attempt++) {
    try { port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]); break; }
    catch { await delay(100); }
  }
  assert.ok(port, 'Chrome startup');
  const tabs = await (await fetch('http://127.0.0.1:' + port + '/json')).json();
  socket = new WebSocket(tabs.find(tab => tab.type === 'page').webSocketDebuggerUrl);
  await new Promise((done, fail) => { socket.onopen = done; socket.onerror = fail; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data), request = pending.get(message.id);
    if (request) {
      clearTimeout(request.timer); pending.delete(message.id);
      message.error ? request.reject(Error(JSON.stringify(message.error))) : request.accept(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails);
  };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  for (const ending of ['normal', 'complete']) {
    await send('Page.navigate', { url: origin + '/__story-fixture__.html' });
    await until("document.title==='Private narrative fixture'");
    const fixture = { schema: 1, chapter: 2, work: { 0: ['A','B','C'], 1: ['A','B','C'], 2: ['A','B','C'] },
      evidence: ['0/1','0/2','1/1','1/2','2/1','2/2'], crimsonWork: ['A','B'], powered: ending === 'complete', finished: true, deaths: 0 };
    const saved = await read(`(async()=>{
      const {openRun,commitRun}=await import(${JSON.stringify(entry+'save.js')});
      const session=await openRun(localStorage);
      localStorage.setItem('last-light-3d-v1-settings',JSON.stringify({lang:'en',quality:'high',adaptive:false,reduced:true}));
      return commitRun(localStorage,${JSON.stringify(fixture)},session);
    })()`);
    assert.equal(saved,null,'fixture commits through the authoritative save slot');
    await send('Page.navigate', { url: origin + entry });
    await until(`window.lastLight3D?.snapshot().mode==='won'&&window.lastLight3D.snapshot().ending===${JSON.stringify(ending)}`);
    for (const [width, height] of [[1440,900],[390,844],[844,390]]) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      for (const language of ['en','zh']) {
        const isZh = await read("document.documentElement.lang.startsWith('zh')");
        if (isZh !== (language === 'zh')) await click('#language');
        await until(`document.documentElement.lang.startsWith('zh')===${language === 'zh'}`);
        const rendered = await read(`(async()=>{
          const {storyEndingCopy}=await import(${JSON.stringify(entry+'story-records.js')});
          return {actual:document.getElementById('screen-story').textContent,expected:storyEndingCopy(${JSON.stringify(ending)},${JSON.stringify(language)})};
        })()`);
        assert.equal(rendered.actual, rendered.expected);
        const first = await textReachable('#screen-story');
        await screenshot(ending + '-' + language + '-' + width + '-start');
        const last = await textReachable('#screen-story', true);
        await screenshot(ending + '-' + language + '-' + width + '-end');
        const record = { ending, language, width, height, first, last, endingText: rendered.actual };
        if (ending === 'complete') {
          await click('#start');
          await until("document.getElementById('panel').open&&document.getElementById('panel').dataset.view==='journal'");
          const journal = await read(`(async()=>{
            const {storyRecordsFor}=await import(${JSON.stringify(entry+'story-records.js')});
            const saved=JSON.parse(localStorage.getItem('last-light-3d-v1'));
            const notes=[...document.querySelectorAll('#journal-list article:has(h4)')].map(article=>({title:article.querySelector('h4').textContent,body:article.querySelector('p').textContent}));
            return {summary:document.getElementById('journal-summary').textContent,notes,expected:storyRecordsFor(saved,${JSON.stringify(language)}).map(({title,body})=>({title,body})),
              evidence:document.querySelectorAll('#journal-list article:not(:has(h4))').length,savedEvidence:saved.evidence.length};
          })()`);
          assert.match(journal.summary, /^6\s*\/\s*6/);
          assert.equal(journal.evidence, 6); assert.equal(journal.savedEvidence, 6); assert.equal(journal.notes.length, 5);
          assert.deepEqual(journal.notes, journal.expected);
          record.journal = { ...journal, first: await textReachable('#journal-list h3'), last: await textReachable('#journal-list article:last-child p', true) };
          await screenshot('journal-' + language + '-' + width + '-end');
          await click('#close-panel');
          await until("!document.getElementById('panel').open");
        }
        checks.push(record);
      }
    }
  }
  assert.deepEqual(errors, []);
  await rm(join(out, 'failure.jpg'), { force: true });
  console.log(JSON.stringify({ passed:true,endingLayouts:checks.length,journalLayouts:checks.filter(record=>record.journal).length,errors }));
} catch (error) {
  failure = error;
  try { checks.push({failureState:await read("({snapshot:window.lastLight3D?.snapshot(),saved:localStorage.getItem('last-light-3d-v1')})")}); } catch {}
  try { await screenshot('failure'); } catch {}
} finally {
  try { await writeFile(join(out,'report.json'),JSON.stringify({passed:!failure,testDist:root,scope:'Narrative UI from private saved-game fixtures; not a full playthrough',checks,errors,failure:failure?.stack},null,2)); }
  finally { socket?.close();chrome.kill();server.close();await exited;await rm(profile,{recursive:true,force:true,maxRetries:3,retryDelay:100}); }
}
if(failure)throw failure;
