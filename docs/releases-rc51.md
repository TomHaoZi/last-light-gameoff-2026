# RC51 · Real door routes, detailed nurse and physical building lift

## Publication status

Release preparation. **Not yet uploaded in this record.** Publication receipts and immutable source/build identifiers will be added only after the actual operations succeed.

## Included changes

- The five-stop building directory uses a modeled lift cabin, boarding/turning, closing, travel, arrival and stepping out. Return trips preserve work, evidence and power; completed runs can reopen the exterior door and keep exploring.
- Replace 39 former Office/Crimson wall-decoration doors with supported real openings and passages/staff rooms. Four Annex side doors lead to supported rooms, using shared player/pursuer/enclosure data. Door states persist through floor travel and reload.
- Keep door cheeks physical while open; model reverse faces, slab thickness, front/back hardware and hinges. Fix the Annex branch bypassing scene-door collision, its E prompt being masked by chase advice, room-light occlusion, end-wall plane placement and pursuer spawning beyond the rear wall.
- Rebuild the retained original CC0-derived nurse into a detailed family for both female apparition variants. Actual geometry refines wrapped asymmetric heads, garments, folds and edge thickness, while fitted-shell ease and concealed skin treatment address intersections. Close and distance skins share source geometry/maps and retain independent skeletons.
- Calibrated nurse posing, grip/foot/contact IK and bounded secondary motion. Both Office and Crimson align their torso along walls/ceilings instead of hanging perpendicular to them. The existing phase/gaze/death rules remain authoritative.
- Quiet exploration has no always-on animated grain; close alerted threats control bounded interference. Blood night uses a visible blood moon and red sky/fog. Stable volumetrics, moving shadows, compact bloom, depth softness and condition-driven optics/audio remain included.

This is an original horror-nurse redesign, not a Konami model or extracted Silent Hill asset. The animation is procedural/IK with bounded secondary motion, not motion capture or full cloth simulation. Historical assets, credits and previous jam archives remain retained.

## Verification scope before release

Fresh release check: **262/262 tests** and **181-module syntax check** after adding four package-layout regressions. Earlier gameplay acceptance comprised 258 tests / 180 modules. **43/43 isolated normal step/E/cross/return fixtures** and **47/47 open scene-door rendered centre rays** passed. Actual WebGL samples and a natural Office gaze → charge → capture → revival sequence were inspected. Details and limitations: [door-nurse-local.md](door-nurse-local.md), [building-lift-light-local.md](building-lift-light-local.md).

These are not a new complete browser campaign or full-width visual acceptance of every furnishing/animation frame. The authored full campaign route is simulation coverage. No new human final-mix listening, physical-mobile, Safari/Firefox or all-GPU certification is claimed. Office service connections intentionally reduce some retracing while preserving mandatory phase switching and the night-only B task.

## Package receipt

- Archive: `last-light-3d-3.0.0-rc.51-html5.zip` — **88,554,513 bytes**, **245 files**.
- SHA-256: `ed4b92366ffdec9fa86ec0a37db8bacfe4e3d13ed74ab264d824c46f89be20a3`.
- Deterministic ZIP integrity and per-file length/hash manifest: [package-manifest.json](evidence/rc51/package-manifest.json).
- Active detailed nurse and new door/lift/moon modules are mandatory. Development review HTML and inactive historical model binaries are excluded from the runtime ZIP only; their source/credits remain retained.
- Four new packaging regressions verify active assets, relative imports, edition links and shared-module rewrites. Fresh tests: **262 passed, zero failed/skipped**; syntax: **181 modules**.
- Source publication starts from existing remote main history, not the unrelated local snapshot history. The original local working tree/history and old archives are not rewritten. The public editable nurse copy removes home-directory records and is reopened to compare geometry, rig and packed-image bytes; the local original is retained.

## Packaged browser smoke

The extracted RC51 package starts and reaches ready/playable states in Boiler, Office, Crimson Archive, Annex and Roof through normal chapter-selection UI. Office assembles 30 nurse actors with 20 phase-active; the served detailed-nurse bytes match the pinned SHA-256. Annex remains safe before pursuit starts. Roof night shows the moon with no quiet-state interference. The Classic link navigates to its packaged entry and CLOCK IN reaches alive gameplay, with working Web Audio and no save warnings. The return link resolves to the 3D entry. See [package-browser-smoke.json](evidence/rc51/package-browser-smoke.json).

This is startup/chapter/asset smoke, not a new full campaign or physical-device run.

## Publication gate pending

GitHub source commit and downloadable release artifact are ready to publish. **itch upload/activation is still blocked on completing the official butler browser authorization.** The old live build is not represented as updated. Actual source/release/upload identifiers will be recorded after their respective operations succeed.

Earlier local 'not published' records remain historical snapshots rather than being rewritten as release claims.
