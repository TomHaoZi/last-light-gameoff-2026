# Engineering / design decisions

## 2026-12-29 · RC56 distribution

Use one reproducible ZIP for the GitHub prerelease and the existing itch.io HTML5 channel. Keep the 3D entry at the root and Classic under `classic/`. Publish runtime sources, reviewed authoring files and the verification manifest together. Keep the original jam packages and the previous releases intact. A public browser check must start at the game page and follow its own iframe into each edition.

## 2026-12-29 · A clear first-person sightline

The caretaker carries the watch arm and the free hand below the lens. Idle, normal movement, quiet movement and an equipped but unused wrench all leave the path clear. During a sprint the elbow leads each short swing, on opposite beats of the existing footfall clock. A gesture, a jump or a defensive action blends out of that arc. The tool still crosses the palm at the simulated strike. The arms cannot move the camera or delay input. The active lens sets the lower edge, including the wider portrait view in the duct.

The same closed-form spring used by the body carries the wrist through a phase change. The hand can finish moving after the 0.18-second light transition. For reduced motion, sprint and airborne hand sway are disabled, while deliberate interactions remain legible.

## 2026-12-29 · A minute in the return air shaft

The lift catches above the boiler on the way down from the roof. The eight junctions are eight jobs in the boiler circuit. Gary left a fan on. Following it gives the caretaker the one minute Gary never got. We keep both existing endings, both marks on the card and the earlier Annex sprint.

- Movement commits the runner to the chase. A tap chooses a side and can be corrected before the divider. Steer, jump and reverse the fan use the player's own bindings. The clock on the grille and the shoes worn into the deck survive a muted playthrough. The boiler also pans towards the working branch, relative to the camera. No colour-only lane prompt is required.
- The route balances four lefts and four rights and avoids runs longer than two. The checkpoint stores only seed, junction and phase. Retrying preserves the clue and waits for a fresh input. Selecting the chapter rehearses in memory. A completed save stays completed.
- One 120 Hz course drives the first-person gallery and the Classic overhead painting. The same mechanical spider leaves the catwalk, crosses the ceiling and drops over the dead intake. Its limbs are posed from its own position on the path. Keeping the passage and the instruments procedural avoids a second model library or film download.
- A roof visit reserves its return route without writing the chase to disk. Prepare the rig, gallery and texture cells in small steps, then poll a GPU fence before querying the new shader programs. Cancelling a preview disposes of the unfinished scene. Neither a preview nor an early return to a lower floor can advance a checkpoint.
- The 3D watch hand and working glove return to their original camera on exit. Classic uses a dedicated 480 × 270 composition so both openings are readable at once. The iris hides only the capture cut. The rest of the drama is staged inside the room.

## 2026-12-27 · Keep the first strike

The two attendance marks must coexist: correcting a record cannot undo the fire. Preserve the 17:59 ink in both editions. Let a player spot the twin brass registration marks, rather than explaining the reversal before the first shift. In 3D the parked frame is copied from the VCR canvas, not re-simulated with a different lens. Scrubbing stops both voice and transport; resuming starts at the selected offset. Only a chosen West Door frame cuts into the last 1.36 s of the settled exchange, whether or not it is the matching second. The caption, timing of the following reply, exit power and ending rules are not inferred from the image. The slip and film set are not evidence. Keep at most one print per tape per game instance, in memory only, separate from saves and practice neighbours.

The office interface uses one selector, a watch hand independent of the enamel artwork and feedback from actual station, phase and input state. Reduced presentation suppresses ornamental motion without hiding task information. No camera shake or gravity changes in this pass.

## 2026-12-26 · One minute, three witnesses

Room tapes are voluntary, repeatable inspections, not new evidence or save flags. The desk, prompt and playback share the English room key. Freeze simulation while the deck owns the controls; a lost window ejects to pause. Use one playback clock for the 24 fps illustration, subtitles, mechanical track and voice offsets. Reuse credited English performances, including the existing synthetic Gary lines, without consuming dialogue triggers or advancing a film. Leave warning routing separate. Stop stale dialogue on level handoffs.

Keep the six new workshop exports separate from the previous editable collection. Bake local contact and edge treatment from unmodified inputs, preserving the pressed lid's analytic normal, rigs and all source licensing. A nested room gets its bureau across the back wall from the worktop, not in a corner chosen by a floating-point tie.

## 2026-12-26 · Passenger owns the view

Keep the car frame separate from both landing maps. The first deliberate look takes over the animated gaze; walking is available once the boarding step clears the threshold. Carry that local pose across the hidden swap. A neutral input poll still allows the original hands-free trip. A passenger exploring at arrival can wait, walk through the opening or use the bound interaction for an assisted walk. Keep passenger motion on the fixed step even with the lift clock held; preserve the landing guard and one-shot cues. The five keys and the HUD take their destination and active code from the same route as the motor. Keep the readout tilted out from the steel header and reduce the player lamp within the car.

## 2026-12-26 · Twist the hall, not the controls

Use distance along the spine, lateral metres and signed deck height. Transport gravity with each cross-section, including airborne and unsupported states. Do not apply the world-Y component a second time. Keep the actual roll in the road, not the camera. Match the CPU and shader projection: the first five metres show 1/8 of relative bank, easing back to the full helix by 31 m. Turn lean is at most 0.045 rad, with no twist-driven zoom. Reduce outward carry from 1.15 to 0.45 m/rad and show the upcoming lane on a connected bridge. Reduced effects remove the bank but keep the horizontal route.

Classic keeps x=96–240 flat around the runner and displaces the outer room by at most ten pixels. Never invert text, controls or the view. Both editions use the same fold positions for sound. Separate warning ducking from pause fades, with finite echo tails and independent music and pursuer sends. Test the warning waveform with the shaft output disconnected instead of subtracting unrelated offline renders.

## 2026-12-26 · Verify a durable ending, not just a win screen

Campaign evidence uses separate temporary Chrome profiles, ordinary input and full movie playback. A record is committed on interaction; test final visibility after the 0.62 s pickup, not on the E frame. Preserve reduced motion in the observer. For Classic, match the saved branch, evidence identities, chase escape and ending conditions to the win snapshot. Treat failed readback as failure. Require all 18 sections in order on a fresh profile and keep continuations explicitly distinct from new runs.

## 2026-12-26 · A room must have a boundary, a purpose and a way back

Keep the pre-existing portal coordinates as save identifiers only. A new doorway is on the shell or the rear wall of a named parent. The acceptance test closes just that leaf with all others passable, floods from spawn and rejects any reachable interior tile, unintended edge, unsupported approach or missing return. Keep the original phase routes and lift sockets. Use cabinet banks and pipe risers for small islands that must still occlude sight; visibly rail off maintenance recesses that are not floor space.

