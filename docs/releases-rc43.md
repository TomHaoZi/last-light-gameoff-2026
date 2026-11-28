# RC43 · Clerk close-up and wardrobe pass

[Play locally](http://127.0.0.1:8785/) → Choose Chapter → The Red Archive. ZIP `releases/last-light-3d-3.0.0-rc.43-html5.zip` (74,747,138 bytes; SHA-256 `3a226c6d1e406ad35541efdb7a06d81d5df9aeaf09e22a0b2b191e0efdb739b3`). RC42 and older releases are preserved.

## What changed

- Red Archive applies a non-emissive burgundy dye to precisely three garment material slots (twill, piping/stitches and placket). Skin, teeth, nails, shoes, cap, gauze and metal retain the original material values, not a weakened red tint. A stationary, neutral corridor practical separates her silhouette from darkness without making the actor glow. The contact light is softer so it doesn't wash out the layers.
- Editable `art/blender/archive-nurse.blend` and its builder now use individually modeled placket stitches and frayed gauze fibers, contoured wraps, weight-fitted sleeve shells and rolled, stitched cuffs, instead of recoloring a jagged set of underlying skin triangles. Skin pores, twill and gauze normals are baked at 2K width, with 2K uniform albedo and anisotropic sampling (up to 8× where available). Skin microtexture is intentionally irregular, not repeated grooves across the neck. The shared model retains its 163-joint binding; exported POSITION accessor count is 42,956 vs. 31,308 in RC42.
- New player-state performance beats: uneven sob and low shoulder movement at rest; a head turn and several finger joints working at different phases on recognition; braced launch, asymmetric reaching and toe-off during a rush; recoil and hand tension on braking; staged grip and fighting back in capture. Reduced motion trims high-frequency accents. The renderer holds all transforms when the Red Clerk is observed; it does not play a looping idle over the freeze. No pursuit, timing, collision, routes or save logic were changed.
- `assets/creature/archive-nurse.glb`: 18,743,656 bytes (SHA-256 `5d00d1b0c9ca15dfeab0928a571714e404ec8be4ffc2242033ee311d20e8b310`). The higher-resolution maps add about 15 MB to the ZIP. This is local desktop Chrome evidence; real phone loading and frame pacing are not claimed.

## Reproduction and receipts

The red-cloth browser proof compares the real skinned mesh instances and compares every material against the ordinary Clerk in the same Chrome session. Only the three garment material values change, with zero cloth emission. It also asserts 2K map widths, peripheral freeze of head, jaw, wrists and fingers, off-screen rush, mid-lunge reacquisition, capture and revival, both latches and the exit to Annex. [1080p close contact](evidence/rc43/red-1080/03-contact.jpg) · [Frozen mid-lunge](evidence/rc43/red-1080/02-frozen-mid-lunge.jpg) · [Read-only browser receipt](evidence/rc43/red-proof.json). The normal Clerk’s stare/avert, grab, revival, wound and foley regressions also passed. Both independent final-ZIP campaign runs cleared the new archive and 28 Annex obstacles with zero deaths, recovered the saved normal/complete ending (0/6 records), and round-tripped to Classic. 172 unit tests passed; syntax checked 136 modules.

```sh
# From last-light/
blender -b --python-exit-code 1 -P art/blender/build_archive_nurse.py
npm test && npm run check
python3 scripts/package-3d.py
unzip -tq releases/last-light-3d-3.0.0-rc.43-html5.zip
export TEST_DIST=outputs/local-play/rc43/site
export OUT=$(mktemp -d /tmp/ll-rc43-review.XXXXXX)
CRIMSON_PROOF="$OUT/red" node scripts/browser-3d-shortcuts.mjs
MOURNING=1 WOUND_PROOF=1 MOURNING_FOLEY=1 MOURNING_STILLS="$OUT/office" node scripts/browser-3d-shortcuts.mjs
JOURNEY=normal node scripts/browser-3d-shortcuts.mjs
JOURNEY=complete node scripts/browser-3d-shortcuts.mjs
```

Classic is unchanged. No new voice recording was added, and nothing was published.
