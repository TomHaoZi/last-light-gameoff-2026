# RC45 · Thresholds and the archive wings

[Local play](http://127.0.0.1:8787/) · `releases/last-light-3d-3.0.0-rc.45-html5.zip` · 74,754,028 bytes · SHA‑256 `79d42c5532fe32f46937da722aa467821edf8a29c6de92842a1f463f3431fe12`.

For 3D, entering a chapter through campaign progression or chapter selection now starts a real-time shot using that chapter’s level geometry, lights and player hand rig. The map fades into view and the camera settles while a localized title appears; control returns after the first 0.40 s. Enter or the visible opening skip control can end it early. Starting the first shift retains the special watch opening. Leaving a chapter synchronizes the camera move and fade with the physical exit door; the final exit then hands off to the existing ending. Reduced visual effects turn off the new camera motion, not scene messaging. These are real-time WebGL sequences at the selected graphics quality, not exported videos embedded in the game.

The Red Archive grows from 69 to 178 connected, playable floor tiles (2.58×; 19 × 17 map grid). It adds repeated ceiling bays, 3D conduits and vent strips, right-angle turns, loops and blind branches beyond the original corridor, without replacing either latch or the exit. The ghost’s view/occlusion rule, wall/ceiling moves and original spawn are unchanged. The added branches are optional and do not add a progression gate. The other chapters are not enlarged in this release.

## Evidence

- [1920×1080 gameplay capture with stereo game audio](evidence/rc45/chapter-transitions-1080p.mp4), 12.37 seconds. The separate HD browser receipt recorded the archive arrival, physically opening doors and fade in the old level, then Annex arrival at native 1920×1080. Capture is variable-frame-rate, not a fixed-fps claim.
- [Arrival](evidence/rc45/01-archive-arrival.jpg), [leaving through the lift](evidence/rc45/02-departure.jpg), [Annex arrival](evidence/rc45/03-annex-arrival.jpg), [new east wing](evidence/rc45/04-east-wing.jpg). The east-wing probe used regular keyboard inputs from chapter practice after pressing Skip, reaching `(9,8)` with no deaths.
- Both exact-package campaign conclusions were reached with zero deaths, 28 Annex obstacles per route, 0/6 records as intended, saved endings reopened and returned from Classic. The separate Red Clerk regression confirmed material scope, capture/revival, and backward exit.
- 177 unit tests, 139 syntax-checked JavaScript modules; ZIP CRC and full output video decode passed. Desktop Chrome only for 1080p evidence. No physical-device or human listening sign-off; nothing published.

From `last-light/`:

```sh
export TEST_DIST=outputs/local-play/rc45/site
export OUT=$(mktemp -d /tmp/ll-rc45-review.XXXXXX)
npm test && npm run check
THRESHOLD_PROOF="$OUT/threshold" RECORD_PLAYTHROUGH="$OUT/capture" node scripts/browser-3d-shortcuts.mjs
THRESHOLD_PROOF="$OUT/wing" THRESHOLD_WING=1 node scripts/browser-3d-shortcuts.mjs
JOURNEY=normal node scripts/browser-3d-shortcuts.mjs
JOURNEY=complete node scripts/browser-3d-shortcuts.mjs
```