A hidden catch arms when entering the front vestibule and releases on the next bay, once per visit. It never teleports, locks, forces a camera turn or sets quest flags. Ordinary door persistence still applies. Each optional inspection has its own bilingual text; the eight families share moving mechanisms and spatial sound. Scene time controls the animation. Classic reveals occupy existing neutral balconies, not additional levels.

## 2026-12-21 · Give the switchboard its own musical voice

Both editions share one original Web Audio patch. Bend only the musical resonators, never spoken words, footsteps or spatial danger cues. Use bounded ramps, no feedback loop, and reset the scheduler on return from a suspended tab. Keep pursuit and film cues independent. The 132-second example is an offline export, not an asset needed by the game.

## 2026-12-14 · Let the building tell the player what to do

The time office uses the same 17:59 stamp on the title, the paper card and the final record. The active item is the part torn from the ticket. Keep visible names for 3D, Classic, mobile and settings in both languages. The background shows the running set, with the title blocking the left side only. The score and HUD belong to play. Hide their preview counterparts, then keep the dialogue and the control reminder legible together after starting.

Stamp, paper, linen and title are shared by both versions. Generate them with `node scripts/time-office-print.mjs` and ship the plates. Sample the uniform weave in bind space, filter it at a distance and use one camera projection for the sleeve, watch and fingers. The dome on Gary’s pail can share a tangent across panels even where the rolled edge has to stay sharp.

## 2026-12-14 · Time the voice to the action

Separate the archive's moving voice from the gramophone. Warnings need a short, recognisable verb. Give the person at the door time to breathe between calls. Schedule both radio messages between the creature cues on the same pursuit clock, and drop late starts after a pause or seek. Keep one caption for the three performances of the warning.

The human recordings and synthetic English lines have separate [credits](dist/3d/assets/dialogue/CREDITS.md). Use the edited takes at runtime. Keep speech generation offline and store no voice model in the game. One shared player trims the attack marker and decoder delay from the two sample banks, avoids consecutive repeats, and passes each source through its parent mix. This keeps the footsteps, the metal latch and the strings in time with the existing Web Audio score.

## 2026-12-14 · Give chapter entry priority

Opening a practice chapter while the street is loading used to compete with a second set of textures and shaders. Park the unfinished preview at its next frame boundary. Reuse the same promise across chapter choices and release it on campaign return, ending or replay. The title and the lift retain their existing budgets.

For direct office entry, prepare the independent props before a turn can expose them. Use one fitted clerk to link the common programs for both levels of detail. Each figure keeps her own skeleton, materials and animation. While the room clock is held, advance each floor and wall upload one strip per frame. After that, share the existing idle queue. A slow connection cannot extend the input hold.

## 2026-12-14 · Resolve the scene once

Both the film and the game draw geometry into a multisampled HDR buffer. The canvas receives a full-screen colour pass. Asking the browser for a second multisampled buffer there added a resolve with no new silhouette information. Keep the original HDR and depth sample counts. Compare both finishing shaders against the previous output with `node scripts/browser-film-lab.mjs resolve` on the same hardware.

## 2026-12-14 · Prepare the uniform once

The office lift can leave while the archive model is still loading. Preparing its template mesh and shaders in a second scene forced the driver to return program logs in the middle of boarding. The fitted actors already pass through the destination’s preparation queue. Let that queue handle their real geometry, skinning and lights. Remove the loader callback, temporary scene, render target and timeout. Keep shader diagnostics enabled.

When a player turns into the lift, the headlamp can catch the distant worker before the camera sees him. Prepare the worker’s depth program together with his colour program in the prologue. Compare boarding, the closed car and the first sight of the office separately so that a delay moved to a later stage stays visible in the [ride measurements](docs/evidence/rc53/boarding.json).

## 2026-12-14 · Bind geometry behind the lift doors

Linking the program still leaves the driver to upload vertex data and bind vertex arrays. Keep a private 1 × 1 render target with the game’s colour format and multisampling on desktop. During the last part of a sealed trip, visit at most 96 mesh leaves per frame using the passenger camera. Restore shadows and the render target even on failure. Drop the list at the door. A late arrival falls back to the ordinary draw. This avoids a second full-resolution buffer and leaves the resolution and lighting of the visible car intact.

## 2026-12-14 · Preserve the contact, interpolate the performance

Keep the 120 Hz simulation in charge of each hit, sound cue and reset. On the contact tick lock the actor and player to their resolved positions. Within one life phase, sample the action clock between ticks for the head, wrists, veil and camera. Discard history across a phase change, teleport, room change or rewind. Anchor the turn to the attacker’s bearing and follow only the small offset to the head. This keeps recoil continuous when the face crosses the back of the view.

Use the same uniform on the office and archive casts. The sculpt drives several gauze layers and the jaw moves their lower edge. The watch gets one extra joint and shares existing materials. Strands advance in fixed steps with a projected fractional pose. The skirt follows posed thighs and resolves against the supporting surface. These inexpensive constraints cover specific contact problems. They do not simulate arbitrary cloth folds or hair-to-hair collisions. See [the sampled clearances and camera traces](docs/evidence/rc53/wardrobe.json).

## 2026-12-14 · Share material layouts from the first frame

Keep both office plaster sets on the same panel UVs. The normal, colour and packed channels move together, and changing the texture no longer needs a second shader for the first turn. A direct chapter selection already submits the real cast. Only stage a spare figure when approaching the office from another room.

Link the unique shadow layouts for a character together. Reading compiler diagnostics can wait for the preceding frame, so reflect the linked group in a single scheduled pass. Keep error checking enabled, skip disposed programs and leave unfinished variants eligible for later work. Prime the rooftop halo along with the rain while both remain invisible. The archive has a fixed night sky, so its turn test reports no day/night change.

## 2026-12-14 · One performance across the two editions

Let travelled distance advance the pursuit stride. The toe leaves the ground at the end of a support interval. The next contact has one index, even when a slow frame spans two steps. Both editions use that index for sound. The Classic painter uses the top edge of the next obstacle and the projected sole position to time a vault. The 3D actor takes its height from the existing chase simulation. A single sequence of twelve calls drives the creature's breath and its visible reaction in both editions. Muting, pausing and a late audio decode cannot move the character.

The two wards share one immutable mesh source and one preparation per renderer. Each actor owns its own bones, facial controls, material state and lock motion. Apply the chosen texture filtering before uploading the first strip. The lift skips source maps already being prepared. The original remains available for immediate drawing if preparation fails. Test this by making the copy fail and by changing one costume's material after both figures have loaded.

