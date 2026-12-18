import { breakLines, singleTail } from './line-break.js';
import { grid, titleWidth, typesetLines } from './editable-type.js';
import { extent, bounds } from './people.js';

const round = (n) => Math.round(n * 100) / 100;
const table = (title, headers, rows) => ({ title, headers, rows });
const note = (title, text) => ({ title, text });
const lenses = ['结构秩序', '情绪色彩', '东方留白'];
const key = (method) => method.id.replace(/^custom_ojo_/, '');

// Match only a task instruction, never a title, OCR result, or model response.
export function resolve(methods, request) {
  const normalized = request
    .toLowerCase()
    .replace(/\s/g, '')
    .replace(/(?:不要|不用|无需|不做|跳过|排除|不需要)[^，。；,;、]*[，。；,;、]?/gu, '');
  return methods
    .filter((m) => m.match.some((term) => normalized.includes(term.replace(/\s/g, '').toLowerCase())))
    .map(key);
}

export function exclusions(page) {
  const rects = (page.zones || []).map(bounds);
  for (const group of page.design.groups)
    if ((group.locked || group.manual) && !group.hidden && !group.ground && !group.underlay)
      rects.push(extent(group));
  return rects.map(({ x, y, w, h }) => [x, y, w, h]);
}

export function manuscript(page) {
  const fields = { title: '主标题', zh: '副标题', brand: '栏题', note: '说明', date: '日期' };
  const values = Object.keys(fields).map((k) => [fields[k], page.copy[k]]);
  for (const item of page.copy.extras || []) if (!item.off) values.push(['附加行', item.value]);
  return values.flatMap(([role, text]) =>
    (text || '')
      .split(/\r?\n/)
      .filter((s) => s.trim())
      .map((value) => ({ role, value })),
  );
}

function hierarchy({ page, quality, target }, ai) {
  const groups = page.design.groups.filter(
    (g) => !g.hidden && g.items.some((i) => i.kind === 'text' && !i.hidden),
  );
  const size = (g) =>
    Math.max(...g.items.filter((i) => i.kind === 'text' && !i.hidden).map((i) => i.fontSize));
  const lead = groups.find((g) => g.id === target) || groups[0];
  if (!lead) throw Error('请提供至少一个可见文字组。');
  const ordered = groups.sort((a, b) => size(b) - size(a));
  const name = (g) => g.name || g.roles[0];
  const path = (list) => list.slice(0, 3).map(name).join(' → ');
  const facts = [...new Set([lead, ...ordered.slice(0, 3)])].map((g) => {
    const { x, y } = extent(g);
    return [name(g), round(x), round(y), round(size(g))];
  });
  const rival = ordered.find((g) => g !== lead && !g.locked && !g.manual);
  const suggested = {
    增强目标字色反差: '仅提高「' + name(lead) + '」与背景的字色反差，原文、字形和位置不动。',
    弱化背景装饰: '仅减弱「' + name(lead) + '」后方的装饰反差，保留主体和全部文字。',
    降低次级字号:
      rival && '仅将「' + name(rival) + '」字号降到「' + name(lead) + '」以下，保持位置与字色。',
    保留现状: '保留当前版式。',
  };
  const change = quality.error
    ? '先解决「' + quality.error + '」，修复前暂停交付。'
    : quality.warning
      ? '只调整反差不足处的文字颜色，位置与字体不动。'
      : ordered[0] !== lead && rival === ordered[0]
        ? suggested.降低次级字号
        : lead.locked || lead.manual
          ? '主读组受保护，保留原稿。'
          : suggested[ai?.单点改单] || suggested.保留现状;
  return [
    ...(page.design.stats?.layoutMethods?.length
      ? [note('本稿自动排版', page.design.stats.layoutMethods.join('、'))] : []),
    ...(page.design.stats?.posterReview ? [note('本稿复查',page.design.stats.posterReview.result)] : []),
    note('目标路径', path([lead, ...ordered.filter((g) => g !== lead)])),
    note('推测路径 · 仅按可见字号', path(ordered)),
    table('位置与依据 · 源像素', ['文字组', '左', '上', '最大字号'], facts),
    note('唯一改单', change),
    note('缩略图复查', '缩到信息流宽度，先认出「' + name(lead) + '」，再读次要信息。'),
  ];
}

