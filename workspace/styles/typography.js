import { photoFrame } from './photo-frame.js';
import { chooseFrame, frameCard, joinFrame, savedFrame } from './poster-composition.js';
import { posterPlan, plannedCard } from './poster-plan.js';
import { fitHeadings } from './visual-layout.js';
import { breakLines, columnWidth } from './line-break.js';
import { cards, layoutCard } from './cards.js';

const core = ['title', 'zh', 'brand', 'note', 'date'];
const fieldNames = { title: '主标题', zh: '副标题', brand: '栏题', note: '说明', date: '日期' };
function fontStack(slot) {
  const cjk = slot.face === 'kai' ? 'kai' : /serif|zillaslab/.test(slot.face) ? 'hanserif' : 'hans';
  return [...new Set([slot.face, cjk, 'inter', 'hans'])]
    .map((id) => '"bk-' + id + '@' + slot.weight + '"')
    .join(',');
}
function contents(raw) {
  const copy = {
    title: '',
    zh: '',
    brand: '',
    note: '',
    date: '',
    extras: [],
    structure: 'auto',
    emphasis: 'auto',
  };
  const buckets = Object.fromEntries(core.map((k) => [k, []]));
  for (const field of core) {
    const value = String(raw[field] ?? '').trim();
    copy[field] = value;
    if (value) buckets[field].push({ field, id: 'f:' + field, value });
  }
  function extra(role, text, sourceId) {
    const value = String(text ?? '').trim();
    if (!value) return;
    const index = copy.extras.length,
      id = sourceId || 'x' + index;
    const bucket = role === 'brandEn' ? 'brand' : role === 'date' ? 'date' : 'note';
    copy.extras.push({ id, kind: 'note', field: role || 'note', value, owned: true });
    buckets[bucket].push({ id, field: 'extras.' + index, value });
  }
  for (const k of ['brandEn', 'works', 'contact']) extra(k, raw[k]);
  for (const e of raw.extra || raw.extras || []) {
    if (e && !e.off) extra(e.role || e.field, e.text ?? e.value, e.id);
  }
  if (!copy.title && !copy.zh) throw Error('请填写主标题或副标题。');
  if (copy.extras.length > 16) throw Error('单页工程最多容纳 16 项附加文字。');
  return { copy, buckets };
}
function wrap(ctx, text, width) {
  return text.replace(/\r\n?/g, '\n').split('\n').flatMap((para) =>
    breakLines(para, width, (s) => ctx.measureText(s.trimEnd()).width).map((s) => s.trimEnd()),
  );
}
function fitSlot(ctx, slot, entries, W, H, id, role) {
  const family = fontStack(slot),
    box = { x: slot.x * W, y: slot.y * H, w: slot.w * W, h: slot.h * H };
  if (slot.lines?.includes('\n') && entries.length===1 && entries[0].value===slot.lines.replace(/\n/g,'')) {
    const plain={...slot,lines:undefined};
    const normal=fitSlot(ctx,plain,entries,W,H,id,role);
    try {
      const source=fitSlot(ctx,plain,[{...entries[0],value:slot.lines}],W,H,id,role);
      if (source.length===slot.lines.split('\n').length && source[0].fontSize>=normal[0].fontSize*(slot.composed ? .68 : .85)) return source;
    } catch (e) { if (!(e instanceof RangeError)) throw e; }
    return normal;
  }
  const twoLines = entries.length === 1 && entries[0].value.split(/\r?\n/);
  if (
    id === 'type' &&
    role === 'title' &&
    !slot.lineStyle && !slot.natural &&
    twoLines?.length === 2 &&
    twoLines.every((v) => v.trim())
  ) {
    const variants = [
      {
        ...slot,
        y: slot.y - 0.026,
        h: slot.h * (0.218 / 0.41),
        em: slot.em * (0.27 / 0.244),
        face: 'archivocond',
        align: 'right',
        lineStyle: 'outline',
      },
      {
        ...slot,
        y: slot.y + slot.h * (0.209 / 0.41),
        h: slot.h * (0.187 / 0.41),
        em: slot.em * (0.185 / 0.244),
        align: 'left',
        lineStyle: 'wide',
      },
    ];
    return variants.flatMap((variant, k) =>
      fitSlot(ctx, variant, [{ ...entries[0], value: twoLines[k] }], W, H, id, role).map((it, n) => ({
        ...it,
        slot: 'style:' + it.field + ':' + k + ':' + n,
        ...(k === 0 ? { outline: true, strokeWidth: it.fontSize * 0.029 } : {}),
      })),
    );
  }
  const side = Math.min(W, H),
    limit = side * slot.em,
    min = Math.max(1, Math.min(limit, side * (role === 'title' ? 0.031 : 0.011)));
  let size = Math.max(limit, min);
  while (size >= min - 0.01) {
    ctx.font = slot.weight + ' ' + size + 'px ' + family;
    const rows = entries.flatMap((entry) => {
      const lines = slot.stack && !slot.lines && /^[\u3400-\u9fff]{2,5}$/.test(entry.value) ? [...entry.value] :
        role === 'date' ? entry.value.split(/\r?\n/) : wrap(ctx, entry.value, box.w);
      return lines.map((value) => ({ entry, value }));
    });
    const measurements = rows.map(({ value }) => ctx.measureText(value || 'M'));
    const step = size * (slot.composed && role==='title' ? 1.04 : role === 'title' ? (id === 'type' ? 0.91 : 0.99) : 1.2);
    const asc = Math.max(1, ...measurements.map((m) => m.actualBoundingBoxAscent));
    const desc = Math.max(0, ...measurements.map((m) => m.actualBoundingBoxDescent));
    if (
      rows.length &&
      step * (rows.length - 1) + asc + desc <= box.h + 0.5 &&
      measurements.every((m) => m.width <= box.w + 0.5)
    ) {
      const items = [];
      rows.forEach(({ entry, value }, index) => {
        if (!value) return;
        const m = measurements[index],
          ls = m.actualBoundingBoxLeft,
          rs = m.actualBoundingBoxRight;
        const natural = Math.max(1, ls + rs),
          experimental = role === 'title' && id === 'type';
        const sx =
          slot.natural ? 1 : slot.lineStyle === 'outline'
            ? Math.min(0.86, (box.w * 0.72) / natural)
            : slot.lineStyle === 'wide'
              ? Math.min(2.2, box.w / natural)
              : experimental
                ? Math.min(index % 2 ? 1.72 : 1.22, (box.w * (index % 2 ? 0.99 : 0.76)) / natural)
                : 1;
        const alignment = experimental && !slot.lineStyle && !slot.composed ? (index % 2 ? 'left' : 'right') : slot.align;
        const lineW = natural * sx,
          offset =
            alignment === 'right' ? box.w - lineW : alignment === 'center' ? (box.w - lineW) / 2 : 0;
        const x = box.x + offset + ls * sx,
          y = box.y + asc + index * step;
        const rowBox = {
          x: x - ls * sx,
          y: y - m.actualBoundingBoxAscent,
          w: lineW,
          h: Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
        };
        items.push({
          kind: 'text',
          role,
          field: entry.field,
          line: entry.id,
          slot: 'style:' + entry.field + ':' + index,
          value,
          x,
          y,
          fontSize: size,
          weight: slot.weight,
          family,
          tracking: 0,
          sx,
          advance: m.width,
          box: rowBox,
          align: 'left',
        });
      });
      return items;
    }
    if (size === min) break;
    size = Math.max(min, size * 0.96);
  }
  throw new RangeError('「' + fieldNames[role] + '」超出这张风格卡的可读区域，请增加画幅空间或精简该字段。');
}
function bounds(items) {
  const left = Math.min(...items.map((i) => i.box.x)),
    top = Math.min(...items.map((i) => i.box.y));
  return {
    x: left,
    y: top,
    w: Math.max(...items.map((i) => i.box.x + i.box.w)) - left,
    h: Math.max(...items.map((i) => i.box.y + i.box.h)) - top,
  };
}
function gridFor(W, H) {
  const margin = Math.min(W, H) * 0.06,
    gutter = Math.min(W, H) * 0.015,
    columns = 6,
    rows = 16,
    column = columnWidth(W, margin, margin, columns, gutter);
  const starts = Array.from({ length: columns }, (_, i) => margin + i * (column + gutter)),
    ends = starts.map((x) => x + column);
  return {
    W,
    H,
    columns,
    rows,
    margin,
    gutter,
    column,
    starts,
    ends,
    unit: Math.min(W, H) / 1080,
    base: Math.min(W, H) / 135,
    rhythm: Math.min(W, H) / 45,
    xLines: [...starts, ...ends, W / 2].sort((a, b) => a - b),
    yLines: Array.from({ length: 17 }, (_, i) => margin + (i * (H - 2 * margin)) / 16),
    name: '六栏风格稿',
  };
}