Keep the light count for the approaching roof in a separate scene during linking. Borrow the real lamp rig for that operation and restore it before drawing the cab. A 30 Hz capture exposed the cost of issuing only twelve links per frame. Divide outstanding work by the frames left before the last half second of the ride, within the CPU budget. Stage the filtered maps and reflect the linked programs in later frames. Keep any unfinished work visible in the timing report.

## 2026-12-14 · The transition belongs to the player

Movement resumes before the chapter title disappears. Keep touch input above the title for that whole overlap. The transparent space between controls passes events through to Skip and to mouse look. Leave the loading screen above both until the models are ready. Place Skip next to the chapter name, clear of the usual jump position. Keep the short-screen status, captions and controls in separate areas.

Exercise the overlap using an actual jump, then reload a custom layout, rotate and skip by touch. Waiting for the animation to finish would miss the failure. The 3D presentation change lives in the shared mobile stylesheet. Model files, game logic and the two save formats are unchanged by this fix.

## 2026-12-13 · Timing and delivery

Prepare the live shadow material for swinging fabric and hair before the office doors part. Its owner is the actor. The warm-up owns only the generic shadow materials it creates. The day and night roots can each be invisible, so link the current assemblies beneath each root and omit an obsolete deck as soon as its replacement is fitted. No render hint or additional shadow appears for a hidden phase.

Keep the two credited sob recordings in both editions. Cut five phrases on breath gaps and fade their edges, alternating the recordings when both have decoded. Moving voices expire when another line has the floor. A crawl and a descent share the same take, with one playback identity separate from the player's own archive tape.

Use the physical lift as a deadline for construction. Only yield between batches while the doors are sealed. Reserve 900 ms for GPU work before the doors reopen. Keep drawing the cab with the same passenger clock and lens. On a long frame or a direct room selection, finish synchronously. Reflect the perforated condenser's shadow program before the player steps into its light. Stand-in characters are built only if their authored model fails to load. Loading a replacement must never leave gameplay active against an invisible pursuer.

Play interrupted instructions from the audio clock offset, skip the initial contact on resume and time the second caption and music duck to the remaining audio. A temporary threat expires when paused. Clear the cursor on a new save, chapter or reset.

Keep the meshes editable in the source tree. Build reversible, release-only buffer encodings and compare the decoded bytes and pixels with those source meshes. Include the reference decoder for hosts that disallow WebAssembly. Keep the Blender files and review movies outside the playable archive.

## 2026-12-13 · The last minute

Build the booth and district as editable sets. Keep the prologue and endings on their own story clock and pose the actors from elapsed time. Save the outcome before the closing cut, stop the gameplay clock during playback, and allow normal gameplay when the optional set fails to load. Keep live mouse aim authoritative and apply spring motion to the body. Classic shares the instrument voices and render sources, then stages its own shots at 480 × 270. Marker crossings emit sound so frame jitter cannot repeat a gesture or cue.

Only permanent opaque surfaces contribute to baked light. Visible geometry and collision both change on the authoritative phase tick. No silhouettes or indirect lighting from inactive decks may survive. Measure cold entry separately from movement and switching, using the same native resolution, quality and hardware. Confirm both endings from the release package before relying on a proof from an earlier stage.

## 2026-12-13 · Local model workshop

Use Blender shop assemblies as editable sources for close-up fittings, portal leaves, floors, actors and instruments. Swap only the owned render proxy once a complete model has loaded for the current stage. Portal frames, support, phase changes, interaction positions and saved progress stay authoritative; never hide an entire shared batch to replace one prop. Kit-level thumbnail review and gameplay-camera evidence mean different things. Queue short local Blender jobs, keep them out of the runtime package, and stop verification previews. [Results and limits](docs/model-workshop-local.md).

## RC51 publication: preserve histories and verify deployed bytes

With explicit publication authorization, stage a curated source delta from existing remote main history instead of pushing an unrelated local snapshot containing oversized historical archives. Preserve remote archives and the original local worktree/history. Publish the sanitized editable-model copy only after reopening and comparing geometry, rig and used packed-image bytes; retain the raw local original. Do not upload credentials, local tools or unrelated oversized media.

Keep the tested game tag and deterministic package immutable while adding publication receipts in a documentation-only follow-up. Record GitHub's artifact digest separately from itch's upload/build IDs, public embed selection and HTML-conversion status. Verify every deployed file against the package manifest; the only HTML exception is one literal known itch loader and trailing whitespace. Deployment integrity is not a substitute for a new full live-browser campaign, human audio listening or physical-device acceptance.

## Local 2026-12-08: walkable doors and an actual nurse rig

A human-sized visible door must own a real supported route, not a model over a grid wall. Retain the old door identities in explicit topology; carve actual openings and enclosed space without translating saved anchors or replacing phase/task markers. Renderer, floor support, masonry cheeks, leaf collision and sight share the decoded plan. Annex uses a shared room envelope rather than pretending its old narrow map supports side rooms. Its branch must not bypass scene-door collision or replace nearby E prompts with generic pursuit advice. Use actual lift portal planes at both ends, and spawn pursuers inside physical boundaries with a bounded release rather than behind a wall.

Persist validated per-scene leaf states as an additive schema-1 field. Model reverse faces and operating hardware for return visits. New neutral service links genuinely change some Office retracing; preserve mandatory phase switching/night B and record the layout change instead of claiming the shortest route is unchanged.

Rebuild the retained, editable CC0-derived nurse into one detailed female apparition family. Do not extract Konami assets or represent a color swap as detailed modeling. Preserve historical assets/credits; adapt procedural motion to MakeHuman bone rest frames instead of the previous red model's bone axes. Contact orientation must follow the actual middle-finger chain, not an arbitrary first thumb/metacarpal. Use shared geometry/maps, independent skeleton/material state, distance hysteresis and close-contact detail. Keep gaze/death/save semantics authoritative; secondary motion is bounded, not cloth simulation.

A test passing is not visual acceptance. Distinguish isolated cross-and-return fixtures, renderer-geometry clearance rays, selected screenshots, natural encounter progression, render-only performance and full campaign runs. Never call these universal bug-free, full device acceptance or human audio listening. Details: [docs/door-nurse-local.md](docs/door-nurse-local.md).

## Local 2026-12-08: one physical lift frame, state-driven optics, honest acceptance

