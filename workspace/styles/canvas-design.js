import { analyzePixels } from './reference-style.js';
import { sampleBackground, legibility } from './ranking.js';
import { extent, move, bounds } from './people.js';
import { editorialLayout } from './editorial.js';
import { proof, typesetLines } from './editable-type.js';
import { sourceFor, replaceManuscript, nativeLayers } from './design-lines.js';

const serif = '东方留白';
const roles = ['title', 'zh', 'brand', 'note', 'date'];
const price = /^(?:[¥￥$€£]|CNY|RMB|USD|HK\$)\s*\d|^\d+(?:\.\d+)?\s*元/i;
const textSize = (g) => Math.max(0, ...g.items.map((i) => i.fontSize || 0));

export function suggest(page, quality) {
  if (quality?.warning) return 'material_guide';
  if (page.settings?.drawGrid?.locked) return 'grid_reflow';
  const { lines } = sourceFor(page);
  if (lines.some((l) => price.test(l.value) || (/[\u3400-\u9fff]/.test(l.value) && l.value.length >= 10)))
    return 'cjk_typesetting';
  // Review the result of the automatic pass before proposing a new composition.
  const methods=page.design.stats?.layoutMethods || [];
  if (methods.some(m=>m==='文字虚实'||m==='产品文字整合'||m==='文字整合')) return 'visual_hierarchy';
  if (methods.some(m=>m==='色彩'||m==='局部遮挡')) return 'material_guide';
  return 'aesthetic_direction';
}

function obstacles(page, keep, reservePhoto = true) {
  const { width: w, height: h, design } = page;
  const areas = (page.zones || []).filter((z) => z.points?.length >= 3).map(bounds);
  for (const g of keep) if (!g.ground && !g.underlay && !g.hidden && g.bounds) areas.push(extent(g));
  if (reservePhoto && design.signature?.artFrame) {
    const [x,y,a,b]=design.signature.artFrame.window;
    areas.push({x:x*w,y:y*h,w:a*w,h:b*h});
  } else if (
    reservePhoto &&
    design.signature?.styleId === 'editorial' &&
    design.signature.styleComposition === 'native' &&
    design.stats?.styleSource &&
    !design.stats.generatedPlate
  ) {
    const [x, y, a, b] = editorialLayout().image;
    areas.push({ x: x * w, y: y * h, w: a * w, h: b * h + Math.min(w, h) * 0.052 });
  }
  return areas
    .map((b) => {
      const x = Math.max(b.x, 0),
        y = Math.max(b.y, 0);
      return [x, y, Math.min(w, b.x + b.w) - x, Math.min(h, b.y + b.h) - y];
    })
    .filter(([, , a, b]) => a > 0 && b > 0);
}

export async function prepareCanvas(editor, page) {
  const { design } = page;
  const background = {
    ...page,
    design: { ...design, groups: design.groups.filter((g) => g.ground || g.underlay) },
  };
  const image = await editor.studio.imageLoaded(await editor.preview(background));
  return { ...canvasContext(page, image), ensureFonts: editor.ensureFonts };
}

// Both editors sample the cropped plate without the current lettering.
export function canvasContext(page, image) {
  const { width, height } = page;
  const source = sourceFor(page);
  const avoid = obstacles(page, source.keep);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0, 96, 96);
  const sample = sampleBackground(canvas, page.paper);
  const { colors } = analyzePixels(ctx.getImageData(0, 0, 96, 96).data, 96);
  // Preserve the hue of the material when a mid-tone needs deeper ink.
  const pigment = colors.accent;
  colors.accent =
    '#' +
    [1, 3, 5]
      .map((i) =>
        Math.round(0.68 * parseInt(pigment.slice(i, i + 2), 16))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
      .toUpperCase();
  const score = (b, ink) =>
    legibility(
      { x: b.x / width, y: b.y / height, w: b.w / width, h: b.h / height },
      ink,
      page.color.alpha ?? 1,
      sample,
    );
  // Prefer a sampled pigment when it reads as clearly as black or white.
  function bestInk(b, first) {
    let color = first,
      best = -1;
    for (const hex of [first, colors.ink, '#171816', '#FFFEF5']) {
      const [value] = score(b, hex);
      if (value > best + 0.01) {
        color = hex;
        best = value;
      }
    }
    return color;
  }
  colors.ink = bestInk({ x: 0, y: 0, w: width, h: height }, colors.ink);
  return { page, source, avoid, colors, score, bestInk };
}

