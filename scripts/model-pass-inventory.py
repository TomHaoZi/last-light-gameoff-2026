"""Offline asset index. Python stdlib only; never execute a builder, game, or packager.
Run with python3 -I /absolute/path/to/scripts/model-pass-inventory.py [--check].
"""
import argparse
import ast
import hashlib
import json
import re
import struct
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SCENE = ROOT / 'dist/3d'
ART = ROOT / 'art/blender'
OUT = ROOT / 'docs/model-pass-inventory'

def rel(p):
    return p.relative_to(ROOT).as_posix()


def glb(p):
    raw = p.read_bytes()
    magic, ver, total, jslen, kind = struct.unpack_from('<4sIII4s', raw)
    if (magic, ver, total, kind) != (b'glTF', 2, len(raw), b'JSON'):
        raise ValueError(f'Invalid GLB header: {p}')
    data = json.loads(raw[20:20+jslen]); off = 20+jslen
    binlen, kind = struct.unpack_from('<I4s', raw, off)
    if kind != b'BIN\0' or off + 8 + binlen != total or data['buffers'][0]['byteLength'] > binlen:
        raise ValueError(f'Invalid BIN chunk: {p}')
    for v in data.get('bufferViews', []):
        if v.get('byteOffset',0) + v['byteLength'] > data['buffers'][v['buffer']]['byteLength']:
            raise ValueError(f'Invalid bufferView: {p}')
    meshes=[]; acc=data['accessors']
    for m in data['meshes']:
        triangles=vertices=0
        for primitive in m['primitives']:
            pos=acc[primitive['attributes']['POSITION']]; vertices += pos['count']
            count=acc[primitive['indices']]['count'] if 'indices' in primitive else pos['count']
            mode=primitive.get('mode',4)
            if mode==4 and count % 3: raise ValueError(f'Incomplete triangle: {p}')
            triangles += count//3 if mode==4 else max(count-2,0) if mode in (5,6) else 0
        meshes.append({'name':m.get('name'), 'primitives':len(m['primitives']), 'triangles':triangles,'positionEntries':vertices})
    nodes=data['nodes']; roots=data['scenes'][data.get('scene',0)]['nodes']; visited=set()
    def visit(i):
        if i not in visited:
            visited.add(i)
            for child in nodes[i].get('children',[]): visit(child)
    for i in roots: visit(i)
    if not any('mesh' in nodes[i] and meshes[nodes[i]['mesh']]['triangles'] for i in visited):
        raise ValueError(f'No reachable triangle mesh: {p}')
    return dict(path=rel(p),bytes=total,sha256=hashlib.sha256(raw).hexdigest(),nodeCount=len(nodes),
                meshCount=len(meshes),trianglesUniqueMeshSum=sum(m['triangles'] for m in meshes),
                defaultSceneRoots=[nodes[i].get('name',str(i)) for i in roots],meshDefinitions=meshes,
                nodeColumns=['name','meshIndexOrNull','childIndices'],nodes=[[n.get('name'),n.get('mesh'),n.get('children',[])] for n in nodes],
                materials=[x.get('name') for x in data.get('materials',[])],images=len(data.get('images',[])),
                skinJointCounts=[len(s['joints']) for s in data.get('skins',[])],animations=len(data.get('animations',[])))


def module_graph():
    # Relative ESM imports in the live game only; omit vendor implementation, tests and review pages.
    pending=[(SCENE/'game.js',[])]; paths={}; lines={}
    while pending:
        p,parents=pending.pop(0)
        if p in paths: continue
        paths[p]=parents+[rel(p)]; text=p.read_text(); lines[p]=text.splitlines()
        for s in re.findall(r'''(?:\bfrom\s+|\bimport\s*\(?\s*)["'](\.[^"']+\.js)["']''',text):
            q=(p.parent/s).resolve()
            if q.is_file() and ROOT in q.parents and 'vendor' not in q.parts:
                pending.append((q,paths[p]))
    return paths,lines


