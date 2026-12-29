# LAST LIGHT · Progress

## 2026-12-29 · The Last Duct / 最后的管道 · RC56

- Added the return-air chase between the roof and the existing ending in both editions. The sixth chapter is also available directly for rehearsal. Eight lit forks, twelve pipe vaults, reversible fans, four overhead interceptions and a clocked double fire door.
- Added Aranea’s drop, pursuit, capture, withdrawal, mechanical score, stereo clues and written notes from Gary. Both language settings, the existing bindings and touch controls apply here.
- Chrome reached both endings on both routes in separate, fresh packaged runs. Each run had zero deaths, verified eight checkpoint writes and reloaded the ending. Revisited all 18 Classic sections. Rehearsal preserved each campaign’s fifth-junction checkpoint, including a deliberate capture and a reload. Reviewed both rehearsal mixes end to end.
- Both first-person arms are below the camera at rest, walking or moving quietly. Sprint follows heel strikes, actions lift the hands, and the roof wrench appears only during its attack. The new chapter shares the arm rig. Across the normal 3D run, the arms and tool were hidden in all 5,290 settled walking and 815 stationary samples.
- 475 tests, 320 module checks, 106 jump cases and the model inventory passed. Chrome checked 40 layout combinations and eight launches. The two 3D campaign returns each sampled 3,110 running frames at 2560 × 1440 with a 16.8 ms 99th percentile. Earlier rooms, especially the Annex, still dip. The new chapter passed 15 packaged rehearsals including light-only steering, touch rotation, save isolation, custom controls and same-sequence retests of earlier long frames. The 64 stereo cases passed. The release note records opening, interactive test and reload interruptions separately.
- See [the build record](docs/releases-rc56.md) for acceptance, archive hash and limitations. The same combined ZIP is used for the GitHub prerelease and the existing itch HTML5 channel. Physical phones and listening on headphones remain unverified.

## Additional RC56 work

The offices and service rooms include three optional recordings, a walkable lift and the folding transfer hall. The [surface and mesh record](docs/evidence/atelier/models.json) covers the 70 shipping models. The [RC55 publication record](docs/evidence/rc55/publication.json) is preserved.

## 2026-12-21 · RC55 / West Line

Both editions use a new original exploration score. Includes the watch interface, lift and movement repairs and expanded switchboard endings. [Release scope](docs/releases-rc55.md): 415 tests, 269 syntax checks and 106 jumps. Fresh ending runs predate the music change. Offline signal checks are not a listening or handset sign-off.

## 3.0.0-rc.53 · Published · 2026-12-14

Added the time office opening and two endings, motion for Gary and the Clerk, contact animation, first-person hands, rain, baked lighting and Classic’s 18 work scenes. The stamped timecard now connects the animated menus. Both editions use new sound banks and a mix of human recordings and disclosed synthetic speech.

Both checkouts produced the same 77,472,486-byte ZIP with 341 files. SHA-256 `944f869cf7f91ed632f19aefe4fba37c5a5bd2b75fea5f7999367d1b08853282`. Each passed 390 tests, 258 syntax checks and 106 jump checks. Three 1440p High first-person campaigns finished with zero deaths. One 200 ms interval on the roof lift did not repeat in the next two campaigns. A separate 216.7 ms interval occurred during concurrent video encoding. Three follow-ups after encoding peaked at 16.8 ms. Both Classic endings passed, as did an additional rescue run after respawning. [Checks and limits](docs/releases-rc53.md).

