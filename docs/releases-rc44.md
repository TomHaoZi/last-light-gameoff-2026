# RC44 · Wall and ceiling performance

[Local play](http://127.0.0.1:8786/) → Choose Chapter → The Red Archive. ZIP `releases/last-light-3d-3.0.0-rc.44-html5.zip` (74,752,717 bytes; SHA-256 `a9ecdf3ed9304d30a448e0f37ea197758c66f1c6e450541b501b976ad449f21a`).

- Lose sight of the Red Clerk long enough and she can select a reachable wall, ascend it, roll through the wall/ceiling corner, advance across the ceiling, then drop and regain ground contact. These are positions computed by the 120 Hz simulation against real wall-adjacent cells and walkable tiles, not camera cuts or a two-dimensional overlay. Supported variants remain covered by the screen-and-wall sight gate.
- The same skinned high-detail 3D character is used at all orientations. A continuous orientation basis holds the body to the surface; bent elbows and knees, alternating weight shifts, individually staged finger curl and computed two-joint arm/leg targets put the supporting wrist/ankle toward the modeled wall or ceiling. Entry/exit poses ease into and out of the surface motion. There is no hidden teleport up the wall. The red dye remains exclusive to the clothing.
- An observed Clerk cannot advance or change surfaces. Rare ~0.25 s local jaw, wrist/finger, or head flinches can interrupt the statue pose without moving her position. The ordinary Office retains its existing inverse gaze rule and gains the short idle gestures, not the surface pursuit. Reduced effects suppress the added small flinches.
- The new character utterances reuse the actual human English performance by [BlueSiren (CC0)](https://freesound.org/people/BlueSiren/sounds/379301/), credited in `assets/dialogue/CREDITS.md`. This is not a new recording session, voice clone or synthesized voice. Web Audio HRTF places the speaker in the corridor or above the player. Chinese and English subtitles follow the UI language; audio stays English. Existing unrelated synthetic tutorial guidance is unchanged.

## Checked on the independent package

175 unit tests and 138 syntax-checked JavaScript modules. Chrome real-input tests captured the fully modeled [wall pose](evidence/rc44/surfaces/01-wall.jpg) and [ceiling pose](evidence/rc44/surfaces/02-ceiling.jpg). The browser observed ascent past 2.45 m, an overhead root at 3.13 m, over 5.4 m of ceiling movement, position freeze with a brief local gesture, a drop, capture and revival. It decoded and played the existing two human lines in **Chinese UI** from separate locations, including the overhead line, with `HRTF`. The regular view/HUD/pose run sampled median 16.7 ms and p95 17.2 ms compositor-frame intervals across 255 wall/ceiling observations. This is a small local 1280×720 Chrome sample, not a guarantee of phone performance or 120 fps. The runtime is still capped by the display refresh/time budget.

Both final-package campaigns reopened the correct saved ending with zero deaths, 28 Annex obstacles each and 0/6 journal records. The separate red encounter confirmed unchanged material scope and sight-controlled base pose. [Surface receipt](evidence/rc44/surfaces/surface-proof.json) · [10-second gameplay clip with actual game audio](evidence/rc44/clerk-wall-and-ceiling.mp4) · [Actual stereo game mix](evidence/rc44/mix/stereo-playthrough.webm), decoded peak −2.85 dBFS, no sample clipping. The MP4 is a variable-frame-rate compositor capture, not the timing benchmark. Audio metrics and trigger checks are not a subjective listening sign-off. No physical phone test and no publication.

```sh
# From last-light/
export TEST_DIST=outputs/local-play/rc44/site
export OUT=$(mktemp -d /tmp/ll-rc44-review.XXXXXX)
npm test && npm run check
CLERK_SURFACES_PROOF="$OUT/surfaces" RECORD_MIX="$OUT/audio" node scripts/browser-3d-shortcuts.mjs
CLERK_SURFACES_PROOF="$OUT/surfaces-video" RECORD_PLAYTHROUGH="$OUT/capture" node scripts/browser-3d-shortcuts.mjs
CRIMSON_PROOF="$OUT/red" node scripts/browser-3d-shortcuts.mjs
JOURNEY=normal node scripts/browser-3d-shortcuts.mjs
JOURNEY=complete node scripts/browser-3d-shortcuts.mjs
```