# Project-specific provenance. A retained library made by importing runtime GLBs
# is not represented as their original upstream .blend or reproducible exporter.
COLLECTED={
    '25':'roof-strike-wrench boiler-tool-chest archive-drawer-cabinet annex-steel-rack',
    '26':'boiler-cylinder boiler-maintenance-box archive-notepads annex-shipping-crate',
    '36':'boiler-service-generator archive-wall-utility-box roof-irrigation-wall-hose annex-recess-bin annex-recess-extinguisher',
}
EARLY='compressor fire-alarm records-desk dispatch-radio records-lamp roof-condenser'.split()
PH_EARLY=dict(zip(EARLY,'old_military_compressor fire_alarm metal_office_desk vintage_radio_transceiver desk_lamp_arm_01 exterior_aircon_unit'.split()))
GROUPS={
    'backrooms-annex':'backrooms-annex steamtrap ticketcase rainhead',
    'pressure-and-roof':'boiler-plant roof-plant', 'roof-garden':'roof-garden-bed roof-irrigation-header roof-nursery-box',
    'late-workers':'late-worker',
}
BUILDERS={'backrooms-annex':'build_backrooms','pressure-and-roof':'build_plant_sets','archive-nurse-detailed':'refine_archive_nurse',
    'boiler-arrival-extractor':'build_boiler_extractor','mourning-clerk-human':'build_mourning_clerk','mourning-clerk':'build_mourning_figure'}
BENCH={'janitor-service-pair','roof-strike-wrench-service','station-flow-service','station-timeclock-service','station-pressure-service'}
GROUPS['workstation-service-cabinets']='station-flow-stand station-pressure-stand station-timeclock-stand'
BUILDERS.update(dict.fromkeys(BENCH, 'build_service_bench_detail'))
BUILDERS.update({'registry-double-face':'build_registry_door','passenger-lift-workshop':'build_passenger_lift','floor-wall-profiles':'build_shell_modules','service-equipment':'build_service_equipment','workstation-service-cabinets':'build_service_cabinets'})
FACILITIES={'annex-intake-furniture','boiler-bleed-manifold','crimson-film-vault','office-postal-bureau','roof-weather-port','facility-portal-casings'}
CONTRACTS={'boiler-bleed-manifold':['SupplyUnion'], 'office-postal-bureau':['FurnishedDoorRoom'], 'crimson-film-vault':['SealedFilmVault'], 'roof-weather-port':['RoofInspectionCover'], 'annex-intake-furniture':['AnnexSlingCart','AnnexAidStand'], 'facility-portal-casings':['RegistryPortal','TransferPortal'], 'passenger-lift-workshop':['CabBody','CabLeaf','ButtonCap','LandingFrame','LandingLeaf','RoofHouse'], 'fire-shutter':['rollershutter_door'], 'boiler-arrival-extractor':['ExtractorRotor'], **{'station-'+kind+'-service':['Housing','Mechanism'] for kind in ('flow','timeclock','pressure')}}

BUILDERS.update(dict.fromkeys({'archive-nurse-rounds','late-worker-shift'},'build_shift_actors'))
BUILD_INPUTS={'janitor','roof-strike-wrench','station-flow','station-timeclock','station-pressure','archive-nurse-detailed','late-worker'}
HISTORICAL={'archive-nurse','hooded-horror-woman','kuntilanak-merah','mourning-clerk','mourning-clerk-human','mourning-wings'}


