# 检修工位：模型装配接口

## 坐标与部件

Blender 源在 `art/blender/`。游戏中单位为米，工位局部 `+Y` 向上、`+Z` 面向操作者；地面中心是整机的原点。仪表与柜体是两个 GLB，不是把旧柜穿在新柜里面。

| 工位 | 柜体 / 仪表（`dist/3d/assets/env/`） | 仪表中心安装坐标 `(x,y,z)` | 独立动作件 |
|---|---|---|---|
| 锅炉 | `station-pressure-stand.glb` / `station-pressure-service.glb` | `(.225,1.185,.015)` | 生铁座固定，六根弯辐与波纹轮缘绕前轴转动；上方压力表指针从刻度零点顺时针偏转。 |
| 档案 | `station-timeclock-stand.glb` / `station-timeclock-service.glb` | `(.198,1.006,.102)` | 四层抽屉带弓形拉手和卡槽；台面的压印踏板绕横销转动，右侧纸卡沿导向面收入喉口，不脱离机座。 |
| 屋顶 | `station-flow-stand.glb` / `station-flow-service.glb` | `(.202,1.181,.022)` | 带套管接头的回水弯、偏心阀柄；内浮子在两端压盖之间移动，外示标沿玻璃前方的两根导轨移动。 |

三个柜体共用一个可编辑的 [Blender 装配源](../art/blender/workstation-service-cabinets.blend)。每个导出体含固定壳 `Stand_<type>` 与独立轴心 `Action_<type>`；仪表保留名为 `Mechanism` 的节点。`Action_*` 吃 `stationPose.action`，`Mechanism` 吃 `stationPose.meter`；不要把读数、整柜旋转和玩法判定绑在一起。

## 从关卡装配：隔离旧基座

`dist/3d/visual.js` 的 `makeStation()` 原本将基座、压板、管件等直接写入共用 `batches.neutral`。仅添加仪表不能替掉这些实例，隐藏整个 neutral 组则会让别的场景实体消失。`workstation-models.js` 只在记录具有 `standFallback` 时换入柜体，否则有意沿用旧基座并仅安装仪表。

普通工位已在 `makeStation()` 中用独立 `Batch(standFallback)` 隔离并记录旧柜及管件；动态灯、文字和效果留在原节点。模型齐备时只隐藏这一个旧柜和旧动作件，独立电源与红档案门闩不走此替换路径。三款柜体和仪表均列入本地候选包必需文件。

## 双手、腕表与检修扳手

- `art/blender/janitor-service-pair.blend` 对应 `dist/3d/assets/janitor/janitor-service-pair.glb`。`WatchHandAssembly`、`FreeHandAssembly` 的左右间距是工作台陈列偏移，运行时仅清位置，不清镜像。自由手的指绕带跟随 `Operate`、`Brace`、`ToolGrip`；`JanitorMinute` 只在腕表手上。不要通过复制整只带表手来生成另一只手。
- `art/blender/roof-strike-wrench-service.blend` 对应 `dist/3d/assets/env/roof-strike-wrench-service.glb`。扳手沿用 Will Evarts / Poly Haven 的 [CC0 源](https://polyhaven.com/a/pipe_wrench)，螺旋绑带为本地几何。闭手形态按工具实体表面校正，而不是压缩整个手模。握柄父节点的平移、XYZ 旋转、缩放与工具子节点的 `y=.123` 是一组装配尺寸；若改 `janitor-hands.js` 的握点，应同步 `build_service_bench_detail.py` 的 `seat_tool_grip` 和下面的模型测试。
- 碰撞、接触窗口和伤害不读取 GLB，也不由模型尺寸更改。`defend` 对没有左右抓握方向的普通跌落使用中性侧偏。

## 重建及核对

以下由仓库根目录执行；`r` 是其绝对路径。每次只跑一个 Blender 作业。原始 `janitor.blend`、`janitor.glb`、未带 `-service` 的三个仪表与扳手都保留，不用旧发行包覆盖。

```sh
r="$PWD"
blender --background --factory-startup --disable-autoexec --threads 2 --python-exit-code 1 --python "$r/art/blender/build_service_cabinets.py"
# 只改握姿或流量计时，可选择单件，不必重做其他成品。
blender --background --factory-startup --disable-autoexec --threads 2 --python-exit-code 1 --python "$r/art/blender/build_service_bench_detail.py" -- hands station-flow
blender --background --factory-startup --disable-autoexec --threads 2 --python-exit-code 1 --python "$r/scripts/blender/review_service_bench.py"
node --test tests/service-bench-models.test.mjs tests/3d-machinery-motion.test.mjs tests/3d-roof-combat.test.mjs
```

[三工位离线装配照](evidence/model-workshop/service-cabinets-blender.jpg)与[双手、腕表、握柄装配照](evidence/model-workshop/service-grip-blender.jpg)直接读取交付 GLB。工作台图不绘制游戏的动态文字和灯珠。组件测试读取实际网格，检查脚底是否落台、动作扫过的范围、纸卡和浮子的行程、皮肤顶点相对绑带的位置及裸金属柄两侧的射线采样、独立形变和卸载/失败回退。它们不是实机关卡画面；汇合后仍需在游戏内核对灯、文字、握姿及加载切换。
