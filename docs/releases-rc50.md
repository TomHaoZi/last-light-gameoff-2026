# RC50 · Scene doors and movement closeout

The local update adds operable scene doors, photographed wood and scanned shutter models, horizontal inertia, body-based distant gaze checks and a book-like type treatment across both editions.

## Fixes found during acceptance

- Scene doors use their simulation plane, fitted span and a single rotation convention. Narrow wall doors no longer render at the wrong tile edge or corridor width.
- Shutter copies fit the actual opening. Stage-local materials and wood maps are disposed when leaving a chapter; reusable source geometry survives repeated entries. Partially failed wood requests clean up completed textures and retain the fallback leaf.
- The boiler annex gate now occupies the actual two-tile entrance. Door interactions use the nearest part of the leaf, and occupancy is checked before a closing door can become solid.
- Horizontal movement keeps continuous inertia while restoring responsive starts, gradual air steering and velocity reset on revival. Ghost route searches ignore missing edge tiles.
- Body-gaze instructions now explicitly tell players to aim at the floor until their crosshair clears the whole body; the user’s unlimited-distance gaze rule stays active.
- Live spatial-audio automation checks run on actual Chromium OfflineAudioContext, retaining the production graph, original timings and energy thresholds instead of depending on a racy native test backend.

## Verification

- 231 unit/regression tests passed, including the unchanged archive-shutter traversal test and new scene-door, inertia, distant-gaze and map-edge regressions. No tests were skipped. The final syntax check covered 166 JavaScript modules.
- Both Classic endings cleared all 18 rooms and 18 mechanisms with zero deaths or browser exceptions. The complete route collected all six records and powered the emergency light. Each Annex chase lasted 45.05 seconds with 37 jumps and nine air phase changes.
- Eight menu/settings layouts passed across both editions. Eight genuinely fresh Classic starts passed, including IndexedDB reset in private fixtures, actual opening detection, computed overlay dismissal and real touch hit targets.
- Actual keys in the boiler room verified closed-door blocking, E to open and cross, safe closure while standing under the gate, and closure after leaving. The fitted scanned curtain measured 4.512000045 metres against its 4.512-metre leaf target in the 4.8-metre doorway.
- Seven alternating boiler/office loads retained correct world positions, leaf spans, hinge orientation and all three wood maps across eighteen Office leaves. Material/texture disposal counts matched the departed stage, while cached shutter geometry was never disposed. No JavaScript exceptions occurred.
- The final 3D normal and complete routes each completed all chapters, both Red Archive latches, all 28 Annex obstacles and the roof with zero deaths. The complete route collected six records and powered the roof light. Ending reload, evidence and five ordered written notes, and the round trip through Classic preserved each run. Both ran at native 2560×1440 High with adaptive resolution disabled.
- The final extracted package passed the native 2560×1440 camera sequence: live menu and chapter backgrounds leave the gameplay clock stopped, pointer-capture recentering does not warp aim, pause preserves the exact camera, and right-click phase switching works after resume. No browser exceptions occurred. This is a camera acceptance check, not a new frame-rate benchmark.

## Publication

RC50 is live at https://tomhao.itch.io/last-light, served from itch build **21020679**. Source and the tested ZIP were published in GitHub commit `9a0c408e1b42ea50155b7cd634473676623cc246`.

All **236** public files were independently fetched and verified: 234 match raw byte length and SHA-256; the two HTML entries match after removing only the exact itch loader injection and trailing whitespace. No requests required a retry. See [the complete CDN receipt](evidence/rc50/cdn-verification.json).

Native Chrome incognito confirmed the 3D title and chapter picker, visible Office figures, playable controls and right-click phase change, the Classic opening and unobstructed gameplay, and both edition links. The public description’s desktop High resolution default and current source link were corrected and checked again after reload.

Failed old-route/fixture attempts are retained separately and are not counted as passed acceptance. This pass did not include subjective headphone listening or physical mobile testing.