Use a shared portal transform for both cab geometry and passenger camera: local +Z is inside, local -Z is the hall, and the final pose exactly matches the landing and gameplay eye height. Keep the cab outside the disposable floor stage. Stream destination geometry only behind closed metal doors; asset readiness holds the doors shut. This is a connected playable lift network, not a claim that every floor is simultaneously resident in one mesh. Camera, doors, indicators, footsteps and motor/chime events use the same simulation clock. No transition blackout substitutes for boarding or hides the ride.

Revisits preserve task/evidence/power keys and the existing save schema. Reopening the ending starts at the rooftop exterior door. A validated completed/exploring marker permits Continue after reload. The freely selectable directory must not allow an unfinished building to produce a finished save that validation would later reject; preserve the canonical handover requirement and independent practice setup.

Do not use always-on temporal screen grain to suggest horror or realism. Interference requires a nearby alerted creature, smoothly enters/exits, and is zero in reduced-effects mode. Use stable volumetric sampling and moving-caster shadow refresh. Bloom must not create separated copies of bright geometry; ordinary routes stay in focus while damage/fatigue/phase motion own the stronger lens effects. Keep phase grading on every quality tier and never let presentation feed back into collision/damage. Gate delayed blood-night ambience when its environment ends.

Separate real-input browser traversal from injected completed-save and presentation fixtures, and simulation full-route tests from a fresh browser full playthrough. Numerical audio checks are not human listening. Local acceptance is not publication or a promise of perfect rendering on untested devices. See [docs/building-lift-light-local.md](docs/building-lift-light-local.md).

## RC50: scene doors share one physical frame

Door render placement must use the simulation plan’s actual world plane and span rather than reconstructing a different tile boundary. Cached GLB geometry stays shared and protected; cloned stage materials and stage-owned wood maps are disposed on departure. Actual input traversal and repeated chapter loads verify these contracts.

## RC49: visibility is a gameplay precondition

A damaging apparition must have its own assembled model before its chapter advances. Other chapters and optional idle warmups must not hold it hostage. Model visibility acceptance includes actual rendered pixels and failure injection, rather than relying on group.visible alone. The Office crowd preserves task lanes and uses measured native resolution; thirty denotes total placed figures, with twenty active in each phase.

## RC48: honor hidden menu state

A menu presentation selector must include visibility, not only a retained data-mode attribute. Acceptance must check computed display and hit targets after actual start/resume, because a hidden class alone does not prove that CSS hides the menu.

## 3.0.0-rc.47 · Stable view and independently animated menus

Interpolate rendered position between fixed simulation ticks and apply live mouse aim directly. Preserve the exact view when pausing and discard pointer capture recentering. Menu and chapter preview have a presentation clock that never writes gameplay or save state. Use original dark worn paint controls with full-size hit areas. Keep story and settings readable in either language.

Red Archive contact uses world-space normals, continuous surface orientation and support-phase IK. Elastic garment/hair deformation shares color/shadow transforms and freezes with the observed figure. The source has no motion-capture clips. Spring/contact deformation is bounded and does not simulate full cloth self-collision. Keep mesh/source licensing and disclose these limits.

## 3.0.0-rc.46 · UHD target and collidable archive additions

UHD is a separately verified real framebuffer, capped by the GPU and aspect ratio, not a claim of uniformly 4K maps/textures or locked frame rate. Retain adaptive and non-UHD modes. Room shutters and step heights belong to simulation; render leaf animation/contact dressing from that same state. Room shutters are optional, safety-checked and do not write campaign data. Preserve original route and chapter cinematics.

## 3.0.0-rc.45 · Geometry-led chapter transitions and optional Red Archive wings

Use the same modeled level, exit-door progress, camera and hands for the HD transitions, not a premade overlay video. Do not change the save boundary for the fade. Briefly hold scene advancement during the opaque arrival beat; offer an early skip and honor reduced camera motion. Put expanded side loops around the original Red Archive witnesses/latches/exit so saves, route and the Red Clerk's inverse gaze rule retain their meaning.

## 3.0.0-rc.44 · Surface movement with stable observed root and sourced speech

Separate physical surface transitions from render-time limb fitting. Keep red gaze as the translation gate during wall ascent, corner transfer, ceiling crawl and drop. Tiny time-bounded local joint pulses are allowed when observed; they never reposition the ghost, and reduced effects suppress them. The Office keeps the inverse rule. Use the credited human actor excerpts, not a newly synthesized voice, and record evidence in a distinct capture from frame-interval sampling.

## 3.0.0-rc.43 · Garment slots, not a character tint

The head covering, original skin, nails and hardware cannot receive the Red Archive garment dye. An explicit allowlist limits color changes to three outfit materials, with no light emission on any of them. Model clean sleeve surfaces with weighted geometry rather than tinting groups of old skin triangles. Preserve the shared rig and hold all pose clocks while observed; performance beats must not feed back into pursuit logic.

## 3.0.0-rc.42 · Whole-screen observation holds the Red Clerk

The Red Archive is a real stage between Office and Annex, with its own stored latch state, while the existing canonical save indices stay the same. Fixed night survives revival. Use the 3D camera's aspect and fixed vertical field of view to determine visibility of body samples, with walls as sight blockers; reserve the original narrow stare-aggression rule for the ordinary Office. Freeze the whole red rig on reacquisition, not just its position. Reuse the same mesh/rig bytes with per-actor materials. Neither the Red Archive nor practice alters the six-record ending gate.

## 3.0.0-rc.41 · Chapter selection does not write campaign saves

Unlock all four 3D entry points without campaign prerequisites. Chapter practice uses an independent simulation with no store writes; restoring the suspended campaign goes through the usual safe resume check for newer progress. Settings persist independently of the run. Do not use practice records, stations or endings as campaign unlocks. Classic keeps its existing revisit workflow.

## 3.0.0-rc.40 · Save generations and visible scene geometry

Compare and write the exact source snapshot inside a per-origin IndexedDB transaction. Serialize the compatibility mirror with Web Locks where available. Reconcile at safe resume boundaries. Keep a raw backup when the player explicitly restarts. Keep control hitboxes inside the live playfield and out of reserved status, topbar and action-badge areas.

At fixed native resolution, retain the original materials, samples, lights and models. Group repeated meshes by spatial cells and skip fully hidden bounds only when opaque walls cover the whole batch for both the camera and headlamp. Keep late prop loading independent from the playable route. Share identical embedded image bytes without changing maps or bindings.

Stage the opening, falls or capture, lamp recovery, and both endings from the game state and authored shots. Keep gameplay timers, the save checkpoint and the recorded dialogue triggers independent of cinematic playback.

## RC39 verification · Real reload and separate evidence gates