function refine(context, method, ai, target) {
  const { page, source, bestInk, colors, score } = context;
  const movable = page.design.groups.filter((g) => !source.keep.has(g) && g.bounds);
  const lead =
    movable.find((g) => g.id === target) ||
    movable.find((g) => g.items.some((i) => i.line === 'f:title')) ||
    movable[0];
  if (!lead) throw Error('没有可调整的文字，请先解锁一组正文。');
  const minor = movable.filter((g) => g !== lead).sort((a, b) => textSize(b) - textSize(a))[0];
  const material = method === 'material_guide';
  const shrink =
    !material &&
    minor &&
    textSize(minor) > textSize(lead) * 0.72 &&
    (ai?.单点改单 === '降低次级字号' || textSize(minor) >= textSize(lead));
  const groups = structuredClone(page.design.groups);
  let changed = 0;
  if (shrink) {
    const factor = Math.max(0.65, (0.66 * textSize(lead)) / textSize(minor)),
      b = minor.bounds;
    move(groups[minor.id], { ...b, w: b.w * factor, h: b.h * factor });
    changed = 1;
  } else {
    for (const g of material ? movable : [lead]) {
      const b = extent(g);
      const rule = ai?.适用边界;
      const accent =
        material &&
        g !== lead &&
        g.items.some((i) => ['date', 'brand'].includes(i.field)) &&
        rule !== '维持实色' &&
        (rule !== '仅边缘细节' || b.y < page.height * 0.18 || b.y + b.h > page.height * 0.82) &&
        (rule !== '仅背景暗部纹理' || score(b, '#FFFFFF')[0] > 0.8);
      for (const item of groups[g.id].items) {
        const old = item.color || g.color || page.color.hex;
        const next = bestInk(b, material ? (accent ? colors.accent : colors.ink) : '#101210');
        const before = score(b, old)[0],
          after = score(b, next)[0];
        if (after < before || old === next || (!material && after <= before + 0.01)) continue;
        item.color = next;
        changed++;
      }
    }
  }
  const detail = !changed
    ? '当前文字已清晰，保留原稿。'
    : shrink
      ? '缩小次级文字，保留主标题与底图。'
      : material
        ? '从底图提取墨色 ' +
          colors.ink +
          ' 和强调色 ' +
          colors.accent +
          '，调整 ' +
          changed +
          ' 行，保留原图纹理。'
        : '只增强目标文字反差，保留字号和位置。';
  return { groups, copy: page.copy, detail, changed };
}

