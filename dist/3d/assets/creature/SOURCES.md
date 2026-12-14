# Late Worker model and wardrobe

**17:59 cast.** The four people in the recollection reuse the MakeHuman-derived `late-worker-shift.glb` body, work suit and skeleton described below. LAST LIGHT adds fitted features, skin and eye shading, raised stitched trim, shaped hems, the `portrait-kit.glb` accessories, independent facial and body performances and procedural inverse kinematics. The movement is hand-directed and procedural.

The current workshop variants are `late-worker-shift.glb` and `archive-nurse-rounds.glb`. They use the licensed MakeHuman bodies and the 163-joint human skeleton described below. LAST LIGHT added the instruments, watches, sewn pouches, document and pen details, shoe fittings and fitted near and distance cuts.

**The Clerk.** In RC53 the original head from `mourning-clerk-human.glb` is a fitting form for all layers of the bandages. The jaw carries the lower bindings. The gown and cap share new procedural cotton maps. A 164th joint suspends the three links, case and dial from a fixed pin. Her watch stopped at 17:59. The service uniform, ward insignia, watch movement and face dressing were made for LAST LIGHT.

Open `art/blender/archive-nurse-rounds.blend` for the editable parts. To build the Clerk from the retained sources, run `blender --background --factory-startup --python-exit-code 1 --python art/blender/build_shift_actors.py -- nurse` from the project root with Blender 4.5.17. The build uses the `ward_*.py` modules in `scripts/blender`. Older models named below are historical sources.

`late-worker.glb` is a fitted and recolored combination of the MakeHuman Team’s human character mesh, rigging, eyes, skin and clothing. The model geometry, source textures and weights are derived from these artist assets, shared under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

