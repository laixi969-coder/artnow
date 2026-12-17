# ArtNow 接手指南

涉及产品需求或开发时，从 [PRD.md](PRD.md) 找到对应编号。先看[写回规则](PRD.md#flow)和[本次检查结果](PRD.md#evidence)，再按下表定位源码。用户指定的任务决定范围。[升级清单](PRD.md#next)是备选方向，不代表本次要全部实施。

## 在 ArtNow 中做海报

制作、改排或评审 ArtNow 海报时，先读仓库内的[视觉排版技能](.agents/skills/hiccai-layout/SKILL.md)，按其中的条件直接读取海报创意、视觉审美、中文字形和海报评审技能。沿用同一份简报和稿件，出稿前检查实际画面。若本机另装了同名技能，以仓库版本为准。只改程序、文档或执行 Git 操作时无需启用。

## 工程在哪里

- 当前 Git 仓库是 `artnow/`。新版工作台主要在 `workspace/`，独立实验室在 `studio/`。改工作台时先分清同名文件，例如风格卡使用 [workspace/styles/cards.js](workspace/styles/cards.js)，构图选项来自 [studio/styles/directions.js](studio/styles/directions.js)。
- 完整宿主在相邻的 `../artnow-workbench/whole/`，下表记作 `whole/`。启动器打开已安装的宿主，编辑仓库源文件后不会自动同步。宿主的基础编辑器、存储和服务端有独立代码，仅克隆本仓库无法启动整站。缺宿主时注明无法验证的集成路径。
- 以仓库源文件和 [安装脚本](workspace/install.py) 为准。安装脚本会改写目标目录及相邻的共享引擎和资源，依赖特定宿主版本。修改集成代码时先核对差异，在保留完整相邻目录结构的开发副本安装。避免只改已安装的副本而遗漏可复现的源码变更。
- [启动与配置](README.md) · [界面约定](workspace/DESIGN.md) · [历史问题与回归入口](workspace/REVIEW.md)。相邻目录的 `PRODUCT.md` 是早期观察清单，其中入口名称、可见性和风格数量可能已变化。

## 需求到实现与回归

文件以仓库根目录为起点，表内 `styles/` 简写为 `workspace/styles/`。检查脚本在**安装后的 whole/checks/** 运行，按任务选取相关项。

| 需求 | 先读这些文件 | 回归脚本 |
| --- | --- | --- |
| START、UI | `styles/opening.js`、`styles/drafts.js`、`styles/editing-desk.js`、`workspace/refined.js`、`whole/editor_api.py`、`whole/editor_vision.py` | `workflow.cjs`、`image-copy.cjs`、`editor-content.py` |
| COPY、PRIV | `styles/copy-request.js`、`styles/editor-copy.js`、`workspace/image_copy.py`、`workspace/quick_copy.py`、`whole/editor_content.py` | `image-copy.cjs`、`background-copy.cjs`、`operations.cjs` |
| RANK、PROOF、STYLE-04/05 | `styles/ranking.js`、`styles/proof-board.js`、`styles/proof-layers.js`、`styles/reference-style.js`、`styles/style-library.js` | `proof-rules.mjs`、`smart-proofs.cjs` |
| STYLE、DRAW | `styles/panel.js`、`styles/app.js`、`styles/render.js`、`styles/typography.js`、`workspace/style-compose.mjs`、`studio/styles/draw-layouts.js`、`studio/engine/` | `visual-styles.cjs`、`workflow.cjs`、下方参数检查 |
| DRAW、EDIT | `styles/keep-layers.js`、`styles/layer-actions.js`、`styles/people.js`、`workspace/people.swift`、`styles/font-samples.js`、`workspace/title_fonts.py` | `layers.cjs`、`people.cjs`、`font-samples.cjs` |
| GEN、PRIV | `styles/style-prompt.js`、`styles/style-image.js`、`workspace/operations/images.py`、`workspace/operations/atlas.py` | `style-image.cjs`、`atlas-cloud.py` |
| SAVE、OUT、ACC | `studio/storage-upgrade.js`、`whole/storage.py`、`whole/editor_storage.py`、`whole/server.py`、`whole/site/assets/` | `storage-upgrade.cjs`、`workflow.cjs`、`accounts.py`、`editor-content.py`。Live 另见 `whole/checks/video-live.md` |
| OPS | `workspace/admin/console.js`、`workspace/operations/` 下的 `__init__.py`、`models.py`、`catalog.py`、`agent.py`、`report.py` | `operations.cjs`、`model-sync.cjs`、`atlas-cloud.py` |

## 怎么验证

从仓库根目录开始。已集成且与待测源码一致时直接进入宿主。安装命令只用于需要同步的开发副本。Python 3.11+、近期 Node.js、Chrome、Playwright 用于集成测试。macOS Vision 依赖 Swift，视频还依赖 FFmpeg，本机 Qwen 依赖 llama.cpp 和权重。

```sh
# 需要更新宿主时，在开发副本的 artnow/ 目录执行下一行
# python3 -B workspace/install.py ../artnow-workbench/whole
cd ../artnow-workbench/whole
# 如果 Playwright 安装在全局，可将两个变量指向本机实际模块目录
# export PLAYWRIGHT_MODULE="$(npm root -g)/playwright"
# export PLAYWRIGHT_PATH="$PLAYWRIGHT_MODULE"
node checks/proof-rules.mjs
ARTNOW_ALL_STYLES=1 node checks/smart-proofs.cjs
node checks/workflow.cjs
node checks/layers.cjs
python3 -B checks/accounts.py
```

浏览器和服务端回归使用临时数据。若手动启动另一个服务，使用空数据目录与独立端口，例如 `python3 -B server.py --port 0 --data-dir "$(mktemp -d)"`。不要把个人工程、凭据、验证码、未脱敏的请求或生产数据库写进测试材料。模型协议优先使用已有回环模拟，真实外发和付费测试需有对应授权。记录初次失败与复跑结果，区分测试波动、实际缺陷及环境缺失。

<details>
<summary>复验风格参数与提示词（在 whole/ 执行，不调用生图服务）</summary>

```sh
node --input-type=module <<'JS'
import assert from 'node:assert/strict';
import {cards, layoutCard, defaultBrief} from './site/styles/cards.js';
import {compositionOptions} from './site/styles/directions.js';
import {drawCycleLength} from './site/styles/draw-layouts.js';
import {stylePrompt} from './site/styles/style-prompt.js';
let n = 0;
for (const id of Object.keys(cards)) for (const [composition] of compositionOptions)
  for (let draw = 0; draw < drawCycleLength; draw++) {
    const card = layoutCard(id, draw, defaultBrief.fields, composition);
    for (const key of Object.keys(defaultBrief.fields)) {
      const {x,y,w,h} = card[key];
      assert([x,y,w,h].every(Number.isFinite) && w > 0 && h > 0, [id,composition,draw,key].join('/'));
    }
    const prompt = stylePrompt(id,{...defaultBrief,layoutStyle:id,composition,draw});
    assert(prompt.includes('无字底图') && !/undefined|NaN|TIDAL|潮间档案/.test(prompt));
    n++;
  }
assert.equal(n, 960);
console.log(n);
JS
```

这段检查仅验证样例字段的坐标、尺寸及提示词中的关键内容。文字适配、遮挡、对比度和导出仍需实际渲染。风格数量或构图周期有意变更时，同步更新 PRD 和预期组合数。

</details>

## 可以直接交给 Agent 的任务示例

> 请按 PRD 的 NEXT-02 排查字体试排间歇失败，保护 EDIT-01、EDIT-03 和 OUT-02。先在隔离环境复现，比较失败时的画布、图层名称和分组，确认是测试定位还是产品行为导致。做最小修复，保留换字体、重开和导出的断言。提交说明列出复现条件、改动文件、复跑次数、未覆盖项及回退方法。不要顺带修改抽卡策略。

交接其他任务时替换编号和范围即可。若用户可见行为改变，更新 [PRD 的变更记录](PRD.md#evidence) 及相关验收条件。只修复与原需求的偏差时保留原编号和期望，追加验证证据。