export function narrow({ width, left, right, price, gap, size, originals, keep, measure, roles = [] }) {
  const available = titleWidth(width, left, right, price, gap);
  if (!Number.isFinite(size) || size < 1 || size > 512 || !originals.length)
    throw Error('请提供原文与有效字号。');
  const isPrice = (s) => /^(?:[¥￥$€£]|CNY|RMB|USD|HK\$)\s*\d|^\d+(?:\.\d+)?\s*元/i.test(s);
  const isTitle = (i) => i === 0 || roles[i] === '主标题';
  const longest = Math.max(...originals.map((s, i) => (isTitle(i) ? measure(s, size) : 0)));
  const required = Math.ceil(longest + left + right + price + gap);
  const rows = originals.map((s, i) => {
    const money = isPrice(s) && price > 0;
    const role = money ? '价格' : roles[i] || (i ? '说明' : '标题');
    const px = isTitle(i) ? size : Math.max(1, Math.round(size * 0.72));
    const room = money ? price : isTitle(i) ? available : width - left - right;
    const lines = breakLines(s, room, (v) => measure(v, px), keep);
    if (lines.join('') !== s) throw Error('原文校验失败。');
    const over = lines.some((v) => measure(v, px) > room);
    const orphan = lines.length > 1 && singleTail(lines.at(-1));
    return [
      role,
      s,
      px + ' / ' + Math.ceil(px * 1.35),
      isTitle(i) ? '主色' : '次级',
      money ? '右' : '左',
      i ? 8 : 0,
      lines.join('\n'),
      over ? '整词过宽，改列' : orphan ? '孤字，调整栏宽' : '通过',
    ];
  });
  return [
    note(
      '最窄展示 · CSS px',
      width +
        ' − ' +
        left +
        ' − ' +
        right +
        ' − ' +
        price +
        ' − ' +
        gap +
        ' = ' +
        available +
        '。标题单行并排至少 ' +
        required +
        ' px（浏览器当前字体）。' +
        (price ? '价格靠右对齐。低于临界宽时先换行，整词仍放不下则价格另起一行。' : '未预留单独价格栏。'),
    ),
    table(
      '建议字阶 · 无衬线 600',
      ['角色', '原文', '字号 / 行高', '颜色', '对齐', '段前', '逐行校样', '检查'],
      rows,
    ),
    note(
      '换列临界',
      required -
        1 +
        ' px 试分行，' +
        required +
        ' px 试单行。副级用于补充条件。换字体或投放尺寸后重新量宽。',
    ),
  ];
}

function reflow(options) {
  const { frame, sizes } = options;
  const output = [];
  for (const { width, height, avoid } of sizes) {
    const { column, spanWidth, total } = grid(width, frame);
    const { left, right, columns, gutter, span } = frame;
    const { doc } = typesetLines({ ...options, width, height, avoid, frame });
    output.push(
      note(
        width + ' × ' + height + ' · 左上原点 / 源像素',
        '(' +
          width +
          ' − ' +
          left +
          ' − ' +
          right +
          ' − ' +
          (columns - 1) +
          ' × ' +
          gutter +
          ') ÷ ' +
          columns +
          ' = ' +
          round(column) +
          '。跨 ' +
          span +
          ' 列含 ' +
          (span - 1) +
          ' 条沟，宽 ' +
          round(spanWidth) +
          '。反算总宽 ' +
          round(total) +
          '。',
      ),
    );
    output.push(
      table(
        '重排坐标 · 已核对每个禁入框',
        ['内容', 'x', 'y', '宽', '高', '锚点'],
        [
          ...avoid.map((box) => ['保护区', ...box.map(round), '禁裁']),
          ...doc.layers.map((l) => [l.text, round(l.x), round(l.y), l.w, round(l.size * 1.2), '左对齐']),
        ],
      ),
    );
  }
  output.push(
    note(
      '跨幅规则',
      '保留原文、主次和保护区。主行最多占指定跨列宽，说明可通栏。遇主体先移到空侧，按词换行。组内距约为次级字号的 12%，组间约 50%。仅延展或裁切非主体背景。',
    ),
  );
  return output;
}