export async function compose(context, method, options = {}, ai = {}) {
  if (method === 'visual_hierarchy' || method === 'material_guide')
    return refine(context, method, ai, options.target);
  const { page, source, avoid, colors, score, bestInk } = context;
  const { width, height } = page;
  const { preset } = options;
  const primary = source.lines.findIndex((l) => l.field === 'title');
  const lead =
    options.lead ??
    (ai.主行
      ? Number(ai.主行) - 1
      : options.words && options.words.length !== source.lines.length
        ? 0
        : Math.max(0, primary));
  const words = preset?.originals || options.words;
  if (words && (!words.every((s) => s.trim()) || words.length > 24))
    throw Error('请填写 1 至 24 行文案，移除空行后重试。');
  const { copy, lines } = words
    ? replaceManuscript(page, source, words, lead)
    : { copy: page.copy, lines: source.lines };
  if (!lines.length) throw Error('没有可重排的文字。请先添加正文或解锁文字层。');
  const originals = lines.map((l) => l.value);
  const lens =
    method === 'aesthetic_direction'
      ? options.lens || ai.主方向 || (originals.join('').length > 42 ? '结构秩序' : serif)
      : '';
  const grid = method === 'grid_reflow' || lens === '结构秩序';
  const display = method === 'cjk_typesetting';
  const side = Math.min(width, height);
  const nativeGrid = page.settings?.drawGrid || page.design.grid || {};
  const margin = nativeGrid.margin ?? Math.round(side * 0.06);
  const columns = nativeGrid.columns || 6;
  const frame = grid
    ? {
        left: margin,
        right: margin,
        columns,
        gutter: nativeGrid.gutter ?? Math.round(side * 0.015),
        span: ai.重排建议 === '标题按语义换行' ? Math.max(1, columns - 1) : columns,
      }
    : undefined;
  const align =
    options.align || ai.对齐 || (lens === serif && ai.留白位置 === '左侧' ? '右对齐' : '左对齐');
  const font = (main) => {
    const weight = main ? (lens === serif ? 650 : 800) : 500;
    const first = lens === serif ? 'hanserif' : 'inter';
    return { family: '"bk-' + first + '@' + weight + '","bk-hans@' + weight + '"', weight };
  };
  if (context.ensureFonts) await context.ensureFonts([true, false].map((main) => ({ ...font(main), value: originals.join('\n') })));
  const ctx = context.metrics || document.createElement('canvas').getContext('2d');
  const metrics = (s, size, main) => {
    const f = font(main);
    ctx.font = f.weight + ' ' + size + 'px ' + f.family;
    return ctx.measureText(s);
  };
  const measure = (s, size) =>
    Math.max(
      ...[true, false].map((main) => {
        const m = metrics(s, size, main);
        return Math.max(m.width, m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
      }),
    );
  // Scale the display step with the available column. The square root keeps
  // the headline larger than the body without forcing the body below its floor.
  const displayScale = lens === serif ? 3.6 : 3.95;
  const columnScale = context.titleColumn ? Math.sqrt(context.titleColumn / width) : 1;
  const scales = lines.map((l, i) =>
    i === lead
      ? Math.max(1.8, displayScale * columnScale)
      : price.test(l.value)
        ? 1.65
        : l.field === 'zh'
          ? 1.46
          : l.field === 'brand'
            ? 0.85
            : 1,
  );
  const keep = lines.filter((l) => l.field === 'brand' || price.test(l.value)).map((l) => l.value);
  if (ai.断行建议 === '保留单行' && originals[lead].length <= 12) keep.push(originals[lead]);
  let doc;
  if (preset) {
    if (preset.doc.width !== width || preset.doc.height !== height)
      throw Error('请先把样稿画幅调到与排样相同的尺寸。');
    const extra = obstacles(page, source.keep, false).filter(
      (b) => !preset.doc.avoid.some((a) => a.every((n, i) => n === b[i])),
    );
    doc = { ...preset.doc, avoid: [...preset.doc.avoid, ...extra] };
    proof(doc, originals, measure);
  } else {
    const input = {
      width,
      height,
      originals,
      lead,
      align,
      frame,
      avoid,
      keep,
      measure,
      background: page.paper || '#FFFFFF',
      ink: page.color.hex,
    };
    let best = -Infinity;
    const anchors = lens === serif ? [ai.留白位置 === '下方' ? 0 : 1, 0.42, 0] : [0, 1, 0.42];
    for (const anchor of anchors) {
      const layout = {
        scales,
        anchor,
        base: display ? 0.034 : 0.031,
        inset: lens === serif ? 0.085 : 0.06,
      };
      const candidate = typesetLines({ ...input, layout }).doc;
      let rank = 0;
      for (const row of candidate.layers) {
        const box = { ...row, h: row.size * 1.2 };
        const accent =
          (lens === '情绪色彩' && row.size > side * 0.065) ||
          (lens === serif && lines.some((l) => l.field === 'date' && l.value === row.text));
        const ink = accent ? colors.accent : page.color.hex;
        row.color = bestInk(box, ink);
        const [contrast, quiet] = score(box, row.color);
        rank += 2 * contrast + quiet;
      }
      if (rank > best + 0.025) {
        best = rank;
        doc = candidate;
      }
    }
  }
  const layers = nativeLayers(doc, lines, font, metrics, lead);
  const groups = page.design.groups.filter((g) => source.keep.has(g));
  const index = page.design.groups.findIndex((g) => !source.keep.has(g));
  groups.splice(index < 0 ? groups.length : index, 0, ...layers);
  const detail = [
    lens,
    grid && columns + ' 栏',
    display && '按中文语义断行',
    !preset && align,
    layers.length + ' 个独立文字层',
    '主行「' + originals[lead] + '」',
    doc.avoid.length ? '保留 ' + doc.avoid.length + ' 处区域' : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return { groups: groups.map((g, id) => ({ ...g, id })), copy, detail, changed: true, doc };
}

export function commit(studio, candidate) {
  const { state } = studio;
  const tools = studio.layerTools();
  if (
    !state.design ||
    state.loading ||
    state.generating ||
    state.saving ||
    state.composing ||
    tools.text.open ||
    tools.text.saving ||
    tools.selection.busy
  )
    throw Error('画布正在处理上一次操作，请稍后再试。');
  document.dispatchEvent(new Event('artnow:layer-edit'));
  tools.selection.stopMotion();
  tools.selection.clearSelection();
  const old = studio.clone(state.groups),
    snapshot = studio.pageState();
  state.groups = state.design.groups = studio.clone(candidate.groups);
  state.copy = studio.clone(candidate.copy);
  state.owned = [
    ...new Set([...snapshot.owned, ...roles.filter((k) => state.copy[k] !== snapshot.copy[k])]),
  ];
  if (!studio.commitEdit(old, snapshot, { preserveInk: true })) throw Error('图层无法写入，已保留原稿。');
  studio.renderNow();
  studio.refreshLayers();
  document.getElementById('desk-tab-layers')?.click();
  studio.toast('文字已应用，可逐层编辑或撤销。');
}
