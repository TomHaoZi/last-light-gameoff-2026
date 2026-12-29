"""Package a labelled development build. Never replaces historical jam ZIPs."""
from pathlib import Path
import hashlib,json,zipfile,subprocess
ROOT=Path(__file__).resolve().parent.parent
subprocess.run(['node','scripts/verify-evidence.mjs'],cwd=ROOT,check=True)
version=json.loads((ROOT/'package.json').read_text())['version']
folder=ROOT/'releases';folder.mkdir(exist_ok=True)
runtime=sorted(p for p in (ROOT/'dist').iterdir() if p.is_file())
def standalone_runtime(name, data):
 if name == 'index.html':
  return data.replace(b'href="./3d/" id="play-3d"', b'href="https://tomhao.itch.io/last-light" id="play-3d"')
 return data
runtime_files={p.name:standalone_runtime(p.name,p.read_bytes()) for p in runtime}
dist=ROOT/'dist'
classic_audio_paths=[
 dist/'3d/time-office.css', dist/'3d/time-office.js', dist/'3d/carbon-copy.js',
 dist/'3d/motion-office.js', dist/'3d/motion-touch.js',
 *(dist/f'3d/motion-{name}.css' for name in ('office','chapters','ledger','touch')),
 *sorted(p for p in (dist/'3d/print').glob('*.webp') if p.name!='ticket.webp'),
 dist/'3d/chase-score.js', dist/'3d/west-line.js', dist/'3d/transfer-fold.js',
 dist/'3d/mourning-audio.js',
 dist/'3d/field-foley.js',
 *(dist/f'3d/{name}.js' for name in (
  'performances','strip-index','annex-calls','stride','film-sound','last-minute'
 )),
 dist/'3d/assets/dialogue/CREDITS.md',
 dist/'3d/audio/CREDITS.md',
 *sorted((dist/'3d/assets/dialogue').glob('mourning-*.m4a')),
 *sorted((dist/'3d/assets/dialogue').glob('relay-*-en.m4a')),
 *sorted((dist/'3d/audio').glob('mourning-sob-*.m4a')),
 *(dist/f'3d/audio/{name}.m4a' for name in (
  'eli-catch','eli-breath','eli-recover','boiler-release','office-ballast',
  'creature-howl','creature-alert','creature-growl','creature-grab','creature-exhale',
  'contact-strip','west-strings',
  'archive-mechanism','roof-rain','step-stone','step-grate','step-carpet','door-steel'
 )),
]
runtime_files.update({p.relative_to(dist).as_posix():p.read_bytes() for p in classic_audio_paths})
hashes={name:hashlib.sha256(data).hexdigest() for name,data in runtime_files.items()}
metadata={'version':version,'acceptance':'RELEASE CANDIDATE / FUNCTIONAL GATES VERIFIED; SUBJECTIVE AUDIO AND PHYSICAL DEVICE REVIEW PENDING','published':False,'runtimeSha256':hashes}
html=folder/f'last-light-{version}-html5.zip';source=folder/f'last-light-{version}-source.zip'
with zipfile.ZipFile(html,'w',zipfile.ZIP_DEFLATED) as z:
 for name,data in runtime_files.items():z.writestr(name,data)
 z.write(ROOT/'LICENSE','LICENSE');z.writestr('BUILD.json',json.dumps(metadata,indent=2)+'\n')
with zipfile.ZipFile(source,'w',zipfile.ZIP_DEFLATED) as z:
 for name in ['README.md','LICENSE','AGENTS.md','PROGRESS.md','DECISIONS.md','package.json','package-lock.json','index.html','.gitignore']:
  p=ROOT/name
  if p.exists():z.write(p,name)
 for directory in ['dist','scripts','tests','docs','media']:
  for p in sorted((ROOT/directory).rglob('*')):
   if not p.is_file() or p.is_symlink() or p.suffix=='.wav' or p.name.endswith('-4x.png') or '__pycache__' in p.parts:continue
   z.write(p,p.relative_to(ROOT))
 z.writestr('SOURCE_BUILD.json',json.dumps(metadata,indent=2)+'\n')
with zipfile.ZipFile(html) as h,zipfile.ZipFile(source) as s:
 assert 'index.html' in h.namelist()
 assert b'url=dist/' not in h.read('index.html')
 for name in hashes:assert h.read(name)==standalone_runtime(name,s.read('dist/'+name)),name
manifest={**metadata,'packages':{p.name:{'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'bytes':p.stat().st_size} for p in [html,source]}}
(folder/f'SHA256-{version}.json').write_text(json.dumps(manifest,indent=2)+'\n')
(folder/'SHA256.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps(manifest,indent=2))
