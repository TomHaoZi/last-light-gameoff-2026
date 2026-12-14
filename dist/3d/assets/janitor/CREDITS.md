# Janitor

The RC53 hand workshop fits moving fingers to the grip, relaxes the webbing between the joints, and bakes the occlusion of the open, flexed and loaded hand in Blender. The first-person pair shares geometry and carries independent pose weights. `scripts/blender/finger_poses.py` is used by the service bench builder below.

The local workshop uses `janitor-service-pair.glb`, with separate watch-hand and free-hand assemblies, retained grip/brace shape keys and a fitted tool grip. Its editable source is `art/blender/janitor-service-pair.blend`; `art/blender/build_service_bench_detail.py` builds this derivative without overwriting the original hand source below.

Original first-person character artwork for LAST LIGHT. The hand, cotton twill sleeve, analog wristwatch, skin pigmentation, textile weave, finger shape keys and game poses were modeled for this project in Blender 4.5 LTS. The editable source is `art/characters/janitor.blend`. Regenerate it and the runtime model with `blender -b -P scripts/model-janitor.py` from the project root.