Use a true page reload followed by Play in Mobile to test persistence; chapter fixtures that navigate away and back are for independent starts, not substitutes. Record the audible master in parallel without changing game output; decoded sample metrics do not replace human listening. Test panel ownership independently of first-hit ordering at diagonally adjoining permanent roof corners, and audit phase-neighbor expectations against the current map. Mount counts and ray checks do not replace walked visual review. See `docs/closeout-rc39.md`.

## 3.0.0-rc.39 · Keep blood on surfaces and at contact

Attach wound detail in rig rest space so blood follows wrinkles, skinned cloth, hands and mouth. Use actual gameplay contact to drive short world-space droplets and hand transfer, not a fullscreen tint or a change to damage. Animate small asymmetric strain before the grip, keep visual recovery bounded, and retain reduced-motion behavior and bilingual content notices.

## 3.0.0-rc.38 · Advance around the roof instead of retracing it

Keep the original stations, evidence, checkpoint keys and shortcuts. A west day approach and north night exit link support a forward circuit without hard-locking the order. Choose the shift from stable floor, keep the opposite span physically absent, and reserve the end of the loop for optional power and evidence. Keep ghost order based on marker family so changing an encounter's coordinates does not change its visual variant, voice slot or AI seed. Add creature foley at presentation-state boundaries and from actual vaults rather than scaling all audio with tension.

## 3.0.0-rc.37 · Build dread with contrast and anticipation

Keep the close task light and active phase edges readable; place the pressure in the low sky, distant silhouettes, and gaps between creature breaths. Derive worker pose and ambient vocal timing from the same alert/distance/stagger presentation blend, without changing the simulation or applying another screen filter. Editable touch layouts use a separate storage key and safe-area plane; portrait and landscape are independent, editing pauses play, and touch emulation does not stand in for device acceptance.

## 3.0.0-rc.36 · Licensed originals, fitted to existing depth

Download and checksum upstream model and PBR files in a pool, retain named mesh components, and collect packed editable Blender sources. Inspect the exact package before approving wall fits. Reposition the hose and service-bay props around existing piping; replace a decorative archive surround rather than mounting over it. Avoid altering simulation, phase ownership, saves, and transfer width for visual imports.

## 3.0.0-rc.35 · Ground the distant buildings and close straight joins

Use the seeded tower sites as the placement authority for their plinths. Keep the boulevard, access lanes and lower lots below the roof; the original grade remains if any city kit family fails to mount. Roof splices have exactly one owner per pair of adjacent permanent straight edges, even next to a phase deck; no extra support or phase cues. An exact-package inventory of mounted placements is separate from visual per-placement acceptance.

## 3.0.0-rc.34 · Wrap convex edges without touching support

Fit lapped fascia corners to pairs of exposed faces on permanent slabs, retaining straight rails as the load fallback. Recess each assembly below walking level; the three adjacent phase cells retain their own mesh visibility and collision. Use capped render-only camera comparisons for below-deck views, and separate actual keyboard routes for skyline sightlines and fall/revival proof.

## 3.0.0-rc.33 · Reserve wall depth for the prop that belongs there

Move independent boiler controls off the feed junctions; do not alter pipes or machine logic. Archive signs take priority over ornamental sashes, and cabinets/ticket furniture over misleading decorative insets. Mount printed art over the authored folded tray rather than burying it in ornamental depth. Report paired render-only cameras separately from player-walked photos and campaign evidence.

## 3.0.0-rc.32 · Fit by actual scene geometry

Use short mounted-mesh rays to locate suspected occlusions, then actual first-person framing to distinguish clutter, intentional screening and bad fit. Keep socket fallbacks on the corrected placement. Remove an ornamental sash hidden by the handover board rather than stacking frames. Clip annex recess bars to permanent floor intervals, and keep the roof zinc return attached to the three permanently backed quadrants rather than changing phase support.

## 3.0.0-rc.31 · Small fixtures and ownership at seams

Replace generic faceplate blocks and ceiling beams in their established sockets. Preserve the archive's authored troffers and add their support hardware separately. Roof underside fields only exist under neutral slabs and are tested below their obstructing fascia with mesh rays as well as real-camera fall recovery. Transfer corner fittings use the bridge phase, while vertical wall seams stay on the permanent shell.

## 3.0.0-rc.30 · Fitted utilities and skyline LOD

Pipe elbows shorten the two corresponding straight meshes and keep the old reaches live only as load fallbacks. Firestop plates must meet the ceiling and clear old beams in the real camera. Annex warning nosings frame permanent ledges without supplying support or lighting phase bridges. Far-city variations fit established seeded sites and keep a separate geometric/detail budget from the midground city.

## 3.0.0-rc.29 · Permanent trim and animated thresholds

Landings, casing, cove and roof underside details belong to the permanent shell; they are not traversal mesh or phase cues. Generate roof fascia only against true voids or bridge cells, not any cell with `phase` metadata. Keep gate hardware as static surrounds and move only the original simulated leaves. Mount the transfer trim in the existing instance/culling system so four rooms' extra detail does not force all of their geometry to render at once.

## 3.0.0-rc.28 · Keep inspection props subordinate to gameplay

Hazard models inherit the original phase groups. Machinery clocks, per-tile damage, particle emission and traversable floors retain their original owners. Evidence stands are static, but each authored record is a child of the original evidence indicator: a late asset load must not unhide an already collected record. Both replacements keep the old geometry available until the actual model mounts.

## 3.0.0-rc.26 · Replace repeated parts across the map

Imported GLB components remain editable and are instanced into the established wall-side or obstacle envelopes by asset family. Fallback batches disappear only when the actual replacement meshes are ready. The authored midground uses three variants and shared low-cost materials; coarse distant sky silhouettes stay separate. Wall brackets bolt to the permanent roof fascia, never to phase platforms. None of this decoration owns simulation collision, course timing or save progress.

## 3.0.0-rc.25 · Measured geometry imports, roof encounters and English speech

Model the silhouettes and visible hardware instead of hiding missing geometry with lighting. Use licensed CC0 sources for scene-appropriate items, retain the imported meshes and PBR maps, and credit the artists. Keep purpose-built mechanisms such as the wall extractor editable as separate parts in Blender. Place new dressing against actual walls, keep phase/route collision unchanged, and verify its in-game appearance before treating it as accepted.

Keep speech selection separate from caption language in both editions; English is the only shipped spoken track. The recordings retain their human and synthetic credits. Melee is confined to the 3D roof and simulated at contact time (not at button press or when the viewmodel happens to touch a mesh). Banishment lasts until checkpoint revival or reload, with no save schema change. Keep RC24's hosted directory intact and stage RC25 on a different local port for testing.

## 3.0.0-rc.24 · Archive nurse fan redesign

