---
name: ArtNow 展览工作台
description: 用作品图录起稿，在单侧编辑栏中排版与交付。
colors:
  wb-stage: "#dadbd3"
  wb-panel: "#232620"
  wb-ink: "#fffdf3"
  wb-accent: "#c8d2ff"
  wb-on-accent: "#192653"
  action-blue: "#253eaa"
  export-blue: "#263ea6"
  action-ink: "#ffffff"
  sheet: "#f5f1e9"
  sheet-field: "#fcfaf5"
  sheet-rule: "#d7cfc4"
  sheet-ink: "#352c30"
  sheet-muted: "#6b5e61"
  carmine: "#8c3749"
  on-carmine: "#fff9ef"
typography:
  document-title:
    fontFamily: "'Songti SC', 'Noto Serif CJK SC', 'STSong', Georgia, serif"
    fontSize: "21px"
    fontWeight: 650
  section-heading:
    fontFamily: "'Songti SC', 'Noto Serif CJK SC', 'STSong', Georgia, serif"
    fontSize: "18px"
    fontWeight: 700
    lineHeight: 1.35
  control:
    fontFamily: "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', 'PingFang SC', 'Microsoft YaHei', sans-serif"
  dimensions:
    fontFamily: "Menlo, Consolas, monospace"
    fontSize: "10px"
rounded:
  artwork: "0px"
  field: "4px"
  button: "5px"
  dock: "7px"
spacing:
  shelf-gap: "7px"
  panel-inset: "15px"
components:
  draw:
    backgroundColor: "{colors.action-blue}"
    textColor: "{colors.action-ink}"
    rounded: "{rounded.button}"
  export:
    backgroundColor: "{colors.export-blue}"
    textColor: "{colors.action-ink}"
    rounded: "{rounded.button}"
  editor-field:
    backgroundColor: "{colors.sheet-field}"
    textColor: "{colors.sheet-ink}"
    rounded: "{rounded.field}"
  group-heading:
    backgroundColor: "{colors.sheet}"
    textColor: "{colors.sheet-ink}"
    typography: "{typography.section-heading}"
  style-sample:
    rounded: "{rounded.artwork}"
---

# ArtNow 展览工作台

## Overview

起始页左侧展出折页、装帧或套印作品，右侧目录提供自由起稿、封面设计和参考图转稿。进入工作台后，画布在左，编辑控件在右。

## Colors

起始页使用纸白底、群青选中态和藏蓝色作品题签。编辑台采用浅灰绿工作面与深墨色顶栏。桌面「再次抽卡」与 PNG 导出使用钴蓝，在手机深色工具栏上抽卡使用浅蓝。

## Typography

作品名和编辑分组标题使用宋体，表单与操作按钮沿用系统无衬线。起始页以大字号「新建作品」引导选择，作品题签有独立的中英文名称。画幅数字来自当前 SVG 的 viewBox。

## Layout

721px 及以上采用左画布、右控制栏，画布工具在作品上方。右栏可以切换「版式编排」「对象列表」「画面外观」，底部的「作品交付」集中保存与导出。手机使用可收合的编辑面板，主工具与保存、PNG 导出位于画面下方。

## Components

- 起始页的作品浏览器提供前后翻页。指针或键盘焦点进入目录时，大图与题签同步更新，激活入口后进入对应工作流程。
- 三个编辑标签支持方向键、Home 和 End。对象列表保持原有的叠放、锁定和显隐操作。
- 「风格样本」提供缩略图试排。专注画布收起编辑栏和工具，Esc 返回。
- 纸白表面、细分隔线和直角作品图用于区分界面与实际海报。编辑器的颜色和字标只作用于界面。