def provenance(p):
    name=p.stem; credits={'env':'env/CREDITS.md','creature':'creature/SOURCES.md','janitor':'janitor/CREDITS.md'}[p.parent.name]
    references=[SCENE/'assets'/credits]; models=[]; tools=[]; license='项目原创部分见 LICENSE'; kind='Blender 场景与构建脚本'
    pack=next((n for n,s in COLLECTED.items() if name in s.split()),None)
    if name in EARLY or pack or name=='fire-shutter':
        license='Poly Haven CC0 1.0'; kind='上游授权来源；未定位本地独立 .blend'; slug=PH_EARLY.get(name)
        if not slug:
            source=ROOT/'scripts/import-polyhaven-geometry.py'; tools.append(source)
            slug=re.search(r"'([a-z0-9_]+)'\s*:\s*'"+re.escape(name)+"'",source.read_text())[1]
        url='https://polyhaven.com/a/'+slug
        if name in EARLY:
            models.append(ART/'retained-cc0-essentials.blend');tools.append(ART/'build_retained_cc0_essentials.py');kind='本地可编辑 CC0 导入合集（非上游母版、非新雕刻）'
        if pack:
            kind='授权网格的可编辑导入合集（非上游母版）'; models.append(ART/f'polyhaven-rc{pack}.blend')
            if pack=='25': models.append(ART/'polyhaven-rc26.blend')
            tools.append(ART/('open_polyhaven_rc36.py' if pack=='36' else 'open_polyhaven_rc25.py'))
        elif name=='fire-shutter':
            kind='保留上游 glTF、BIN 与贴图'; models.append(ROOT/'art/sourced/polyhaven-doors/rollershutter_door/source.gltf')
    elif name in FACILITIES:
        models=[ART/'five-floor-atelier.blend']; tools=[ROOT/'scripts/blender/build-facilities-atlas.py'];url=None
    elif name in {'hooded-horror-woman','kuntilanak-merah'}:
        src=ROOT/'art/sourced'/name; models.append(src/(name+'-source.glb')); tools.append(src/'transcode.mjs'); references.append(src/'README.md')
        license='CC BY 4.0；署名与转码说明见本地来源'; kind='保留来源 GLB'; url=None
    elif name.startswith('station-') and name in ('station-flow','station-pressure','station-timeclock'):
        tools=[ART/'build_workstation_models.py']; kind='Blender 构建脚本；无独立 .blend'; url=None
    else:
        source=next((s for s,ns in GROUPS.items() if name in ns.split()), name); url=None
        if name=='janitor': models=[ROOT/'art/characters/janitor.blend']; tools=[ROOT/'scripts/model-janitor.py']
        else:
            candidate=ART/(source+'.blend')
            if candidate.exists(): models.append(candidate)
            tool=ART/(BUILDERS.get(source,'build_'+source.replace('-','_'))+'.py')
            if tool.exists(): tools.append(tool)
            if name=='late-worker':tools.extend([ROOT/'scripts/blender/build-late-workers.py',ROOT/'scripts/export-creature-asset.py'])
        if name in {'late-worker','archive-nurse','archive-nurse-detailed','mourning-clerk-human','archive-nurse-rounds','late-worker-shift'}:license='MakeHuman CC0 + 项目改制；见角色来源'
        if name=='roof-strike-wrench-service':
            license='Poly Haven CC0（Will Evarts，Pipe Wrench）+ 项目改制';url='https://polyhaven.com/a/pipe_wrench';models.append(SCENE/'assets/env/roof-strike-wrench.glb')
        if name=='registry-double-face':
            references.append(SCENE/'assets/surfaces/CREDITS.md'); license+='；木纹、法线与粗糙度取自 Poly Haven CC0';url='https://polyhaven.com/a/wooden_garage_door'
        if name=='mourning-wings':license='Crow / Vinish，改编件 CC BY 4.0'
        if name in ('boiler-plant','roof-plant'):license += '；材质含 Poly Haven CC0'
        if not models and not tools:kind='来源待核，不据文件名推定'; license='待核'
    for r in [*references,*models,*tools]:
        if not r.is_file():raise FileNotFoundError(r)
    return dict(kind=kind,localGeometry=list(map(rel,models)),tools=list(map(rel,tools)),credits=list(map(rel,references)),license=license,upstream=url)


def bindings(p,paths,lines):
    n=p.stem; hits=[]; url="./"+p.relative_to(SCENE).as_posix()
    dynamic={'environment-assets.js','map-dressing.js','backrooms-set.js','workstation-models.js','mourning-figure.js'}
    target=re.compile('[\'\"]'+re.escape(n)+'[\'\"]')
    for m,ls in lines.items():
        for i,line in enumerate(ls,1):
            if line.lstrip().startswith(('//','*')):continue
            if url in line:
                kind='literal-url'
                var=re.search(r'\bconst\s+(\w+)\s*=\s*new URL',line)
                if var and not any(j!=i and re.search(r'\b'+var[1]+r'\b',s) for j,s in enumerate(ls,1)):
                    kind='url-declaration-only'

            elif m.name=='creature.js' and 'loadCreatureModel(' in line and target.search(line):kind='creature-loader'
            elif m.name in dynamic and target.search(line):kind='named-plan' if 'plan.file ===' not in line else 'post-load'
            elif m.name=='plant-sets.js' and n in {'roof-plant','boiler-plant'} and "chapter + '-plant.glb'" in line:kind='chapter + -plant.glb'
            else:continue
            hits.append(dict(file=rel(m),line=i,kind=kind,source=line.strip(),importPath=paths[m]))
    return hits


