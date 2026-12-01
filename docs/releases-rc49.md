# RC49 · Visible creatures, the crowded archive and the missing handover

This release fixes two independent invisible-creature failures: coupled asset loading could leave actors empty, and the Red Archive model used a centimetre-scale frustum bound that could reject the visible body.

## Changes

- Each female apparition loads independently, with a 30-second timeout, one automatic retry, explicit failure status and a manual retry. Existing actors attach when their asset is recovered. Optional background warmup cannot delay visibility.
- A chapter requiring the model freezes simulation, incoming damage, the player and ghosts until its own actor is assembled. Loading and retry screens preserve the current run and clear held input across recovery.
- The Red Archive single skinned mesh avoids the incorrect fixed local culling sphere, including cloth and hair deformation on floors, walls and ceilings.
- The Office contains thirty female apparitions, ten times the original three, with reserved task routes, phase distribution, body spacing and controlled overlapping cries.
- Five bilingual written handover records and revised Classic story text connect the fire timeline, Gary’s return, the sisters, the repeating archive figures, the transfer chase and the two endings. Existing performed recordings keep their original transcripts. Journal context does not grant evidence or change save schema.

## Verification

- 215 tests passed; 157 JavaScript modules passed the final syntax check.
- Eight cold-start Chrome fault cases passed for Office and Red Archive: delayed request, first HTTP 503, permanent failure/back/resume/manual recovery and failure of the other chapter’s model. Simulation time, health, player and ghosts froze while blocked. Held input did not replay after recovery. No JavaScript or shader errors.
- Actual textured GLB component rendering tested 72 camera views per pose. The erroneous old cull produced zero pixels; the fixed floor/wall/ceiling shots produced 43,608 / 45,974 / 35,834 pixels at 640×360. This is a component visibility test, not a whole-game performance measurement.
- Normal controls in the Red Archive verified wall ascent, 5.47 m ceiling travel, observed freeze, drop, capture and revival. The sampled p50 was 16.6 ms and p95 18.1 ms.
- Thirty-figure Office gameplay completed all three tasks and both records, walked 64 tiles and made six phase switches, then exited to the Red Archive with zero deaths. A separate deliberate encounter passed stare/rush/look-away and execution/revival at the emergency lamp.
- Native 2560×1440 High, resolution scale 1: three short turning/day-night samples before and after the crowd expansion measured p50 16.7 ms, p95 16.7–16.8 ms and no intervals over 33 ms. CPU render p95 rose from 1.6–1.8 to 2.9–3.1 ms. The scene visibility group count rose from 1 to 10; this count includes off-camera groups and is not a claim of ten simultaneously visible on-screen models. Twenty of thirty are active in each phase.
- Story rules and save compatibility tests cover five ordered bilingual inserts, no early spoilers, old saves, no added evidence credit and unchanged complete-ending requirements.

The unchanged portions of the campaign retain the previous full-route receipts. These checks do not claim a fresh full playthrough of both editions or performance on every computer. New story text is written journal material, not newly performed dialogue. Story UI acceptance passed twelve ending/language/layout combinations and six full-journal layouts. Both endings are scrollable through their final line; all five inserts appear alongside six original clues without changing the 6/6 evidence count. Public itch build 20999243 serves RC49. Native Chrome incognito verified Office and Red Archive cold starts with a visible safe loading screen, its successful dismissal at three HP, an actually visible red-clothed model in the scene, and the Classic menu/3D return entry. All 228 CDN files match the release ZIP: 226 length/SHA-256 exact, with only itch’s standard injected script ignored in the two HTML entry points. No network retries were required.

The frozen thirty-figure version also reran all eight cold-start failure cases. Every Office actor (30) assembled fourteen skinned meshes and six textured meshes; Red Archive retained its corrected culling behavior. No browser or shader errors were observed.

The ZIP is 82,723,202 bytes, SHA-256 `8f969781705aace979791f058ca9716f1875da97a26c71b00053c166eb9a1057`, with all 228 source/package entries identical. Existing saves and historic release archives remain intact.