function direction({ card, direction, page }, ai) {
  const plans = {
    结构秩序: [
      '沿主体长边对齐品名与日期，重复单元定间距。',
      '保留大段文字时轴线更清楚，但会压缩自由构图。',
    ],
    情绪色彩: ['让侧光与小面积冷暖对照落在焦点，保留商品本色。', '能快速聚焦，强调色过多会抢走品牌色。'],
    东方留白: [
      '从疏密变化中留出安静题字区，让视线在疏密之间停顿。',
      '适合克制的气质，但可容纳的文字更少。',
    ],
  };
  const dense =
    manuscript(page)
      .map((v) => v.value)
      .join('').length > 45;
  const chosen =
    direction ||
    ai?.主方向 ||
    (dense
      ? lenses[0]
      : ['pop', 'brutal', 'cinema', 'lifestyle'].includes(page.design.signature.styleId)
        ? lenses[1]
        : lenses[2]);
  const alternatives = direction ? [chosen] : lenses;
  const space = ai?.留白位置 || (chosen === lenses[2] ? '上方' : '左侧');
  const focus = { 上方: '下方', 下方: '上方', 左侧: '右侧', 右侧: '左侧' }[space];
  const zone =
    '主体放在' +
    focus +
    '，约占画幅' +
    (chosen === lenses[2] ? '四成' : '一半') +
    '，' +
    space +
    '留给标题与必要条件';
  return [
    table(
      '同一文案与画幅',
      ['视角', '构图', '取舍'],
      alternatives.map((d) => [d, plans[d][0], plans[d][1]]),
    ),
    note(
      '选定 · ' + chosen,
      direction
        ? '沿用指定方向。' + plans[chosen][0]
        : ai?.选择理由 ||
            '按当前风格「' +
              card.name +
              '」与文案容量初选。' +
              plans[chosen][1] +
              ' 受众与品牌匹配仍须复核。',
    ),
    note(
      '画面简报',
      '建议' +
        zone +
        '。保留主体比例、原色和文字。柔和侧光表现原材质，' +
        card.accent +
        ' 仅点在焦点边缘，标题区禁用高反差纹理。缩略图先见主体与主标题。',
    ),
  ];
}

function materials({ page, card, touchpoint }, ai) {
  const text = page.design.groups.flatMap((g) => g.items).filter((i) => i.kind === 'text');
  const type = (item, scale) =>
    item
      ? item.family.split(',')[0] + ' · ' + round(item.fontSize) + ' / ' + round(item.fontSize * scale)
      : '未指定，待测';
  return [
    table(
      '视觉变量 · 当前稿与建议',
      ['变量', '值', '依据与范围'],
      [
        ['paper', page.paper, '当前底色，价格区保持实底'],
        ['ink', page.color.hex, '当前全局文字色，正文优先可读'],
        ['secondary', page.color.hex, '建议沿用正文色，用字号区分说明'],
        ['accent', card.accent, '当前强调色，只用于一个重点'],
        [
          'heading',
          type(
            text.find((t) => t.role === 'title'),
            1.15,
          ),
          '主标题 / 建议行高，源像素',
        ],
        [
          'body',
          type(
            text.find((t) => t.role === 'note'),
            1.4,
          ),
          '说明 / 建议行高，源像素',
        ],
        ['space', round(page.design.grid.base) + ' px', '当前网格基本单位，组间距大于组内距'],
        ['edge', '单条细边', '建议只用于有分组需要的区域'],
        ['light', '单向侧光', '建议只照亮主体纹理'],
      ],
    ),
    note(
      '材质与边界',
      (ai?.材质来源 || card.rule) +
        ' · ' +
        (ai?.适用边界 || '仅主图局部叠色') +
        '。主体、品牌字和商品色固定。价格与控件保持实底，参考图取色只作候选。',
    ),
    ...(touchpoint === '界面'
      ? [
          note(
            '列表与详情',
            '固定字体、控件形状与对齐线。列表降低图片占比，详情页放大主图，保留操作区留白。',
          ),
          table(
            '主控件 · 建议状态',
            ['状态', '处理'],
            [
              ['默认', '沿用主操作和实底按钮'],
              ['焦点', '外加高反差轮廓'],
              ['等待', '显示处理中并禁止连点'],
              ['失败', '图标与文字说明原因'],
              ['恢复', '允许重试，成功用图标和文字确认'],
            ],
          ),
        ]
      : [note('主稿与缩略图', '主稿沿用主体纹理。缩略图固定品牌色与字体，收紧次要间距。')]),
    note('装饰取舍', ai?.缩略图删减 || '无独立装饰时不需要删减。'),
  ];
}