- Base human `hm08`, default skeleton and weights, expression/body targets and high-poly brown eyes are from [MakeHuman at a8bc2d54ff0ac92e78ff71431b1023eda42bf482](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data). See [MakeHuman Asset License](https://github.com/makehumancommunity/makehuman/blob/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/LICENSE.ASSETS.md).
- Aged skin (`old_caucasian_male`), work clothes (`male_worksuit01`), archive suit (`male_elegantsuit01`), roof clothes (`male_casualsuit02`), shoes (`shoes04`) and teeth (`teeth_base`) are from the official [MakeHuman system assets CC0 pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). The source assets credit Data Collection AB, Joel Palmius and Jonas Hauquier.
- LAST LIGHT fitted the three original outfits, projected soot and old stains onto their texture charts, and normalized the skeleton. Blender 4.5.16 LTS was used to resculpt cheekbones, temples, lips, throat and cloth folds, and to model a caged helmet lamp, broken glasses, an archive badge, ear defenders, a respirator and its harness. Photographic skin carries new wound, bruise, vein, stubble and grime treatment. The three jobs have distinct facial asymmetry and teeth. The game's pursuit and contact poses animate the brows, eyelids, upper lips, cheeks, jaw, eyes and fingers.

The editable Blender cast is in `art/blender/late-workers.blend`. Each dressed figure has its own armature object. The file also contains the original fitting curves, sculpture shape keys, a studio camera and lights. Project-authored additions use the repository license.

The final makeup pass paints separate temple, mouth and ear wounds in reserved areas of the shared skin atlas. Oxidized trails follow gravity into individual collar, suspender and sleeve stains. The models keep their existing animation rig.

To reproduce the runtime asset, extract `assets/creature/late-worker.glb` from the rc.13 HTML5 package or use `dist/3d/assets/creature/late-worker.glb` from Git commit `d4a8669fea72197f8cad11cccdd7954f3cfc3e29`. The fitted input has SHA-256 `65493fd04d6043bf0fa713e5bc9ba687988dc8c3e3893fdba86f2bfa251f04ae`. It can also be authored from the MakeHuman data and system assets above with `scripts/export-creature-asset.py`.

Run from the repository root, with the input stored outside the destination directory.

```sh
blender -b --python-exit-code 1 -P scripts/blender/build-late-workers.py -- \
    /path/to/rc13-late-worker.glb dist/3d/assets/creature/late-worker.glb \
    art/blender/late-workers.blend
```


## The Mourning Clerk

The RC18 female limestone archivist originated as a LAST LIGHT sculpture. The editable facial mesh, slate braid, archive dress and pose pivots are in `art/blender/mourning-clerk.blend`. The current human figure and replacement wings assemble at the upper back in the game. Build scripts sit beside the editable files.

### RC24 · Archive nurse fan redesign

`archive-nurse.glb` is a LAST LIGHT fan redesign, not a Konami model and not the separately listed *Nurse of Horror*. It reuses the licensed RC19 human rig, weights, exposed skin and shoes listed below. The layered linen sculpt, folded ward cap, metal snaps, revised uniform, complexion around the wraps and baked textile maps were authored for LAST LIGHT. It does not load the old wings, and none of the shipped files were extracted from a Silent Hill game.

The editable source is `art/blender/archive-nurse.blend`. Rebuild from the retained RC19 source:

```sh
blender -b --python-exit-code 1 -P art/blender/build_archive_nurse.py
```

### RC19 · Historical human figure

The current Clerk uses the MakeHuman Team's `hm08` topology, adult female targets, default armature and skin weights, and the high-poly eye geometry from the [pinned CC0 source](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data). The photographic `middleage_caucasian_female` skin, `long01` hair, `shoes02` shoes, `teeth_base` geometry, `eyebrow001` brows and `eyelashes01` lashes are from the [official CC0 system asset pack](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html). Its source credits name Data Collection AB, Joel Palmius and Jonas Hauquier.

LAST LIGHT reshaped the adult figure in Blender, fitted an original wine-colored archive gown to the body, painted asymmetric tear paths, bruises and mineral wear onto the source skin UVs, and authored the layered garment texture. The cloth, hair, face, eyes and teeth follow a shared skeletal pose in the browser.

Open `art/blender/mourning-clerk-human.blend` to inspect the editable character. To regenerate the glTF from licensed source data, run this from the repository root:

```sh
blender -b --python-exit-code 1 -P art/blender/build_mourning_clerk.py -- \
    /path/to/makehuman/makehuman/data /path/to/unpacked-cc0-system-assets
```

### RC20 · Articulated feather wings

The wing asset adapts feather geometry and albedo grain from [Crow, by Vinish](https://vinish.dev/free-3d-models/birds) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). LAST LIGHT isolated remiges and coverts, reshaped and refitted the vanes to the Clerk's back, added a layered scapular mantle and clipped feathers, painted an ash and oil finish, and built a new six-joint rig. The adapted wing asset remains available under CC BY 4.0.

Every feather and weight group stays editable in `art/blender/mourning-wings.blend`. The runtime `mourning-wings.glb` joins them into one skinned mesh. Its material packs color, normal and roughness maps.

To regenerate, download the [source Crow GLB](https://vinish-models.pages.dev/birds/crow.glb) with SHA-256 `3c703732b064b2ae98d703963f1fbb2218750c737f7cc59819ba7c7039ae145f`.

```sh
blender -b --python-exit-code 1 -P art/blender/build_mourning_wings.py -- /path/to/crow.glb
```

### Local 2026-12-08 · Detailed ward-nurse family (not published)

Office and Crimson Archive now both load `archive-nurse-detailed.glb`, an original ward-nurse redesign using the MakeHuman CC0 foundation above. The nurse silhouette, wrapped asymmetric head, cap and fitted uniform are the horror reference; this is **not** a Konami model or an extracted Silent Hill asset. The historical assets and their credits remain retained, but Kuntilanak is no longer the active female apparition.

Editable source: `art/blender/archive-nurse-detailed.blend`; reproducible refinement: `art/blender/refine_archive_nurse.py`, with `archive-nurse.blend` retained as its input. Blender 4.5.17 LTS refines actual anatomy/cloth curvature, geometric folds, asymmetric layered wraps and weighted loose ends, textile edge thickness and roughness. Garment ease and concealed skin removal address fitted sleeve/bodice intersections. Existing UVs, licensed skin maps and weights remain. Runtime motion is procedural with IK and bounded secondary motion, not motion capture or full cloth simulation.

Measured final GLB: **31,279,284 bytes**, one 163-joint skin, 14 near meshes / **351,602 triangles**, 14 distance meshes / **84,282 triangles**. SHA-256: `dac06e5bfa59519d3c073022bfe7729fcb9527a4b0f0c398fbf880647e8e57f9`. Both variants share geometry/maps and one source request, with independent skeletons/materials. Near detail is retained during contact; distance switching uses 8/10 m hysteresis. Triangle counts are asset measurements, not a guarantee of perceived quality or performance.

```bash
blender --background --factory-startup --threads 4 --python-exit-code 1 --python art/blender/refine_archive_nurse.py
```

### RC46 follow-up · Historical Crimson red ghost (Kuntilanak Merah)

At RC46, the Red Archive actor used the separately credited red-dress model below. That runtime choice is superseded by the detailed nurse family above; the source and license records are retained.

`kuntilanak-merah.glb` is a game-ready transcode of **Kuntilanak Merah (Scary)** by [fdhlan21](https://sketchfab.com/fdhlan21), licensed [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Official page: [sketchfab.com/3d-models/kuntilanak-merah-scary-f403d41cda214c06ab6044d780463b7e](https://sketchfab.com/3d-models/kuntilanak-merah-scary-f403d41cda214c06ab6044d780463b7e). The official description: a female ghost believed to be very aggressive, dangerous and full of revenge; a rig is included.

Verified against the official Sketchfab model API on 28 Nov 2026 (Asia/Shanghai): license slug `by` (commercial use with credit), `isDownloadable: true`, `faceCount: 28630`, `vertexCount: 14016`, `animationCount: 0`, author username `fdhlan21`. The official `/download` endpoint returns `401` with `WWW-Authenticate: Token` when unauthenticated, and Sketchfab has no email-only signup. The mesh was therefore taken from the CC BY 4.0 rehost bundled in Bcube's freely playable [The Flashlight](https://www.bcube.ae/lab/the-flashlight) lab demo as `zombie.glb` ([asset](https://www.bcube.ae/lab/the-flashlight/assets/cb83f9b8b352b04b27838836.glb)), after confirming it is the same model: exactly 28,630 triangles, the original FBX node name `kuntilanak_merah_and_rig.fbx`, and a Sketchfab export wrapper. Bcube's own credit is in [THIRD-PARTY-NOTICES.txt](https://www.bcube.ae/lab/the-flashlight/THIRD-PARTY-NOTICES.txt): they re-encoded the mesh for the web, dimmed its glow, and added Mixamo idle/attack/hit clips. LAST LIGHT does not ship or play those Mixamo clips. This is not a decimated copy (unlike the rejected Blood Stained Spirit rehost of 15,977 triangles against an official 197,867).

The retained source download (meshopt + WebP + quantization, 1,034,988 bytes) is `art/sourced/kuntilanak-merah/kuntilanak-merah-source.glb`, SHA-256 `cb83f9b8b352b04b27838836720fb5833b0f4862ff46a87aa6482285056df3f5`. The runtime file is a compatibility transcode only (dequantize, 1024×1024 PNG textures, no meshopt, Mixamo clips stripped): 28,630 triangles, 30,728 vertices, SHA-256 `2c2ec2f9fb44b8839b6aa459300f3214826733088f18ea010088e449090eedee`. Reproduce with `art/sourced/kuntilanak-merah/transcode.mjs`.

The game fits the figure to a standing height of about 1.68 m, keeps the authored red dress, long hair and skin, and uses dedicated procedural horror poses (idle, rush, capture, flinch, belly-to-surface 爬墙 climb). Credit required: fdhlan21, CC BY 4.0, and the official Sketchfab URL.

A closer, higher-poly candidate that remains blocked by the same Sketchfab login wall is Blood Stained Spirit by adhamAsalah (197,867 faces). The previous Crimson mesh, Terrifying Hooded Horror Woman by Purple.Point (also CC BY 4.0; source retained under `art/sourced/hooded-horror-woman/`), was replaced because it reads as a hooded emaciated figure rather than a feminine red-dress 女鬼.
