# 3D 模型资产索引

[节点、网格、SHA-256 与逐行引用（JSON）](model-pass-inventory.json) · [离线生成器](../scripts/model-pass-inventory.py)

dist/3d/assets 为当前运行资产；art 为源。排除 .git/.tools/node_modules、outputs 历史试玩、releases 与 ZIP；不解包或重复计数。

glTF 2.0 JSON/BIN、bufferView 界限及默认场景可达网格。trianglesUniqueMeshSum 为 mesh 定义之和，含多套 LOD/服装，不乘实例；不是帧负载，不代表外观达标。

从 game.js 遍历相对 ES 模块；literal-url、已知动态计划和章名拼接是静态证据，非网络请求/屏幕可见性证明。新调度方式须人工复核。
其中 70 件的文件哈希与[表面精修记录](evidence/atelier/models.json)吻合；[Blender 处理脚本](../scripts/blender/atelier_finish.py)。仅统计匹配项，不改变原作者署名。


## 运行目录

| GLB | 网格 / 三角 | 几何来源（源码或授权） | 游戏模块 | 接线 / 收集规则 |
|---|---:|---|---|---|
| [archive-nurse-detailed.glb](../dist/3d/assets/creature/archive-nurse-detailed.glb) | 28 / 435,884 | [archive-nurse-detailed.blend](../art/blender/archive-nurse-detailed.blend) | — | 已替换；保留旧件/源；历史排除 |
| [archive-nurse-rounds.glb](../dist/3d/assets/creature/archive-nurse-rounds.glb) | 34 / 243,669 | [archive-nurse-rounds.blend](../art/blender/archive-nurse-rounds.blend) | [mourning-figure.js](../dist/3d/mourning-figure.js) | 已接入（静态条件路径）；按当前规则收集 |
| [archive-nurse.glb](../dist/3d/assets/creature/archive-nurse.glb) | 14 / 78,124 | [archive-nurse.blend](../art/blender/archive-nurse.blend) | — | 历史未接入；历史排除 |
| [hooded-horror-woman.glb](../dist/3d/assets/creature/hooded-horror-woman.glb) | 1 / 39,986 | [hooded-horror-woman-source.glb](../art/sourced/hooded-horror-woman/hooded-horror-woman-source.glb) | — | 历史未接入；历史排除 |
| [kuntilanak-merah.glb](../dist/3d/assets/creature/kuntilanak-merah.glb) | 1 / 28,630 | [kuntilanak-merah-source.glb](../art/sourced/kuntilanak-merah/kuntilanak-merah-source.glb) | — | 历史未接入；历史排除 |
| [late-worker-shift.glb](../dist/3d/assets/creature/late-worker-shift.glb) | 44 / 185,848 | [late-worker-shift.blend](../art/blender/late-worker-shift.blend) | [creature.js](../dist/3d/creature.js) | 已接入（静态条件路径）；按当前规则收集 |
| [late-worker.glb](../dist/3d/assets/creature/late-worker.glb) | 14 / 121,310 | [late-workers.blend](../art/blender/late-workers.blend) | — | 已替换；保留旧件/源；历史排除 |
| [mourning-clerk-human.glb](../dist/3d/assets/creature/mourning-clerk-human.glb) | 10 / 44,854 | [mourning-clerk-human.blend](../art/blender/mourning-clerk-human.blend) | — | 历史未接入；历史排除 |
| [mourning-clerk.glb](../dist/3d/assets/creature/mourning-clerk.glb) | 25 / 24,202 | [mourning-clerk.blend](../art/blender/mourning-clerk.blend) | — | 历史未接入；历史排除 |
| [mourning-wings.glb](../dist/3d/assets/creature/mourning-wings.glb) | 1 / 8,360 | [mourning-wings.blend](../art/blender/mourning-wings.blend) | — | 历史未接入；历史排除 |
| [annex-intake-furniture.glb](../dist/3d/assets/env/annex-intake-furniture.glb) | 2 / 8,180 | [five-floor-atelier.blend](../art/blender/five-floor-atelier.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [annex-recess-bin.glb](../dist/3d/assets/env/annex-recess-bin.glb) | 8 / 13,960 | [polyhaven-rc36.blend](../art/blender/polyhaven-rc36.blend); [CC0 来源](https://polyhaven.com/a/metal_trash_can) | [backrooms-set.js](../dist/3d/backrooms-set.js) | 已接入（静态条件路径）；按当前规则收集 |
| [annex-recess-extinguisher.glb](../dist/3d/assets/env/annex-recess-extinguisher.glb) | 1 / 9,913 | [polyhaven-rc36.blend](../art/blender/polyhaven-rc36.blend); [CC0 来源](https://polyhaven.com/a/korean_fire_extinguisher_01) | [backrooms-set.js](../dist/3d/backrooms-set.js) | 已接入（静态条件路径）；按当前规则收集 |
| [annex-shipping-crate.glb](../dist/3d/assets/env/annex-shipping-crate.glb) | 3 / 6,576 | [polyhaven-rc26.blend](../art/blender/polyhaven-rc26.blend); [CC0 来源](https://polyhaven.com/a/wooden_crate_01) | [backrooms-set.js](../dist/3d/backrooms-set.js) | 已接入（静态条件路径）；按当前规则收集 |
| [annex-steel-rack.glb](../dist/3d/assets/env/annex-steel-rack.glb) | 1 / 6,372 | [polyhaven-rc25.blend](../art/blender/polyhaven-rc25.blend), [polyhaven-rc26.blend](../art/blender/polyhaven-rc26.blend); [CC0 来源](https://polyhaven.com/a/worn_metal_rack) | [backrooms-set.js](../dist/3d/backrooms-set.js) | 已接入（静态条件路径）；按当前规则收集 |
| [architecture-rc27.glb](../dist/3d/assets/env/architecture-rc27.glb) | 40 / 16,312 | [architecture-rc27.blend](../art/blender/architecture-rc27.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [archive-drawer-cabinet.glb](../dist/3d/assets/env/archive-drawer-cabinet.glb) | 5 / 26,406 | [polyhaven-rc25.blend](../art/blender/polyhaven-rc25.blend), [polyhaven-rc26.blend](../art/blender/polyhaven-rc26.blend); [CC0 来源](https://polyhaven.com/a/drawer_cabinet) | [environment-assets.js](../dist/3d/environment-assets.js), [map-dressing.js](../dist/3d/map-dressing.js) | 已接入（静态条件路径）；按当前规则收集 |
| [archive-interior.glb](../dist/3d/assets/env/archive-interior.glb) | 34 / 9,634 | [archive-interior.blend](../art/blender/archive-interior.blend) | [archive-interior.js](../dist/3d/archive-interior.js) | 已接入（静态条件路径）；按当前规则收集 |
| [archive-notepads.glb](../dist/3d/assets/env/archive-notepads.glb) | 10 / 666 | [polyhaven-rc26.blend](../art/blender/polyhaven-rc26.blend); [CC0 来源](https://polyhaven.com/a/office_notepads) | [map-dressing.js](../dist/3d/map-dressing.js) | 已接入（静态条件路径）；按当前规则收集 |
| [archive-wall-utility-box.glb](../dist/3d/assets/env/archive-wall-utility-box.glb) | 1 / 4,404 | [polyhaven-rc36.blend](../art/blender/polyhaven-rc36.blend); [CC0 来源](https://polyhaven.com/a/utility_box_01) | [map-dressing.js](../dist/3d/map-dressing.js) | 已接入（静态条件路径）；按当前规则收集 |
| [backrooms-annex.glb](../dist/3d/assets/env/backrooms-annex.glb) | 23 / 34,336 | [backrooms-annex.blend](../art/blender/backrooms-annex.blend) | [backrooms-set.js](../dist/3d/backrooms-set.js) | 已接入（静态条件路径）；按当前规则收集 |
| [boiler-arrival-extractor.glb](../dist/3d/assets/env/boiler-arrival-extractor.glb) | 8 / 39,076 | [boiler-arrival-extractor.blend](../art/blender/boiler-arrival-extractor.blend) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [boiler-bleed-manifold.glb](../dist/3d/assets/env/boiler-bleed-manifold.glb) | 1 / 3,250 | [five-floor-atelier.blend](../art/blender/five-floor-atelier.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [boiler-cylinder.glb](../dist/3d/assets/env/boiler-cylinder.glb) | 1 / 5,238 | [polyhaven-rc26.blend](../art/blender/polyhaven-rc26.blend); [CC0 来源](https://polyhaven.com/a/propane_tank) | [map-dressing.js](../dist/3d/map-dressing.js) | 已接入（静态条件路径）；按当前规则收集 |
| [boiler-maintenance-box.glb](../dist/3d/assets/env/boiler-maintenance-box.glb) | 6 / 14,228 | [polyhaven-rc26.blend](../art/blender/polyhaven-rc26.blend); [CC0 来源](https://polyhaven.com/a/metal_toolbox) | [map-dressing.js](../dist/3d/map-dressing.js) | 已接入（静态条件路径）；按当前规则收集 |
| [boiler-plant.glb](../dist/3d/assets/env/boiler-plant.glb) | 6 / 8,961 | [pressure-and-roof.blend](../art/blender/pressure-and-roof.blend) | [plant-sets.js](../dist/3d/plant-sets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [boiler-service-generator.glb](../dist/3d/assets/env/boiler-service-generator.glb) | 4 / 26,419 | [polyhaven-rc36.blend](../art/blender/polyhaven-rc36.blend); [CC0 来源](https://polyhaven.com/a/portable_generator) | [map-dressing.js](../dist/3d/map-dressing.js) | 已接入（静态条件路径）；按当前规则收集 |
| [boiler-tool-chest.glb](../dist/3d/assets/env/boiler-tool-chest.glb) | 7 / 13,360 | [polyhaven-rc25.blend](../art/blender/polyhaven-rc25.blend), [polyhaven-rc26.blend](../art/blender/polyhaven-rc26.blend); [CC0 来源](https://polyhaven.com/a/metal_tool_chest) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [checkpoint-lamp.glb](../dist/3d/assets/env/checkpoint-lamp.glb) | 5 / 11,036 | [checkpoint-lamp.blend](../art/blender/checkpoint-lamp.blend) | [checkpoint-lamp.js](../dist/3d/checkpoint-lamp.js) | 已接入（静态条件路径）；按当前规则收集 |
| [city-ground-rc35.glb](../dist/3d/assets/env/city-ground-rc35.glb) | 35 / 8,356 | [city-ground-rc35.blend](../art/blender/city-ground-rc35.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [compressor.glb](../dist/3d/assets/env/compressor.glb) | 1 / 30,194 | [retained-cc0-essentials.blend](../art/blender/retained-cc0-essentials.blend); [CC0 来源](https://polyhaven.com/a/old_military_compressor) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [crimson-film-vault.glb](../dist/3d/assets/env/crimson-film-vault.glb) | 1 / 4,684 | [five-floor-atelier.blend](../art/blender/five-floor-atelier.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [detail-rc31.glb](../dist/3d/assets/env/detail-rc31.glb) | 49 / 7,776 | [detail-rc31.blend](../art/blender/detail-rc31.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [dispatch-radio.glb](../dist/3d/assets/env/dispatch-radio.glb) | 2 / 25,627 | [retained-cc0-essentials.blend](../art/blender/retained-cc0-essentials.blend); [CC0 来源](https://polyhaven.com/a/vintage_radio_transceiver) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [facility-portal-casings.glb](../dist/3d/assets/env/facility-portal-casings.glb) | 2 / 7,168 | [five-floor-atelier.blend](../art/blender/five-floor-atelier.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [fire-alarm.glb](../dist/3d/assets/env/fire-alarm.glb) | 1 / 2,705 | [retained-cc0-essentials.blend](../art/blender/retained-cc0-essentials.blend); [CC0 来源](https://polyhaven.com/a/fire_alarm) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [fire-shutter.glb](../dist/3d/assets/env/fire-shutter.glb) | 1 / 552 | [source.gltf](../art/sourced/polyhaven-doors/rollershutter_door/source.gltf); [CC0 来源](https://polyhaven.com/a/rollershutter_door) | [sourced-doors.js](../dist/3d/sourced-doors.js) | 已接入（静态条件路径）；按当前规则收集 |
| [fit-rc32.glb](../dist/3d/assets/env/fit-rc32.glb) | 8 / 2,052 | [fit-rc32.blend](../art/blender/fit-rc32.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [floor-wall-profiles.glb](../dist/3d/assets/env/floor-wall-profiles.glb) | 6 / 792 | [floor-wall-profiles.blend](../art/blender/floor-wall-profiles.blend) | [shell-profiles.js](../dist/3d/shell-profiles.js) | 已接入（静态条件路径）；按当前规则收集 |
| [inspection-rc28.glb](../dist/3d/assets/env/inspection-rc28.glb) | 48 / 14,892 | [inspection-rc28.blend](../art/blender/inspection-rc28.blend) | [inspection-details.js](../dist/3d/inspection-details.js) | 已接入（静态条件路径）；按当前规则收集 |
| [junctions-rc29.glb](../dist/3d/assets/env/junctions-rc29.glb) | 33 / 6,192 | [junctions-rc29.blend](../art/blender/junctions-rc29.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [last-minute.glb](../dist/3d/assets/env/last-minute.glb) | 15 / 67,732 | [last-minute.blend](../art/blender/last-minute.blend) | [film-stage.js](../dist/3d/film-stage.js) | 已接入（静态条件路径）；按当前规则收集 |
| [night-service.glb](../dist/3d/assets/env/night-service.glb) | 10 / 53,970 | [night-service.blend](../art/blender/night-service.blend) | [night-service.js](../dist/3d/night-service.js) | 已接入（静态条件路径）；按当前规则收集 |
| [office-phonograph.glb](../dist/3d/assets/env/office-phonograph.glb) | 8 / 34,563 | [office-phonograph.blend](../art/blender/office-phonograph.blend) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [office-postal-bureau.glb](../dist/3d/assets/env/office-postal-bureau.glb) | 1 / 5,132 | [five-floor-atelier.blend](../art/blender/five-floor-atelier.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [passenger-lift-workshop.glb](../dist/3d/assets/env/passenger-lift-workshop.glb) | 25 / 19,380 | [passenger-lift-workshop.blend](../art/blender/passenger-lift-workshop.blend) | [lift-workshop.js](../dist/3d/lift-workshop.js) | 已接入（静态条件路径）；按当前规则收集 |
| [portrait-kit.glb](../dist/3d/assets/env/portrait-kit.glb) | 5 / 32,310 | [portrait-kit.blend](../art/blender/portrait-kit.blend) | [film-performance.js](../dist/3d/film-performance.js) | 已接入（静态条件路径）；按当前规则收集 |
| [rainhead.glb](../dist/3d/assets/env/rainhead.glb) | 1 / 5,440 | [backrooms-annex.blend](../art/blender/backrooms-annex.blend) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [records-desk.glb](../dist/3d/assets/env/records-desk.glb) | 1 / 6,898 | [retained-cc0-essentials.blend](../art/blender/retained-cc0-essentials.blend); [CC0 来源](https://polyhaven.com/a/metal_office_desk) | [environment-assets.js](../dist/3d/environment-assets.js), [map-dressing.js](../dist/3d/map-dressing.js) | 已接入（静态条件路径）；按当前规则收集 |
| [records-lamp.glb](../dist/3d/assets/env/records-lamp.glb) | 1 / 15,622 | [retained-cc0-essentials.blend](../art/blender/retained-cc0-essentials.blend); [CC0 来源](https://polyhaven.com/a/desk_lamp_arm_01) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [registry-double-face.glb](../dist/3d/assets/env/registry-double-face.glb) | 15 / 9,156 | [registry-double-face.blend](../art/blender/registry-double-face.blend); [CC0 来源](https://polyhaven.com/a/wooden_garage_door) | [sourced-doors.js](../dist/3d/sourced-doors.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-condenser.glb](../dist/3d/assets/env/roof-condenser.glb) | 1 / 9,493 | [retained-cc0-essentials.blend](../art/blender/retained-cc0-essentials.blend); [CC0 来源](https://polyhaven.com/a/exterior_aircon_unit) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-corners-rc34.glb](../dist/3d/assets/env/roof-corners-rc34.glb) | 5 / 3,544 | [roof-corners-rc34.blend](../art/blender/roof-corners-rc34.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-garden-bed.glb](../dist/3d/assets/env/roof-garden-bed.glb) | 17 / 59,705 | [roof-garden.blend](../art/blender/roof-garden.blend) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-irrigation-header.glb](../dist/3d/assets/env/roof-irrigation-header.glb) | 6 / 9,564 | [roof-garden.blend](../art/blender/roof-garden.blend) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-irrigation-wall-hose.glb](../dist/3d/assets/env/roof-irrigation-wall-hose.glb) | 2 / 11,684 | [polyhaven-rc36.blend](../art/blender/polyhaven-rc36.blend); [CC0 来源](https://polyhaven.com/a/garden_hose_wall_mounted_01) | [map-dressing.js](../dist/3d/map-dressing.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-nursery-box.glb](../dist/3d/assets/env/roof-nursery-box.glb) | 13 / 19,054 | [roof-garden.blend](../art/blender/roof-garden.blend) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-plant.glb](../dist/3d/assets/env/roof-plant.glb) | 9 / 10,876 | [pressure-and-roof.blend](../art/blender/pressure-and-roof.blend) | [plant-sets.js](../dist/3d/plant-sets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-skyline.glb](../dist/3d/assets/env/roof-skyline.glb) | 15 / 21,072 | [roof-skyline.blend](../art/blender/roof-skyline.blend) | [roof-skyline.js](../dist/3d/roof-skyline.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-splices-rc35.glb](../dist/3d/assets/env/roof-splices-rc35.glb) | 4 / 1,368 | [roof-splices-rc35.blend](../art/blender/roof-splices-rc35.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-strike-wrench-service.glb](../dist/3d/assets/env/roof-strike-wrench-service.glb) | 2 / 15,090 | [roof-strike-wrench-service.blend](../art/blender/roof-strike-wrench-service.blend), [roof-strike-wrench.glb](../dist/3d/assets/env/roof-strike-wrench.glb); [CC0 来源](https://polyhaven.com/a/pipe_wrench) | [janitor-hands.js](../dist/3d/janitor-hands.js) | 已接入（静态条件路径）；按当前规则收集 |
| [roof-strike-wrench.glb](../dist/3d/assets/env/roof-strike-wrench.glb) | 1 / 10,746 | [polyhaven-rc25.blend](../art/blender/polyhaven-rc25.blend), [polyhaven-rc26.blend](../art/blender/polyhaven-rc26.blend); [CC0 来源](https://polyhaven.com/a/pipe_wrench) | — | 已替换；保留旧件/源；历史排除 |
| [roof-weather-port.glb](../dist/3d/assets/env/roof-weather-port.glb) | 1 / 1,584 | [five-floor-atelier.blend](../art/blender/five-floor-atelier.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [service-equipment.glb](../dist/3d/assets/env/service-equipment.glb) | 8 / 38,835 | [service-equipment.blend](../art/blender/service-equipment.blend) | [service-equipment.js](../dist/3d/service-equipment.js) | 已接入（静态条件路径）；按当前规则收集 |
| [service-lift.glb](../dist/3d/assets/env/service-lift.glb) | 7 / 29,774 | [service-lift.blend](../art/blender/service-lift.blend) | [service-lift.js](../dist/3d/service-lift.js) | 已接入（静态条件路径）；按当前规则收集 |
| [sign-mount-rc33.glb](../dist/3d/assets/env/sign-mount-rc33.glb) | 3 / 904 | [sign-mount-rc33.blend](../art/blender/sign-mount-rc33.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [station-flow-service.glb](../dist/3d/assets/env/station-flow-service.glb) | 4 / 3,458 | [station-flow-service.blend](../art/blender/station-flow-service.blend) | [workstation-models.js](../dist/3d/workstation-models.js) | 已接入（静态条件路径）；按当前规则收集 |
| [station-flow-stand.glb](../dist/3d/assets/env/station-flow-stand.glb) | 3 / 5,791 | [workstation-service-cabinets.blend](../art/blender/workstation-service-cabinets.blend) | [workstation-models.js](../dist/3d/workstation-models.js) | 已接入（静态条件路径）；按当前规则收集 |
| [station-flow.glb](../dist/3d/assets/env/station-flow.glb) | 2 / 1,778 | [build_workstation_models.py](../art/blender/build_workstation_models.py) | — | 已替换；保留旧件/源；历史排除 |
| [station-pressure-service.glb](../dist/3d/assets/env/station-pressure-service.glb) | 3 / 4,739 | [station-pressure-service.blend](../art/blender/station-pressure-service.blend) | [workstation-models.js](../dist/3d/workstation-models.js) | 已接入（静态条件路径）；按当前规则收集 |
| [station-pressure-stand.glb](../dist/3d/assets/env/station-pressure-stand.glb) | 3 / 8,119 | [workstation-service-cabinets.blend](../art/blender/workstation-service-cabinets.blend) | [workstation-models.js](../dist/3d/workstation-models.js) | 已接入（静态条件路径）；按当前规则收集 |
| [station-pressure.glb](../dist/3d/assets/env/station-pressure.glb) | 2 / 1,871 | [build_workstation_models.py](../art/blender/build_workstation_models.py) | — | 已替换；保留旧件/源；历史排除 |
| [station-timeclock-service.glb](../dist/3d/assets/env/station-timeclock-service.glb) | 4 / 4,880 | [station-timeclock-service.blend](../art/blender/station-timeclock-service.blend) | [workstation-models.js](../dist/3d/workstation-models.js) | 已接入（静态条件路径）；按当前规则收集 |
| [station-timeclock-stand.glb](../dist/3d/assets/env/station-timeclock-stand.glb) | 3 / 6,187 | [workstation-service-cabinets.blend](../art/blender/workstation-service-cabinets.blend) | [workstation-models.js](../dist/3d/workstation-models.js) | 已接入（静态条件路径）；按当前规则收集 |
| [station-timeclock.glb](../dist/3d/assets/env/station-timeclock.glb) | 2 / 1,292 | [build_workstation_models.py](../art/blender/build_workstation_models.py) | — | 已替换；保留旧件/源；历史排除 |
| [steamtrap.glb](../dist/3d/assets/env/steamtrap.glb) | 1 / 3,468 | [backrooms-annex.blend](../art/blender/backrooms-annex.blend) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [threshold-detail-rc46.glb](../dist/3d/assets/env/threshold-detail-rc46.glb) | 43 / 41,312 | [threshold-detail-rc46.blend](../art/blender/threshold-detail-rc46.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [ticketcase.glb](../dist/3d/assets/env/ticketcase.glb) | 1 / 9,920 | [backrooms-annex.blend](../art/blender/backrooms-annex.blend) | [environment-assets.js](../dist/3d/environment-assets.js) | 已接入（静态条件路径）；按当前规则收集 |
| [transfer-gallery.glb](../dist/3d/assets/env/transfer-gallery.glb) | 7 / 37,910 | [transfer-gallery.blend](../art/blender/transfer-gallery.blend) | [transfer-gallery.js](../dist/3d/transfer-gallery.js) | 已接入（静态条件路径）；按当前规则收集 |
| [utilities-rc30.glb](../dist/3d/assets/env/utilities-rc30.glb) | 36 / 8,008 | [utilities-rc30.blend](../art/blender/utilities-rc30.blend) | [architecture-kit.js](../dist/3d/architecture-kit.js) | 已接入（静态条件路径）；按当前规则收集 |
| [west-district.glb](../dist/3d/assets/env/west-district.glb) | 4 / 28,520 | [west-district.blend](../art/blender/west-district.blend) | [west-district.js](../dist/3d/west-district.js) | 已接入（静态条件路径）；按当前规则收集 |
| [janitor-service-pair.glb](../dist/3d/assets/janitor/janitor-service-pair.glb) | 9 / 34,001 | [janitor-service-pair.blend](../art/blender/janitor-service-pair.blend) | [janitor-hands.js](../dist/3d/janitor-hands.js) | 已接入（静态条件路径）；按当前规则收集 |
| [janitor.glb](../dist/3d/assets/janitor/janitor.glb) | 5 / 30,900 | [janitor.blend](../art/characters/janitor.blend) | — | 已替换；保留旧件/源；历史排除 |

## 源目录（非游戏请求）

- [hooded-horror-woman-source.glb](../art/sourced/hooded-horror-woman/hooded-horror-woman-source.glb)，1 mesh；39,986 三角。
- [kuntilanak-merah-game.glb](../art/sourced/kuntilanak-merah/kuntilanak-merah-game.glb)，1 mesh；28,630 三角。
- [kuntilanak-merah-source.glb](../art/sourced/kuntilanak-merah/kuntilanak-merah-source.glb)，1 mesh；28,630 三角。

## 楼层与可见物类别

| 范围 | 类别 | 可定位代码 | 对象 |
|---|---|---|---|
| B2 锅炉房 | 持续可见 | models.js:pressureManifold/servicePortal/coolingBank；visual.js:makeWall/boilerPipeRun/makeFloor/makeStation | PR-19、铆接检修门洞和冷却回流组已接入 service-equipment；墙和普通踏面保留原实例变换，换为 floor-wall-profiles。直管/落管、部分顶板、地面标记仍程序生成。 |
| B2 锅炉房 | 条件替身 | environment-assets.js:plans；map-dressing.js:mountMapDressing | 入口排风扇、瓶罐、工具箱、发电机等：成功挂载同名组后隐藏对应替身；工具箱底座单独绘制。 |
| B½ 档案转运层 | 混合 | backrooms-set.js:planSet/previewKits/instanceSet/wallSigns；visual.js:load/makeArrivalLift | 墙、地毯、格栅、灯、门、障碍等由地图实例化建模件；整套盒形预览在核心模型成功后撤除。标牌、接触阴影、纤维粒子、门洞/层门具有 Blender 装配，文字和动态指示仍由程序绘制；侧龛灭火器/垃圾桶按条件异步加入。 |
| F4 办公层 | 持续可见 | models.js:archiveCeiling/handoverBoard；visual.js:makeArrival/makeWall/makeStation/makeDoorRooms | 悬挂线槽与交班板接入 service-equipment；模型墙/地使用原游戏材质，保留相位与室内装饰的独立挂点。部分入口吊牌、顶板/饰条仍由程序绘制。档案普通地板和灯具另有 archive-interior 条件替换。 |
| F3M 红档案 | 混合 | visual.js:makeArchiveWing/makeCrimsonLatch/load；architecture-kit.js:mountKit；mourning-figure.js | 沿用 office 基础几何；侧翼面板、总线、回风口、狗腿楼梯、框叶、门闩底座有 threshold 套件；闩柄/灯/铭牌仍独立。交互门和新增小室不能仅凭共用套件判定。与 F4 共享护士，独立动作/材质。 |
| R3 屋顶 | 持续可见或混合 | visual.js:makeWall/makeFloor/makeStation/makeSkyline；environment-assets.js:condenserStand | 屋面板与矮墙接入 floor-wall-profiles，冷凝器支架接入 service-equipment；入口床、冷凝器、灌溉头和苗箱有对应替身。远景建筑、街面、楼脚有条件替换，天空球/雨/月亮属效果。 |
| 锅炉夹层 · 最后的管道 | 程序建模及既有双手 | duct-gallery.js:makeGallery；duct-spider.js:makeAranea；duct-scene.js:keeper；../duct-art.js:drawDuct | 八组设备与风井独立建模。管中影有八条关节腿、阀门眼和联动口器。第一人称复用检修工双手及腕表，经典版绘制俯视像素场景。 |
| 跨层乘梯 | 已接入与条件替身 | lift-cab.js:LiftCab；lift-workshop.js:dressCab/dressLanding；visual.js:makeArrivalLift/makeDoor | passenger-lift-workshop 提供厢体、门叶、按钮帽和层门框叶，可替换原始盒形组；区别于出口折叠闸 service-lift.glb。屋顶头房使用独立 RoofHouse 模块；灯光、楼层显示、运动/按钮材质和井道条不等于轿厢几何；失败保留可操作替身。 |
| 跨层通行门/小室 | 已接入与条件替身 | visual.js:makeSceneDoors/makeDoorRooms；sourced-doors.js:mountWood/mountShutters | 双面木门 registry-double-face 配合三张木纹贴图替代初始 JS 门叶，卷帘布用 CC0 GLB；门叶由现有铰点控制。SceneDoor-${id} 的框洞与 FurnishedDoorRoom 的搁架是不同装配路径，结合 facility-portal-casings、office-postal-bureau 等逐一核对；未替换或失败时仍走程序组。 |
| 跨层角色与交互 | 条件替身 | creature.js:createCreature/updateCreature；janitor-hands.js；mourning-figure.js | Late Worker 加载前的程序身体/头可见，成功后替换；护士使用独立加载路径，不应误记为普通工人或历史红裙替身。手、手表和屋顶扳手有 GLB；骨骼、姿态、LOD 选择仍需代码。 |
| 玩法与光效 | 例外候选 | visual.js:lightSource/makeClue/makeParticles；station-traces.js；air-effects.js；blood-moon.js；set-dressing.js | HUD/动态文字、光池、地面污迹、尘/汽/雨、天空、接触阴影与相位指示是可见效果，不作为实体模型完成量；牌架、机器本体、触摸得到的实物不能据此豁免。 |
| 非画面代理 | 技术例外 | office-phase-programs.js；visual.js:warmMourningGeometry；art/blender/build_full_map_layout.py；simulation.js | 离屏着色器/网格预热、碰撞/遮挡边界、交互锚点、LOD 包围球、full-map-layout.blend 中简模和箭头均不作为成品模型。显示中的降级替身不能算不可见代理。 |
| Classic 2D | 非 3D 实体 | dist/backrooms-art.js；dist/sector-art.js；dist/backrooms-props.png | Canvas 版使用绘制与精灵资源（含建模件正交图），不是从 3D 游戏实时加载整套 GLB；保留既有 2D 架构。 |

该索引的所有视觉状态均为**待验**。可编辑文件存在不等于可从零离线重建；源码与授权证据、设置和显示效果分别核对。