With the user's later approval of a fan interpretation, replace the Clerk's visible character but not the eye-contact rules or saved state. Use the existing CC0 skeleton and articulated capture, with shaped layered wraps and wearable cloth instead of wings. Keep both editions visually consistent. Preserve historical assets in source and prior ZIPs but don't bundle or request them in RC24. Credit the actual geometry and never label it an official game extraction.

## 3.0.0-rc.23 · Replace prop families, not just the hero angle

Replace the roof entrance growing bed, portable boxes and irrigation panel as separate modeled forms. Reuse the shared portable box mesh with instancing at existing positions and hold the fallbacks only until success. Validate through the player's camera in both phases. No model from a different Silent Hill release or a fan sculpt may stand in for the confirmed 2024 remake asset.

## 3.0.0-rc.22 · Editable production meshes

Use the actual first-person camera to judge silhouettes, joints, castings and seams. Geometry handles physical detail; lighting and PBR describe its finish. Keep editable source alongside merged/instanced web exports. Maintain the original phase and collision envelope, and retain a visible gameplay signal even while its authored lantern loads. Keep the Silent Hill nurse request distinct from the existing original Clerk; the latter remains until the specified production asset is available for project use.

## 3.0.0-rc.21 · Direct touch, mouse inputs and practical machinery

Launch the same campaign and checkpoint from **Play in Mobile**. Give the movement joystick its own pointer capture, allow independent camera drag and action pointers, and clear held input when the app loses focus or rotates. Classic keeps directional touch buttons around the existing game canvas.

Bind right mouse to the same game action as other editable shortcuts. Migrate legacy defaults and retain explicit customization. Place the boiler and roof assemblies off collision paths and draw repeated parts with instancing. Keep steam damage and visible pressure on the same timing, and mix recorded breathing separately from spoken guidance.

## 3.0.0-rc.20 · Practical light and capture continuity

Use the existing phase and collision grid for the archive. Its modeled slab, ceiling fixtures, cabinets and dressing instance behind neutral geometry. Light selection checks real walls and keeps safety sources and phase markings distinct. Retain old runtime assets in the repository for archived releases.

The contact frame settles the death and begins one timed presentation shared by the attacker, camera, player hands, sound and particles. The view goes fully dark before changing position to the saved lamp. Reduced effects limits camera motion while preserving the consequences and recovery. The wings keep their independent rig and license.

## 3.0.0-rc.19 · Bindings, difficulty and charge behavior

Resolve physical keyboard codes to game actions before processing movement, camera input and interaction. Each edition has its own control defaults and browser preferences. A key belongs to one action at a time and a conflict can be swapped explicitly. Every action retains at least one key. Settings and input loss clear held controls. Touch continues to send its own game actions.

Difficulty presets adjust enemy reaction, speed and recovery after hazards. Keep platform geometry, jump timing and puzzles consistent across presets. The Mourning Clerk moves toward the player during a sustained direct gaze. Breaking that gaze ends the charge, and capture requires contact. Her navigation respects phase-specific support and obstructions.

## 3.0.0-rc.18 · Eye contact and guidance

Exposure accumulates only under a clear direct gaze at an active office spectre. A short warning gives the player time to look elsewhere. Ordinary collision remains dangerous. Render the new figure and repaired wings from original independent Blender assemblies. Keep rule instructions playable from the phonograph and readable in the journal. Give directional creature sounds their own path and keep speech free of parallel delayed copies.

## 3.0.0-rc.17 · Chase pacing and interiors

Raise chase speeds in both editions and extend the route to retain roughly 45 seconds of uninterrupted running. Classic uses linked runs of jumps, steps and drops, while the first-person route alternates rack openings and follows them with paired jumps. Keep the old checkpoint identifiers and the phase switch as the single source of collision and platform visibility.

Build the utility gallery, microfilm stores and fire stair as different interiors. Modeled pit walls and markings belong to the stable edges. The renderer and collision share each obstacle's position. Fit a unique warning and a faster late arrangement into the existing chase mixer and duck the score briefly around the pursuer.

## 3.0.0-rc.16 · The Records Annex

The records transfer is part of each edition's existing story route. Its exit distance and the player's maximum forward speed give a clear run at least forty seconds without a countdown or a locked exit. Each physical obstacle, floor opening and phase bridge uses the same dimensions for simulation and rendering. The 2D midpoint lamp retains old save compatibility. First-person steering remains voluntary, with a pursuer that closes lost ground and an entrance checkpoint for retries.

Model original mechanical, office and roof fittings as separate editable Blender assemblies. Bake classic sprites from the same models. Instance the 3D corridor within view distance, switch off both geometry and shadows on inactive bridges, and swing the fire door independently of its jamb. Paper fibres catch the nearest real ceiling light. Route the pursuit score and directional calls through the existing edition-specific sound controls.

## 3.0.0-rc.15 · Gameplay and save recovery

A 2D checkpoint remains active while its trigger overlaps another lamp. Work and exit cues point to the current task while the player chooses a route. The 3D lift reports the remaining records on its floor before departure. The journal, completed ending and edition switch remain accessible to returning players. Both games preserve unreadable or newer-format saves until a deliberate restart can back up their original bytes.

## 3.0.0-rc.14 · Character and encounter art

Author the workers, janitor, instruments and service lift in Blender and export the meshes into the browser build. Keep the existing collision, phase timing, rig and save semantics. Put department-specific damage into the shared skin atlas, align stains with clothing seams and keep the player's sightline and aiming point clear. The watch, station instruments and elevator leaves follow the simulation state. Voice performances carry per-source credits and can be understood through either subtitle language.

- Advanced maintenance routes branch from neutral platforms and rejoin the existing walkthroughs. Every 2D section provides a neutral finish lamp. Each 3D shortcut has a nearby retry lamp, and arrow markings belong to the actual floor phase. A second fire-corridor stairwell gives players who miss the handover jump a way back to the controls from the lower corridor. Saved checkpoint names and both save schemas are retained.
- The dual-edition visual update uses cached, authored pixel layers and existing simulation geometry in 2D. In 3D, floor-specific dressing and physical labels use per-floor batches, while the three pursuers keep the original topology, skeleton and texture sizes. Both editions keep their separate save formats and one authoritative day/night phase.
- Expanded world revision 2 is separate from retained-map save compatibility. Legacy v3 values are backed up before interpreting new fields and continue on their original maps; fresh shifts opt into the new chapter architecture automatically.
- Expansion uses authored 4-column/six-storey section plans, explicit stairwell placement, phase gaps, balconies, machines and six distinct work mechanisms per chapter. Door transitions are locked staged actions with positioning/fade, not debug teleport commands. Both exploration density and repeated-layout quality need review; numeric space alone is not final design sign-off.
- Area audit compares the exact archived local geometry at unchanged player/native scale. The denominator conservatively includes ALL baseline surfaces, even ones not sampled by the graph. Numerator counts only physics-graph-reached standing intervals, unions same-height/phase duplicates, excludes moving-platform sweep and subtracts machine-occupied intervals. A qualifying 480×270 screen cell needs at least 240 px of standing intervals. This is component-space evidence, not enemy-aware playthrough acceptance.
- Narrative work commits only after its visible scene; interruption restores at a lamp without silently granting it. Paused scenes do not advance. Final pursuit gives a five-second warning and restarts safely after death. Synthetic voices are not added.
- Persistent autonomy preference is recorded in `~/.pi/agent/AGENTS.md`; it does not override bounded tests, publication authorization or honest session/disconnection limits.

