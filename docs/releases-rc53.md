# LAST LIGHT · The last minute · RC53

At 17:59, Gary punched out. Nobody wrote down the moment he heard the alarm and went back for the people on the other side of the fire door.

[Play in your browser](https://tomhao.itch.io/last-light) · [Release archive](https://github.com/TomHaoZi/last-light-gameoff-2026/releases/tag/v3.0.0-rc.53) · [Package manifest](evidence/rc53/package-manifest.json)

![Gary hears the alarm in the time office](evidence/rc53/turn.jpg)

## Following Gary

The first-person opening runs for 15.45 seconds across six shots. Follow the second hand, the punch, a glance over Gary’s shoulder and the bar he holds down. The name on the register is right. The time is wrong. The ordinary four-shot close runs for 13.65 seconds. The eight-shot close at 20.85 seconds requires all six records and restored emergency power. Each tells the story through the same objects. The last watch face and the lit window give different answers.

The game saves the outcome before the camera cuts away. Skipping a scene releases the controls and ends its sound cues. Pause and focus loss stop the clock. Finished runs can replay the closing sequence. The time office is a separate real-time set. If the set cannot load, the game can return to play.

Classic has its own 480 × 270 compositions. An orthographic Cycles pass supplies the metal castings, with animated clock hands, doors, switches and props drawn on the pixel grid. Follow the work through all 18 sections. Both versions retain separate saves, touch controls, Chinese and English text and remappable controls. The default day/night control is the right mouse button.

## How the shots work

- **Acting.** Four people share a [MakeHuman-based source mesh](../dist/3d/assets/creature/SOURCES.md). Each has a separate skeleton. The eyes lead the head, the shoulders follow, and the fabric and hair settle after the turn. The sisters keep a shared hand target. Gary adjusts his reach for the height of the pail. Foot plants, arm constraints and facial movement follow the edit clock. This is authored procedural animation with inverse kinematics. No performance capture or prerendered movie is required.
- **The player's hands.** Damped upper-body movement leaves aim under mouse control. A work gesture has a reach, a loaded hold and a release. Distress, collapse and recovery use separate poses. The offline hand solver checks the nonadjacent skin triangles of 66 combinations of neutral, working and braced fingers, plus the closed grip. All 67 sampled poses passed the intersection test. This grid samples the blends used by the game.
- **Light and weather.** The booth, doors, service equipment, transfer gallery, west district and costume kit use actual mesh geometry. The editable [Blender scenes](evidence/rc53/editable-source-receipt.json) retain the component parts. The exporter groups static pieces around their moving parents. Four map bakes trace only permanent surfaces. A vanished bridge cannot cast an outline onto the floor. On the roof the rain shader uses the same time and impact position for a drop and the ripple it leaves. Window interiors move in parallax behind the glass.
- **Sound.** The edit drives the clock train, timecard, alarm, door, footsteps and pail along with the score. Both editions mix credited human recordings with synthetic English speech. We selected fifteen offline Qwen3-TTS takes for Gary, the Clerk, the gramophone, warnings and radio instructions. No voice was cloned. The deployed game runs without a speech model or a network speech service. See the [voice and license list](../dist/3d/assets/dialogue/CREDITS.md).

## The watch and the weight of a hand

![The Clerk in the red archive costume, photographed with a single lamp in the model viewer](evidence/rc53/clerk.jpg)

The Clerk wears her watch upside down. She could have read it by looking down at her chest. During a climb the case swings around the point where it is pinned, then settles with a short delay. Its dial reads 17:59. [See the hands, crown, chain links and stitches up close](evidence/rc53/watch.jpg).

The fitted gauze follows the bridge of the nose, the cheekbones and jaw. The cloth moves when she calls out. The folded cap, sleeve yoke, back belt, button strip, studs and hanging watch are editable parts in [the Blender master](../art/blender/archive-nurse-rounds.blend). The rig carries 163 body joints and one joint for the watch. Office and archive instances share the meshes and full-resolution maps. The artist’s file exports 159 fittings into the existing material groups.

A moving support plane carries each hand and boot through the join between the wall and ceiling. The pose unwinds through the drop. At contact, the leading arm comes in first. Each wrist aims separately at the player's guard as the view recoils. The player tries to peel one hand away. The moment of contact stays on the simulation tick, while the camera, hands and veil advance together between ticks. Reduced motion disables the forced turn.

### In the transfer hall

Watch the pursuer’s boots as it clears a cabinet. Its heels lift before its shoulders reach the obstruction. The leading knee tucks higher than the trailing one. In Classic, a test sampled the actual painted rectangles 120 times per second across 37 raised obstacles. The minimum clearance at the two measured speeds was 9 and 12 pixels. In 3D, markers on the skinned shoes let the test check movement while the foot bears weight.

## On the timecard

The stamped ticket on the title screen is the same colour as the card in Gary’s hand. We cut its two notches and the broken border of the 17:59 stamp into [four printing plates](../scripts/time-office-print.mjs) using Canvas. The two menus share 89,578 compressed bytes of artwork. Both show a moving scene from the game. The floor selector and settings use the same dark linen. In the main game, the small sound mark and speaker name set a voice apart from the objective text. The touch edition keeps its own safe areas.

The coverall is stitched down the sleeve in model space. One seam is geometry. The other has two staggered rows of thread. The weave fades as it gets smaller than a pixel. Gary’s shoulder now blends through the moving joints under the straps. An earlier close-up had a fold that doubled back across the shoulder. The pressed lid of the pail uses the tangent of the same ellipse on either side of each joint, leaving the bevel and clasp intact. The dirt on the clock and chipped enamel on the lid stay fixed to the props when the camera moves.

## Keeping the download small

Both games ship together in one [77,472,486-byte ZIP](evidence/rc53/size.json) with 341 files, down 10.72% from RC52. The five new sets contribute 1.34 MB. The two instrument and sound banks together cost 927,561 bytes. The fifteen new voice takes cost 502,922 bytes. The production packer checks every model after repacking. It kept all 3,672 buffer views and verified 79,921,152 decoded pixels. The seven editable Blender projects stay in the repository.

SHA-256 `944f869cf7f91ed632f19aefe4fba37c5a5bd2b75fea5f7999367d1b08853282`

## Release checks

A separate checkout produced a byte-identical ZIP. Both checkouts passed 390 tests, 258 syntax checks and 106 jump checks. [Build, camera, controls and hazards](evidence/rc53/checks.json) · [Touch checks](evidence/rc53/touch.json) · [Model failure and recovery](evidence/rc53/loading.json) · [Cues and film handoffs](evidence/rc53/reels.json) · [Both menus and play modes](evidence/rc53/edition-check.json)

[Three fresh first-person campaigns](evidence/rc53/3d-routes.json) reached the end without a death, including a run with all six records. The game reopened each ending from its save. The three 2560 × 1440 High runs measured 59.87, 59.95 and 59.96 frames per second in play on an M4 Mac running Chrome. The first had a single 200 ms interval inside the lift to the roof. Neither repeat reproduced it. The cause remains unconfirmed. [Additional office checks](evidence/rc53/office-staging.json) exercised thirty figures at once.

In the [follow-up elevator checks](evidence/rc53/roof-timing.json), one of four trips while encoding local videos had a 216.7 ms interval. The browser reported 213.7 ms before the render began. This does not establish the cause. The longest interval in each of three additional trips after encoding finished was 16.8 ms. Separately, the three full campaigns had 56 switches and 840 samples in the first 15 frames of each switch. The largest of these was 16.8 ms. Sampling a turn alone gave a maximum of 33.4 ms.

The [packaged Classic route](evidence/rc53/classic-routes.json) reached both endings from a fresh start with zero deaths. Both runs covered all eighteen sections, 131 relay landings, 71 airborne switches and a 45.05-second chase. A separate rescue run incurred a death and went on to finish. All three runs read back the final save. The [earlier development baseline](evidence/rc53/classic-baseline.json) is kept separate.

We captured both games directly from Web Audio, including the outcomes and pursuit, and checked [mix levels](evidence/rc53/loudness.json), [voice timing](evidence/rc53/mix.json), [the opening and calls](evidence/rc53/speech-matches.json), [scene playback](evidence/rc53/screening.json) and [eye movement](evidence/rc53/portrait.json). All ten audio samples peaked below 0 dBTP. Some cry matches are weak where music and footsteps overlap. These are digital checks. The phone checks used Chrome emulation. Windows hardware, physical handsets and headphones remain unverified.

## Reproduction

```sh
npm ci
npm test
npm run check
npm run test:jumps
npm run package
```

## Delivery

The [source tag](https://github.com/TomHaoZi/last-light-gameoff-2026/releases/tag/v3.0.0-rc.53) points to [\`57d671fd\`](https://github.com/TomHaoZi/last-light-gameoff-2026/commit/57d671fd8be5033d683db1efba1187519b21eb22). We downloaded the published ZIP and compared it byte for byte with the tested archive. The itch.io HTML5 channel serves build **2707899** through upload 21215591. All **341** [files on the public game host](evidence/rc53/cdn-verification.json) passed. All 70 game models match exactly. The HTML comparison allows the itch loader script and trailing whitespace.

[An anonymous Chrome check](evidence/rc53/publication.json) opened the public game URL from the embed. It started Classic, switched to night, paused and returned to 3D. It watched the opening, switched to night again and loaded the thirty office figures and the archive clerk. The fresh campaigns reported above ran locally from the same ZIP. The live check covered the entrances and model loads.

During concurrent network checks, one cold run timed out after returning to 3D and reported a 12-second timeout for the worker. After the bulk CDN check finished, a fresh session waited 7.5 seconds on the title screen and loaded both chapters. One request was cancelled, and the final checks reported zero missing HTTP assets and zero script exceptions. This does not guarantee loading time on a slow connection.

[3D title](evidence/rc53/menu-3d.jpg) · [Classic title](evidence/rc53/menu-classic.jpg) · [Office](evidence/rc53/office-live.jpg) · [Archive](evidence/rc53/archive-live.jpg)
