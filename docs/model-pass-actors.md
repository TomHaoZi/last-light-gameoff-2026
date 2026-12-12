# Rounds nurse and late-shift workers — asset provenance

These are revisions of LAST LIGHT's retained ward nurse and three departmental workers, not new third-party characters. The editable masters are [archive-nurse-rounds.blend](../art/blender/archive-nurse-rounds.blend) and [late-worker-shift.blend](../art/blender/late-worker-shift.blend). In Blender, expand **Shift fittings | nurse / boiler / office / roof** to select and edit the individual parts and their deform groups. Older `.blend` and `.glb` files remain inputs, not destinations.

## Credits and changes

The underlying human topology, skeleton, weights and the retained portions of the skin, eyes, clothing, teeth and shoes derive from the MakeHuman Team's CC0 assets. The official system asset pack credits Data Collection AB, Joel Palmius and Jonas Hauquier. See the [original character source register](../dist/3d/assets/creature/SOURCES.md) for the pinned MakeHuman source, pack, earlier LAST LIGHT sculpt/wardrobe work and historical assets, and the [CC0 terms](../dist/3d/assets/creature/CC0-LICENSE.md). The nurse is the project's fan redesign, **not** a Konami asset. Neither character file uses the historical Kuntilanak model, extracted game geometry, or new downloaded art.

| Character | New editable modelling |
| --- | --- |
| Ward nurse, shared by Office and Crimson | A brooch and three oval links suspend a cased fob watch over the uniform. Its bezel, inset face, ticks, hands and spindle are modelled separately. A gusseted dressing pouch has a welt, stitched flap and press stud. The back of the skirt carries a curved, buttoned half-belt. Each ward shoe has a fitted instep strap and buckle tongue. |
| Boiler examiner | A brass-cased pressure gauge with inset face and graduations, a rubber hose running to the coverall ticket pocket, and five rows of work-boot eyelets and crossed laces. |
| Office clerk | A shaped breast pocket holds layered receipts, ruled ink marks and capped pens with ferrules and sprung clips; service shoes have restrained bar lacing. |
| Rooftop operator | A separate web carrier holds a moulded transceiver with an aerial, inset grille, raised louvers, channel dial, side key and inset fasteners. The boots have a different four-row lace pattern. |

These fittings and the two tileable fabric maps (weave albedo and tangent-space relief) are original project-authored additions under the repository license. Garment, shoe and rigid-fitting weights are transferred from the actual fitted surfaces; no new armature, motion clips, downloaded photographs, or cloth simulation were introduced. Runtime batches combine colours within three different PBR finishes. One asset holds both LODs, so distance changes do not re-fetch textures. For the nurse, original material names used by the Crimson uniform dye and hem shader remain intact.

## Rebuilding from this checkout

Blender 4.5.17 LTS; no network input. From the `last-light` root, run the two bounded jobs in sequence:

```sh
root="$(pwd -P)"
blender --background --factory-startup --disable-autoexec --threads 2 --python-exit-code 1 --python "$root/art/blender/build_shift_actors.py" -- nurse
blender --background --factory-startup --disable-autoexec --threads 2 --python-exit-code 1 --python "$root/art/blender/build_shift_actors.py" -- workers
```

Inputs: `art/blender/archive-nurse-detailed.blend`, `art/blender/late-workers.blend` and their fitted runtime sources `dist/3d/assets/creature/{archive-nurse-detailed,late-worker}.glb`. The new script uses the project's existing `scripts/blender/worker_gltf.py` to retain the original bind space. It uses Blender's evaluated mesh collapse for distance versions and for particularly dense nurse shells. It transfers the cut meshes back to the original joint order, rather than substituting imported bone rolls. Rebuilding replaces **only the newly named masters/exports**.

Runtime assets: `assets/creature/archive-nurse-rounds.glb` and `assets/creature/late-worker-shift.glb` relative to the 3D entry point. Keep the existing MakeHuman credits when packaging these derivatives; do not include the superseded runtime exports just to satisfy an old filename test.