- 2026-11-11: actual baseline is the uncommitted 4200/4550/4900 local build, backed up outside the repo. Historical ZIPs remain unchanged. Do not use W=1450 to claim 10×.
- Runtime remains static Canvas 2D, 480×270, ES modules and WebAudio. No third-party runtime engine.
- Simulation owns gameplay phase. Renderer may interpolate background colours only. Inactive platform deletion is byte-for-byte PNG regression-tested, including transition frames.
- Simulation uses 1/120 s ticks. Browser frames accumulate at most 100 ms and discard inactive time. Edge inputs are consumed once. Focus loss pauses during death and lift sequences too.
- HP is health, never a respawn counter. Instant ghost/abyss kills ignore ordinary damage invulnerability. Only alive/hurt can die; respawning is separately locked.
- Checkpoints are named authored lamps, not arbitrary last-foot positions. Reassembly snaps the camera under the death transition so revival is visible at the lamp, and resets enemy targets.
- Corridor watchers chase horizontally; they do not home vertically onto a player jumping over them. Listeners may approach a noise source in 2D, but only in short range with warning. Wall intersections block motion.
- Ghosts were moved away from unavoidable phase-bridge landings. Rooftop listener is day-phase so an observed night route provides an escape. This preserves contact instant death, not a hidden grace-hit system.
- Legacy saves are backed up before v3 migration. Failed backup or unknown future schema enters read-only saving; neither destroys old data. Restart also backs up the current value.
- E commits task interactions through a brief protected pose; danger does not keep damaging a player while an interaction locks controls. Text does not lock controls or repeat fully after death.
- Normal-input browser testing is bounded: max three deaths and 235 seconds in current route attempt. Controller misses are logged as attempt failures, not conclusive map impossibility. Controlled fixtures never count as whole-game proof.
- The request’s tenfold space, final story staging and full audiovisual direction have NOT been reduced to this foundation patch. They remain open acceptance blockers. Packaging this as a complete upgrade would be false; new archives are explicitly dev/incomplete.
- No public upload, competition submission replacement, trailer modification or destructive Git operation is authorized by routine local implementation work.

- 2026-11-12: Packaging is now fail-closed on verify-evidence.mjs rather than relying on an unenforced documentation instruction. RC metadata describes current functional verification without inventing subjective audio sign-off.
- Primary release is the public itch RC and GitHub commit. Do not represent the stalled optional Sites mirror as current. Preserve numeric and subjective QA distinctions in release notes.

## 3D edition

- The first-person edition has its own entry point, simulation and save namespace. The browser package contains the expanded 2D edition at `classic/`.
- Every crossing uses the current gameplay phase for geometry and collision. The visual shift animates light and camera over 0.18 seconds. Ghost patrols use navigable cells in the current phase, while lamp zones shelter the player.
- The 3D environments use original code-built props, procedural materials and temporally animated lighting. Three.js is vendored at r187 with its license. Web Audio generates directional threats, room responses and a shared score with two arrangements.

The 3D renderer now generates surface maps, light probes, city shapes, props and signs in code. Surface weathering follows world coordinates across tile boundaries. The high graphics preset renders depth-aware shafts and contact shading. The controls guide names X as the phase key and explains the first bridge. The phase button, drag-to-look and arrow keys work in a browser embed without pointer lock.

Desktop play captures the mouse inside the Start or Resume click. Relative mouse motion turns the camera, and Escape or loss of game focus pauses the shift. An embed that blocks capture still accepts free mouse motion inside the game canvas. Touch keeps drag-to-look.

Each 3D creature has one closed, connected skinned body surface. The procedural head joins the neck below the jaw, and a facial morph deforms the lips and skin together. Dried marks, seams and folds are generated on the surface. The capture camera frames the actual creature as it lunges. Vocal calls are generated from resonant vocal contours and positioned in the room. A phase or room change fades interrupted calls.

For rc.5, the runtime uses embedded glTF props and skinned characters, photographed surfaces and local AAC recordings. Procedural alternatives cover loading and missing assets. Materials and dialogue are scoped to the active chapter. The original score continues to shift with the room. Dialogue ducks the mix and supplies captions in the selected game language, including while muted. Scene batches are grouped for camera culling. The adaptive resolution setting responds to sustained changes in frame time within the selected preset.

For rc.6, each held touch owns its pointer until release or cancellation. Keyboard state and touch state contribute independently to movement. Layout reserves space for touch targets and stacks active messages above them. An interrupted spoken line restarts from the beginning after a pause. Chapter changes and capture clear pending lines. Speech ducks music and room tone, with threat positioning preserved. Skinned creatures use an animation-safe culling bound. Adaptive resolution requires two slow measurement windows before scaling down.

For rc.7, desktop pause and ending overlays retain a rendered frame and redraw when settings, dimensions or visible assets change. Static scene transforms stay fixed after construction. Stamina updates its own meter without rebuilding the other status text. Desktop sensitivity is a preference shared by captured and uncaptured mouse look. Pause moves keyboard focus to Resume and canvas clicks can retry capture.

For rc.8, the rooftop sky uses scene depth to avoid shading opaque foreground pixels. The atmosphere skips ray samples whose original contribution is zero, and the post pass keeps its contact-shadow samples and exposure math. Each actor owns one bone texture per shared glTF skin. Night and day shader prelinks run in idle batches on desktop High when parallel compilation is available. They prepare programs without drawing inactive platforms or altering gameplay phase.

For rc.9, prepare Office creature bitmaps in short strips during idle frames. Shader preparation shares the same per-frame queue. A live actor uses a staged texture only after every strip and mip is ready. The original image supplies the fallback and context restoration. Office shader preparation includes the existing shadow-depth variants without extra draws. Immutable authored geometry is shared across live actors and remains reusable across chapters.

