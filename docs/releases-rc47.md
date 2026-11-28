# RC47 · Camera stability, worn menus and creature motion

## Changes

- Render-only interpolation between 120 Hz simulation steps removes uneven position updates at non-divisor and high refresh rates. Mouse aim remains immediate. Pointer capture drops the operating system recenter event, pause retains the exact rendered view, and lifecycle changes clear old walking sway.
- Exhausted sprinting uses separate exhaustion and recovery thresholds. The previous implementation toggled walking/sprinting 102 times per second while sprint remained held. Pushing into a wall no longer drives footsteps or drains sprint stamina.
- 3D detection uses the existing grid raycast at narrow wall corners. Classic ordinary ghosts respect closed door collision and visibility.
- Both menus use the actual animated game scene with a separate presentation clock. Gameplay and saves stay paused. The title, chapter picker, pause and settings share charcoal, faded bone text and rust accents, with original irregular paint-strip buttons. Small screens retain accessible hit areas. Classic keyboard activation of jump/shift/interact controls now works.
- Red Archive body rotation and floor/wall/ceiling transitions blend continuously. Contact IK locks support phases, turns hands and feet toward their support and corrects clearance in the actual world-space surface direction.
- Eight garment and four hair spring groups deform the existing skinned asset with gravity, acceleration and surface contact. Color and shadow passes use the same deformation. Looking at the Red Archive figure freezes its bones and secondary motion consistently.

## Verification

- 200 unit/regression tests passed; 150 JavaScript modules passed syntax checks in the clean publication checkout after npm ci.
- Both 3D endings passed through the normal browser controls, all nine workstations, Red Archive latches and 28 Annex obstacles. Both routes finished with zero deaths. The complete ending recovered six records. Reload and the Classic round trip preserved the saved ending.
- Both Classic endings cleared 18 rooms with zero deaths or browser exceptions, each including the 45.05-second chase with 37 jumps and nine phase switches. Both final saves contained 18 mechanisms; the complete ending retained six records. Tested gameplay modules match the final package, with subsequent changes limited to CSS and one menu data-mode presentation hook.
- The final package passed actual 2560×1440 High camera checks for cursor recentering, exact first-pause pose, resume and right-click phase switching. Menu and chapter preview animate while gameplay time remains unchanged.
- Final-package archive stair input crossed heights 0 / 0.14 / 0.28 / 0.42 / 0.56 metres without jumps or deaths. The short 357-interval Chrome sample measured p50 16.7 ms and p95 17.4 ms at the test's desktop resolution.
- Final-package UI checks covered both editions at 1440×900, 390×844, 844×390 and 320×568, plus Classic live-preview and keyboard activation of the phase control. All eight layouts passed with zero browser exceptions.
- The textured Red Archive surface test covered wall crawl, 5.47 metres of ceiling travel, observation freeze, drop/capture and revival. 9,033 garment vertices and 15,981 hair vertices participate in finite secondary motion. This separate 1280×720 sample measured p50 16.7 ms and p95 17.0 ms.

Receipts are in [RC47 evidence](evidence/rc47/). The release ZIP contains 227 files, totals 82,714,405 bytes and has SHA-256 `f900169f4ad2e1497682b67adaa5efc19d2f255b4fcd944edb4e7aef2e0aac91`. All 227 packaged files matched the publication source before upload. RC47 was uploaded and selected as itch build 20900473. Public acceptance passed the 3D menu, chapter picker, startup, right-click phase switch and pause, then found a Classic title overlay dismissal regression. The browser build was restored to RC40 and the RC47 download hidden while [RC48](releases-rc48.md) fixes this presentation issue.

## Limits

The creature uses authored skeletal poses, inverse kinematics and spring-driven vertex deformation. There is no recorded motion-capture performance or full cloth self-collision. Dense hanging hair still obscures much of the face when viewed from below. Desktop Chrome evidence and responsive desktop emulation do not establish physical-phone performance. Existing asset and recording credits ship with the package.
