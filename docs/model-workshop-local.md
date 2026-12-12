# LAST LIGHT · 本地模型工坊（RC52，未发布）

[同机位轿厢前后对照](evidence/model-workshop/lift-before-after.svg) · [护士游戏场景](evidence/model-workshop/office-nurse-game-scene.jpg) · [分拣柜游戏场景](evidence/model-workshop/office-bureau-game-scene.jpg) · [屋顶候选包入口](evidence/model-workshop/roof-package-entry.jpg) · [双面门游戏场景](evidence/model-workshop/office-wood-door-game-scene.jpg)。办公室镜头为实际游戏渲染器的固定机位，不推进物理；屋顶入口来自解压后的游戏菜单。轿厢对比是同材质灯光设置、同一开门幅度的独立部件机位，不是通关实录。

## 交付范围

候选包实际使用 **65 个 GLB**。对照公开 RC51，**20 个新建或修改，45 个保留原网格**。全部 65 个在[模型索引](model-pass-inventory.md)有静态接线与本地可编辑几何来源（`.blend` 或留存 glTF）；授权导入件不冒充作者原始工程。六个早期 CC0 道具另存为[可编辑导入合集](../art/blender/retained-cc0-essentials.blend)，重新打开验证了全部六个集合及 24 张内嵌图片。保留件逐文件做了 GLB 装载与外观检查：[1–15](evidence/model-workshop/retained-1.jpg)、[16–30](evidence/model-workshop/retained-2.jpg)、[31–45](evidence/model-workshop/retained-3.jpg)；多件套展示代表装配，不声称逐子网格全角度验收。[运行资产差异](evidence/model-workshop/model-delta.json)。

- **建筑和通行。** 可编辑的[轿厢与屋顶井房](../art/blender/passenger-lift-workshop.blend)、[墙板与铺面剖面](../art/blender/floor-wall-profiles.blend)、[双面档案木门](../art/blender/registry-double-face.blend)。门窗是真开孔，双面压边、金属丝防护网、独立密封边；圆扶手折回到墙上支座。门扇、按钮、外层门及显示各用自己的驱动。普通地面和墙的模型替换原实例几何，不增加第二层碰撞或在昼夜缝隙填地。
- **场景。** [五层设施装配源](../art/blender/five-floor-facilities.blend)提供放泄阀组、邮务分拣柜、密封胶片柜、两类转运车、雨罩和两套穿墙门框。办公室 6 个可用柜位、红档案 4 个；红档案的开放走道不放柜。[专用设备工坊](model-pass-equipment.md)另含 PR-19 调压组、冷却回流、铆接门洞、吊装灯槽、交班板、转运吊牌支架和冷凝器减振座。设备图：[五层道具](evidence/model-workshop/five-floor-mesh-inspection.png)、[设备离线近景](evidence/model-workshop/service-equipment.jpg)。
- **人物与交互。** [护士及三种部门工人](model-pass-actors.md)保留原骨骼、关节约束和远近切换；怀表、表链、敷料袋、鞋扣、仪表、笔夹或对讲机实际绑定到相应角色。护士近/远分别为 220,249 / 37,834 三角面（RC51 为 351,602 / 84,282）。[手部、腕表、扳手、仪表与整柜](model-pass-hands.md)保留握持形变和独立可动件；换柜时只隐藏对应旧柜，不隐藏其他场景、文字或操作指示灯。
- **哪些仍是程序表现。** 普通管段和部分顶板、饰条、独立电源件、动态文字/表读数、粒子和光源及失败回退仍由引擎生成或驱动；不能据此说每个画面元素都逐件重雕。完整分类见索引。Classic 保留 2D 架构。

## 实测与边界

- 完整回归 **288/288**，无失败或跳过；**189** 个 JavaScript 模块语法通过。新增检查包含门两侧射线：穿过观察孔空隙、命中钢板及中央网丝；校验关卡卸载与延迟资产不串用。旧 RC51 ZIP SHA-256 复核未变。
- [本地包记录](evidence/model-workshop/package.json)：86,776,092 字节，260 个文件，比 RC51 减少 1,778,421 字节。包内 65 个 GLB 的集合与索引的活动集完全一致，开发检查页未打包。通过包内正常菜单选择五个练习关，均观察到 `playing` / `alive`、WebGL、模型就绪；锅炉、办公室、屋顶各 3 座已隐藏旧柜并显示 Blender 新柜。Classic 入口和返回路径有效，CLOCK IN 后音频运行，无存档警告；失焦时采样为暂停，并非从此认证全程。
- 固定机位检查过五层与三档画质、昼夜组；不是各状态逐帧视觉签收。初测快速换层观察到 WebGL 图源失效警告，已停止关卡释放时主动关闭加载器所有的 ImageBitmap（GPU 资源仍释放），并使用当前 Three.js 的 PCF 阴影枚举。候选包从锅炉→办公室→红档案→中转→屋顶→办公室重查，六次取样均 GL 错误码 0、无失效的场景位图；快速切换仍观察到部分 HTTP 200 资源请求被取消，不宣称所有网络请求完成。
- **同机位性能**：办公室入口、白天、Balanced，800×600 CSS / 1440×1080 缓冲，冻结物理。最终包同一预览页依次加载 RC51/RC52，主场景 693→628 次绘制，1,886,208→1,602,775 个三角面。8 帧预热后连续 24 次 `render + gl.finish()` 调用耗时中位 5.4→4.7 ms，第 95 百分位约 6.1→5.2 ms。是调用耗时而非游戏 FPS。更早分开运行的 90 帧 rAF 采样中，RC51 中位/P95 为 16.7/16.8 ms，本地候选为 66.7/200 ms；后续确认预览面板未在前台，一次 rAF 诊断超时。不能据此承诺实时帧率改善或通过手机性能认证。

已发布版本仍为 RC51。没有提交、推送或新线上发布；没有新完整通关、人工最终混音听审或手机实机认证。
