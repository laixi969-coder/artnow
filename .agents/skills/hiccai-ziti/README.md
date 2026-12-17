# hiccai-ziti · V0.8

收录 **40 个案例、35 类字形风格**。C018–C041 可直接使用原图字层。严格同字体的新文案用已登记的原字或同款源字体排版。经允许补字时，候选须达到 95% 字形验收线。配图使用合格字层和写实场景。

C018–C038 的展示海报使用整句新文案。图鉴标注海报中的新文案，案例索引保留原始文案和对应字形来源。

[字形对照与验收](references/lettering-fidelity.md) · [完整案例索引](references/cases.md)

---

## 一图看懂全部风格（总览图鉴）

![hiccai-ziti V0.8 字体风格总览图鉴](docs/gallery-overview.jpg)

[打开本地字体图鉴](docs/style-picker.html)。40 个案例一次展开，可搜索、切换原字样和海报，选中后复制调用指令。

---

## 快速上手：怎么指定其中一种风格？

### 1. Coding Agent（Antigravity / Claude Code / Codex / Cursor）

```bash
git clone https://github.com/laixi969-coder/hiccai-ziti.git ~/.claude/skills/hiccai-ziti
```

直接用自然语言指定编号、风格名或场景：
- **按案例编号**：`用 hiccai-ziti 的 C025 风格，帮我写「山与海 风与梦 我与你」，仅输出完整提示词`
- **按风格编号**：`用 hiccai-ziti 的 S016-A，把「一盏清茶」做成禅意茶道透明艺术字`
- **按大白话场景**：`用 hiccai-ziti 给我的户外露营片写「奔赴山海」，粗颗粒油画棒山野大字`
- **从全部风格选**：`用 hiccai-ziti 帮我写「山海皆可平」，让我先选字样`

### 2. 即梦 / 豆包 / 扣子等平台
- **即梦、豆包等平台**。为新文字提供 [portable-prompt.md](portable-prompt.md)、所选案例正文、原图成字要点与真实字层参考。只支持文生图的入口可用来试稿，95% 验收需与原图核对。
- **支持上传 Skill 包的平台**：将本仓库打包为 ZIP（排除 `.git`，小于 20 MB）直接上传，从根目录 [SKILL.md](SKILL.md) 入口触发。

---

## 按场景挑选风格画廊

### 1. 现代几何创意黑体与品牌字标系（V0.7 新增）

| 案例 | 风格编号与名称 | 样图预览 | 笔触与适用场景 | 字体正文 |
|---|---|---|---|---|
| `C025` | `S012-A` 现代等线浪纹创意黑体 | <img src="assets/C025.jpg" width="120" /> | 干净等线黑体 + S形海浪飘带长弧延伸（海边度假/城市浪漫海报） | [读取](cases/C025/original-prompt.md) |
| `C026` | `S012-B` 极简扁宽等粗圆弧字标 | <img src="assets/C026.jpg" width="120" /> | 极度扁宽比例 + 全等粗圆弧重构、平切收口（2—4字地名/文旅/品牌标） | [读取](cases/C026/original-prompt.md) |
| `C009` | `S006` 实验性汉字艺术字标 | <img src="assets/C009.jpg" width="120" /> | 纵横字形互补、极简重构、交织成整体图形（2—3字短标） | [读取](cases/C009/original-prompt.md) |

### 2. 小红书封面手写、稚拙手绘与炭笔笔记系

| 案例 | 风格编号与名称 | 样图预览 | 笔触与适用场景 | 字体正文 |
|---|---|---|---|---|
| `C027` | `S013-A` 稚拙松弛圆头手绘体 | <img src="assets/C027.jpg" width="120" /> | 1.0mm圆头中性笔感、矮圆松弛重心微晃（日式轻甜/咖啡甜品/日常手绘） | [读取](cases/C027/original-prompt.md) |
| `C028` | `S013-B` 炭笔颗粒手写笔记体 | <img src="assets/C028.jpg" width="120" /> | 素描粗铅笔纸面干擦颗粒、高瘦利落长斜撇（小红书知识干货/手写笔记） | [读取](cases/C028/original-prompt.md) |
| `C018` | `S009-A` 小红书粗软头马克笔手账体 | <img src="assets/C018.jpg" width="120" /> | 粗软头圆胖钝头、实心饱满、缩略图极清晰（干货/种草/手账） | [读取](cases/C018/original-prompt.md) |
| `C019` | `S009-B` 小红书盐系钢笔摘抄体 | <img src="assets/C019.jpg" width="120" /> | 0.7mm 硬笔行楷、轻顿切角、空气感留白（读书/盐系/情感） | [读取](cases/C019/original-prompt.md) |
| `C020` | `S009-C` 小红书情绪涂鸦高亮体 | <img src="assets/C020.jpg" width="120" /> | 粗斜头荧光马克笔、强大小跳跃与倾角（情绪钩子/反差观点） | [读取](cases/C020/original-prompt.md) |