# A floor may instantiate another theme's art; these are routing/visual families,
# not fabricated counts of visible instances. Checks remain pending until seen in play.
# Entries are intentionally separate from the generated mesh catalog.
FLOOR_PASS=[
 ('B2 锅炉房','持续可见','models.js:pressureManifold/servicePortal/coolingBank；visual.js:makeWall/boilerPipeRun/makeFloor/makeStation','PR-19、铆接检修门洞和冷却回流组已接入 service-equipment；墙和普通踏面保留原实例变换，换为 floor-wall-profiles。直管/落管、部分顶板、地面标记仍程序生成。'),
 ('B2 锅炉房','条件替身','environment-assets.js:plans；map-dressing.js:mountMapDressing','入口排风扇、瓶罐、工具箱、发电机等：成功挂载同名组后隐藏对应替身；工具箱底座单独绘制。'),
 ('B½ 档案转运层','混合','backrooms-set.js:planSet/previewKits/instanceSet/wallSigns；visual.js:load/makeArrivalLift','墙、地毯、格栅、灯、门、障碍等由地图实例化建模件；整套盒形预览在核心模型成功后撤除。标牌、接触阴影、纤维粒子、门洞/层门具有 Blender 装配，文字和动态指示仍由程序绘制；侧龛灭火器/垃圾桶按条件异步加入。'),
 ('F4 办公层','持续可见','models.js:archiveCeiling/handoverBoard；visual.js:makeArrival/makeWall/makeStation/makeDoorRooms','悬挂线槽与交班板接入 service-equipment；模型墙/地使用原游戏材质，保留相位与室内装饰的独立挂点。部分入口吊牌、顶板/饰条仍由程序绘制。档案普通地板和灯具另有 archive-interior 条件替换。'),
 ('F3M 红档案','混合','visual.js:makeArchiveWing/makeCrimsonLatch/load；architecture-kit.js:mountKit；mourning-figure.js','沿用 office 基础几何；侧翼面板、总线、回风口、狗腿楼梯、框叶、门闩底座有 threshold 套件；闩柄/灯/铭牌仍独立。交互门和新增小室不能仅凭共用套件判定。与 F4 共享护士，独立动作/材质。'),
 ('R3 屋顶','持续可见或混合','visual.js:makeWall/makeFloor/makeStation/makeSkyline；environment-assets.js:condenserStand','屋面板与矮墙接入 floor-wall-profiles，冷凝器支架接入 service-equipment；入口床、冷凝器、灌溉头和苗箱有对应替身。远景建筑、街面、楼脚有条件替换，天空球/雨/月亮属效果。'),
 ('锅炉夹层 · 最后的管道','程序建模及既有双手','duct-gallery.js:makeGallery；duct-spider.js:makeAranea；duct-scene.js:keeper；../duct-art.js:drawDuct','八组设备与风井独立建模。管中影有八条关节腿、阀门眼和联动口器。第一人称复用检修工双手及腕表，经典版绘制俯视像素场景。'),
 ('跨层乘梯','已接入与条件替身','lift-cab.js:LiftCab；lift-workshop.js:dressCab/dressLanding；visual.js:makeArrivalLift/makeDoor','passenger-lift-workshop 提供厢体、门叶、按钮帽和层门框叶，可替换原始盒形组；区别于出口折叠闸 service-lift.glb。屋顶头房使用独立 RoofHouse 模块；灯光、楼层显示、运动/按钮材质和井道条不等于轿厢几何；失败保留可操作替身。'),
 ('跨层通行门/小室','已接入与条件替身','visual.js:makeSceneDoors/makeDoorRooms；sourced-doors.js:mountWood/mountShutters','双面木门 registry-double-face 配合三张木纹贴图替代初始 JS 门叶，卷帘布用 CC0 GLB；门叶由现有铰点控制。SceneDoor-${id} 的框洞与 FurnishedDoorRoom 的搁架是不同装配路径，结合 facility-portal-casings、office-postal-bureau 等逐一核对；未替换或失败时仍走程序组。'),
 ('跨层角色与交互','条件替身','creature.js:createCreature/updateCreature；janitor-hands.js；mourning-figure.js','Late Worker 加载前的程序身体/头可见，成功后替换；护士使用独立加载路径，不应误记为普通工人或历史红裙替身。手、手表和屋顶扳手有 GLB；骨骼、姿态、LOD 选择仍需代码。'),
 ('玩法与光效','例外候选','visual.js:lightSource/makeClue/makeParticles；station-traces.js；air-effects.js；blood-moon.js；set-dressing.js','HUD/动态文字、光池、地面污迹、尘/汽/雨、天空、接触阴影与相位指示是可见效果，不作为实体模型完成量；牌架、机器本体、触摸得到的实物不能据此豁免。'),
 ('非画面代理','技术例外','office-phase-programs.js；visual.js:warmMourningGeometry；art/blender/build_full_map_layout.py；simulation.js','离屏着色器/网格预热、碰撞/遮挡边界、交互锚点、LOD 包围球、full-map-layout.blend 中简模和箭头均不作为成品模型。显示中的降级替身不能算不可见代理。'),
 ('Classic 2D','非 3D 实体','dist/backrooms-art.js；dist/sector-art.js；dist/backrooms-props.png','Canvas 版使用绘制与精灵资源（含建模件正交图），不是从 3D 游戏实时加载整套 GLB；保留既有 2D 架构。'),
]