// Resolve the same type pairing in browser previews and subsequent Node redraws.
function paired(card, typeStyle) {
  if (!typeStyle || !Object.hasOwn(cards, typeStyle)) return card;
  const result = { ...card };
  for (const key of core) {
    const { face, weight } = cards[typeStyle][key];
    result[key] = { ...card[key], face, weight };
  }
  return result;
}

export function fontRequests(card, style, copy, buckets, composition = 'native', typeStyle, adapt = true) {
  const plan=adapt && posterPlan(copy,style,composition,!!typeStyle);
  const families = new Map();
  function request(slot, entries) {
    const family = fontStack(slot);
    if (!families.has(family)) families.set(family, {family, weight: slot.weight, text: new Set()});
    for (const entry of entries) families.get(family).text.add(entry.value);
  }
  for (const layout of [card, ...[0,1,2,3,4].map(draw => layoutCard(style,draw,copy,composition))]) {
    const variant = plannedCard(paired(layout, typeStyle),plan);
    for (const role of core) {
      if (!buckets[role].length) continue;
      request(variant[role], buckets[role]);
      if (style === 'type' && role === 'title') {
        request({...variant.title, face: 'archivocond'}, buckets.title);
      }
    }
  }
  const requests = Array.from(families.values(), item => ({...item,text:[...item.text].join('\n')}));
  return requests;
}
export function typeset(ctx, style, prepared, W, H, seed, previous, draw = 0, composition = previous?.styleComposition || 'native', typeStyle = previous?.typeStyle, autoLayout = !previous || previous.styleDraw !== draw, adapt = autoLayout, source = null) {
  const plan = adapt && posterPlan(prepared.copy,style,composition,!!typeStyle);
  const frozen=savedFrame(previous,draw);
  const frame=frozen || (source?.box ? photoFrame(source,W/H,composition,draw,plan?.focus) :
    composition==='native' && chooseFrame(plan,style,draw,prepared.copy,source,W,H));
  const base=frame && composition==='native' ? frameCard(cards[style],frame) : layoutCard(style,draw,prepared.copy,composition);
  const card = plannedCard(paired(base,typeStyle),plan),
    groups = [],
    roles = {};
  for (const role of core) {
    const entries = prepared.buckets[role];
    if (!entries.length) continue;
    const key = JSON.stringify(entries.map((e) => [e.field, e.value]));
    const slotKey = JSON.stringify(card[role]);
    const cached =
      previous?.styleId === style &&
      (previous.styleDraw || 0) === draw &&
      previous?.width === W &&
      previous?.height === H &&
      previous?.styleRoles?.[role];
    let group;
    if (cached?.key === key && (cached.slotKey === slotKey || (!draw && !cached.slotKey))) {
      group = structuredClone(cached.group);
    } else {
      const s = card[role],
        items = fitSlot(ctx, s, entries, W, H, style, role);
      const ink = s.color === 'light' ? '#FBF7EB' : card[s.color];
      for (const i of items) if (!i.outline) i.color = ink;
      group = {
        id: groups.length,
        name: fieldNames[role],
        dx: 0,
        dy: 0,
        bounds: bounds(items),
        roles: [role],
        items,
      };
    }
    group.id = groups.length;
    groups.push(group);
    roles[role] = { key, slotKey, group };
  }
  const keepPosition=frozen && draw===previous.styleDraw &&
    ['title','zh'].every(k=>roles[k]?.key===previous.styleRoles?.[k]?.key);
  const artFrame = frame && composition==='native' ? joinFrame(frame,roles,W,H,!!frozen,keepPosition) : frame;
  const heading=autoLayout && (!artFrame || composition!=='native') && fitHeadings(groups, W, H, composition, card.title.align, plan?.focus);
  const methods=[heading,artFrame?.name].filter(Boolean);
  if (plan?.lines?.includes('\n') && roles[plan.role]?.group.items.map(i=>i.value).join('\n')===plan.lines)
    methods.push('保留标题分句');
  if (artFrame && plan?.focus==='event' && roles.date?.group.items[0].fontSize>cards[style].date.em*Math.min(W,H))
    methods.push('放大日期');
  return {
    seed,
    label: card.name,
    groups,
    grid: gridFor(W, H),
    signature: {
      positions: groups.flatMap((g) => [g.bounds.x, g.bounds.y]),
      styleId: style,
      ...(plan && {posterSkills:true}),
      ...(artFrame && {artFrame}),
      styleDraw: draw,
      styleComposition: composition,
      ...(typeStyle && Object.hasOwn(cards, typeStyle) ? { typeStyle } : {}),
      width: W,
      height: H,
      styleRoles: roles,
    },
    stats: { ...(plan && {posterPlan:plan}), archetype: 'visual-' + style, layoutMethods: methods },
  };
}
export { core, contents };