### 3. 风格化电影片名、户外山野与综艺标题系

| 案例 | 风格编号与名称 | 样图预览 | 笔触与适用场景 | 字体正文 |
|---|---|---|---|---|
| `C029` | `S014-A` 轻盈圆锋拖尾手写片名体 | <img src="assets/C029.jpg" width="120" /> | 柔韧细圆笔轻顿、超长水滴拖尾与留白断点（文艺纪录片/节气片名） | [读取](cases/C029/original-prompt.md) |
| `C030` | `S014-B` 干擦清风飞白行书体 | <img src="assets/C030.jpg" width="120" /> | 干擦粉笔枯毫毛边、大弧跨行穿插与悬针细锋（青春浪漫清风片名） | [读取](cases/C030/original-prompt.md) |
| `C031` | `S014-C` 松弛干刷田园综艺片名体 | <img src="assets/C031.jpg" width="120" /> | 中粗扁平颗粒干刷、宽松舒展与超长斜托底弧线（田园综艺/旅拍大片） | [读取](cases/C031/original-prompt.md) |
| `C038` | `S014-D` 竖排清风干擦行书体 | <img src="assets/C038.jpg" width="120" /> | 上竖下横三层复合构图、细腻枯毫干擦颗粒、左下长撇与右下平捺双向延展 | [读取](cases/C038/original-prompt.md) |
| `C032` | `S015-A` 粗颗粒干刷山野大字体 | <img src="assets/C032.jpg" width="120" /> | 粗颗粒油画棒毛糙肌理、两行紧咬方阵与弧尾托底（户外山野/露营Vlog） | [读取](cases/C032/original-prompt.md) |
| `C033` | `S015-B` 锐利悬针野性行草片名体 | <img src="assets/C033.jpg" width="120" /> | 极端粗细反差、超长破界悬针竖下探与长斜捺（艺术电影节/野性生命力） | [读取](cases/C033/original-prompt.md) |
| `C034` | `S015-C` 粗狂叛逆手刷电影片名体 | <img src="assets/C034.jpg" width="120" /> | 宽扁粗糙毛刷、首字夸张左扫破界、大小剧烈起伏（暗黑末世/摇滚片名） | [读取](cases/C034/original-prompt.md) |
| `C035` | `S015-D` 奇幻流畅厚刷片名体 | <img src="assets/C035.jpg" width="120" /> | 饱满微干毛刷、婉转弧线与首尾长锋破界飞扬（奇幻冒险/动画大片） | [读取](cases/C035/original-prompt.md) |
| `C039` | `S017-A` 断笔湿墨抒情片名体 | <img src="assets/C039.jpg" width="120" /> | 断笔跳点与湿墨长右尾 | [读取](cases/C039/original-prompt.md) |
| `C040` | `S017-B` 错高细线长尾片名体 | <img src="assets/C040.jpg" width="120" /> | 三字错高与轻细波尾 | [读取](cases/C040/original-prompt.md) |
| `C041` | `S017-C` 长钩横展厚刷片名体 | <img src="assets/C041.jpg" width="120" /> | 高首字长钩、中密、末笔远伸 | [读取](cases/C041/original-prompt.md) |

### 4. 东方禅意、焦墨阔刷与苍劲书法大字系

| 案例 | 风格编号与名称 | 样图预览 | 笔触与适用场景 | 字体正文 |
|---|---|---|---|---|
| `C036` | `S016-A` 润枯相间禅意茶道行书 | <img src="assets/C036.jpg" width="120" /> | 兼毫中锋润枯相间、克制飞白与稳健平捺托底（东方茶道/禅意雅集品牌） | [读取](cases/C036/original-prompt.md) |
| `C037` | `S016-B` 焦墨阔刷狂草大字书法 | <img src="assets/C037.jpg" width="120" /> | 极浓焦墨阔扁大刷、斧劈厚墨与粗犷鬃毛枯笔拉丝（节气大片/国潮主视觉） | [读取](cases/C037/original-prompt.md) |
| `C021` | `S010-A` 苍劲金石枯笔行楷 | <img src="assets/C021.jpg" width="120" /> | 魏碑金石方笔切入、刀削折角、古松苍茫枯墨飞白（武侠/历史/茶酒） | [读取](cases/C021/original-prompt.md) |
| `C022` | `S010-B` 沉雄豪放榜书大字 | <img src="assets/C022.jpg" width="120" /> | 大斗笔中锋饱墨重笔、厚墨如山、粗犷裂锋（电影片名/节气/压场大字） | [读取](cases/C022/original-prompt.md) |
| `C006` | `S004` 苍劲宽笔行草体 | <img src="assets/C006.jpg" width="120" /> | 扁平刷痕、力量与轻盈兼具、横向舒展（杂志封面/古意诗句） | [读取](cases/C006/original-prompt.md) |
| `C010` | `S007` 狂放破锋大字书法 | <img src="assets/C010.jpg" width="120" /> | 极端粗细反差、干笔破锋、纵向张力（当代东方艺术展/先锋大字） | [读取](cases/C010/original-prompt.md) |

