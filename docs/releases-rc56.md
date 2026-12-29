# LAST LIGHT · The Last Duct / 最后的管道 · 3.0.0-rc.56

Gary clocked out at 17:59. A minute later his hand was still on the fire door.

**Browser release candidate, 29 December 2026.** [Play on itch.io](https://tomhao.itch.io/last-light) · [GitHub release](https://github.com/TomHaoZi/last-light-gameoff-2026/releases/tag/v3.0.0-rc.56) · [Package manifest](evidence/rc56/package-manifest.json) · [Preflight results](evidence/rc56/verification.json)

The combined browser ZIP opens in first person, with Classic on the title screen. Serve the unpacked directory over HTTP, for example with `python3 -m http.server 8786`, and open `http://localhost:8786/`. The separate local Mac launcher reads the ZIP beside it into memory, verifies its digest and opens the game in Chrome. A consistent local origin keeps return visits on the same saves. A local browser profile has its own progress, separate from itch.io.

## 游玩

从屋顶回程，电梯停在锅炉上方。听到金属刮擦时抬头看。加里留下的那台风机，给检修层的八个岔口各照亮了一边。

- 3D 选择 **选择关卡 → 06 最后的管道**，2D 选择 **章节回访 → 最后的管道 · 独立练习**。已经看过结局的存档仍可回看。
- 按 **E** 或移动键起跑，角色自动冲刺。看亮起的琥珀色风栅和地面鞋印，听左右声道里的锅炉声。轻点 **A / D** 选路，在抵达隔墙前可以改道。
- 按 **空格** 跳过黄黑管道。绊倒会让管中影追近。风机就绪时按 **鼠标右键** 切换昼夜，反转气流把它推远。3D 里按住 **C** 回头。设置里改过的键位在这里继续生效。
- 3D 常规探索用 **WASD** 行走，按住 **C** 轻步，手和工具都在视野外。按住 **Shift** 冲刺时，双手随脚步交替摆入画面下沿。抵达屋顶后按 **F** 挥扳手，收招后扳手也会放下。
- 触屏使用 3D 左摇杆或 2D 的左右方向键、跳跃和昼夜按钮。3D 里按住“回头”观察身后。
- 走进死路、撞到隔墙或被追上都会触发一次扑击。松开移动键，等画面恢复后再起跑。岔口不会重新抽签。第五个岔口起，管中影会钻进天花板，绕到前方拦路。

## 本地实测摘要

在 Mac 的 Chrome 里，2D 和 3D 各从新档跑到普通、完整两个结局，四轮均零死亡。每轮都有八次岔口存档、十二次跳管和五次反吹操作。普通难度的追逐本身约 51.8 秒，开场、等待起跑和过门另计。另两轮按实机截图的灯光选路，两版各八次都选对了。

3D 普通路线中，去掉互动、跳跃、冲刺等动作和收手时间，5,290 帧稳定步行与 815 帧静止均未显示双手或扳手。两次 2560 × 1440 高画质主线在新关冲刺时，浏览器帧回调均约 60 Hz，最慢间隔 16.8 毫秒。较早的档案附楼仍有掉帧。冷启动、重载和同时运行多组测试时出现过中断，复测记录与限制见下文。

手机横竖屏和双指操作由 Chrome 模拟。两版实机录音按顺序完整回听，另做了 64 组立体声方向检测，未做实体手机或耳机验收。

## Play

On the way down from the roof, the lift catches above the boiler. You can also choose **The Last Duct** in the chapter picker in either edition. Practice keeps the campaign parked.

Tap **E** or move to start. The sprint is automatic. Tap **A** or **D** before the splitter. Follow the warm grille, the worn tread and the boiler in your headphones. **Space** vaults the striped pipes. **Right-click** changes phase and blows the spider back if the fan has recharged. Hold **C** to look behind in 3D. Custom bindings and touch actions carry through. If caught, release movement and start again at the same junction.

The boiler circuit supplies eight distinct work bays. The feed tanks leak, the cinder grate throws sparks, and a chipped heel leaves a gap in the tread. At the fifth bay the spider starts overtaking the runner through the bypasses. The side it blocks stays dark. After the last pipe, the building gives back Gary’s missing minute.

The pursuit contains a large mechanical spider, a sudden close-up, flashing machinery and a short blackout. The new lines from Gary are written. Existing English dialogue uses the credited synthetic voices. The new score is performed by Web Audio, alongside the existing sound library.

## Build

- Archive `last-light-3d-3.0.0-rc.56-html5.zip`, 82,145,592 bytes
- SHA-256 `6f80c6f73e6441ac751f98db475c34fa530c2d1c944d6875f233a0b6431ecee3`
- The local player served all 397 files byte for byte, including the root and Classic index pages. Partial and invalid byte ranges returned 206 and 416. A second launcher detected the running copy. Five interrupted Chrome-style keep-alive connections were followed by a second byte comparison of all 397 files and a clean shutdown with no stderr output. The launch tests used `--no-open` and separate Chrome profiles. Opening it by double-click in Finder was not tested.
- Run `npm ci`, `npm test`, `npm run check`, `npm run test:jumps` and `npm run package`. For a chapter run, set `TEST_DIST` to the unpacked game root and run `npm run test:duct`. Use `EDITION=2d` for Classic. `WRONG=-1 OPTICAL=1` steers using the rendered warm grilles. With default settings it deliberately takes the third wrong branch once. Set `TOUCH=1` for Chrome touch emulation. Save fixtures belong only in the private, temporary QA profile.

### Repeating the checks

Use a fresh browser profile and an empty evidence directory for each run. Set `GAME` to the unpacked archive directory and `OUT` to a scratch directory on a disk with room for Chrome’s profile. Keep the unpacked `classic/` subdirectory. The test runner and game must be from this same revision.

```sh
TMPDIR="$OUT" TEST_DIST="$GAME" QA_WIDTH=2560 QA_HEIGHT=1440 \
  JOURNEY=complete JOURNEY_TIMINGS="$OUT/3d-complete" node scripts/browser-3d-shortcuts.mjs

TMPDIR="$OUT" SERVE_DIR="$GAME" PLAYTEST_URL_PATH=/classic/ QA_LANG=zh \
  ENDING=complete CHECK_RELAYS=1 ALL_STORY=1 PLAYTEST_MS=1350000 \
  EVIDENCE_DIR="$OUT/2d-complete" npm run test:playthrough

TMPDIR="$OUT" TEST_DIST="$GAME" WRONG=-1 OPTICAL=1 \
  EVIDENCE_DIR="$OUT/optical-3d" npm run test:duct
```

Change `JOURNEY` or `ENDING` to `normal` and set `CHECK_RELAYS=0` for the ordinary ending. For timing, use `NO_SHOTS=1 TRACE_STALLS=1 WRONG=-1` without `OPTICAL`. Add `JOURNEY_HANDS="$OUT/3d-normal"` to a normal full journey to sample the arms. For the dedicated gesture checks, set `HAND_PROOF="$OUT/arms"` in place of `JOURNEY` and `JOURNEY_TIMINGS`.

In the chapter driver `LOCAL_PLAYER=1` talks to the running Mac launcher on loopback port 18756.

## Hands below the lens

Standing, walking and moving quietly leave the lower edge of the picture clear. Hold **Shift** while moving to sprint, or use **F** on the roof for a wrench strike. On the return run the hands follow the same footfall clock. A jump, a fan reversal or a struggle can bring them up together. Reduced motion suppresses the running and jumping sway.

A projection check used the exported hand meshes and their active morph targets. In 72 sampled poses at the normal 65° vertical field of view, the old walking hand reached 13.1% of the picture height from the bottom. At 69° it reached 15.8%. The new walk and idle reached zero in all poses. A sprint at 69° peaked at 12% for the right hand and 11.5% for the left. The hands never entered together during the steady sprint at 65°, 69° or 81°. A separate 30, 60 and 120 Hz simulation released the sprint key while maintaining forward movement at normal and quiet speeds. Both arms cleared the frame within 150 ms. These checks measure projected vertices, separate from playing through the game.

During a normal playthrough, a read-only observer checked the rendered arms after each pose update. It waited 550 ms after a deliberate action, a hit or a change of scene. Both hands and the wrench remained hidden in all 5,290 eligible walking samples and 815 eligible stationary samples. The roof included 105 frames with the tool raised during attacks. Running, jumping and looking at the watch were excluded from the walking count.

The separate hand fixture covered 14 states with real keyboard and mouse events, including quiet backpedalling, sprinting, returning to a walk, changing phase, a jump, a lamp interaction and a roof strike. One initial attempt timed out waiting for the starting room while several Chrome profiles were active. The harness now checks that the button stays under the pointer for two measurements before clicking. The repeat completed every state.

## The handoff from the roof

The first build took 182 ms and 669 ms on the two recorded door transitions. The service gallery, sixteen atlas cells and the spider rig are now built in slices. The roof reserves a route in memory. The player can still change phase at the exit, and travelling to an earlier floor discards the reservation. Direct practice skips construction of the unused roof. During the cut, a nonblocking WebGL fence lets the preceding draws finish before the driver inspects the new shader programs. The chase and its first sound wait together.

The scene borrows the working hands and watch for the duration of the chase. Shader preparation never reparents them. Tests interrupt construction and check that the mounting camera, render target, save, phase and texture lifetime all survive the interruption.

### Frame pacing on the test Mac

On an Apple M4, two fresh runs in headless Google Chrome at 2560 × 1440 kept the high setting. All 3,700 animation-frame samples in the normal return and 3,699 in the complete return, including the descent and the door, retained that resolution. Both runs recorded 3,110 intervals in the active sprint, averaging 60.00 Hz with a 99th percentile of 16.8 ms. The longest interval in the first second was 16.8 ms on the normal route and 33.3 ms on the complete route. Chrome logged no main-thread long tasks between the last roof render and the first ending shot on either run. The earlier 182 ms and 669 ms figures are long tasks. The frame samples measure browser callback intervals, which do not directly measure physical display presentation.

The normal run also traced WebGL uploads. The atlas transfer took 4.3 ms and the trace found no shader log reads over 4 ms from that transfer to the door. The complete route ran with GPU tracing off. Its older rooms averaged 59.61 Hz in the boiler, 59.23 Hz in the offices, 49.35 Hz in the red archive, 40.57 Hz in the Annex and 49.61 Hz on the roof. The Annex still reached 100 ms in that run and 116.6 ms in the normal run. Some tests shared the Mac with Classic. These results apply to the tested Mac and routes.

The controller now writes display changes only when their content or visible state changes. In separate instrumented normal runs the earlier package logged 2,949 style recalculations and 409.1 ms of cumulative canvas size reads. The final package recorded 165 recalculations and 31.0 ms for 6,796 reads. Both samples retained a 16.8 ms 99th percentile for the sprint. The totals span the test window and do not represent an individual frame.

## Verification scope

[Machine-readable results](evidence/rc56/verification.json) include the campaign routes, saves verified at each junction, rehearsal inputs, light readings and audio peaks. The package and extraction agreed on all 397 members. The twelve dedicated chapter files account for 53,028 compressed bytes. That subtotal excludes edits to existing files.

The local checks passed all 475 tests, syntax validation across 320 JavaScript modules, all 106 jump cases and the model inventory. The Classic Chrome smoke covered movement, changing phase, pausing, entry frames and the mobile layout. A separate interface run checked both editions and languages at ten viewport sizes (40 combinations), with eight new launches including touch controls. The smallest viewport was 320 × 568.

The source-tree normal routes in both editions reached the ending with zero deaths and restored after reload. The normal-speed service run takes 51.833 seconds of simulation, excluding the initial drop, the time waiting for input and the sealing shot. Each clean campaign run in this test took eight turns, twelve jumps and five phase changes. The phase changes help manage the lead and are optional. The unit harness also covers all eight wrong bores, the centre divider, loss of ground, alternate takeoff windows, both ears and malformed saves. All 34 balanced route orders cleared on hard with no phase boost, using one steering tap less than four metres before each divider.

Two restart positions are three metres from a pipe. A separate simulation repeated all 34 routes from all eight junctions in both starting phases and three difficulties. In all 1,632 cases the runner cleared every remaining pipe without a fan boost. This driver makes a decision every 50 ms and advances physics six times between decisions. It checks input windows only. It does not predict success rates for human players.

### Packaged full routes

The following fresh runs use separate browser profiles, real keyboard and pointer events and no replacement save. The chapter steering driver reads snapshots during campaign tests. A separate screen-reading run checks the rendered clues.

| Edition | Ending | Coverage | Deaths | Duct | Reload |
| --- | --- | --- | ---: | ---: | --- |
| Classic | Normal | 18 sections, 50 story beats, 0 clues | 0 | 51.833 s | Passed |
| Classic | Complete | 18 sections, 18 relays, 51 story beats, 6 clues | 0 | 51.833 s | Passed |
| 3D | Complete | 3 floors, red archive, Annex, roof guards, 6 records, 11 ending shots | 0 | 51.833 s | Passed |
| 3D | Normal | 3 floors, red archive, Annex, 2 roof guards, 0 records, 7 ending shots | 0 | 51.833 s | Passed |

Every recorded full route confirmed each committed junction marker in order.

The first attempted 3D start on the final ZIP recorded no opening shots. That run stopped before play, concurrent with full file checks and a second campaign. There was insufficient evidence to identify the cause. The driver now logs the readiness state and waiting time. Fresh normal and complete profiles and three more starts through the local player all observed all six opening shots in order, with 0.33–0.50 seconds of in-game waiting each. This measures the reel after the player presses Play. It excludes browser and page startup.

One development Classic launch had been interrupted by the test driver reloading twice while Chrome was still starting. The driver now waits up to sixty seconds for one uninterrupted load. A copy of the completed Classic profile also revisited all 18 sections and reopened the Chinese journal. The 3D driver switched to Classic and back after the ending.

### Restoring Classic

On the first final-package normal run the game reached its ending. The readback confirmed a finished save, all 18 completed sections, the duct seal and the normal ending. The old observer failed to see a winning snapshot within its 10-second reload window. It did not retain the page state, so the cause remains open. The saved data from that run restored correctly in a fresh isolated profile and on two more reloads. The new driver allows up to a minute for the new document to finish reading the save, records the time and checks the very first mode returned. A wrong mode fails immediately.

The fresh full replay walked all 18 sections and reached the ordinary ending again. The first poll to see the new game state returned the correct ending 102 ms after reload. After shutting down Chrome, a clean browser using a copy of that test profile’s IndexedDB and local storage first showed the correct ending at 150 ms, then 112 ms and 105 ms on two refreshes. Each read confirmed 18 mechanisms and the saved duct seal with no warnings. These times are observation intervals in a test with 100 ms polling.

### Why the optical run is separate

At about eight metres from each split, the driver reads the actual browser image and compares the bright, warm pixels over the two openings. It presses the selected key before checking the expected side. The clock and the jump timings still come from the simulator. Neither edition needs the stereo clue to identify the eight working grilles.

An early Classic optical pass logged one retry even though the eight choices were correct. That pass wrote large screenshots while waiting to send a key and did not catch an intervening death. The harness now checks the total attempt counter and defers screenshot writes. The isolated repeat cleared all eight on the first try. The 3D optical run also cleared all eight with zero deaths.

The final screen-reading routes were LLRRLRRL in Classic and RRLRLRLL in 3D. In this pair of runs both editions sent the player left at the fifth fork. At that fork the runner could see both the warm grille and the print trail while Aranea descended into the opposite branch. The 3D case also closed the chapter chooser twice during preview preparation, then opened it again and played, with its original save intact.

### Practice, recovery and sound

Each edition used an isolated profile initialized with the real fifth-fork checkpoint from its complete route. The test chose the wrong tunnel once, observed the lunge, waited at the junction and finished the rehearsal. The stored campaign was unchanged. A reload brought back the original route at 198 metres. Four turns and six pipe jumps later both campaigns reached their complete endings. Through the settings panel, both editions changed steering to Z and X, jump to V and phase to Q. The prompts matched. The Chinese Classic rehearsal on easy took 62.267 seconds. The English 3D rehearsal on hard took 44.033 seconds. The latter also followed the resumed game through the eleven-shot reel and verified the replay button.

The Web Audio master was recorded from the practice runs, including a wrong bore and a retry. Stereo peak amplitudes were 0.5527 in 3D (67.32 seconds) and 0.4918 in Classic (67.02 seconds), with no samples at or over 0.99 in either recording. The tests included a deliberate pause at the starting grille. Both recordings were reviewed end to end as 16 kHz mono previews. The intake scrape, chase beats, fan purge, cut to the lunge and last door strike were distinct. The separate offline Web Audio test covered all 64 combinations of fork, illuminated side, phase and forward or rear glance. It placed the runner eight metres from each split, measured the stereo signal and required the expected channel to have more than 1.62 times the RMS amplitude of the other. These measurements use the isolated procedural mix. Physical headphones, real phones and other browsers are unverified.

### Touch controls

In Chrome emulation both editions turned from 844 × 390 to 390 × 844 at 54 m, chose a side in portrait, and turned back at 81 m. Both used two contacts, lost the third junction on purpose, retried it, and finished. Classic keeps the 480 × 270 view intact, with the controls outside the picture. 3D uses its mobile quality setting and moves the controls as the view changes.

A development capture had a 116.7 ms interval at 61.58 m. In the final build the two further 3D runs with screenshots disabled both finished the same rotation sequence without a retry. Each measured 60.00 Hz and a longest running interval of 16.8 ms. Touch emulation covers layout and control behaviour. It cannot establish thermal, battery or frame performance on a phone.

### Timing exceptions

In an earlier build an English hard rehearsal with custom controls ran alongside the Classic campaign. It logged running intervals of 50.0, 350.0 and 350.1 ms near 246.54, 256.50 and 282.71 m. Two subsequent hard runs, each with its own fresh browser profile and the same key bindings, used the same fifth-junction campaign fixture with newly drawn practice orders. Both logged 2,642 running intervals, 60.00 Hz and no interval above 16.8 ms. That build’s 3D optical run logged 66.6 ms and 133.3 ms near 318.36 and 384.12 m. Its screenshots require a synchronous readback. An earlier normal run without screenshots also recorded a gap of 833.2 ms at 130.15 m. Chrome attributed 79.2 ms of a 945.6 ms long animation frame to the game loop. These timings alone cannot identify the source of the gap.

In a concurrent test on the new build, the Classic controller timed out reading the pantry. A separate hard 3D practice had cleared the chapter but the controller missed a capture after reloading the campaign. Its next observation was 4.6 seconds into the ready state at the last junction. Both runs were excluded. The retests ran one browser profile at a time using the internal drive for ephemeral Chrome data and the external drive for the game. The cause of the interruptions is unconfirmed.

The two hard retests both reached the complete ending after the rehearsal and reload. In separate diagnostics the test driver repeated the exact sequences from the earlier 350 ms and 833 ms stalls. For these two runs only, the browser fixed the route when opening the chapter menu, then restored normal randomness before play. The hard order LRLRLLRR recorded 2,642 running intervals, the normal order RLRRLLRL recorded 3,110. Both were deathless, ran at 2560 × 1440 high and recorded a maximum interval of 16.8 ms. Neither spike recurred in those tests. Rare stalls on other runs remain possible.
