# 设备工坊：建模、挂载与维护

修改设备外形时，编辑 [`build_service_equipment.py`](../art/blender/build_service_equipment.py)。[`service-equipment.blend`](../art/blender/service-equipment.blend) 按装配体分集合保留可编辑零件、字模和工坊陈列位置；脚本会重新生成它，手工改稿请先另存。游戏只读 [`service-equipment.glb`](../dist/3d/assets/env/service-equipment.glb)，不要把陈列架上的世界坐标带进关卡。

[打开导出 GLB 的六组离线近景](evidence/model-workshop/service-equipment.jpg)。上排为调压组、冷却回流、吊灯线槽；下排为门洞、交班板、屋顶隔振座。图片是 Blender 工作室灯光，不是游戏截图。

## 安装接口

建模脚本用米；设计坐标为 X 向右、Y 向上、Z 朝观察者，建模时映射到 Blender `(x, -z, y)`。导出根位于装配原点。保持以下节点名及安装基准不变：

| 游戏位置 | GLB 节点 | 安装约束 |
|---|---|---|
| B2 入口 PR-19 | `PR19Regulator` | 占用原面板与底座位置。两枚仪表指针、校验签、手轮都是固定设备零件，不绑定交互阀。实际光源仍用原锚点。 |
| B2 检修门洞 | `RivetedServicePortal` | 只做两侧柱、顶部铆梁、斜撑、套管和鞍座。不得加封门板、门槛或把几何伸入中央通道。 |
| B2 墙边冷却回流 | `TwinCoolingReturn` | 原地图 `(20,5)` 必须是墙才挂载。铜立管、阀盖、手轮和 A/B 标记不参与切相。 |
| F4 / 红档案共用办公层 | `ArchiveSuspension` | 单段线槽含两盏双管灯。原安装组下按本地 Z=`0`、`−4.8` 实例化；底边不低于 2.85 m。保留四个原实用光源，不烘入点光。 |
| F4 / 红档案墙面 | `ShiftHandoverBoard` | `(9,0)` 为墙时才装。层框、软木、卷边班表、图钉、笔槽及字样都是网格，不需要额外字体或纹理请求。 |
| B½ 转运走廊指示牌 | `TransferSignCase`、`TransferSignDrops` | 外框和吊索成套安装。既有可双面阅读的程序字面缩为牌芯；牌芯的指引、时间、朝向不由模型决定。吊索在牌顶部和所在顶板之间伸缩，不随牌宽改变高度。 |
| R3 冷凝器底部 | `CondenserSpringStand` | 仅在已有冷凝器本体成功装入后替换其两条支承。独立弹簧、压盖和滑座与原底座同基准；不替换冷凝器本体，也不注册新转子。 |

[`service-equipment.js`](../dist/3d/service-equipment.js) 缓存一份不挂入关卡的模板。模型按表面响应合批（每根节点最多 4 个材质批次），线槽、牌框和吊索使用实例。当前关卡取得自己的几何与材质，以便卸载关卡时释放，不使缓存失效。`Equipment light` 是保留名，需映射回关卡灯材质。缺少成套节点、网络失败或异步返回时已经换层，均不能隐藏现役替身。

## 哪些挂件仍由程序控制

- [`models.js`](../dist/3d/models.js) 保留原五套程序组作为加载中/失败时的可见替身。成功后隐藏的是对应组，不是整间房。关卡继续决定设施存在条件、灯源、相位与互动。
- [`backrooms-set.js`](../dist/3d/backrooms-set.js) 保留路线字面、接触阴影与纤维，牌芯不算纯 Blender 几何。转运门扇、风扇转子继续由既有运行时代码驱动。
- [`environment-assets.js`](../dist/3d/environment-assets.js) 仍持有冷凝器替身底轨、接触阴影及站位逻辑。屋顶原 HVAC 替身转子继续按既有速度更新；本套件不声称已给原静态冷凝器资产增加风扇动画。
- 普通楼层管网、工作站操作件、升降机、房间围护、UI 与粒子不是这个设备套件的组成部分。

## 重建与离线检查

在 `last-light` 根目录使用本机已安装的 Blender 4.5 LTS；依次执行，不要并发启动 Blender。

```sh
blender --background --factory-startup --disable-autoexec --threads 2 --python-exit-code 1 --python "$PWD/art/blender/build_service_equipment.py"
node --test tests/service-equipment.test.mjs tests/3d-facility-fittings.test.mjs
```

组件测试读取实际 GLB、使用游戏附带的 Three 加载器和真实地图站位，检查预算、替换失败、换层竞态、框洞射线、支座包围盒、文字牌的安装高度以及灯具/转子绑定。它不替代运行游戏后对两种相位、暗处文字可读性、移动端帧率与完整路线的验收。