def historic_filter():
    # Read the deny-list literally, never invoke package-3d.py or collect_runtime().
    deny=set()
    for stmt in ast.parse((ROOT/'scripts/package-3d.py').read_text()).body:
        if isinstance(stmt,ast.Assign) and any(getattr(t,'id',None)=='HISTORIC_MODELS' for t in stmt.targets):
            comp=stmt.value
            if isinstance(comp,ast.SetComp): deny.update('assets/creature/'+n+'.glb' for n in ast.literal_eval(comp.generators[0].iter))
        elif isinstance(stmt,ast.Expr) and isinstance(stmt.value,ast.Call):
            fn=stmt.value.func
            if isinstance(fn,ast.Attribute) and getattr(fn.value,'id',None)=='HISTORIC_MODELS' and fn.attr=='update':deny.update(ast.literal_eval(stmt.value.args[0]))
    if deny:return deny
    raise ValueError('Review packaging policy before regenerating this index')


def inventory():
    paths,lines=module_graph(); deny=historic_filter(); assets=[]
    receipt=ROOT/'docs/evidence/atelier/models.json'
    finished={(r['asset'],r['after']) for r in json.loads(receipt.read_text())} if receipt.is_file() else set()
    for p in sorted((SCENE/'assets').rglob('*.glb')):
        entry=glb(p); refs=bindings(p,paths,lines)
        nodes=entry['nodes']
        def has_mesh(i):
            return nodes[i][1] is not None or any(has_mesh(j) for j in nodes[i][2])
        entry['namedMeshSubtrees']={k:any(n[0]==k and has_mesh(i) for i,n in enumerate(nodes)) for k in CONTRACTS.get(p.stem,[])}
        status='已接入（静态条件路径）' if any(r['kind'] not in ('post-load','url-declaration-only') for r in refs) else '历史未接入' if p.stem in HISTORICAL else '已替换；保留旧件/源' if p.stem in BUILD_INPUTS else '接线待核'
        entry.update(provenance=provenance(p),references=refs,bindingStatus=status,visualStatus='待验',
                     packageRule='历史排除' if p.relative_to(SCENE).as_posix() in deny else '按当前规则收集')
        if p.relative_to(SCENE).as_posix() not in deny and (p.relative_to(SCENE).as_posix(),entry['sha256']) in finished:
            entry['provenance']['surfaceFinish']='scripts/blender/atelier_finish.py'
        assets.append(entry)
    sources=[glb(p) for p in sorted((ROOT/'art').rglob('*.glb'))]
    missing=[]
    for module,ls in lines.items():
        for i,line in enumerate(ls,1):
            for url in re.findall(r'''['"](\./assets/[^'"\s]+\.glb)['"]''',line):
                if not (module.parent/url).is_file():missing.append({'module':rel(module),'line':i,'missing':url})
    return dict(missingLiteralGLBs=missing,scope='dist/3d/assets 为当前运行资产；art 为源。排除 .git/.tools/node_modules、outputs 历史试玩、releases 与 ZIP；不解包或重复计数。',
                measurement='glTF 2.0 JSON/BIN、bufferView 界限及默认场景可达网格。trianglesUniqueMeshSum 为 mesh 定义之和，含多套 LOD/服装，不乘实例；不是帧负载，不代表外观达标。',
                references='从 game.js 遍历相对 ES 模块；literal-url、已知动态计划和章名拼接是静态证据，非网络请求/屏幕可见性证明。新调度方式须人工复核。',
                floorPassColumns=['area','classification','source (relative to dist/3d unless qualified)','family'],floorPass=FLOOR_PASS,
                runtimeAssets=assets,retainedSourceGLBs=sources,editableBlendFiles=sorted(rel(p) for p in (ROOT/'art').rglob('*.blend')))


