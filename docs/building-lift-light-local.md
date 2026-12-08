# Building lift, blood night and clean lighting

**Local working build · 8 December 2026 · Not packaged or published**

## What changed

- Five physical service-lift landings connect Boiler (B2), Office (F4), Red Archive (F3M), Annex (B½) and Roof (R3). E calls the directory; choose a floor to board, turn toward the sliding doors, travel, hear the stop/chime, and walk out. Cleared floors remain accessible.
- Camera and modeled cabin share one portal transform and one ride timeline. Closed arrival leaves block walking through their visible plane on all five floors; the short landing closure shares its pose with collision. Walls behind actual lift apertures no longer fill the cab; the rooftop headhouse contains the full cab depth. Floor streaming occurs behind closed doors, without a full-screen ride fade. Missing destination assets keep the doors shut; errors retain the retry gate.
- Task, evidence and power state survive return trips. The ending offers a return through the rooftop exterior door, not a teleport to the lift. Completed exploration survives save reload. Visiting the roof early does not complete an unfinished building.
- Roof night has a procedurally textured red lunar disc, halo, red clouds and fog. The moon disappears in day and does not leak into an interior after a scene load.
- No animated film grain during quiet exploration. A nearby alerted/charging creature can create faint interference with a smooth envelope. Reduced effects disables it. Damage, fatigue and movement own bounded lens blur and low-health pulse rather than changing gameplay.
- Volumetric beams use fixed midpoint samples, not per-frame random jitter. Moving lights/casters refresh shadows. Bloom uses a compact normalized kernel instead of displaced bright copies; distant softness is centre-weighted and does not blur ordinary routes. All graphics tiers retain phase/blood grading.
- Door, motor, stop, chime and grate steps follow simulation time. Added enclosed cab motor/air, low-health heartbeat/breath/ringing, and blood-night gusts/distant sirens. The latter share a phase gate so scheduled tails fade away in day or inside a cab.

## Verification and evidence

### Automated regressions after the final code changes

- `npm test`: **249 tests passed, 0 failed**.
- `npm run check`: **176 JavaScript modules** syntax checked.
- Includes a complete authored simulation route with real movement/combat inputs; this is not evidence of a fresh complete browser campaign.
- New coverage includes all five arrival landings, four portal orientations, exact passenger/landing alignment, closed-door asset wait, shared ride cues, preserved revisit progress, completed-exploration reload, early-roof completion guard, blood moon state, bounded optics and threat-only noise.
- Audio tests render the real WebAudio graph to finite bounded stereo PCM and check the blood ambience phase gate. Packaged recording decode and positional/phase audio regressions also pass. These are numerical checks, not human listening.

### Real-input Chrome network smoke

The isolated-profile run in [evidence/lift-light-local/report.json](evidence/lift-light-local/report.json) passed:

1. Fresh Boiler start and actual keyboard walk to the lift.
2. Directory input to Office → Red Archive → Annex → Boiler → Roof.
3. Passenger physically inside the cab during sampled closing/travel poses; no ride blackout overlay; alive at every arrival.
4. Annex landing remains safe before the pursuit starts and permits the return lift.
5. Right-mouse day/night switching; visible moon at night; moon hidden again by day; quiet interference stays zero.
6. Actual Settings controls for Performance, Balanced and High retain blood grading and zero quiet interference.
7. **Separate completed-save fixture:** ending return button, exterior-door entry, all rooftop work/evidence retained, pause/save/reload and Continue availability.
8. No captured runtime/console errors.

The completed save was deliberately seeded in an isolated test profile; the five early lift visits did **not** complete the campaign. Do not describe this smoke as a full ending playthrough. Screenshot capture is asynchronous, so named ride images are representative views, not frame-exact timing receipts.

### Final Browser-pane inspection

After the bloom/HUD/audio-gate/ending-guard/landing-collision follow-up, the running preview compiled without console errors. Actual backward movement at the Annex landing stopped 0.339 m before the closed visible door, retained E interaction and did not start pursuit. A further actual-input Annex → Boiler ride recorded **214 rendered frames**, including **81 travel frames**: doors closed, eye inside the modeled cab, correct travelling HUD, no blackout, alive on arrival. See [final-preview-check.json](evidence/lift-light-local/final-preview-check.json).

The final [blood moon screenshot](evidence/lift-light-local/roof-blood-moon-final.jpg) shows the actual cleaned-up rendering, with distinct lamp/window edges and a visible red moon. Earlier PNGs in the evidence directory predate the final bloom cleanup.

Presentation-only fixtures, rendered through the real Visual renderer without changing campaign progress, measured:

| Fixture | Interference | Lens blur |
| --- | ---: | ---: |
| Quiet, full health | 0 | 0 |
| Alerted threat 20 m away | 0 | 0.28 |
| Alerted threat 2 m away, 1 HP | 0.999775 | 0.706667 |
| Same close threat, reduced effects | 0 | 0.268533 |
| Recovered, no close threat | 0 | 0 |

The interference parameter is normalized; the shader's maximum grain amplitude is only ±0.003 before grading. These fixtures prove rendering responses, not survival in an actual close encounter. The far-threat blur comes from the deliberately injected maximum tension, not proximity alone.

## Important limits

- The floors connect through playable modeled lifts. They are **streamed scenes behind closed doors**, not one enormous simultaneously loaded building mesh.
- No new full browser campaign/endings playthrough was completed in this pass. Historical RC50 acceptance remains historical.
- No human full-mix listening or subjective sound-quality signoff. No claim that audio timing tests replace listening.
- Physical mobile devices, Safari/Firefox, all-GPU rendering, sustained UHD performance and every viewpoint are not certified. There is no promise of universal bug-free/perfect lighting.
- Classic's architecture and existing release archives were preserved. No new release ZIP, git commit, push or external publication was performed.

## Local play

Use the project's `last-light` preview server on port 8786 and open `/3d/index.html`. WASD moves, mouse looks, E interacts/calls a lift, right mouse switches phase, Escape pauses. The ending return action reopens the exterior door; walk to the lift to revisit a floor. Chapter practice remains independent of campaign saves.
