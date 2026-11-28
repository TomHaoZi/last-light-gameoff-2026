# RC42 · The Red Archive

**Play locally:** http://127.0.0.1:8784/ · **Build:** `releases/last-light-3d-3.0.0-rc.42-html5.zip`, 59,558,273 bytes, SHA-256 `70cfc570d02503eb2b5d25a65aebe05fa325fd7c89204edf07800400060b6078`.

The 3D route is Boiler → Gary’s Office → **The Red Archive** → Annex Pursuit → Rooftop. A fresh player can start any of the five from Choose Chapter. The Red Archive continues the office’s proportions and fittings but suspends the clock at 18:00. Blue-green fixture pools leave black sightline gaps. Two low-profile latch boxes sit out of the central lane; the player releases them and backs to the door without turning away. There is no daylight escape or wrench here. The lamp saves an entry point but does not freeze the figure.

## Movement and presentation

- The Red Clerk uses the same 3,250,552-byte `archive-nurse.glb` as RC41 (SHA-256 `5db624bfad8b744ab3958874b7fc185347e5e88fcdd10a3eabd2687aac4739d6`), byte for byte. The renderer clones its materials for burgundy cloth and red skin; the original office keeps its material colors and inverse gaze behavior. The revised rig animation varies stride, knee timing, shoulder drag and head tilt, and keeps the authored grab pose. No new spoken track was added.
- A fixed, aspect-aware camera projection tests several body points; looking at the screen edge can hold her, but walls stop sight. When she drops out of view, after a short anti-flicker grace (~0.09 s), the Clerk rushes supported floor at about 10.2 m/s on standard difficulty, using floor routes around walls. Reacquisition stops both root movement and skeletal pose. Physics determines pursuit and contact; playing at a lower render resolution does not widen the gaze check.
- The Red Archive removes the regular melodic score and uses low room pressure, uneven spatial foot scrapes and the cut-off of movement on reacquisition. Reduced effects suppress extra animation motion, not the gaze rule. No fullscreen red filter drives the presentation.
- Independent Red Archive latches persist on campaign resume; they cannot overwrite Office ABC tasks. Existing Annex and rooftop resumes do not get sent backwards; the two endings still use the same six records and independent rooftop power. Chapter practice still cannot write main progress.

## Exact-package verification

`npm test` (170 passed), `npm run check` (134 modules), ZIP integrity and shared GLB byte comparison. Chrome's live inputs and renderer passed: direct picker launch, freeze in peripheral vision, rush when off screen, a stopped mid-lunge pose, capture and revival still at 18:00, two latches and a backwards retreat onto Annex. Unit tests separately cover wall occlusion, looking down, aspect ratio, fixed-night revival and old save routing. The original Clerk’s stare warning/charge, capture, revival and spatial cue events also passed. The five-card picker also passed its isolated long-flow regression on a bounded retry (the concurrent first attempt timed out at direct Annex entry); this included Chinese portrait touch selection and unchanged campaign save bytes. Both final ZIP campaigns cleared the two new latches and all 28 Annex obstacles, finished with zero deaths, recovered the correct saved ending (0/6 records), and round-tripped to Classic. [Frozen mid-lunge](evidence/rc42/crimson/02-frozen-mid-lunge.jpg) · [Close contact](evidence/rc42/crimson/03-contact.jpg) · [Normal receipt](evidence/rc42/normal.json) · [Complete receipt](evidence/rc42/complete.json). This is a 3D update; Classic's gameplay is unchanged. Real phone/tablet play and human perceptual audio sign-off are not claimed. Unpublished.

```sh
# From last-light/
export TEST_DIST=outputs/local-play/rc42/site
export OUT=$(mktemp -d /tmp/ll-rc42-review.XXXXXX)
CRIMSON_PROOF="$OUT/crimson" node scripts/browser-3d-shortcuts.mjs
MOURNING=1 WOUND_PROOF=1 MOURNING_FOLEY=1 MOURNING_STILLS="$OUT/office" node scripts/browser-3d-shortcuts.mjs
JOURNEY=normal node scripts/browser-3d-shortcuts.mjs
JOURNEY=complete node scripts/browser-3d-shortcuts.mjs
CHAPTER_PICKER_PROOF="$OUT/picker" node scripts/browser-3d-shortcuts.mjs
```