For rc.10, make edition choice explicit at the title screen. The combined package resolves both menu links within the same bundle. The standalone 2D package links to the public game page for 3D.

## 2026-12-08 · Return through the building, not a chapter teleport

A completed 3D save re-enters at the rooftop exit in live play. It does not reset progression or silently place the player inside the lift. The service-lift panel is the explicit route to previously visited floors, and each destination keeps its existing tasks, records, power and checkpoint semantics.

Treat the lift as a physical transition and a bounded loading corridor. Board, close the doors, swap the destination stage while steel occludes it, continue cab motion and audio, then open onto the new landing. Do not cover an active ride with the generic model-loading screen. If a required destination model remains unavailable after the ride ends, block play with the existing retryable loading screen before controls return.

Blood-moon, blur, heartbeat and lift shake are presentation state only. They may read live simulation values but cannot alter collision, damage, saves or phase authority. Reduced Effects attenuates motion and blur without hiding the blood-moon gameplay state or changing which phase is active.

## 2026-12-10 · Clear vision and physical hit feedback (supersedes blur)

The previous ongoing injury/fatigue/danger blur is retired: users must be able to read scene geometry and aim at every health level, in the lift and on the rooftop. Keep the authored atmosphere and blood-moon palette but reduce fog/shaft wash; no lens smear, dynamic grain or health-based desaturation during normal play. Reduced Effects does not conceal injury status.

An actual nonfatal hit drives a short simulation-clock presentation timer; shielded contacts do nothing, pause freezes it, lamp healing and respawn clear it, and save data stays unchanged. The 3D life state remains `alive` through a normal hit, so viewmodel and renderer feedback must read this timer rather than waiting for `hurt`. Edge-only patterned blood and a brief hand brace convey injury while preserving center-frame clarity. Falling does not imply blood. Pair impact with a short low-frequency body/cloth cue and breath; distinguish movement pace with existing footsteps, and avoid recurring tinnitus that obscures spatial warnings. Do not change damage rules, ghost-contact lethality or Classic gameplay.

In first-person mobile play, keep rooftop tool guidance content-sized and clear of the Strike button and phase card. Very short landscapes use the visible Strike action and reticle without a large instruction overlay.

## 2026-12-10 · Campaign evidence must survive the real lift and rooftop threat

Count a browser campaign only when a new isolated profile uses real controls through all floors, reaches a named ending, and demonstrates its saved/reopened result. A scene switch behind closed lift doors is not arrival: route input waits for the cab to finish and physically walks from the landing before using chapter waypoints. Red Archive automation may observe the public read-only snapshot to steer keyboard sightlines and movement, but it must not mutate simulation state or award latches. Chapter practice, authored simulation routes, partial browser runs and numerical audio rendering remain separate evidence categories.

The current rooftop route has repeated genuine ghost-contact failures near mandatory tasks. Preserve immediate ghost-contact death and normal damage rules; do not weaken threats, inject progress, silently retry beyond the bounded limit, or label partial audio as a full mix merely to pass a test. A future campaign validation needs a verified real-input combat or avoidance route and then a fresh full run. Until that happens, neither new ending nor a subjective audiovisual sign-off is accepted.

## 2026-12-10 · Ending-specific acceptance after the rooftop route repair

The preceding non-acceptance of **both** endings is superseded for the **normal** route only: a fresh browser profile now reached that ending with actual input, zero deaths and verified save/reload/Classic persistence. The six-evidence ending is independent acceptance work and stays unverified. A roof chapter-practice route that reaches the exit tile, or a proof of two successful hits on one guard, cannot be counted as its ending.

The automated roof route may use only real mouse/keyboard actions and the public read-only snapshot to locate a charging threat. It must respect day/night platform support, the authored 2.44 m wrench range, contact lethality, and the swing/stagger clocks; never enlarge range or suppress ghost movement to make the driver pass. Keep the three-attempt cap for repeated upper-guard failures. Live stereo capture and numerical headroom checks establish that audio was produced, not how the complete performance sounds to a human; subjective listening and physical-device review remain separate gates.

## 2026-12-10 · Fresh six-evidence ending verified independently

The preceding six-evidence non-acceptance is superseded by the third bounded full-campaign attempt, not by the rooftop chapter practices. In a fresh isolated Chrome profile, real inputs crossed Boiler, Office, the three-latch Red Archive, Annex and Roof, collected all six records, powered the exit light and opened the `complete` ending with zero deaths. Its saved ending and six-record journal survived refresh and a Classic→3D round trip. Keep the earlier failed fresh campaigns and local practices in the evidence ledger so this result is not presented as a universal no-death route.

The driver avoids the western day ghost by taking the neutral west corridor at night and switching back only before the day bridge. It approaches the permanently active outer lookout guard on a supported night tile, uses actual aim and two timed wrench strikes there, then crosses west and handles the second persistent guard by the lamp. No ghost lethality, melee range, phase collision or save rule was relaxed. A live full-campaign stereo recording passed numerical continuity/headroom checks; human full-mix listening, subjective animation review, physical-mobile and other-browser/GPU acceptance remain outside this automated proof. No new release is authorized by this result.

## 2026-12-11 · Keep action, cue and listening evidence distinct

An opt-in rooftop practice probe may observe the production audio cue method and WebAudio master without changing gameplay or the audible graph. Count only cues accepted by the existing cooldown while the context is running, unmuted and unpaused; pair actual input, ghost strike state and cue timestamps before asserting a combat sound followed a hit. A recorded continuous mix and rendered nonzero PCM prove signal and timing, not that any human heard or liked it. The 48-second practice recording cannot replace the six-evidence campaign's 240-second audio or certify an ending. Likewise, rendered hand transforms and an emulated mobile screenshot prove movement and layout at sampled states, not motion quality across all actions or acceptance on a physical phone. Keep human start-to-finish audiovisual review as a separate gate before any presentation or publication.

## 2026-12-11 · Full-mainline audiovisual probes preserve real traversal

Mainline audiovisual checks start from a new isolated browser profile and retain ordinary keyboard/mouse traversal. A recording-mode staged nurse stare is an additional encounter, not a prerequisite for completing the Office; omit it from mainline evidence rather than changing gaze lethality. Continuous screencasting can change test load, so record its failures and frame gaps explicitly. When using lightweight sound and rendered-state telemetry instead, label the result as sampled action evidence plus an audio recording, not a fully reviewed movie. Keep failed captures separate and stop after the bounded three-attempt budget; do not retune enemies or substitute practice progress to obtain a passing recording.