### 5. 强风格化飘逸、独立电影行草与纤细治愈系

| 案例 | 风格编号与名称 | 样图预览 | 笔触与适用场景 | 字体正文 |
|---|---|---|---|---|
| `C023` | `S011-A` 瘦金冷锋仙侠飘逸体 | <img src="assets/C023.jpg" width="120" /> | 瘦硬细锋、竹节鹤膝锐利顿挫、长剑竖锋（仙侠/悬疑/清冷东方） | [读取](cases/C023/original-prompt.md) |
| `C024` | `S011-B` 流云游丝大草飘逸体 | <img src="assets/C024.jpg" width="120" /> | 长锋柔毫大弧回环、绸带式跨字游丝牵连（古风音乐/写意大字） | [读取](cases/C024/original-prompt.md) |
| `C008` | `S005` 签名式自由连笔体 | <img src="assets/C008.jpg" width="120" /> | 纤细柔软长线、连续运笔、跨字自然衔接（轻盈短句/设计师签名标） | [读取](cases/C008/original-prompt.md) |
| `C001` | `S001-A` 飘逸飞白行草体 | <img src="assets/C001.jpg" width="120" /> | 高挑中细主线、局部宽起笔、长锋拉丝（另含 [C011](cases/C011/original-prompt.md)、[C016](cases/C016/original-prompt.md)、[C017](cases/C017/original-prompt.md)） | [读取](cases/C001/original-prompt.md) |
| `C004` | `S001-B` 清冷细锋行草体 | <img src="assets/C004.jpg" width="120" /> | 细锋、局部突然加宽、锐利飞白与疏朗孤独感 | [读取](cases/C004/original-prompt.md) |
| `C014` | `S001-C` 浪漫干刷行草体 | <img src="assets/C014.jpg" width="120" /> | 宽扁笔触与连续细牵丝交替、三行错落（另含 [C005](cases/C005/original-prompt.md)） | [读取](cases/C014/original-prompt.md) |
| `C002` | `S002` 纤细自由手写体 | <img src="assets/C002.jpg" width="120" /> | 高瘦秀丽笔细线、轻微干擦、青春告别情绪长句 | [读取](cases/C002/original-prompt.md) |
| `C003` | `S003-A` 稚拙手绘软笔体 | <img src="assets/C003.jpg" width="120" /> | 圆润略笨拙起笔、柔软走势、手绘不完美 | [读取](cases/C003/original-prompt.md) |
| `C007` | `S003-B` 清秀日记软笔体 | <img src="assets/C007.jpg" width="120" /> | 中细柔软笔性、清秀松弛、书信诗歌杂志感 | [读取](cases/C007/original-prompt.md) |
| `C013` | `S008` 先锋弹性艺术行草 | <img src="assets/C013.jpg" width="120" /> | 宽厚起笔骤然收细、强跨字穿插与夸张拖尾（另含 [C015](cases/C015/original-prompt.md)） | [读取](cases/C013/original-prompt.md) |

---

## 目录结构与维护脚本

- [SKILL.md](SKILL.md)：Skill 入口与执行原则。
- [references/selector.md](references/selector.md)：本地字体图鉴与场景路由。
- [references/cases.md](references/cases.md)、[references/styles.md](references/styles.md)：人工完整索引；[manifest.json](manifest.json)、[references/styles.json](references/styles.json)：机器索引。
- [references/transfer.md](references/transfer.md)、[references/execution.md](references/execution.md)、[references/review-use.md](references/review-use.md)：迁移规则、跨平台透明交付与 V0.3 成品审美评审说明。
- `cases/` 存放字体正文、成字要点和来源审计，`assets/lettering/` 存放原字形透明层，`assets/` 顶层图片为图鉴中的展示海报。
- [scripts/validate_package.py](scripts/validate_package.py)：Python 3 标准库静态校验（运行 `python3 scripts/validate_package.py`，可追加 `--zip 压缩包路径`）。
- [scripts/build_style_picker.py](scripts/build_style_picker.py) 根据索引重建本地选字页。更新案例后运行 `python3 scripts/build_style_picker.py`。
- [scripts/build_gallery.py](scripts/build_gallery.py)：更新或补齐参考图后，运行 `uv run --with pillow python3 scripts/build_gallery.py` 即可自动重新拼出总览图鉴。
- [tests/v08-acceptance.md](tests/v08-acceptance.md)、[tests/validation.json](tests/validation.json)：静态验收范围与实际校验结果。