export function interfaceReview({ entry, action, goal, retain, screenCount }, ai) {
  if (![entry, action, goal, retain].every((v) => v?.trim()))
    throw Error('请填写入口、操作、成功信号与失败时需保留的内容。');
  const issues = ['阻断任务', '易误解', '视觉细节'];
  const checks = {
    失败丢失输入: '模拟失败，确认' + retain + '仍可用。',
    重复提交: '连续触发「' + action + '」时是否只发起一次任务？',
    主操作不可达: '在最窄屏幕能否找到并触发「' + action + '」？',
    等待反馈: '等待期间能否区分「正在' + action + '」与操作未生效？',
    重试条件: '结果未知时，是否先核实状态再允许重试？',
    成功信号: '操作完成时能否确认「' + goal + '」？',
    主次对比: '「' + action + '」是否比返回和取消更易识别？',
    焦点可见性: '键盘移到「' + action + '」时，焦点框是否清楚？',
    窄屏换行: '缩到 320 CSS px 后，是否仍能读全「' + action + '」？',
  };
  const defaults = ['失败丢失输入', '等待反馈', '焦点可见性'];
  const inspect = {
    缩略图列表:'选中项能否从缩略图中清楚辨认？',
    输入表单:'校验失败后能否保留已填内容？',
    筛选控件:'清除条件后能否回到全部结果？',
    滑块与选项:'用方向键调整后，数值与预览是否同步？',
    主操作按钮:checks.主操作不可达,
    进度提示:checks.等待反馈,
    错误提示:checks.重试条件,
    空白占位:'是否给出第一步可执行的操作？',
  };
  return [
    note('目标路径', entry + ' → ' + action + ' → 显示处理状态 → ' + goal),
    note(
      '证据边界',
      screenCount
        ? '已选 ' +
            screenCount +
            ' 张静态截图。' +
            (ai ? '画面线索来自模型，需对照原图。' : '规则校样未读图。')
        : '仅有任务描述，以下是建议与待测行为。',
    ),
    ...(ai && screenCount
      ? [
          table(
            '逐图可见线索',
            ['截图', '模型识别 · 待核对', '待测行为'],
            Array.from({ length: screenCount }, (_, i) => {
              const type = ai['图' + (i + 1)];
              return [i + 1, type, inspect[type] || '请提供局部清晰截图。'];
            }),
          ),
        ]
      : []),
    table(
      '按影响排序 · 待验证',
      ['优先级', '检查项'],
      issues.map((k, i) => [k, checks[ai?.[k] || defaults[i]]]),
    ),
    table(
      '建议状态表',
      ['状态', '触发条件', '按钮或提示', '重复操作', '焦点与内容去向'],
      [
        ['空白', '进入时缺少必要内容', '请先补充' + retain, '禁用提交', '首个必填项'],
        ['就绪', '输入有效', action, '允许一次', '主按钮，保留' + retain],
        [
          '处理中',
          '已提交，等待结果',
          '正在' + action + '…',
          '不可重复提交',
          '保持焦点，播报进度。仅在支持时提供取消',
        ],
        ['成功', '已确认结果', goal, '避免重复执行', '结果位置，说明下一步'],
        [
          '失败',
          '确认未完成',
          action + '失败，请检查后重试',
          '确认失败后允许',
          '保留' + retain + '，聚焦错误说明或重试按钮',
        ],
        ['重试', '核对状态后主动重试', '重试', '每次只发起一次', '沿用' + retain + '，回到处理中'],
      ],
    ),
    note(
      '恢复与动效',
      '结果未知时先查询状态。高代价操作先确认范围。撤销、自动保存和退款能力待核实。仅在就绪转处理中时显示进度动效，减少动态时用静态文字提示。',
    ),
    note(
      '键盘验收',
      '从' +
        entry +
        '按 Tab 到「' +
        action +
        '」，按 Enter 两次。预期仅提交一次。模拟失败，焦点应能到达重试，' +
        retain +
        '仍在。重试成功后应见「' +
        goal +
        '」。',
    ),
    note(
      '窄屏验收',
      '在 320 CSS px 宽、键盘展开时触发失败，确认提示和重试按钮无需横向滚动即可触达，关闭键盘后' +
        retain +
        '仍在。',
    ),
  ];
}

export function report(method, options, ai) {
  const handlers = {
    visual_hierarchy: hierarchy,
    cjk_typesetting: narrow,
    grid_reflow: reflow,
    aesthetic_direction: direction,
    material_guide: materials,
    interface_states: interfaceReview,
  };
  if (method === 'editable_type') {
    const lead = options.lead ?? (ai ? Number(ai.主行) - 1 : 0);
    const align = options.align || ai?.对齐 || '左对齐';
    const result = typesetLines({ ...options, lead, align });
    return {
      ...result,
      blocks: [
        note(
          '单行可编辑文字层',
          result.doc.layers.length +
            ' 层 · ' +
            align +
            ' · 主行「' +
            options.originals[lead] +
            '」。已核对原文、字宽、边界和禁入框。请按投放尺寸复核替换字体。',
        ),
      ],
    };
  }
  if (!Object.hasOwn(handlers, method)) throw Error('请选择具体的校样方法。');
  return { blocks: handlers[method](options, ai) };
}
