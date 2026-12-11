import { compositionOptions } from './styles/directions.js';
import { cards } from './styles/cards.js';
import { html, artwork, PALETTE, number } from './artwork.js';
import {
  fieldKeys,
  fieldNames,
  formats,
  familyOptions,
  modes,
  section,
  input,
  button,
  icon,
  typeName,
  typeIcon,
} from './ui.js';
const numberField = (label, key, value, min, max, step = 1) =>
  input(label, key, Math.round(number(value) * 100) / 100, { type: 'number', min, max, step });
const row = (...x) => '<div class="field-pair">' + x.join('') + '</div>';
function swatches(key, color) {
  return (
    '<div class="swatches">' +
    PALETTE.map(
      (c) =>
        '<button type="button" class="swatch ' +
        (c.toLowerCase() === color?.toLowerCase() ? 'on' : '') +
        '" style="--color:' +
        c +
        '" data-action="swatch" data-for="' +
        key +
        '" data-value="' +
        c +
        '" aria-label="' +
        html(key === 'paper' ? '画布底色 ' : '图层颜色 ') +
        c +
        '"></button>'
    ).join('') +
    '</div>'
  );
}
function fieldsForm(fields, keys) {
  return keys
    .map((k) =>
      input(fieldNames[k], 'field.' + k, fields?.[k] || '', {
        multiline: ['note', 'works'].includes(k),
        placeholder: '填写' + fieldNames[k],
      })
    )
    .join('');
}
function extraFields(fields) {
  return (fields?.extra || [])
    .map((f, i) =>
      input('附加文案 ' + (i + 1), 'extra.' + i, typeof f === 'string' ? f : f.text, {
        multiline: true,
      })
    )
    .join('');
}
export function layoutPanel(d, s) {
  const g = d.grid;
  const known = formats.some(([k]) => k === d.width + 'x' + d.height);
  let out = section(
    '文案',
    fieldsForm(d.fields, ['title', 'zh']) +
      '<details ' +
      (s.expanded ? 'open' : '') +
      ' data-details="fields"><summary class="detail-summary">署名、日期与更多文案</summary>' +
      fieldsForm(d.fields, fieldKeys.slice(2)) +
      extraFields(d.fields) +
      button('add-field', '添加文案', 'plus') +
      '</details>',
    button('paste', '粘贴全文', '', 'inline-link')
  );
  out += section('风格与配色',
    input('排版风格', 'visualStyle', d.visualStyle || '', {
      options: [['', '自由排版'], ...Object.entries(cards).map(([id, card]) => [id, card.name])]
    }) + (d.visualStyle ? input('图像来源','styleSource',
      d.styleSource==='demo' || !d.background?.src ? 'demo' : 'upload',{
      options:[['demo','风格示范图'],...(d.background?.src ? [['upload','我的底图']] : []),['import','导入我的底图…']]
    }) + input('构图方式','composition',d.composition || 'native',{options:compositionOptions}) : '') +
    (d.visualStyle && (d.visualStyle==='editorial' || d.composition==='detail') ? input('特写取景','editorialFocus',d.editorialFocus || 'center',{
      options:[['center','中央'],['left','偏左'],['right','偏右'],['top','偏上'],['bottom','偏下']]
    }) : '') + input('图像效果','imageEffect',d.imageEffect || 'none',{
      options:[['none','原图'],['diffusion','颗粒弥散']]
    }) + (d.imageEffect==='diffusion' ? input('主体保护','effectFocus',d.effectFocus || 'auto',{
      options:[['auto','自动保留轮廓'],['left','偏左主体'],['center','中央主体'],['right','偏右主体']]
    }) : '') + (d.visualStyle ? ['ink', 'accent'].map(key =>
      '<div class="sub-row"><label for="palette-' + key + '">' + (key === 'ink' ? '文字色' : '强调色') +
      '</label><input type="color" id="palette-' + key + '" data-key="' + key + '" value="' +
      html(d[key]) + '"></div>').join('') : ''),
    button('style-gallery','看图选风格','','inline-link')
  );
  out += section(
    '排版设置',
    input('字体搭配', 'fontPair', d.fontPair, {
      options: familyOptions.concat((d.fonts || []).map((x) => [x.name, x.name])),
    }) +
      input('信息间距', 'spacing', d.spacing || 0, {
        options: [
          [0, '随构图匹配'],
          [8, '紧凑 · 8 px'],
          [16, '常规 · 16 px'],
          [32, '宽松 · 32 px'],
          [48, '疏朗 · 48 px'],
        ].concat(
          d.spacing && ![8, 16, 32, 48].includes(d.spacing) ? [[d.spacing, d.spacing + ' px']] : []
        ),
      }) +
      '<div class="quick-actions">' +
      button('custom-spacing', '自定间距', '', 'inline-link') +
      button('sample-spacing', '吸取行高', '', 'inline-link') +
      '</div>' +
      '<div class="sub-row"><span>固定网格</span><label class="switch"><input type="checkbox" data-key="grid.locked" aria-label="固定网格" ' +
      (g.locked ? 'checked' : '') +
      '>' +
      (g.locked ? '已锁定' : '自动') +
      '</label></div>' +
      (g.locked
        ? '<div class="field-triple">' +
          numberField('栏数', 'grid.columns', g.columns, 1, 16) +
          numberField(
            '边距',
            'grid.margin',
            g.margin,
            0,
            Math.floor(Math.min(d.width, d.height) / 2) - 1
          ) +
          numberField('栏沟', 'grid.gutter', g.gutter, 0, d.width) +
          '</div>'
        : '') +
      '<div class="sub-row"><span>避让区 · ' +
      d.zones.length +
      '</span><div>' +
      button('zone', '绘制', '', 'inline-link') +
      (d.zones.length ? button('clear-zones', '清除', '', 'inline-link') : '') +
      '</div></div>' +
      button('audit', '网格审核', 'grid', 'small-button')
  );
  out += section(
    '画布',
    input('尺寸', 'size', known ? d.width + 'x' + d.height : 'custom', {
      options: [...formats, ['custom', '自定义尺寸…'], ['fit-stage', '按工作区比例']].concat(
        d.reference ? [['ref-size', '恢复参考图比例']] : []
      ),
    }) +
      '<div class="sub-row"><span>底色</span><input type="color" data-key="paper" aria-label="自定义底色" value="' +
      html(d.paper) +
      '"></div>' +
      swatches('paper', d.paper) +
      '<div class="quick-actions" style="margin-top:12px">' +
      button('background', '图片底板', 'image') +
      button('video', d.video ? '更换视频' : '视频底板', 'play') +
      '</div>' +
      (d.background || d.video
        ? '<div class="sub-row">' +
          (d.video ? button('preview-video', '播放底板', '', 'inline-link') : '') +
          (d.background && !d.reference
            ? button('use-bg-reference', '从底图摘抄', '', 'inline-link')
            : '') +
          button('clear-bg', '移除底板', '', 'inline-link') +
          '</div>'
        : '')
  );
  if (d.reference) {
    const count = d.elements.filter((e) => e.type === 'text' && e.needsReview).length;
    const media = d.reference.meta?.mediaCount || 0;
    out += section(
      '参考稿',
      '<div class="quick-actions">' +
        button('compare', s.compare ? '关闭对照' : '原稿对照', 'eye') +
        button('replace-reference', '更换参考', 'image') +
        '</div>' +
        '<p class="inline-note">' +
        (media ? media + ' 个图片或色块图层。' : '') +
        (count ? count + ' 行文字待校对。' : '') +
        '</p>' +
        (count ? button('review-ocr', '校对识别文字', 'text') : '')
    );
  }
  if (d.meta?.accepted === false) out += section('本次排版', '<p>' + html(d.meta.reason) + '</p>');
  return out;
}
export function propsPanel(d, s) {
  const els = d.elements.filter((e) => s.selection.includes(e.id)),
    e = els[0];
  if (!e)
    return (
      '<p class="empty-selection">点选画布或图层中的对象，调整文字、颜色和位置。</p>' +
      section(
        '画板',
        row(
          numberField('宽度', 'doc.width', d.width, 64, 8192),
          numberField('高度', 'doc.height', d.height, 64, 8192)
        ) + button('font', '导入本地字体', 'type')
      )
    );
  const n = els.length,
    editable = els.filter((e) => !e.locked).length;
  let body =
    '<div class="sub-row"><span>' +
    html(n === 1 ? typeName(e).slice(0, 30) : '已选 ' + n + ' 个图层') +
    '</span><span class="tag">' +
    (n === 1 ? html(e.type.toUpperCase()) : 'MULTI') +
    '</span></div>' +
    '<div class="quick-actions">' +
    button('lock-selection', editable ? '锁定' : '解锁', editable ? 'lock' : 'unlock') +
    button('visible-selection', els.every((x) => x.hidden) ? '显示' : '隐藏', 'eye') +
    '</div>';
  let out = section('选中对象', body);
  if (n === 1) {
    out += section(
      '图层名称',
      input('名称', 'item.label', e.label || '', { placeholder: typeName(e).slice(0, 35) })
    );
    if (e.type === 'text' || e.type === 'pathText') {
      const ff = [
        e.fontFamily,
        'Helvetica Neue',
        'Arial Black',
        'Arial Narrow',
        'Baskerville',
        'Georgia',
        'Menlo',
        'PingFang SC',
        'Songti SC',
        ...(d.fonts || []).map((v) => v.name),
      ].filter((v, i, a) => v && a.indexOf(v) === i);
      out += section(
        '文字',
        input('内容', 'item.text', e.text, { multiline: true }) +
          input('字体', 'item.fontFamily', e.fontFamily || 'Helvetica Neue', {
            options: ff.map((f) => [f, f]),
          }) +
          row(
            numberField('字号 px', 'item.fontSize', e.fontSize, 1, 4000),
            input('字重', 'item.fontWeight', e.fontWeight || 400, {
              options: [100, 200, 300, 400, 500, 600, 700, 800, 900].map((x) => [x, x]),
            })
          ) +
          row(
            numberField('字距 %', 'item.tracking', e.tracking || 0, -50, 200, 0.1),
            numberField('行高倍率', 'item.lineHeight', e.lineHeight || 1.12, 0.2, 5, 0.01)
          ) +
          (e.type === 'text'
            ? input('书写方向', 'item.writingMode', e.writingMode || 'horizontal', {
                options: [
                  ['horizontal', '横排'],
                  ['vertical', '竖排'],
                ],
              })
            : '') +
          input('对齐', 'item.align', e.align || 'left', {
            options: [
              ['left', '左对齐'],
              ['center', '居中'],
              ['right', '右对齐'],
            ],
          }) +
          input('字色', 'item.color', e.color || d.ink, { type: 'color' }) +
          swatches('item.color', e.color) +
          '<div class="quick-actions">' +
          button('picker-ink', '取样', '', 'inline-link') +
          button('auto-ink', '自动黑白', '', 'inline-link') +
          '</div>' +
          '<details><summary class="detail-summary">文字描边</summary>' +
          row(
            numberField('描边宽 px', 'item.outlineWidth', e.outlineWidth || 0, 0, 100, 0.1),
            input('描边色', 'item.outlineColor', e.outlineColor || d.ink, { type: 'color' })
          ) +
          '<label class="switch"><input type="checkbox" data-key="item.outlineOnly" ' +
          (e.outlineOnly ? 'checked' : '') +
          '>空心字</label></details>' +
          '<div style="margin-top:9px">' +
          button('font', '导入本地字体', 'type') +
          '</div>'
      );
    }
    if (e.type === 'shape')
      out += section(
        '图形',
        input('填色', 'item.fill', e.fill?.startsWith('#') ? e.fill : '#151715', { type: 'color' }) +
          swatches('item.fill', e.fill) +
          row(
            input('描边', 'item.stroke', e.stroke?.startsWith('#') ? e.stroke : '#151715', {
              type: 'color',
            }),
            numberField('描边宽', 'item.strokeWidth', e.strokeWidth, 0, 200)
          ) +
          numberField('圆角', 'item.radius', e.radius, 0, 2000) +
          (e.shape === 'plate' ? button('fill-frame', '填入图片', 'image') : '')
      );
    if (e.type === 'image')
      out += section(
        '图片',
        input('蒙版', 'item.mask', e.mask || 'rect', {
          options: [
            ['rect', '矩形'],
            ['ellipse', '椭圆'],
          ],
        }) +
          numberField('图片缩放', 'item.cropZoom', e.cropZoom || 1, 1, 12, 0.05) +
          row(
            numberField('裁切 X', 'item.cropX', e.cropX, -8192, 8192),
            numberField('裁切 Y', 'item.cropY', e.cropY, -8192, 8192)
          ) +
          button('replace-image', '替换图片', 'image')
      );
    out += section(
      '几何',
      row(
        numberField('X', 'item.x', e.x, -8192, 16384),
        numberField('Y', 'item.y', e.y, -8192, 16384)
      ) +
        row(
          numberField('宽 W', 'item.w', e.w, 1, 16384),
          numberField('高 H', 'item.h', e.h, 1, 16384)
        ) +
        row(
          numberField('旋转 °', 'item.rotation', e.rotation, -360, 360),
          numberField('透明度 %', 'item.opacity', number(e.opacity, 1) * 100, 0, 100)
        ) +
        '<label class="switch"><input type="checkbox" data-key="item.ratioLocked" ' +
        (e.ratioLocked ? 'checked' : '') +
        '>联动宽高</label><div class="quick-actions" style="margin-top:8px">' +
        button('flip-x', '水平镜像') +
        button('flip-y', '垂直镜像') +
        '</div>'
    );
  }
  out += section(
    '图层操作',
    '<div class="quick-actions">' +
      button('forward', '上移一级', 'up') +
      button('backward', '下移一级', 'down') +
      button('duplicate', '复制', 'copy') +
      button('delete', '删除', 'trash') +
      (n > 1 ? button('group', '编组', 'group') : '') +
      (els.some((x) => x.group) ? button('ungroup', '解组', 'group') : '') +
      button('align', '对齐 / 分布', 'align') +
      '</div>'
  );
  return out;
}
export function leftPanel(d, s, deck, index) {
  if (s.left === 'candidates')
    return (
      '<div class="list-head"><span>候选方案 · ' +
      deck.length +
      '</span><div>' +
      button('favorite', d.meta?.favorite ? '取消收藏' : '收藏此版', '', 'inline-link') +
      button('filter-favorite', s.onlyFavorites ? '显示全部' : '已收藏', '', 'inline-link') +
      '</div></div><div class="candidate-list">' +
      deck
        .map((p, i) => {
          const dn = i === index ? d : p;
          if (s.onlyFavorites && !dn.meta?.favorite) return '';
          return (
            '<button class="candidate ' +
            (i === index ? 'active' : '') +
            '" data-action="candidate" data-index="' +
            i +
            '" aria-label="方案 ' +
            (i + 1) +
            '"><div class="candidate-preview">' +
            artwork(dn, { prefix: 'thumb-' + i + '-' }) +
            '</div><div class="candidate-foot"><span class="candidate-n">' +
            String(i + 1).padStart(2, '0') +
            '</span><span class="candidate-name">' +
            (dn.meta?.favorite ? '★ ' : '') +
            html(dn.meta?.strategy || '自由排版') +
            '</span>' +
            (i === index ? '<span class="mini-check">' + icon('check') + '</span>' : '') +
            '</div></button>'
          );
        })
        .join('') +
      '</div>'
    );
  return (
    '<div class="list-head"><span>从上到下</span><span class="tag">' +
    d.elements.length +
    '</span></div>' +
    [...d.elements]
      .reverse()
      .map(
        (e) =>
          '<div class="layer ' +
          (s.selection.includes(e.id) ? 'on' : '') +
          '"><button class="name" data-action="layer" data-id="' +
          html(e.id) +
          '" title="' +
          html(typeName(e)) +
          '">' +
          icon(typeIcon(e)) +
          '<span>' +
          html(typeName(e)) +
          '</span></button>' +
          '<button class="toggle ' +
          (e.hidden ? 'off' : '') +
          '" data-action="eye" data-id="' +
          html(e.id) +
          '" aria-label="' +
          (e.hidden ? '显示' : '隐藏') +
          '图层">' +
          icon(e.hidden ? 'off' : 'eye') +
          '</button>' +
          '<button class="toggle ' +
          (e.locked ? '' : 'off') +
          '" data-action="lock" data-id="' +
          html(e.id) +
          '" aria-label="' +
          (e.locked ? '解锁' : '锁定') +
          '图层">' +
          icon(e.locked ? 'lock' : 'unlock') +
          '</button></div>'
      )
      .join('') +
    (d.elements.length ? '' : '<div class="empty">在画布工具栏添加文字、图形或图片。</div>')
  );
}
