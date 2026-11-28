# RC48 · Classic menu dismissal hotfix

RC47 online acceptance found that the Classic title menu stayed visible after starting either control mode. A title-specific CSS selector still matched the overlay after the game added its `hidden` class, overriding its display rule and keeping menu layout over the opening and gameplay.

## Change

Scope title-menu styling to a visible menu overlay. The worn button artwork remains unchanged. No simulation, camera, save or audio code changes are included.

## Verification

- Eight menu/settings layouts passed across both editions at 1440×900, 390×844, 844×390 and 320×568.
- Classic desktop and mobile launches passed at all four sizes. Opening and gameplay checks require computed display:none and zero overlay/title boxes. Pointer hit tests cover the canvas and all five touch controls, real phase clicks, pause-story visibility and resume dismissal. Mobile phase controls also accept keyboard activation.
- The expanded startup test fails against the original RC47 package: the hidden overlay still computes to display:block and occupies a hit-test box. The same test passes after the CSS guard.
- 150 JavaScript modules passed syntax checks. There are no simulation or audio changes, so the RC47 200-test and four zero-death full-route receipts continue to apply to those unchanged modules.
- All 227 package entries match current source. Compared with the previous ZIP, only BUILD.json and classic/style.css differ.
- The release ZIP is 82,714,415 bytes, SHA-256 `1992b598928debfa267683ccd03fede846a113088ad27498380108813a4efe10`.

The public itch.io page now serves RC48 (build 20901495). Native desktop Chrome in an incognito window verified 3D startup and right-click day/night switching, the 2D mobile entry, dismissal of the title overlay, touch phase switching, pause/resume and the return from 2D to 3D. The last game was left paused.

All 227 files were downloaded independently from the new public CDN and matched the ZIP. The two HTML entry points differ only by itch.io's injected htmlgame.js script; the remaining 225 are byte-identical. BUILD.json reports 3.0.0-rc.48. The first HTTP/1.1 batch succeeded without retries. The online acceptance failure is retained rather than treating the earlier menu-layout checks as sufficient startup coverage.