def link(s,short=None):return f'[{short or Path(s).name}](../{s})'


def markdown(data):
    rows=['# 3D 模型资产索引','','[节点、网格、SHA-256 与逐行引用（JSON）](model-pass-inventory.json) · '+link('scripts/model-pass-inventory.py','离线生成器'),'',data['scope'],'',data['measurement'],'',data['references'],'','## 运行目录','','| GLB | 网格 / 三角 | 几何来源（源码或授权） | 游戏模块 | 接线 / 收集规则 |','|---|---:|---|---|---|']
    finished=sum('surfaceFinish' in a['provenance'] for a in data['runtimeAssets'])
    if finished:
        rows[9:9]=[f"其中 {finished} 件的文件哈希与[表面精修记录](evidence/atelier/models.json)吻合；{link('scripts/blender/atelier_finish.py','Blender 处理脚本')}。仅统计匹配项，不改变原作者署名。",'']
    for a in data['runtimeAssets']:
        p=a['provenance']; local=p['localGeometry'] or p['tools']; src=', '.join(map(link,local))
        if p['upstream']:src+=(('; ' if src else '')+f"[CC0 来源]({p['upstream']})")
        if not src: src='待核'
        mods=', '.join(link(f) for f in sorted(set(r['file'] for r in a['references']))) or '—'
        rows.append(f"| {link(a['path'])} | {a['meshCount']} / {a['trianglesUniqueMeshSum']:,} | {src} | {mods} | {a['bindingStatus']}；{a['packageRule']} |")
    if data['missingLiteralGLBs']:
        rows+=['','## 有引用、当前文件缺失','']+[f"- `{m['missing']}` — {link(m['module'])}，行 {m['line']}" for m in data['missingLiteralGLBs']]
    rows += ['','## 源目录（非游戏请求）','']+[f"- {link(s['path'])}，{s['meshCount']} mesh；{s['trianglesUniqueMeshSum']:,} 三角。" for s in data['retainedSourceGLBs']]
    rows += ['','## 楼层与可见物类别','','| 范围 | 类别 | 可定位代码 | 对象 |','|---|---|---|---|']+['| '+' | '.join(row)+' |' for row in data['floorPass']]
    rows += ['', '该索引的所有视觉状态均为**待验**。可编辑文件存在不等于可从零离线重建；源码与授权证据、设置和显示效果分别核对。','']
    return '\n'.join(rows)


def main():
    cli=argparse.ArgumentParser(description=__doc__); cli.add_argument('--check',action='store_true'); a=cli.parse_args(); data=inventory()
    for suffix,text in [('.json',json.dumps(data,ensure_ascii=False,indent=1)+'\n'),('.md',markdown(data))]:
        p=OUT.with_suffix(suffix)
        if a.check:
            if not p.exists() or p.read_text()!=text: raise SystemExit('Stale index: '+rel(p))
        else:p.write_text(text)
    assets=data['runtimeAssets']; print(f"runtime={len(assets)} sourceGLBs={len(data['retainedSourceGLBs'])} blends={len(data['editableBlendFiles'])} statuses={dict(Counter(a['bindingStatus'] for a in assets))}")

if __name__=='__main__':main()
