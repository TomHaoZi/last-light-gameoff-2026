import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

// Inspect the actual collector without requiring a generated ZIP in a checkout.
// Historical releases are not copied, replaced or rebuilt by these tests.
const script=fileURLToPath(new URL('../scripts/package-3d.py',import.meta.url));
const probe=spawnSync('python3',['-I','-c',String.raw`
import runpy,sys,json,re,posixpath
m=runpy.run_path(sys.argv[1]); files=m['collect_runtime']()
missing=[]
for name,data in files.items():
    if not name.endswith('.js'): continue
    source=data.decode('utf-8')
    patterns=[r'''(?:from\s*|import\s*(?:\(\s*)?)["'](\.[^"']+)["']''',r'''new\s+URL\(\s*["'](\.[^"']+)["']\s*,\s*import\.meta\.url''']
    for pattern in patterns:
        for reference in re.findall(pattern,source):
            target=posixpath.normpath(posixpath.join(posixpath.dirname(name),reference.split('?')[0].split('#')[0]))
            if target not in files: missing.append([name,reference,target])
print(json.dumps({'files':sorted(files),'build':json.loads(files['BUILD.json']),
 'missing':missing,'game':files['game.js'].decode(),'simulation':files['simulation.js'].decode(),
 'index':files['index.html'].decode(),'classicIndex':files['classic/index.html'].decode(),
 'classicAudio':files['classic/audio.js'].decode(),'notes':files['RELEASE_NOTES.md'].decode()}))
`,script],{encoding:'utf8',maxBuffer:4*1024*1024,timeout:60000});
assert.equal(probe.status,0,probe.stderr);
const result=JSON.parse(probe.stdout);
const files=new Set(result.files);

test('release collector requires the active detailed nurse, real-door and physical-lift modules',()=>{
 for(const path of ['door-topology.js','annex-doorways.js','building-lift.js','lift-ride.js','lift-passenger.js','lift-cab.js','blood-moon.js','moon-state.js','assets/creature/archive-nurse-rounds.glb','BUILD.json','RELEASE_NOTES.md'])assert.ok(files.has(path),path);
 assert.equal(result.build.version,'3.0.0-rc.52');
 assert.match(result.build.status,/scoped verification/);
 assert.match(result.notes,/not a new complete browser campaign/i);
});
test('release collector excludes development review pages and inactive historical models',()=>{
 for(const path of ['nurse-review.html','lift-review.html','assets/creature/archive-nurse-detailed.glb','assets/creature/late-worker.glb','assets/creature/hooded-horror-woman.glb','assets/janitor/janitor.glb','assets/env/roof-strike-wrench.glb','assets/creature/archive-nurse.glb','assets/creature/kuntilanak-merah.glb','assets/creature/mourning-wings.glb'])assert.equal(files.has(path),false,path);
 assert.ok(result.files.every(path=>!/(^|\/)(?:\.tools|\.claude|node_modules)(?:\/|$)/.test(path)));
});
test('all literal relative module and asset references resolve in the packaged layout',()=>{
 assert.deepEqual(result.missing,[]);
});
test('packaged edition links and shared modules resolve at their shipped locations',()=>{
 assert.match(result.index,/href="\.\/classic\/index\.html"/);
 assert.match(result.classicIndex,/href="\.\.\/index\.html" id="play-3d"/);
 for(const name of ['player-settings.js','mobile-play.js','settings-panel.js'])assert.ok(result.game.includes(`'./${name}'`),name);
 for(const name of ['chase-score.js','mourning-audio.js','field-foley.js'])assert.ok(result.classicAudio.includes(`'../${name}'`),name);
 assert.doesNotMatch(result.classicAudio,/'\.\/3d\//);
});
