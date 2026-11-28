# RC41 · Choose Chapter

The 3D title screen, pause menu and ending screen now offer **Choose Chapter** (选择关卡). All four cards are available immediately: Boiler Room, Gary’s Office, Annex Pursuit and Rooftop. The picker names each challenge without disclosing its ending. Desktop users can enable the same mobile controls from the picker; touch devices default to those controls. The dialog has a keyboard-focus order, Escape dismissal and a scrollable layout at small heights.

## Save behavior

Selection opens a separate, session-only simulation. It starts at the selected chapter’s entry, with the appropriate introductory tasks seeded only for earlier chapters. Annex is a real pursuit, not a shortcut to the roof. Rooftop still starts with its stations incomplete, the exit light off and the wrench confined to the roof. Advancing through the exit continues in practice; it does not update any campaign evidence, unlocks, completion status or checkpoint. The HUD identifies practice. **Return to Campaign** restores the paused run or title without auto-resuming. Refresh returns to the persisted campaign; nothing is written under a practice save key. Shared accessibility, controls and display settings work normally. Classic retains its existing chapter revisit workflow.

## Build and regression

- [Local preview](http://127.0.0.1:8783/), unpacked from `releases/last-light-3d-3.0.0-rc.41-html5.zip` (59,554,024 bytes; SHA-256 `a5d03a1ab2e96d91e0079b5482d17330bb33bc487777d5a3e5d2280c4424f9de`). RC40 and prior ZIPs are unchanged. The local preview is a new port and therefore uses its own browser save origin; testing does not touch other previews’ saves.
- `npm test`: 167 passing. `npm run check`: 131 JavaScript modules. ZIP integrity and all 216 preview files matched the ZIP.
- Real browser input verified all four entries, Escape dismissal, Chinese portrait touch selection, a full 28-obstacle run from the Annex card, restoration of the exact paused position and an actual refresh back into the campaign title. Campaign save bytes stayed unchanged; fresh practice did not create a main save. [Desktop picker](evidence/rc41/title-picker.jpg) · [Chinese touch picker](evidence/rc41/portrait-picker-zh.jpg) · [Test receipt](evidence/rc41/chapter-picker.json).
- The independent exact-package normal and complete game routes both finished with zero deaths and all 28 Annex obstacles, reopened their 0/6-record ending respectively, and round-tripped to Classic.
- Chrome mobile layout edit, two-finger input, actual refresh, rotation, reset and subsequent camera swipe passed. Physical phone/tablet and human listening are not claimed.

```sh
# From last-light/
python3 scripts/package-3d.py
unzip -tq releases/last-light-3d-3.0.0-rc.41-html5.zip
export TEST_DIST=outputs/local-play/rc41/site
export OUT=$(mktemp -d /tmp/ll-rc41-review.XXXXXX)
CHAPTER_PICKER_PROOF="$OUT/picker" node scripts/browser-3d-shortcuts.mjs
MOBILE_HUD_PROOF="$OUT/mobile" MOBILE_SWIPE_PROBE=1 node scripts/browser-3d-shortcuts.mjs
JOURNEY=normal node scripts/browser-3d-shortcuts.mjs
JOURNEY=complete node scripts/browser-3d-shortcuts.mjs
```