GitHub release [v3.0.0-rc.53](https://github.com/TomHaoZi/last-light-gameoff-2026/releases/tag/v3.0.0-rc.53) points to \`57d671fd\`. The downloaded asset matched. itch.io build 2707899 / upload 21215591 is live. [341/341 files and both browser entries checked](docs/evidence/rc53/publication.json). The extracted game completed both routes in both editions. The live check covered startup, switching and model delivery. No physical-phone or headphone test.

## 3.0.0-rc.52 · Published · 2026-12-12

GitHub source `070efbb4`, tag `v3.0.0-rc.52`, and the original verified ZIP were published. itch build 2687141 / upload 21215591 is live. Verified 260/260 CDN files; no new gameplay or device certification is implied. [Record](docs/releases-rc52.md). The local-only acceptance entries below are historical.

## Local Blender model workshop · 2026-12-13 · Not published

[Coverage, editable sources, real scene samples and limitations](docs/model-workshop-local.md). The local RC52 candidate includes 20 new/changed runtime GLBs; 45 unchanged active assets were separately loaded and rendered for the inventory. Cabinet and hand actions remain independent of gameplay. 288/288 tests and 189 module syntax checks passed. The extracted candidate started all five practice chapters alive and ready. Workload samples are not device FPS certification. Public GitHub/itch RC51 and its archive remain unchanged.

## 3.0.0-rc.51 · Published · 2026-12-08

Published the real-door, detailed nurse and physical lift update with explicit user authorization. GitHub game source/tag identifies `4bf96328a579b06003daf1bfb774734aca3248d3`; the public RC51 prerelease serves the 88,554,513-byte ZIP with matching server SHA-256. itch `html5` build **2639653** / upload **21215591** completed and the public page selects it. All **245/245 live CDN files** match the tested package: 243 byte-identical, two HTML entries after only the exact known itch loader injection and trailing-whitespace normalization. BUILD and the detailed nurse match exactly.

Release checks: **262 tests**, **181 syntax-checked modules**, and extracted-package five-chapter/Classic startup and asset smoke. This is not a new live-browser full campaign, human final-mix listening or physical-mobile/all-GPU certification. Source publication uses a curated fast-forward from existing remote history, retaining local originals and old releases; the public editable model is sanitized and reopened for geometry/rig/packed-image comparison. Records: [docs/releases-rc51.md](docs/releases-rc51.md), [publication receipt](docs/evidence/rc51/publication.json), [CDN receipt](docs/evidence/rc51/cdn-verification.json). Earlier local 'not published' entries below remain historical snapshots.

## Local real-door / detailed nurse correction · 2026-12-08 · Not published

The previous lift acceptance did not cover 39 decorative doors that still sat over solid walls. Those retained Office/Crimson door identities now have real decoded floor, openings and passages/staff rooms. Four Annex side doors now lead to modeled, supported rooms using shared collision/floor plans; fix the chase collision bypass, E-hint priority, side-room lighting, end-wall placement and pursuer spawning beyond the rear wall. Door states survive travel/reload. Leaf reverse faces, hardware and hinges remain modeled on return.

Both female apparition variants now use a rebuilt original CC0-derived nurse family: editable source, actual garment/head/cloth geometry refinements, fitted-shell clearance, 163-joint nurse-calibrated posing, grip/foot/contact IK and bounded secondary motion. Near/distance skins share a single source request, geometry/maps and 8/10 m hysteresis. This is not a Konami asset, mocap or full cloth simulation. Geometry counts do not establish perceived quality.

Verification: **258/258 tests**, **180-module syntax check**; **43/43 isolated browser step/E/cross/return fixtures** and **47/47 open scene-door render-geometry centre rays** (including the four earlier authored scene doors). Selected actual WebGL room/door/nurse samples, natural gaze → capture → revival, component motion inspection and a separately labeled Office render-only fixture. Not a new full browser campaign, not individually accepted full visual sequences for every door, no human audio listening or physical-mobile certification. No commit, push, package or publication. See [docs/door-nurse-local.md](docs/door-nurse-local.md).

## Local building lift / blood night / clean lighting · 2026-12-08 · Not published

The five 3D stops now share modeled lift boarding, turning, closing, travel, arrival and stepping out. The passenger and doorway use one coordinate frame; closed arrival leaves block walking through the visible plane, and destination assets hold the closed cab until ready. Boiler, Office, Red Archive, Annex and Roof can be revisited through the directory, with work, records and power retained. The completed ending has a return-through-the-exterior-door action, and exploration remains available after save reload. Early roof visits cannot mark an unfinished building complete.

Roof night now includes a textured red moon and blood-red clouds/fog. Quiet exploration has no animated film grain; close alerted creatures can introduce a subtle smoothly bounded cue, disabled by reduced effects. Stable shaft integration and moving shadow refresh replace temporal sampling/stale shadows. Compact normalized bloom removes displaced lamp/window copies; centre-weighted distant softness keeps routes in focus. Low-health/fatigue lens effects and lift/low-health/blood-night sound states are integrated. Delayed blood-night gust/siren tails are gated off in day and inside the cab.

Verification: **249/249 tests**, **176-module syntax check**, real-input Chrome travel through all five stops (including return to Boiler), zero browser errors in that run, three graphics tiers, day/night moon visibility, and a separately labelled completed-save/reentry/reload fixture. Final Browser-pane rendering confirmed the bloom cleanup and quiet/close-threat/reduced/recovered presentation fixtures. The authored simulation campaign route passes; this is **not** a new complete browser campaign playthrough. Audio graphs/cues pass bounded PCM and gating checks; **no human full-mix listening**, physical mobile, Safari/Firefox or all-GPU certification. No package, commit, push or publication. Details: [docs/building-lift-light-local.md](docs/building-lift-light-local.md).

## 3.0.0-rc.50 · Final acceptance

Reviewed the local scene-door, inertia, gaze and typography update against RC49. Fixed door render/collision alignment and fitted widths, stage-local material/texture ownership and cached shutter geometry reuse, the actual annex entrance, anti-crush behavior, air steering and edge-tile pathfinding. All 231 tests and 166-module syntax checks passed. Both endings in both editions cleared with zero deaths in the final runs, including native 1440p High 3D. Final package camera, eight layout and eight Classic fresh-start checks passed. RC50 is live as itch build 21020679; all 236 public files match the package. Native Chrome incognito confirmed both edition entries, the visible Office models and right-click phase switching. See docs/releases-rc50.md.

## Scene doors · player-operable interior leaves (RC50)

The boiler duty annex and Office oral-history wing start latched; corridor doors on the file crossing and lunch hatch start open. **E** toggles each door with the same room-door audio; closed leaves block movement and mourning sight. First opening of a story door drops a bilingual journal beat tying Gary’s handover to the space. The roof keeps its existing route without extra scene gates.

The boiler annex and service lift load MP’s CC0 roller shutter (`dist/3d/assets/env/fire-shutter.glb`, graffiti twin removed) and retract it upward. Copies fit each doorway’s leaf width, including the two-tile annex. Office passage leaves use Dimitrios Savva’s photographed wooden garage-door maps on a fitted slab and metal pull. Simple leaves remain as a loading fallback. Source glTF is in `art/sourced/polyhaven-doors/`; credits are bundled with the game.

## 3.0.0-rc.49 · Visible creatures and complete handover

Independent model loading and a safe loading/retry gate fix invisible actors after slow or failed requests. Crimson skinned-mesh culling no longer rejects its visible body. The Office has thirty real figures with reserved routes and controlled voices. Five written records complete the timeline and endings. See docs/releases-rc49.md for actual component, fault, route and performance evidence. RC49 is live as itch build 20999243. All 228 public files match the ZIP; native Chrome confirmed the visible Red Archive model and both edition entries.

## 3.0.0-rc.48 · Classic menu dismissal

The public RC47 smoke found the Classic title overlay still covering the opening and gameplay. The menu CSS matched a hidden overlay. RC48 narrows that selector and adds actual visibility and input hit-testing to startup acceptance. Eight layouts and eight startup cases passed, with a failing control against the old RC47 package. The public page serves RC48 build 20901495; both editions passed native Chrome smoke and all 227 published files match the package.

## 3.0.0-rc.47 · Release verification

Camera recentering, first-pause snapping, irregular-frame position stepping, exhausted sprint oscillation, wall-corner detection and Classic closed-door traversal have been repaired. Dark worn menus and live scene backgrounds cover both editions. Red Archive motion/contact and spring-driven garment/hair deformation passed the dedicated Chrome surface sequence. Final full-route and publication receipts are recorded in docs/releases-rc47.md.

## Kuntilanak Merah · Spider-Man crawl and motion polish

Tom playtested the fluidity remake and said the climb was not 爬行: he wanted a Spider-Man / spider crawl, then a comprehensive polish of every mode (「你不知道什么叫爬行吗，像蜘蛛侠一样的动作」「给我全面优化」). The previous cycle still read as a bipedal rock-climber — upright torso pitched onto the wall, hooks around chest/head height, reach–hook–pull–recover.

`dist/3d/mourning-figure.js` now treats wall / side / ceiling locomotion as a quadrupedal crawl. `alignCrimsonClimb` drops her into a low standoff (clearance still holds the legal pads) instead of holding the torso 55 cm out. A contralateral `spiderLimb` gait plants left hand + right foot, then right hand + left foot, in a continuous stance/swing cycle. Hip-relative IK puts all four limbs on the plane in a wide stance; `reachToward` was fixed (stale world matrix after the first bone rotate, plus a vector alias that discarded the mid-joint goal) so the plants actually land. Clearance runs before the plant so a push cannot un-stick the stance, then again after, with stronger hair and finger/toe pads. The head looks along the travel direction, never into the wall. Entering a wall eases from a stand into a four-limb crouched crawl (blend ~0.52 s), not a mere +π/2 pitch of an upright body.

Idle, rush, capture and the living gaze hold were polished in the same pass so they feel like one performance: a slower weight-shifting search, a clearer contralateral lurch without impulse snaps, and a deeper continuous wrestle. `dist/3d/visual.js` still uses the wide seek berth, then closes part of the extra 0.26 m standoff once she is flattened so in-game limbs can reach. Shared clearance helpers, 爬墙 +π/2 orientation, Office clerk path, and unused Mixamo clips are unchanged. No pads were weakened.

Studio in-between sequences (not stills) are in `docs/evidence/crimson-kuntilanak/motion/` with `continuity.json`. Contact-strip montages are in `docs/evidence/crimson-kuntilanak/motion/strips/`. Wall, wallSide, ceiling and enterWall vertex scans stay on the room side of the plane (0 through). Typical climb clearance is about 6–18 cm on walls (tightest mid-cycle ~6.3 cm) and about 12–23 cm on the ceiling. Floor hem on idle/capture can still dip ~3–6 cm; that is unchanged and is not a wall/ceiling 穿模. Pitch on enterWall eases from about 0.60 toward π/2. Refresh http://127.0.0.1:8790/3d/ to play it. `npm test` 183/183, `npm run check` 143 modules. No commit.

What is still weak, honestly: there is no cloth solve, so the dress does not drape or hang under gravity; hair follow-through is only two bones, so the long hair does not spread on the plane; this is procedural posing, not mocap. The ceiling crawl is a hanging, slightly arched cling rather than a perfectly flat spider; clearance pads keep the torso farther from the slab than a real close crawl. Limb plants are bone-pad based, so a very long finger or hem can still come close (but current studio scans are 0 through).

## Kuntilanak Merah · continuous horror performance


Tom playtested the first Kuntilanak drop and said the motions were stupid, incoherent, and short on detail (「你这些动作太蠢了，一点都不连贯，细节也不是很到位」). The official fdhlan21 mesh has no animations, so the Crimson actor was posed by switching independent `poseBone` snapshots (watch / rush / climb / capture) with almost no blending. Looking at her also took an early-return that froze the current frame like a mannequin. Climb used a plain sine for both arms, a harsh `sin**11` "snap" in the rush, and a head pitch that nodded into the wall. That is why a studio still — even a correct 爬墙 silhouette — read as a posed snapshot rather than a performance.

`dist/3d/mourning-figure.js` now keeps a per-actor motion state: mode crossfades (about 0.28–0.44 s, longer into and out of a climb), per-joint follow rates so the hips lead and the head, wrists and hair lag, and smoothed body pitch (`alignCrimsonClimb`) so she eases onto the wall instead of popping. Gaze no longer skips posing; a watched ghost settles into a living hold (breath, grip, a slow cling) while gameplay still stops her advance. Idle is a weight-shifting search, rush is a contralateral lurch without impulse clicks, climb is a reach–hook–pull–recover cycle with hip-relative IK and the head looking up the wall / along the ceiling, and capture wrestles continuously. Hair `head_end` / `headfront` bones trail the head. Shared clearance, 爬墙 orientation and the Office clerk path are unchanged. Mixamo clips from the Flashlight rehost are still not used.

Studio sequences with in-between frames are in `docs/evidence/crimson-kuntilanak/motion/` (`idle-00..07`, `rush-00..07`, `wall` / `wallSide-00..07`, `ceiling-00..07`, `enterWall-00..07`, plus `continuity.json`). Wall and ceiling vertex scans stay on the room side of the plane (0 through). The floor-to-wall batch shows body pitch easing from about 0.60 toward π/2 with no 穿模. Refresh http://127.0.0.1:8790/3d/ to play it. `npm test` 183/183, `npm run check` 143 modules. No commit.

What is still weak: there is no cloth solve, so the skirt does not truly hang under gravity on a wall or ceiling; hair follow-through is only two helper bones; climb hooks stay around chest/head height rather than a long overhead rock-climber reach. This is still a procedural performance on a mesh that shipped with zero clips, not authored motion capture.

## Red Clerk replacement · Kuntilanak Merah (CC BY 4.0)

Replaced the Red Archive actor with a legally obtained mid-poly red-dress female ghost. The Office clerk still uses RC46 `archive-nurse.glb`. Shared wall/ceiling clearance, floor plant, crimson rush radius and 爬墙 climb posing are kept and retargeted onto the new Mixamo-like rig.

Model: [Kuntilanak Merah (Scary)](https://sketchfab.com/3d-models/kuntilanak-merah-scary-f403d41cda214c06ab6044d780463b7e) by fdhlan21, CC BY 4.0, 28,630 triangles, 30,728 runtime vertices, 1024×1024 PNG textures, authored red dress and long hair, included humanoid rig. Official Sketchfab API (28 Nov 2026, Asia/Shanghai) confirms license slug `by`, `isDownloadable: true`, `faceCount: 28630`, `animationCount: 0`. Unauthenticated official download still returns 401 (`WWW-Authenticate: Token`). The mesh was taken from Bcube's CC BY rehost in [The Flashlight](https://www.bcube.ae/lab/the-flashlight) (`zombie.glb`, [asset](https://www.bcube.ae/lab/the-flashlight/assets/cb83f9b8b352b04b27838836.glb), credited in [THIRD-PARTY-NOTICES.txt](https://www.bcube.ae/lab/the-flashlight/THIRD-PARTY-NOTICES.txt)) after verifying it is the same model (exact 28,630 triangles; original FBX node `kuntilanak_merah_and_rig.fbx`), not a decimated copy. The rehost's added Mixamo idle/attack/hit clips are not shipped or played. Runtime file is a compatibility transcode only (dequantize + PNG, no meshopt): `dist/3d/assets/creature/kuntilanak-merah.glb`, SHA-256 `2c2ec2f9fb44b8839b6aa459300f3214826733088f18ea010088e449090eedee`. Credits are in `dist/3d/assets/creature/SOURCES.md`.

This is a mid-poly horror 女鬼, not a 197k photoreal 精模. It reads as a feminine figure in a tattered red dress with long black hair and a pale, blood-marked face — a classic Southeast Asian kuntilanak / 红衣女鬼 — rather than the previous hooded emaciated crone. A closer candidate remains blocked by the Sketchfab login wall: Blood Stained Spirit by adhamAsalah (197,867 faces). The unofficial 15,977-triangle Blood Stained Spirit rehost stays rejected. Home Sweet Home / Belle assets were not used. The previous hooded-woman source is retained under `art/sourced/hooded-horror-woman/` but is no longer the Crimson runtime mesh.

The figure is fitted to about 1.68 m. All visible motion is the dedicated horror pose set (watch, rush, capture, flinch, contralateral reach-and-hook 爬墙). Wall travel still uses +π/2 belly-to-surface pitch, not 走墙. Shared clipping helpers (`clearCrimsonSurface`, `keepCrimsonOffSolids`, `plantCrimsonOnFloor`, extra wall standoff, crimson-only 0.42 rush radius) stay in place, with the head pad described as hair volume rather than a hood. Studio proof: `docs/evidence/crimson-kuntilanak/`.

## Red Clerk replacement · Hooded Horror Woman (CC BY 4.0)

Replaced only the Red Archive actor with a legally obtained mid-poly horror woman. The Office clerk still uses RC46 `archive-nurse.glb`. Wall/ceiling contact, gaze freeze, spatial voice and save/latch behavior are unchanged.

Model: [Terrifying Hooded Horror Woman](https://sketchfab.com/3d-models/terrifying-hooded-horror-woman-f59d17be392f4494a5b85d927df48ffd) by Purple.Point, CC BY 4.0, 39,986 triangles, 30,228 vertices, 1024×1024 texture, native `Run` clip (0.5 s). Official Sketchfab API (28 Nov 2026, Asia/Shanghai) confirms license slug `by`, `isDownloadable: true`, and the same face count. Unauthenticated official download still returns 401 (`WWW-Authenticate: Token`). The mesh was taken from the CC BY rehost [models.codelove.in/library/ghosts/hooded-horror-woman.glb](https://models.codelove.in/library/ghosts/hooded-horror-woman.glb) after verifying it is the same model, not a decimated copy of a different work (unlike the rejected Blood Stained Spirit rehost). LAST LIGHT did not use the rehost's extra male locomotion clips. Runtime file is a compatibility transcode only (dequantize + PNG, no meshopt): `dist/3d/assets/creature/hooded-horror-woman.glb`, SHA-256 `89a1cd18a707cfc32b15df71e23769d677c37a2a3336c724e0825c6590723508`. Credits are in `dist/3d/assets/creature/SOURCES.md`.

Closer 精模 that remain blocked by the same Sketchfab login wall: Blood Stained Spirit by adhamasalah (197,867 faces, best Asian-horror match); Vampire Lady of the Shadows by Ar3Designer (314,898 faces, not rigged); Ghost Woman A-Pose by FLUXIUM3D (49,970 faces); Kuntilanak Merah (Scary) by fdhlan21 (28,630 faces, rigged, red dress). Rejected as the wrong kind of asset even though they can be downloaded: the itch.io / Vitaliy Melnikov Halloween pack (sheet ghost); Vit S. stylized witch (Fortnite-like, not a 女鬼); PSX/low-poly packs. Home Sweet Home / Belle assets were not used.

The Red Archive figure is fitted to about 1.68 m and keeps the authored black dress. The bundled native `Run` clip (0.033–0.5 s) is not played: it is too short for a close, and the MakeHuman-style procedural remaps read as the wrong body. All visible hooded-woman motion is now a dedicated horror pose set. Credit still required: Purple.Point, CC BY 4.0, and the official Sketchfab URL.

## Hooded Horror Woman · climb and horror motion remake

The user rejected every new hooded-woman motion and required wall travel to read as climbing (爬墙), not walking along the wall (走墙). The motions were also to be as frightening as the figure allows.

What was wrong: attach played the model's 0.5 s `Run` clip while closing, which popped rather than rushed. Idle, capture, flinch and surface posing were the Office MakeHuman Euler set remapped onto a Mixamo-style Y-along-bone rig, so the neck, arms and gait were the wrong shape. Gaze freeze returned before surface posing once the actor had been posed, so an unobserved climb rotated the group to stand on the wall while the limbs stayed in a floor idle — walking on the wall. Extra male locomotion clips from the rehost pack were inspected and were not applied to this female model.

What changed, in `dist/3d/mourning-figure.js` only, behind `poseCrimsonFigure`. The Office clerk is still `archive-nurse.glb` with the original pose path. Crimson now has its own idle (`poseCrimsonWatch`: twisted ribs, cocked neck, uneven arms), rush (`poseCrimsonRush`: lurch, head snap, asymmetric drag; no mixer), capture (`poseCrimsonCapture`) and flinch (`crimsonFlinch`: larger head, torso and arm snaps, no jaw morph). Wall and ceiling use `alignCrimsonClimb`, which pitches the body +π/2 so the belly faces the surface and the head travels along it, plus a contralateral reach-and-hook / opposite-foot push cycle with IK targets on the contact plane (`poseCrimsonClimb`, `reachToward`). Ceiling contacts use the downward room normal as the outward axis, not a walk sine on an upright body. Gaze can still freeze a watch or a held climb pose, but it no longer skips climb posing.

Proof, 28 Nov 2026 (Asia/Shanghai): `npm test` (183 tests) and `npm run check` on the Mac mini. Close-ups of the same pose functions used in-game are in `docs/evidence/crimson-hooded/hooded-studio-{idle,rush,wall,ceiling,capture}.png`. The wall studio frame shows belly-to-surface climbing with the head traveling up the wall, not standing on the wall as a floor. In-game captures: `hooded-idle.png`, `hooded-climb-ceiling.png`, `hooded-capture.png`. Home Sweet Home assets were not used. No git commit or push.


## Red Clerk replacement · official Sketchfab login still required

User wants a sourced high-detail *Home Sweet Home* female ghost for the Red Archive only. Official HSH / Yggdrazil assets were not used and will not be used; the [Steam listing](https://store.steampowered.com/app/617160/Home_Sweet_Home/) reserves those rights. No authorized Belle/HSH package exists for reuse. Game files remain the RC46 `archive-nurse.glb` dye for the Red Clerk; no replacement mesh was bundled.

Verified on the official Sketchfab model API (license slug `by`, commercial use allowed with credit, `isDownloadable: true`), 28 Nov 2026 (Asia/Shanghai):

- Preferred 精模: [Horror Ghost Character - Blood Stained Spirit](https://sketchfab.com/3d-models/horror-ghost-character-blood-stained-spirit-ed1a90be19404450935720f7abaae471) by adhamasalah, CC BY 4.0, 197,867 faces, long hair and blood-stained robe, Asian-horror mood. Official API reports `animationCount: 0`; rig not inspectable until the package is obtained.
- Rigged cultural-mood alternative: [Kuntilanak Merah (Scary)](https://sketchfab.com/3d-models/kuntilanak-merah-scary-f403d41cda214c06ab6044d780463b7e) by fdhlan21, CC BY 4.0, 28,630 faces, author states a rig is included. Mid-poly, not as refined as the model above.
- High-poly but Western gothic: [Vampire Lady of the Shadows](https://sketchfab.com/3d-models/vampire-lady-of-the-shadows-aef7fdf7f2c4421d9f43e51c8961ed23) by Ar3Designer, CC BY 4.0, 314,898 faces, formal gown, no baked animations listed.

Rejected or unusable for this pass: Phasma the Ghost (stylized cartoon, wrong art direction); fdhlan21's other *Kuntilanak* (Sketchfab Free Standard, not CC); copyright-character or likely game-rip listings; BlendSwap "Creepy girl" (child character); itch.io Mohini / Krasue / LOWHO packs (licensed, but low-poly/PSX, not 精模); the unofficial [models.codelove.in](https://models.codelove.in/models/ghosts-blood-stained-spirit/) rehost of Blood Stained Spirit (decimated to 15,977 triangles / 369 KB, static, not the official 197k source — not downloaded).

Blocker: official Sketchfab download requires a signed-in free account. Unauthenticated API download returns 401 (`WWW-Authenticate: Token`). This machine's Chrome is not logged into Sketchfab (page shows LOGIN / SIGN UP and a Download 3D Model button). No Sketchfab package was saved, and Blender is not currently installed under `/Applications`. After a free Sketchfab login in this Chrome, download Blood Stained Spirit from its official page, credit adhamasalah under CC BY 4.0, inspect the rig, and retarget only the Crimson actor. Keep Office appearance, wall/ceiling contact, gaze freeze, spatial voice and save behavior intact.

## RC46 · True UHD and archive geometry/access

Preview `http://127.0.0.1:8788/`; [package, evidence, reproduction](docs/releases-rc46.md). Nine Blender model families, 258 real red archive placements; use/close/reopen shutter with collision/occlusion, walk both stair flights with smoothed camera and real elevation. Desktop Chrome verified 3840×2160 scene target and presentation canvas. Normal/complete results independently reopened after both zero-death routes. 180 tests and 142 syntax-checked modules. Next: remaining older asset close-ups and continued UHD/real-device frame pacing. Fixed UHD is not a locked 60 FPS on this machine.

## RC45 · HD scene handoffs and archive expansion

Preview `http://127.0.0.1:8787/`; [package, media, commands and evidence](docs/releases-rc45.md). Exact-package Chrome: native 1920×1080 archive opening, animated exit, Annex opening; keyboard walked the new eastern wing past the old boundary; 178/178 connected floor tiles. Normal and complete zero-death routes, old gaze/capture/revival and save/Classic round-trip passed. `npm test` 177/177, `npm run check` 139 modules. Next: physical phone pacing and larger-map close-up sweep; no claim of physical or whole-map sign-off.

## RC44 · Clerk surface locomotion and human speech

RC44 preview http://127.0.0.1:8786/. Red Clerk has four-position surface transition with deterministic 120 Hz state, geometric wall targets, continuous 3D orientation and two-joint contact pose fitting. Red gaze stops locomotion, with rare short local flinches. Brief spatial English speech reuses credited human BlueSiren recordings; Chinese subtitles verified. Chrome confirmed wall/ceiling poses, height/travel, stationary twitch, spatial cue and drop/capture/revival. [RC44 evidence](docs/releases-rc44.md). 175 unit tests/138 modules. Use the exact ZIP for future verification; phone and human listening sign-off remain open.

## RC43 · Uniform-only dye and close-up character pass

RC43 at http://127.0.0.1:8785/ dyes only the three non-emissive uniform finishes; all other materials are equal between the two Clerk versions. Rebuilt sleeves, cuffs, placket stitching and wrap edges in the editable Blender source, added irregular skin pores and 2K cloth/skin details, and authored separate performance beats for waiting, recognition, lunge, braking and capture. Red's whole-pose freeze remains authoritative. Exact ZIP hash `3a226c6d1e406ad35541efdb7a06d81d5df9aeaf09e22a0b2b191e0efdb739b3`; [commands and proof](docs/releases-rc43.md). Main remaining limitation: 15 MB larger package, not yet checked on a physical phone.

## RC42 · The Red Archive and Clerk movement

Playable at http://127.0.0.1:8784/. After the ordinary Office, a fixed-night archive requires releasing two latches while holding an unchanged, red-material Clerk in the camera frame. Off-screen she rushes; visible again the rig freezes where it was. Original Clerk animation and rule remain separately verified; new rig motion has asymmetric steps, shoulder drag and interrupted head tilt. Office ABC and the six campaign evidence records remain independent of the new stage. 170 tests/134 modules. [RC42 commands and evidence](docs/releases-rc42.md).

## RC41 · Pick any 3D chapter

Title/pause/ending chapter picker, bilingual route cards, touch support, independent practice state and safe return to campaign. RC41 preview `http://127.0.0.1:8783/`; both exact-ZIP endings and mobile HUD regression passed; 167 tests/131 syntax-checked modules. See [RC41 build and verification](docs/releases-rc41.md).

## RC40 · Save safety, close-up animation and 1440p rendering

Both editions protect newer saves from stale tabs and read the latest save before resuming. The touch layout protects live HUD hit areas. The Clerk has refined facial contours and hand geometry. The opening, death/recovery and ending use synchronized staging in each edition. Boiler room prop batching preserves original models, textures and lighting. [RC40 verification](docs/releases-rc40.md).

## RC39 · Exact-package closeout

Both fresh endings replayed on the unchanged ZIP; zero deaths, saves reopened, returned from Classic. Fixed the combined mobile test's false reload; real refresh + two orientation changes + reset now ends with all six input moves and 0.39 rad yaw in Chrome emulation. Saved actual stereo master recordings of the full 3D complete route and standard/reduced Clerk encounters in both editions with no measured sample clipping. Rechecked 2,341 architecture mounts, 36 Annex groups, wall/socket fits and roof corner/splice phase checks; sampled later Annex and rooftop views separately from geometry assertions. 154 tests/124 modules. [Commands, audio and evidence](docs/closeout-rc39.md). Open gates: physical iOS/Android, listening by ear and remaining point-by-point visual review. No publication.

## RC39 · Localized wounds and close-contact performance

Live http://127.0.0.1:8781/ matches final extraction `/tmp/ll-rc39-final.2A6Z87/site`; ZIP SHA-256 `ee529c611e8912ad512e86799f07f516b13635f000d84ccee59414bbbf548d28`. Added pose-stable wound masks on skin, wrappings, teeth and knuckles, asymmetric facial pulls, uneven stride, first-person hand transfer, local blood droplets and short sound layers. Classic gains pixel wounds/contact effects. Simulation/levels byte-match RC38. 154 tests, 123 modules; both fresh zero-death journeys with 28 obstacles each and save/Classic round trip; 3D/Classic capture, roof combat/recovery, Chrome mobile layout, normal/reduced effects and English voice checks passed. Read `docs/contact-horror-rc39.md` and `docs/evidence/rc39/`. Next: full mix listening, physical phone/tablet checks, and continue detailed visual review across remaining placements.

## RC38 · Rooftop loop and apparition performance

Live local preview http://127.0.0.1:8780/ matches `/tmp/ll-rc38-final.mQz4fu/site`; ZIP 60,144,333 bytes SHA-256 `5a92e5580c02826559c59ba2c76f3858bce8480ad6ddfb714099b2007fd17da7`. West lower day catwalk, upper night lookout, separate optional evidence/lighting, all old markers and stable ghost seeds. Both real Chrome endings zero-death, saved/reopened and Classic round trip; from RC37's 79 tiles/eight shifts to RC38 56 (normal) or 68 (complete) tiles/one shift on the audited routes. Real fall/recovery and combat passed. Added Clerk recognition/charge/recoil and timed foley, Annex vault pose/spatial foley, and Classic alert/search/charge portrayal. 151 tests/121 modules. Chrome mobile swipes passed both orientations, concurrent stick and after a separate touch-close/rotation. Longer edit/reload/twice-rotate/reset probe delivered no final pointer events; retry that combined sequence on a physical phone/tablet, then review the mix by ear and continue the all-placement geometry sweep. Evidence and exact commands: `docs/roof-loop-rc38.md`, `docs/evidence/rc38/`.

## RC37 · Ash Front and mobile HUD

Verified exact extraction `/tmp/ll-rc37-ash.qtvsWQ/site` (60,141,971 bytes, SHA-256 `78d284fa11375aeef13318151620ec6a964c547101712f54103e73bcd2452bf3`) at http://127.0.0.1:8779/; earlier previews preserved. Low roof cloud ceiling and cold backlighting retain path lighting; worker listening/closing/recoil blends coordinate hands, face and spatial breath. Round 3D touch controls can be moved and resized per orientation. 150 tests/121 modules; both fresh zero-death endings, reopened saves and Classic round trip; rooftop day/night, combat, fall/revival, English voice, HUD drag/scale/reload/multitouch/reset passed. Touch swipe was not verified: CDP touches on the canvas produced no yaw. See `docs/ash-front-rc37.md`, `docs/evidence/rc37/`; exact-route logs are `complete.log` and `normal.log` beside the extraction. Next: reproduce swipe on a physical device against RC36, then reduce mandatory roof backtracking and extend creature choreography beyond workers. Full listening remains open.

## RC36 · Fitted CC0 service props

Exact local preview http://127.0.0.1:8778/ serves RC36 (60,135,922 bytes, SHA-256 `a44bf147613c3ab59ceb640169464bcc6b6660b90855ae97cbca7aa97cbf879b`); RC35/8777 preserved. Imported five official Poly Haven originals with 1K maps across 17 locations, adjusting hose, utility box and Annex props after actual rendered review. Annex props clear the corridor by ≥0.59 m. Both zero-death endings, persistence, real Annex fall/recovery, roof combat/touch emulation and English speech passed. See `docs/online-models-rc36.md`, `docs/evidence/rc36/` and editable `art/blender/polyhaven-rc36.blend`. Next online wave: assess `power_box_01`, `industrial_pipe_lamp`, `small_oil_can_01` and `ladder_sectioned_01`, preferring real replacement targets and reducing texture payload before increasing kit count. Full visual sweep, device touch, and listening sign-off are open.

## RC35 · City streets and straight fascia joins

Exact local preview http://127.0.0.1:8777/ serves RC35 (45,813,020 bytes, SHA-256 `3f716175a9204e71784312ccd98c560ac06338a1ff986b0eccb4fa4c3952294d`); RC34/8776 preserved. Added ring boulevard, 29 city lots, 58 streetlights, 116 tower foundations and 112 roof straight splices. Three walked skyline points in both phases; all final geometry families and below-roof bounds, forced GLB failure, 336 straight-splice rays and actual fall/revival passed. Map mount audit: 2,318 kit placements in the main maps and 34 named transfer instance groups. Both exact-package campaigns, annex recovery/sidewall, combat/emulated touch and English voice in both editions passed. See `docs/city-and-fascia-rc35.md` and `docs/evidence/rc35/`. Remaining: use `whole-map-mounts.json` for the visual placement queue, prioritizing unsampled interior wall bays and later transfer recesses; complete physical touch and full AV review on appropriate devices. No claim of universal visual approval or publication.

## RC34 · Closed roof fascia corners

Exact local preview http://127.0.0.1:8776/ serves RC34 (45,715,123 bytes; SHA-256 `a8afa52e4d714f5ddfc164995bc297d009f8cfe750c998d9e8416db3af29ba29`); RC33/8775 preserved. All 25 convex fascia intersections now have lapped drip and soffit returns (17 editable Blender parts, five runtime batches). All 150 corner rays hit the new metal/return; all three phase neighbors retained correct visibility in both phases. Actual walk-off at roof 22/2 fell and revived, both campaigns finished zero deaths, and transfer recovery/side-wall, roof combat/touch emulation and both editions' English speech passed. See `docs/roof-corners-rc34.md` and `docs/evidence/rc34/`. Next: walked south-landing shots show blank ground and ungrounded-looking tower feet. Probe west/east perimeter sightlines and consider modeled city-base roads/lots; also inspect remaining straight fascia splices. Whole-map close-up acceptance, physical touch, and full AV remain open.

## RC33 · Boiler controls and archive wall fit

Local preview http://127.0.0.1:8775/ serves exact RC33 (45,679,908 bytes; SHA-256 `935c9bce9df5d701b0f8d41d9e3f445136a511cc73ae175f1c164ccbaf6fef47`); preserved RC32 and earlier. Resolved the 11 boiler junction-block overlaps, five archive sash conflicts and one decorative door conflict. Modeled five sign trays and raised the cabinet-side plaque; 705 mounted geometry samples plus 145 separate socket samples clear. Both zero-death endings, persistence, roof combat/touch emulation and English speech in both editions passed using the independent ZIP extraction. See `docs/wall-fit-rc33.md`. Next: inspect the 25 convex roof fascia seams in `docs/evidence/rc33/next-roof-edge-candidates.json`, starting with the three phase-adjacent edges. Review underside and reachable skyline angles; whole-map acceptance, physical touch and full AV remain open.

## RC32 · Wall fit and edge finishes

Local preview http://127.0.0.1:8774/ serves exact RC32 (45,668,229 bytes; SHA-256 `502ac617d2047d99133dd2b59eb9a2f3959f943ae9267d0b4a668e171e1dbc27`); preserved RC24–RC31. Fixed socket/board overlap and removed the duplicate sash at archive north wall 9/0; all 145 socket rays now clear. Added 68 visible stitched edges, 22 clipped recess bars and one roof inside return. Chrome exact package, both zero-death endings, phase clearance, falls/revival, roof combat/touch emulation and English speech in both editions passed. See `docs/fit-rc32.md` and `docs/evidence/rc32/` for commands, screenshots and logs. Next: side-on check of the one door-surround candidate, five sash candidates and eleven boiler controls (`docs/evidence/rc32/fit-review-candidates.json`), then reachable skyline/perimeter joints. Physical mobile, full AV and per-placement close-ups remain open.

## RC31 · Interior electrical and seam details

`releases/last-light-3d-3.0.0-rc.31-html5.zip`: 45,645,277 bytes, SHA-256 `63239bde79717503e999808ee21b61a252beaa95bf5834bc3580e58bfa221f16`. [Port 8773](http://127.0.0.1:8773/) serves `outputs/local-play/rc31/site` (PID 26881 at launch), identical to `/tmp/ll-rc31.7C9szs/site`; RC24–RC30 hashes and preview ports preserved. `art/blender/detail-rc31.blend`: 11 roots, 130 editable parts. Actual mount counts, sampled camera checks and both endings verified on the exact bytes. Mounted mesh rays found ribs on 184/184 neutral roof tiles and no neutral underside mesh at 32/32 phase cells. Annex airborne phase swap altered fitting visibility in the same group as the bridge; capture, two intentional falls and revival still worked. Both full routes: nine stations, 28 obstacles, zero deaths, endings survived reload/Classic round trip. Roof battle with emulated landscape touch, English speech in both editions, 144 unit tests and 115 syntax-checked modules passed. [Commands and evidence](docs/detail-rc31.md).

Next: start the placement-level interference sweep, first at the archive arrival socket/shelf and door jambs on wall seams; then finish secondary carpet and recess borders, inspect all roof corner joints, and verify reachable skyline viewpoints by coordinate. Whole-map close-up, physical touch and full AV sign-off still open.

## RC30 · Utility, threshold and distant-city families

`releases/last-light-3d-3.0.0-rc.30-html5.zip`: 45,579,961 bytes, SHA-256 `5ba016e04a6f3dcd718907f3b9dad7655943b077135d4fb760faecca0748925d`. [Port 8772](http://127.0.0.1:8772/) serves `outputs/local-play/rc30/site` (PID 21770 at launch), verified identical to `/tmp/ll-rc30-final.7bE1V8/site`. RC24–RC29 hashes and independent preview origins verified unchanged. Blender kit `art/blender/utilities-rc30.blend`: ten assemblies, 187 mesh parts. Exact-package camera/mesh pass verified 19 pipe bends, 67 stops, 41 firestops, 13 lamps, 68 distant buildings, two-sided fixed pit edges and floor seam, 28 transfer crossings; final flange clears old beam in real camera. Both exact-package campaigns completed nine stations and 28 obstacles with zero deaths, retained both endings through reload and the Classic round trip, and verified all six record models on the complete route. In separate checks: deliberate capture, both missed-gap failure paths and checkpoint recovery; roof combat and emulated touch; 3D and Classic English speech with Chinese UI. `npm test`: 144 passing; `npm run check`: 115 modules. [Evidence](docs/utilities-rc30.md).

Next: inventory active wall/ceiling and panel-junction placements; replace old electrical plates, conduit and ceiling fixtures, then run placement/overlap checks under both phases. Also inspect roof underside fields, inside corners, annex wall material joins, physical touch and full AV.

## RC29 · Junctions and landings

`releases/last-light-3d-3.0.0-rc.29-html5.zip`: 45,505,431 bytes, SHA-256 `7978e693e08af6f150df004173b7e71cec56894f384b091f496826a88c56f8a0`. [Port 8771](http://127.0.0.1:8771/) serves `outputs/local-play/rc29/site` (PID 14833 at launch), verified identical to `/tmp/ll-rc29-final.Bhwb6o/site`; RC24–RC28 hashes and ports preserved. New editable kit `art/blender/junctions-rc29.blend`: eleven assemblies / 107 parts. Standalone close-up run verified all mount counts and phases, wall collision at the doorway, leaf motion against static casing, and 28 obstacle crossings. Exact ZIP normal and complete endings passed with nine stations, 28 obstacles and zero deaths, including the complete retest with screenshots of all three landings; saves reopened and survived the Classic round trip. Roof combat/emulated touch, Classic English playback and deliberate transfer capture/revival also passed. `npm test`: 144 passing; `npm run check`: 115 modules. [Evidence](docs/junctions-rc29.md).

Next: boiler elbows and penetrations, annex pit-mouth nosings and floor transition seams, rooftop fixture housings and sightline audit of coarse skyline. Then run the placement/overlap sweep, physical touch and AV review; don't treat family coverage as close-up sign-off.

## RC28 · Hazards, archive floor fit and evidence details

The exact archive `releases/last-light-3d-3.0.0-rc.28-html5.zip` (45,409,575 bytes, SHA-256 `22f2264657dde5e4efeebdc0fcc86bbaeb44d1633178beca09b9b03fed3fc495`) is extracted to `outputs/local-play/rc28/site`, served on [8770](http://127.0.0.1:8770/) (PID 11540 at launch). RC24–RC27 archives and origins are unchanged. `art/blender/inspection-rc28.blend` and its builder hold two grate families for all eight placements, three stands and six records. Close-up review found missing visual slabs beneath both archive hazards; corrected `archive-interior.js` to identify phase bridge tiles by kind, not generic phase metadata. Corrected shape does not change collision. Final-package outlet, combat, and Classic sound checks passed. Both fresh campaign routes completed nine stations and all 28 obstacles with zero deaths; collection of all six records hid the corresponding models, and both endings survived reload and Classic round trips. `npm test`: 144 passing; `npm run check`: 115 modules. [Evidence and commands](docs/inspection-rc28.md).

Next: audit wall/ceiling/lift junctions by family; build landing threshold and corner-cap assemblies before closing the seam checklist. Then address roof coping/underside and transfer-floor joinery.

## Verified local candidate · RC27 close-up architectural geometry

[RC27 preview](http://127.0.0.1:8769/) serves `outputs/local-play/rc27/site` (PID 9962 at launch). `releases/last-light-3d-3.0.0-rc.27-html5.zip`: 45,270,865 bytes, SHA-256 `845477bb07e1366fa3c0bba5f21705e88e522d5f0afab5b4299d36894b6d1d54`. Earlier ZIP hashes and preview ports remain unchanged.

Nine editable modules in `art/blender/architecture-rc27.blend` replace the repeated boiler louvers/saddles/unions, archive sashes/door surrounds, 155 roof fascia segments, all 81 phase deck tiles in the main maps, and the lining of all 12 annex shafts. Verified on the extracted package: both endings from fresh Chrome profiles, nine stations and 28 obstacles per run, zero deaths, reload and Classic round trips, real phase and mesh assertions, roof combat/revival, emulated touch and English recordings in both editions. `npm test`: 144 passing; `npm run check`: 114 modules. [Close-up evidence and commands](docs/architecture-rc27.md).

Full-detail acceptance remained open after RC27. RC28 above covers hazards and records; wall/floor/ceiling junctions, coping and roof undersides, and annex trim still need the same review. The [detail register](docs/detail-register.md) keeps remaining source locations and the close-up criteria explicit.

## Verified local candidate · RC26 geometry across all four areas

[RC26 preview](http://127.0.0.1:8768/) serves the exact release extraction from `outputs/local-play/rc26/site` (PID 8168 at launch). `releases/last-light-3d-3.0.0-rc.26-html5.zip`: 45,026,365 bytes, SHA-256 `156424c2dcf499213a031e19c9b7442d04ee9cff945f2b31ee4b8684f8a8e5eb`. Both earlier preview ports and archived ZIP hashes remain unchanged.

Whole-route batch: 127 repeated boiler/archive props, all seven annex crate hurdles, 13 nursery saddles, seven fascia brackets, and 48 modeled midground buildings. `art/blender/full-map-layout.blend` is a separate editable four-area spatial reference; reopened in Blender to verify 1,072 objects and 87 phase-specific floor pieces. Asset-level evidence and layers are in [the RC26 map record](docs/geometry-map-rc26.md). On the exact ZIP, Chrome completed nine stations, all 28 transfer obstacles, six records and the complete ending with zero deaths; reload and Classic round trip preserved the ending. Roof keyboard/mouse combat, checkpoint recovery, emulated touch and English audio in Chinese UI still pass. `npm test`: 144 passing; `npm run check`: 113 modules.

Next: replace the boiler wall vent and pipe junctions and archive window/door surrounds, then inspect all architectural junctions, roof edges/undersides and annex trim close-up. This is map-wide coverage, not every detail finished. RC26 normal ending was not replayed; physical mobile and full audiovisual sign-off remain open.

## Verified local candidate · RC25 roof combat and online geometry batch

`releases/last-light-3d-3.0.0-rc.25-html5.zip` is 36,693,291 bytes, SHA-256 `02fa6671e322ab95c32f6a9720535a718abede109d4d2f85ec2651ddfa7be3f0`. The [RC25 preview](http://127.0.0.1:8767/) serves its exact extraction from `outputs/local-play/rc25/site` (Python PID 5361 at launch). The 8766 RC24 session and its archived bytes remain unchanged.

Four CC0 Poly Haven imports (roof wrench, boiler tool chest, office drawer cabinet, transfer rack), the original Blender wall extractor and the new janitor grip are visible in play. Both editions now use only English speech; the ZIP excludes the Mandarin takes. 144 tests and 110 syntax checks pass. Exact-package Chrome played both endings from fresh saves (9 stations, 28 obstacles, zero deaths), checked reload and Classic round trip, demonstrated English audio with Chinese UI, and exercised roof keyboard/mouse combat, checkpoint reset and emulated touch. [Sources, screenshots, commands and run logs](docs/geometry-combat-rc25.md).

Next: inventory remaining generic props by floor and replace the boiler manifolds/pressure hardware and archive furniture first; then annex obstacles, roof edge mounts and skyline. Whole-game model acceptance, physical mobile testing and full audiovisual sign-off remain open.

## RC24 · Visible complete playthrough and recording

Played the exact extracted RC24 game through twice from separate fresh profiles: a 1280×720 recording and a headed Chrome pass in the signed-in macOS Aqua desktop. Both used Chrome game inputs, completed all three chapters and 28 transfer obstacles, collected all six records, reached the complete ending with zero deaths, and retained it after reload and a Classic round trip. [Full 3:24 recording](media/LAST_LIGHT_RC24_Complete_Playthrough.mp4) · [Commands and verification](docs/archive-nurse-rc24.md#complete-route). No public upload. Physical mobile, normal ending on these exact bytes and whole-asset acceptance remain open.

## RC24 · Archive nurse fan redesign (local review)

The archive enemy has been replaced with a LAST LIGHT fan redesign using the existing CC0 human rig; the old wings are absent and Classic has matching pixel art. Chrome on the extracted final ZIP verified the actual rig, pursuit, capture and lamp recovery in 3D and the corresponding encounter/capture/bypass in Classic. [Source, package verification, exact hash and visual evidence](docs/archive-nurse-rc24.md).

The separately listed CC BY `Nurse of Horror` was not used; Sketchfab's download endpoint required authentication (public metadata was accessible). No official or fan download was incorporated. Next: roof edge mounts, then boiler arrival machinery. Full asset replacement and final campaign verification remain open.

## RC23 · Roof garden replacements (local review)

The [RC23 package](releases/last-light-3d-3.0.0-rc.23-html5.zip) uses three new Blender assemblies: the entrance trough, 13 portable nursery boxes, and the wall irrigation header. Chrome verified the actual replacement meshes and both phases on the extracted ZIP; all three main-floor shortcut routes still pass. [Reproduction, screenshots, exact hash and evidence](docs/model-quality-rc23.md).

Bounded online searches did not identify a verified original 2024 remake nurse asset authorized for use; no unverified model was embedded. Resume with modeled edge-planter supports, near skyline and boiler arrival machinery while the original nurse asset remains unresolved. RC22 remains the rollback baseline, and this is not full asset or campaign acceptance.

## RC22 · First 3D geometry pass (local review)

The local RC22 ZIP contains an editable checkpoint lantern shared by the three main floors, a refined gramophone and modeled architectural details. Chrome on the extracted package validated actual lantern mesh instancing, the three main-floor shortcut routes, the existing office capture and revival, and Classic smoke. The whole-campaign run is not complete for this candidate. [Exact commands, screenshots, evidence and next gate](docs/model-quality-rc22.md).

The user confirmed the target is the Bubble Head Nurse from the 2024 Silent Hill 2 remake, not the 2001 model or an original redesign. The existing Clerk remains unchanged because no model or textures were supplied. Next concrete step: inspect the authorized source asset's rig and UVs once it is available. Continue editable geometry passes on the remaining 3D models; no public upload.

## RC21 · Mobile controls and modeled facilities

Both editions offer **Play in Mobile** and use right-click for the default phase switch. Classic also keeps Shift. Settings can rebind the phase switch to X or another key. Existing custom bindings are preserved.

Original Blender assemblies dress the boiler gallery and roof plant. Steam, water, latches and service doors follow their physical timings. Recorded breathing and field effects enter both mixes, and Classic gains additional depth from boiler haze and rooftop rain. [RC21 changes and verification](docs/mobile-and-production-rc21.md).

## RC20 · Archive interior and synchronized capture

The 3D office now has eight editable Blender assemblies and new photographic ceramic and plaster. Its practical fluorescent and emergency fixtures provide localized highlights, with darker intervening hallways. The Clerk wears layered, six-joint wings fitted to her body. Contact starts a synchronized capture, defense, wing sweep, fall, blackout and lamp recovery. Classic has its own pixel-art sequence. [Archive and capture verification](docs/archive-and-capture-rc20.md).

Chrome finished all 18 Classic areas and both versions passed the capture test. The 3D route reached its normal ending with all nine handovers. The release is live on itch.io build 20818717, and all 160 browser files match the archive with both HTML loader insertions accounted for.

## RC19 · Custom controls, difficulty and the Mourning Clerk

Both editions have editable keyboard bindings with three slots per action, explicit conflict swaps and a restore-defaults control. Menus and gameplay prompts use the selected keys. Story, Standard and Nightmare change pursuit and recovery timing. Controls and difficulty are stored per edition.

Direct eye contact now triggers a physical charge in the office. Looking away interrupts the charge, and a capture happens when the Clerk reaches the player. Both editions give players a warning and a way to avert their eyes. Chrome exercised 3D rebinding, the new keys in live gameplay, difficulty persistence, and the office charge and recovery.

Two 3D Chrome playthroughs reached the normal and complete endings with zero deaths. The complete run recovered all six records. Both completed the Records Annex in 45.43 seconds and preserved the ending after reloading and switching to the 2D edition and back.

The redesigned adult figure uses a fitted human mesh, a tailored gown, painted skin and a shared skeleton. Classic has a new hand-pixelled silhouette and charging pose. The Classic full Chrome run cleared all 18 sectors and reached the complete ending with six records and zero deaths. See the [RC19 controls and encounter record](docs/settings-and-mourning-rc19.md).

On itch.io build 20812192, both editions booted and switched phase in signed-out Chrome. All 149 browser files match the release archive with itch.io’s two HTML loader insertions accounted for.

## RC18 · The Mourning Clerk

The office now has a female limestone apparition with a gaze mechanic, a replayable phonograph, contextual guidance in Chinese and English, and direct speech mixing. Focused, exact-package tests in both editions verified the warning, recovery and capture. [Office acceptance record](docs/mourning-clerk-rc18.md).

The change is live on itch.io build 20805574. Both editions launched and switched phase while signed out, and all 143 CDN files matched the release archive.

## RC17 · Denser pursuit and distinct interiors

The chase runs at 140 px/s across 37 obstacles in Classic and 7.7 m/s across 28 obstacles in first person. Added stepped elevations, alternating rack openings and more airborne phase switches. The pump gallery, tall stacks and fire stair have their own architecture, lighting and fittings. The score picks up pace through the pursuit. [Desktop acceptance and trailer](docs/backrooms-rc17.md).

The release is live as itch.io build 20805187. Both editions launched and switched phase, and the public game's 124 runtime files match the ZIP. The page links to the [46.8-second updated trailer](https://www.youtube.com/watch?v=mlfnCk58LAw).

## RC16 · Mandatory Records Annex pursuit

Classic and first-person runs each cleared their new transfer floor, both endings and deliberate recovery cases using Chrome keyboard input. The route takes about 45 seconds in either edition. Sixteen editable Blender assemblies supply the corridor and fittings across the boiler room, office and roof. The hands, ghost, swinging door, directional calls and pursuit score now follow the run. See the [desktop acceptance record](docs/backrooms-rc16.md) and [in-game images](media/backrooms-rc16.jpg).

The signed-out itch.io page served build 20795176. Both editions launched and changed phase, and all 124 CDN files matched the archived distribution with the platform's HTML loader accounted for.

## RC15 · Desktop gameplay verification

Fresh Chrome keyboard runs finished the normal and complete endings of both editions with zero deaths. The full 2D route crossed all 18 sectors, landed in order 131 times on the service routes and switched phase in midair 77 times. A separate run completed the three original maps after migrating a real v1 save. The 3D runs cleared nine stations, both endings survived an edition switch and reload, and capture and fall drills restored health at the chosen lamp on each of the three floors. Both 2D endings retained their work and evidence after revisiting all 18 areas.

The release fixes overlapping checkpoint triggers, inconsistent phase feedback on revival, guidance after completing the work, and edition switching after a 3D ending. The 900 × 506 browser frame now shows the whole 2D playfield after clock-in. Both editions protect progress from older tabs and unreadable saves. See the [section-by-section acceptance record](docs/gameplay-flow-rc15.md).

Public verification matched all 113 files in itch embed 20794041 with the release archive, allowing for the itch loader added to the HTML. Signed-out Chrome played both openings and changed phase. GitHub main was verified at 53eaeb15.

## Blender character and horror pass · 3.0.0-rc.14

Three skinned workers have separate facial damage, hair, missing teeth, uniforms and work equipment. Edited Blender sources ship with the repository. The first-person janitor operates stations, raises a hand during capture and checks a working watch. The three instruments, folding inspection gates, phase light, breath and dust render in the playable floors. Classic ghost sprites carry their own small injuries.

Two fresh Chrome keyboard runs completed both 3D endings from the packaged build with zero deaths. The complete ending recovered all six records. Ten optional jumps and seven airborne switches passed alongside a deliberate fall and checkpoint recovery on each floor. The 2D keyboard run completed all 18 work areas and saved the complete ending. All 92 automated tests passed. Three 1440p High archive trials on Apple M4 kept the release build at 2× MSAA. See the [measurements](docs/character-review-rc14.json) for timing distributions and the [in-engine screenshots](media/character-art-rc14.jpg) for the final character art.

Twelve performed English lines include eight new cues with English and Chinese subtitles. The 60-second audio engine render peaked at −1.31 dBFS with zero invalid or clipped samples. Physical headphone listening was unavailable.

Public itch build 20792997 and GitHub main commit 83f9a36 were verified after publication. Signed-out Chrome entered both editions and changed phase. All 112 game files matched the packaged bytes after accounting for the standard itch.io loader appended to the two HTML files.

## Dual-edition gameplay trailer · 3.0.0-rc.13

- The 38.9 s trailer uses actual Chrome footage and original game audio across both editions. Rooftop relay jumps, airborne phase changes, ghost encounters and Gary’s handover are shown. The stairwell performance is the in-game CC0 recording by BlueSiren.
- The 1920×1080 master completed browser playback and full-stream video and audio analysis. The caption matched the locally transcribed line. Eight source cues matched their edit positions within 20 ms, with no clipped samples. Subjective headphone listening was unavailable in the agent environment.
- The [unlisted YouTube trailer](https://www.youtube.com/watch?v=uExhewpGUe4) played inside the [public itch.io page](https://tomhao.itch.io/last-light). Master: `media/LAST_LIGHT_2D_3D_Gameplay_Trailer_rc13.mp4` (34,437,584 bytes).

## BIG Festival 2027 · Submission 5454

- The official [entry](https://festival.bigfestival.com.br/inscription/5454) retains the new [gameplay trailer](https://www.youtube.com/watch?v=uExhewpGUe4) and [public play link](https://tomhao.itch.io/last-light) after reopening. Festival status is **Not sent**. The form requires proof of enrollment for the developer's confirmed student status.
- Fresh Chrome guest sessions reached active play in both editions from the public build. In this network's Incognito session, YouTube applied its anti-bot sign-in prompt to both the video page and the itch.io embed. The published video plays in a signed-in session.

## Browser title navigation · 3.0.0-rc.13

- Both title logos now target explicit index files so they open the title screen on the itch.io CDN. The packaged Chrome smoke passed both logo links and both edition switches. The route receipt identifies the three archive entries in this navigation patch.

## Advanced routes · 3.0.0-rc.12

- Both fresh 2D Chrome journeys cleared all 18 work areas and persisted their respective endings. The complete route deliberately missed the first phase catch in every section, recovered, then completed 131 ordered jumps and 77 airborne phase switches. The normal route used the existing section controller without mandatory advanced routes. Neither journey lost a life.
- The fire corridor was replayed from the earlier failed save. The player climbed all eight steps of the added recovery stair and completed the fire controls before continuing to Gary's office.
- The extracted 3D release reached both endings in separate fresh Chrome runs with all three floors cleared and zero deaths. Separate real-input shortcut runs landed 3, 3 and 4 jumps, accepted seven airborne switches and revived at the nearby lamp after an intentional fall on every floor.
- The 1440p High archive walk trials measured a 16.7–33.3 ms frame interval on the first night switch. Those cold tests cover the archive walk and first switch under the tested host load.
- All 90 unit and integration cases passed. [Section-by-section browser receipt](docs/route-playtest-rc12.json).

## Dual-edition visual refresh · 3.0.0-rc.11

- Added pixel-crafted room dressings and day/night backdrops across all 18 sections, revised the janitor and ghosts, and redrew door and phase effects. Seventy-two paired Chrome fixture cases cover the 18 sections in each phase. Inactive platforms remain pixel-invisible during the transition.
- Added 3D fittings and signs for each of the three floors and revised the three pursuers' faces, clothing and motion using the existing rig and texture sizes. Nineteen paired scene checks ran at 2560×1440 High with 2× MSAA and reported zero WebGL errors.
- Independent fresh Chrome runs reached the complete endings in both editions. The 2D run completed 18 mechanisms and 60 shifts, then passed completed-save reload, all-section revisit and the Chinese journal. The 3D run collected six records and triggered all four recorded dialogue cues. Both completed with zero deaths or runtime errors. Two combined-package iframe smoke runs also confirmed day/night and exact saves across the edition round trip.
- Five cold archive walk trials per version held 2560×1440 High and 2× MSAA. The first switch after walking to the bridge stayed between 16.6 and 16.7 ms, and the entry median was about 267 ms for each version. The slowest entry was 283 ms before and 333 ms after the art update. Both builds showed occasional 50 ms frames when first revealing a new area.
- Syntax checks covered 63 modules and all 71 automated tests passed. The historical release evidence below covers the original expansion.

## Current implementation and verified state

- User wants autonomous sustained work, reasonable recovery from transient failures and durable checkpoints, not repeated “continue?” prompts. Global Pi preference is in `~/.pi/agent/AGENTS.md`. Bounded tests and honest session/disconnection limits still apply.
- All prior work preserved. Backups are outside this repo in `../last-light-backups/`. Old root jam ZIPs, dev.1 ZIPs and trailer remain untouched; versioned dev.1 SHA manifest preserved.
- Fresh world revision 2 implements 18 sections (six/chapter), unchanged 480×270 / 14×28 scale, actual 1920×1620 section geometry, two-axis camera, stairwell loops, phase crossings/balconies, machinery, warned hazards, lamps, powered return routes and staged doors.
- Eighteen persistent work sequences and bilingual visible scenes: power/pressure/steam/water/bridge/door work, corrected Gary record, phone, fire-door evacuation, lunchbox slide, plants, warned pursuit, animated normal/full departure. Actor motion is continuous across beats; deep-camera abyss death remains visible.
- Legacy saves are backed up and continue on compatible maps. Restart shift backs up current progress before entering the new expansion. Unknown future schema/world stays read-only.
- Space audit uses archived actual baseline and real physics. All three chapters exceed 10× in documented qualifying-screen and standing-interval metrics: 16×/16×/14.4× screens; 19.99×/19.56×/18.97× standing intervals. Small unsampled surfaces are excluded. This does not replace route/art quality review.
- **52 tests pass**, syntax and real Chrome smoke pass. Exact logs: `docs/evidence/expanded/checks/`.
- **Fresh normal ending: passed, 0 deaths**, `normal-rc1-ready/attempt.json`.
- **Fresh complete ending: passed, 0 deaths**, `complete-rc1/attempt.json`; six clues, corrected record, independent light and 18 mechanisms.
- **Actual completed disk save / 18-section revisit / Chinese journal / reload-resume: passed**, `revisit-rc1/report.json`.
- The harness now closes Chrome gracefully; earlier abruptly killed test profiles had corrupt WAL tails and are preserved as failed evidence, not user-save success claims.
- Real synth review regenerated: 136 s, 120.32 s composition cycle, zero clipped/non-finite samples, about −6.39 dB peak. No subjective listening claim.
- `node scripts/verify-evidence.mjs` checks exact current runtime hashes, fresh rather than resumed runs, both ending conditions, persisted completion, geometry-source hashes and numeric audio. It currently passes.

## Release work

Version is `2.0.0-rc.1`, not a completed universal audiovisual/platform sign-off. Generate HTML/source ZIPs with `npm run package`; then extract HTML to a temporary directory and run browser smoke against it. Keep release/source runtime bytes equal and versioned/latest manifests. Never overwrite historical jam/dev.1 archives or publish without authorization.

## Remaining review — do not invent completion

- Subjective headphone/speaker listening. The model has not listened to the WAV; numeric tests cannot approve perceived quality.
- Physical mobile devices and full Firefox/Safari playthroughs.
- Full-map profiling on target hardware; entrance/headless samples are narrower evidence.
- External final art/design review, including whether architectural repetition and exploration pacing meet the desired final-quality bar.
- Current ending screenshots/action logs exist; no continuous full-run video has been claimed.

These review limits do not negate the implemented expansion or successful whole-game functional tests. They are the reason the deliverable is a release candidate. No invisible background continuation is promised.

## Review / release preparation · 2026-11-12

Re-ran 52 Node tests, syntax checks and exact-runtime evidence validation: passed. Native Chrome confirmed legacy saved-game resume, phase hotkey and pause. Fixed packaging to actually run the evidence gate, replace stale dev.1 acceptance metadata and preserve versioned manifests. Current audiovisual/physical-device limitations remain explicit. User authorized GitHub and platform publication in this session; release confirmation still requires observing remote results.

Release result: GitHub main f5119861069825df5ce29b859a2ca11d5d5089c6 published. itch.io selected last-light-2.0.0-rc.1-html5.zip as the browser build, retained original archive, and native Chrome started/paused the fresh expanded build from html-classic.itch.zone/html/20459390/. The optional Sites backup sync stalled at Git network transfer and was cancelled; no updated Sites deployment is claimed. All 18 online JS/CSS assets matched local bytes; itch modifies index.html for its hosting wrapper.

## 3D edition · 3.0.0-rc.1

The boiler, office and roof are now first-person 3D levels with nine stations, six evidence records, checkpoint lamps and two possible endings. Sprinting extends detection range, sight and sound drive pursuit, and nearby floor and machinery hazards depend on the current time. The renderer adds animated shift light, sliding exits, ghost capture and lamp revival. The dedicated Web Audio mix has positional threats and separate room responses. Local HTTP entry is `/3d/`; use `python3 scripts/package-3d.py` for the standalone HTML5 package. The expanded 2D code and its evidence remain available.

The 63-test suite passes, including a zero-death complete-ending route driven by normal simulation inputs with the ghosts active. Chrome checks covered all three scenes, day and night, high and performance graphics, the 2D fallback and simultaneous touch movement/sprint under emulation. The offline stereo mix had no clipped or non-finite samples. Headphone listening and physical mobile play remain to be checked.

## 3D edition · 3.0.0-rc.2

Added weathered physical materials, procedural reflections, light shafts, new cloud layers, a deeper rooftop skyline and detailed props for the boiler room, office and roof. Controls now appear in the title and pause screens. The HUD phase button works by click or touch. X switches day/night and the first bridge appears at night. An itch-sized Chrome iframe with pointer lock denied passed both phase controls, the lamp save, a live first-bridge crossing and pause. Mobile touch controls were verified in Chrome emulation. Native browser scene checks covered all three floors. The 63 automated gameplay/audio tests still pass.

## 3D edition · 3.0.0-rc.3

Desktop mouse look is the default when entering or resuming the shift. Moving the mouse turns the view without holding a button. Escape releases the cursor and pauses. The menu, HUD and settings explain the desktop binding, while touch still has its own controls. All 63 existing automated tests and the syntax check passed.

Chrome verified that moving the mouse with no buttons pressed turns the camera, Escape pauses and releases capture, and Resume captures again. An isolated sandbox that blocks pointer lock still accepted free mouse movement and X. The packaged Classic link now points to its explicit index page for itch.io hosting.

## 3D edition · 3.0.0-rc.4

Rebuilt the three creature bodies as continuous skinned meshes. Added integrated sculpted facial features, a jaw morph, worn workwear and localized dried blood. New code-generated voices cover distant howls, alert screams, near snarls and capture screeches, with spatial attenuation, room reflections and interruption on phase change.

A normal-input Chrome session crossed both opening phase routes, triggered the first creature capture and returned to the saved lamp with full integrity. The 64-test suite passes. Creature renders were checked at each graphics tier. Offline stereo checks cover direction, peak headroom and phase transitions. Subjective headphone listening remains open.

## 3D edition · 3.0.0-rc.5

The three pursuers use imported, rigged human models with separate clothing and materials. Six props and four photographed surfaces add detail to the boiler room, office and roof. The mix adds 12 recorded spatial effects and four performed English lines with English and Chinese subtitles. The recordings, assets and licenses ship in the game package.

Retested the three chapters, both phases and all three quality tiers in Chrome. A normal-input run switched phase, triggered the first recorded line, crossed the opening bridges, saved at a lamp, was captured and respawned with three integrity points. The 66 automated tests and the 2D evidence checks pass. The matched-camera Chrome benchmark on Apple M4 measured about 60 FPS for each chapter in both builds. High quality rendered at 2560×1440 in this build and 1920×1080 in rc.4. The new build drew 31–63% fewer triangles per frame in those scenes. Subjective headphone listening and performance on other physical devices remain open.

## 3D edition · 3.0.0-rc.6

Separated touch pointers from keyboard input and reflowed HUD messages and controls for narrow portrait and short landscape. Pausing returns an interrupted spoken line to the front of the queue. Dialogue now ducks recorded and synthesized room tone as well as music, and capture fades the preceding creature call. The 58-second stereo review covered the four spoken lines, five categories of creature vocalizations, two arrangements on all three floors, and overlapping effects. Default and maximum volume runs had zero clipped samples, with peaks at −2.46 and −1.90 dBFS respectively. The review played through the connected headphone output. Subjective listening remains unverified.

Two matched three-chapter runs on Apple M4 Chrome measured 59.78–60.00 FPS with a 16.7 ms P90 frame time at desktop High and mobile-emulated Balanced. Visible and shadow render passes drew 13–32% fewer triangles on desktop and 8–25% fewer in mobile emulation. All six profiles stayed at full preset scale. Induced sustained load still lowered scale, and the scale recovered after load cleared. These mobile profiles ran on the M4. Physical phone performance remains unverified.

Chrome touch checks crossed both opening bridges at 320×568 with no deaths and verified movement and camera drag together, cancellation, jump, phase buttons, pause and the checkpoint. The 568×320 safe-area profile kept subtitles, status and targets separate. A packaged desktop run verified the interrupted recording, language switch, checkpoint, capture and full-health revival. All 70 tests passed in the release checkout.

## 3D edition · 3.0.0-rc.7

Desktop players can resume with Enter, recapture the mouse by clicking the scene, and set mouse sensitivity to 50–200%. Chrome and Safari both passed pause and keyboard resume. Sprinting updates the stamina meter without rewriting the room and phase text. A matched Chrome sprint reduced unrelated status-card mutations from 84 to zero.

In three matched Apple M4 WebGL scenes, the first paused frame remained visible with no later draw calls, down from 155–210 calls per callback. Active rendering preserved scene geometry and performed 11–27% fewer local matrix compositions. Quality changes and window resizing re-render the paused scene. Fixed 1440p frame-rate differences were mixed under shared desktop load, so no overall FPS increase is claimed.

The packaged Chrome build accepted ordinary keyboard inputs through all nine stations and all six records. A capture interrupted the rooftop return, and a separate run from a rooftop save fixture verified the complete ending. Both endings also remain covered by the simulation suite. All 70 tests passed in the release checkout.

## 3D edition · 3.0.0-rc.8

The 1440p High pipeline retains two-sample MSAA, scene resolution, shadows, fog, materials and sky detail. The roof sky uses the foreground depth mask, and light shafts skip contributions that would be zero. Ghost parts share the actor's bone texture. Twelve matched patrol, chase, turn and capture images were pixel-identical for the ghost change. Bone texture uploads dropped from 62,720 to 12,544 bytes per drawn actor per frame. Isolated shader comparisons preserved the sky and showed negligible RGB rounding differences in scenes with post effects.

An alternating baseline/candidate/candidate/baseline run on Apple M4 Chrome held fixed 2560×1440 and 2× MSAA on all three floors, with adaptive resolution disabled. Both builds reached the test display's ~60 FPS. Mean GPU time across the two runs of each build dropped from 11.84 to 11.40 ms during phase transitions and from 12.04 to 10.74 ms during capture. Turn and chase averages were approximately unchanged. In the separate cold-office test, idle shader preparation shortened the first night transition's ~100 ms frame interval to ~83 ms. The cold-office hitch remains visible.

Ten combined-build screenshots at 2560×1440 were either pixel-identical or differed at no more than 26 pixels, with a maximum difference of four RGB8 levels. Two packaged Chrome runs with ordinary inputs verified turning, switching, recorded dialogue, the checkpoint, capture and revival. Occasional frames above 25 ms appeared in normal-input timings, although the matched renderer runs stayed at about 16.7 ms. The 70-test suite and syntax checks passed.

## 3D edition · 3.0.0-rc.10

The browser bundle launches a title menu with equally prominent actions for the expanded 2D edition and first-person 3D edition. The 2D title card links back to the shared menu. Each edition uses its existing save and language settings.

Profiling the Office's first night traced the stall to first-use shadow shader work and a synchronous upload of the 2048×2048 creature skin. The shader and strip uploads share one idle slot per frame. Prepared textures retain their original resolution, sampling and mip levels. The renderer reuses the authored vertex buffers between actors. Meshes still use separate materials and skeletons.

Six alternating fresh-profile runs used the actual Chrome game and keyboard to leave the boiler floor and switch at the cold Office bridge. The render contract stayed at 2560×1440 High, 2× MSAA and full scale. First-switch frame interval fell from a median of 100.1 ms (worst 116.7) to 16.7 ms (worst 16.8). Median Office entry stayed at about 166.7 ms, and all six runs had zero pre-switch intervals over 33.4 ms after the entry frame.

Three paired walk trials showed the same occasional roughly 50 ms frame when the camera first reveals new Office geometry. Both builds linked the same two programs at that spot. The first shift after walking or continuing from an Office lamp save stayed near 16.7 ms. Exact GPU readback matched all 67 mip levels of the six creature textures. The geometry check compared 210,708 sampled skinned vertex positions and verified that shared buffers did not change the poses. All 71 tests passed.

Two additional bridge checks on the release source included periods of heavier background work. They measured first-shift intervals of 16.7 and 50.0 ms, versus 133.3 and 83.4 ms in the corresponding rc.8 checks. Entry intervals were 200.1 and 200.0 ms for the new build, versus 216.7 and 183.3 ms for rc.8.

Five combined-build Office frames at 2560×1440, covering turning, the shift, night, pursuit and capture, matched rc.8 pixel for pixel.

## 3D building return, physical lift and blood moon · 2026-12-08

- Completed saves now expose **Open the exit door and step back inside**. Re-entry resumes live rooftop play at the physical exit, preserves all work and records, and leaves the building service lift available for returning to Boiler, Office, Red Archive, Transfer Corridor and Rooftop scenes.
- The lift is a rendered, zero-blackout sequence: the player boards from their current camera, turns inside the cab, hears grate footsteps, doors, motor, stop and chime cues, sees intermediate floor codes and shaft motion, then walks onto the destination landing. The floor is swapped only behind closed doors. Destination model preparation runs behind the cab instead of covering the ride; the blocking asset screen is retained only if a required model is still unavailable after the ride.
- Rooftop night now has a breathing blood-moon disc/halo, red atmospheric grading, the `NIGHT · BLOOD MOON` HUD state and a one-per-visit warning cue. Presentation-only vision response now combines low integrity, fatigue, danger, phase shift and lift motion into bounded blur/pulse values; Reduced Effects attenuates it.
- Verification after the final loading-gate fix: **241/241 Node tests passed**, syntax checked **174 JavaScript modules**, the standard real-Chrome smoke passed, and the real-Chrome 3D shortcut run completed all Boiler, Office and Rooftop recovery routes. Chromium OfflineAudioContext confirmed live spatial pan reversal, emitter cooldown, silence after phase deactivation and full room-tone recovery after dialogue ducking. The Browser preview reported no console errors and no active-page asset HTTP errors; later `ERR_ABORTED` entries were the expected result of deliberate test reloads/navigation. Real UI input called the B2 lift, selected F4 and R3, observed a full 3.84 s B2→F4 ride with the scene swap at 1.525 s and zero loading-overlay frames, switched R3 to a blood moon (`moon = 0.55`), and reopened a completed save through the exit door with `entryPoint = exit`.
- Subjective full-sequence headphone listening and physical-device review remain unverified; automated audio tests and browser state checks do not replace them.

## 3D injury clarity and sensory polish · 2026-12-10

- Ordinary hits now set a **0.78-second presentation timer** instead of relying on the nonexistent 3D `hurt` life state. Repeated shielded contact does not replay the cue. Healing at a lamp and revival reset the effect; falling does not paint fake blood. The timer is simulation-only and is not saved.
- The first-person scene stays optically sharp across normal play, sprinting, threats, phase changes, lift travel and low integrity. Removed radial blur, distant post-focus softness, movement smearing, chromatic edge fringing, danger grain and the continual health desaturation. Reduced fog density, shaft wash and dark shadow crushing so corridor details remain readable; retained authored lights, shadows, moon colour and gameplay phase.
- A brief hit adds stable, irregular **edge-only blood deposits and droplets**; low integrity retains a fainter edge stain until healing. The center reticle and world detail remain unobscured. Reduced Effects keeps readable blood feedback while reducing its initial intensity. The first-person hand now braces and shows a short stain in sync with an actual hit, without moving the camera off the player's aim.
- Quiet/walk/run steps now vary recorded gain and pitch (same sourced clips); the nonfatal hit mixes a short low thump, cloth scrape and breath, with a shorter score dip. Removed recurring high-pitched low-health tinnitus so directional threats stay audible. Existing positional creature audio, spoken lines and licensed recordings remain unchanged. A Browser-pane inspection also exposed a mobile-play rooftop tooltip inheriting both top and bottom offsets and stretching across half the screen. It now has content height, a safe placement above the Strike button and no overlap in tested 367×600 and 375×812 layouts; very short screens rely on the Strike button/reticle rather than showing a competing box.
- After the final edits, **265/265 Node tests passed**, `npm run check` checked **181 modules**, and `git diff --check` was clean. Browser preview loaded WebGL successfully; actual keyboard movement and phase switches reached a Boiler hazard, where HP fell 3→2 and the shader reported edge strength **0.62** before pause. Real screenshots in `docs/evidence/injury-clarity-local/` show clear full-health vision, edge blood at injury (the pause overlay was hidden temporarily for inspection, then restored), and the corrected mobile rooftop HUD. A clean full-health scene reported edge strength 0. Chrome mobile emulation at 375×812 displayed touch controls without horizontal overflow; 367×600 and 375×812 rooftop tool labels did not overlap the Strike button. A fresh preview server/play session then reported zero console errors, server errors and failed active-page requests. This is not a full campaign or subjective audiovisual sign-off.
- Still unverified: subjective full-mix listening on speakers/headphones, physical mobile devices, fresh all-chapter browser endings and performance across other graphics cards. A 600×320 Chrome touch-landscape check confirmed the oversized roof tooltip is hidden there while the Strike button remains visible and the viewport has no horizontal overflow. No release ZIP, commit, push or publication in this pass.

## Fresh 3D campaign, sound and action follow-up · 2026-12-10

- Repaired the **browser playtest driver**, not gameplay: wait for the physical lift to finish before moving; walk with actual keys from its landing to each authored chapter start; traverse the current Red Archive with three latches, its service shutter and sightline tracking using real CDP key events. The isolated Red Archive practice run crossed 54 counted tiles, released A/B/C and reached Annex. This practice is not a new-save campaign.
- Three complete-path fresh-profile attempts exposed two obsolete driver assumptions (mid-lift Office look and the one-cell Office landing offset), then reached Rooftop after Boiler, Office, Red Archive and Annex but died there; the old checkpoint-restart assertion obscured that attempt's precise rooftop command. Separate real-input rooftop practice runs died near the always-active upper-corridor guard, both on the old direct return and on a south-side detour. The attempted detour was reverted. A separate fresh **normal-ending** route also cleared the first two chapters but died to a day-phase ghost during the rooftop sprint toward station A. **Neither ending, its saved journal nor a full-playthrough mix was verified**; stop further repeated automated rooftop attempts under the three-failure rule. See [the local evidence report](docs/evidence/mainline-audio-2026-12-10/report.json) and individual logs.
- A targeted rooftop combat browser run died before its planned strike; it cannot certify the attack animation. An Office capture/foley run first exposed a stale test probe for the old nurse asset; after updating it to the detailed model, two further real-input runs were caught by the gaze before the scripted look-away finished. No targeted live mix was saved. These failures reflect the tested route and timing, not evidence that sound playback or animation is universally broken. The independently passing simulation/audio/camera checks are numerical evidence only, not subjective listening or a complete audiovisual playthrough.
- After the browser-driver edits, **265/265 Node tests passed** (including 20 focused lift/camera/roof tests); `npm run check` checked **181 JavaScript modules** and `git diff --check` was clean. The Browser preview's current page and server reported no errors, but no passing full campaign browser run exists in this pass. No game engine code, existing user progress, release ZIP, trailer, commit, push or publication was changed by this follow-up.

## Rooftop guard route and fresh normal ending · 2026-12-10

- The earlier failed-campaign statement above remains the historical result of that attempt. This follow-up has now **completed a fresh 3D normal-ending browser campaign** with actual CDP inputs and **zero deaths**: all nine ordinary stations, the three Red Archive latches and service shutter, all 28 Annex obstacles, and the rooftop exit. The night-phase roof guard took two real pipe-wrench hits and was banished. The `normal` ending was saved, reopened after refresh, its journal checked, and retained after a Classic→3D round trip. [Evidence report and route log](docs/evidence/roof-guard-2026-12-10/report.json).
- The actual WebAudio master recorded **221.46 seconds of stereo 44.1 kHz audio** for that route: peak 0.7394, RMS −21.62 dBFS, zero near-clip samples and zero silent half-second windows. The [recording](docs/evidence/roof-guard-2026-12-10/normal-campaign-guard-1/mix/stereo-playthrough.webm) includes synthetic narration and was sent to the user; this is a numerical/live-capture check, **not** human headphone listening or a full subjective sound sign-off.
- A separate Browser-pane rooftop practice used the real Strike control and sampled **39 rendered swing frames** with the wrench visible on every frame and the first-person hand moving about 0.30 m horizontally and 0.13 m vertically. No page/server errors were reported; the practice was paused again. This proves the viewmodel responds, not that every combat pose feels natural in a full playthrough. [Pose sampling](docs/evidence/roof-guard-2026-12-10/roof-swing-preview.json).
- The **six-evidence/complete ending remained unverified at this point**. Three bounded rooftop practice runs exposed an early phase switch over a night-only bridge (corrected), then an upper-corridor guard strike that missed at long range, then a miss when the same guard moved laterally during the turn. The night guard was banished in the final practice, but the always-active west guard was not; no full new-save complete-ending run was made with this unresolved route. Stop rather than loop the same failure. Existing immediate ghost-contact damage and save rules were not weakened. `npm test` again passed **265/265**, `npm run check` checked **181 modules**, and browser route syntax checks passed. No game engine, user progress, trailer, release, commit, push or publication was changed here.

## Six-evidence fresh campaign · 2026-12-10

- A new profile's first full attempt reached Rooftop after Boiler, Office, Red Archive and Annex, but the day ghost caught the player near B with five records. Switching to night after rooftop clue 1 and back to day on solid ground before the day bridge solved that segment in practice. The second full attempt banished the night and west guards but a persistent outer-lookout guard followed across the upper deck and killed the player at the lamp. A separate local approach on the night-supported eastern rim then let the actual pipe wrench banish the outer guard before the westward crossing. These failed attempts and chapter practice runs remain distinct from completion evidence.
- The third **fresh temporary Chrome profile** completed the full six-evidence 3D route with actual CDP mouse and keyboard inputs, **zero deaths**, three stations on each of Boiler, Office and Rooftop, three Red Archive latches and its service shutter, all **28 Annex obstacles**, and the independent roof light. The night, outer and west roof guards each took two actual hits and were banished. The `complete` ending saved, reopened after a real refresh with six evidence entries and five handover notes in the journal, and persisted through a Classic→3D round trip. The [route log and report](docs/evidence/roof-guard-2026-12-10/report.json) identify which runs were practice, failures and the passing campaign; one passing route is not a guarantee of every timing or device.
- Its [real WebAudio master](docs/evidence/roof-guard-2026-12-10/complete-campaign-3/mix/stereo-playthrough.webm) contains 240.00 seconds of stereo 44.1 kHz audio (peak 0.7061, RMS −21.47 dBFS, no near-clips or silent half-second windows). The game's synthetic narration is disclosed and is not the user's voice. **No full human headphone listen or subjective animation/sound sign-off** was performed. `npm test` passed **265/265**, `npm run check` syntax-checked **181 modules**, and the route scripts parsed. No game-engine rules, user progress, trailer, package, commit, push or publication changed in this follow-up; physical mobile devices, other browsers and GPUs remain unverified.

## Audio and action follow-up · 2026-12-11

- A separate Browser-pane rooftop **chapter practice**, not another full campaign, used actual Strike, Day/Night and Jump controls. Across 39 rendered frames of an expected empty swing, the wrench stayed visible and the hand moved about 0.30 m across, 0.13 m vertically and 0.25 m in depth. The audio context was running when the swing cue fired; the blood moon and day/night bridge changed with their phase sounds. A short tap produced a 14-frame hop and jump cue; it was too soft to trigger the landing-impact cue. Pause and Mute each brought master gain to zero; resuming or unmuting restored it. The 375×812 emulated view showed the action button clear of the roof hint; this is not a physical-phone test. No page/server errors were reported. Two canceled 200 OK asset requests did not prevent the visible wrench or scene from loading. [Screenshot and measured evidence](docs/evidence/roof-guard-2026-12-10/action-audio-followup-2026-12-11.json).
- In one further isolated **real-input rooftop practice**, all three guards were driven to two genuine strikes each with zero deaths. An opt-in browser-driver sound-event probe saw exactly **six accepted swing**, **three contact** and **three banish** cues while the WebAudio context was running, unmuted and unpaused; each impact followed its swing by about 0.17 s and carried the ghost's position. Its separate [48.48-second stereo master](docs/evidence/roof-guard-2026-12-10/audio-action-practice-1/mix/stereo-playthrough.webm) had peak 0.7060, RMS −21.28 dBFS, zero near-clips and zero silent half-second windows. This confirms event timing and signal production, **not** subjective audibility or the complete ending in this practice.
- Chromium audio checks observed listener-rotation stereo reversal, silence for an inactive ghost and room-ducking recovery. The focused audio, roof-combat, injury and camera suite passed **23/23**; the full regression passed **265/265** and `npm run check` syntax-checked **181 modules**. Existing 240-second full-campaign mix still has no human start-to-finish listening review; rhythm, pronunciation, balance, subjective animation quality, physical devices and other browser/GPU configurations remain unverified. No game-engine behavior, user progress, media trailer, package, commit, push or publication was changed.

## Full-mainline audio and action verification · 2026-12-11

- The user requested full-mainline checks rather than another rooftop practice. Two new-profile continuous-video attempts failed: an optional recording-only nurse stare caused an Office gaze death, then a later attempt was caught by the Annex pursuer around 278.7/333.6 m. Keep both partial captures separate; screenshot overhead was not established as the latter death's cause. Disable the staged stare only for mainline proof, and remove continuous screencasting from the final bounded attempt, not enemy speed or contact lethality. [Failed-attempt ledger](docs/evidence/roof-guard-2026-12-10/mainline-av-attempts.json).
- The third **fresh isolated Chrome profile** completed Boiler, Office, Red Archive, Annex and Rooftop with actual CDP keys/mouse, **zero deaths**, all six evidence records, three Red Archive latches/service shutter, all 28 Annex obstacles and the independently powered roof exit. `complete` saved and reopened after refresh with six evidence entries/five handover notes, and survived the Classic→3D round trip. The browser reported zero runtime exceptions. [Full-mainline report](docs/evidence/roof-guard-2026-12-10/mainline-av-report-2026-12-11.json).
- The passing run recorded **699 step, 19 jump, 19 landing, 20 phase, four complete lift mechanical sequences**, 17 started dialogue sources and **six swing/three contact/three banish** accepted cue calls on a running, unmuted context. Each roof impact followed its associated swing by about 0.17 s. **645 post-render state samples** cover all five scenes; 66 swinging samples retain the wrench, 13 samples catch a real roof injury (HP 2), and the actual lamp later restores HP 3. The [238.26-second stereo master](docs/evidence/roof-guard-2026-12-10/mainline-av-3/mix/stereo-playthrough.webm) has peak 0.7056, RMS −21.46 dBFS, zero near-clips and zero silent half-second windows. Synthetic game narration is disclosed; it is not the user's voice.
- Full regressions passed **265/265** and syntax checks covered **181 modules**. This proves a fresh complete route with objective sound-event/timing and sampled-action evidence, **not a full passing-run movie or human start-to-finish audiovisual review**. Balance, pronunciation, subjective motion quality, capture/death/quiet-walk actions not encountered by this zero-death route, physical mobile and other browser/GPU acceptance remain unverified. Only browser-driver probes and evidence/docs changed; no gameplay-engine change, user-save deletion, trailer change, package, commit, push or publication.
