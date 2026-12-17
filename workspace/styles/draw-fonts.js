import { lineOf } from './design-lines.js';

const text = item => item.kind === 'text' || item.kind === 'pathtext';

// Group IDs, slots and line breaks all change between layouts.
function key(group, item, copy) {
  const order = group.referenceText?.origin?.order;
  return order == null ? lineOf(item, copy) : 'reference:' + order;
}

// Keep the new layout's alignment and available space. Measure with the
// actual face, including browser-local fonts, before committing the draft.
function fit(item, {metrics, inner}) {
  const box = item.box;
  if (!box || item.kind !== 'text' || !item.fontSize) return;
  const measure = () => metrics(item.value, item.fontSize, item.weight, item.family, item.tracking || 0);
  const sx = item.sx || 1;
  let m = measure();
  const scale = Math.min(1, box.w / (m.width * sx), box.h / m.height);
  if (scale > 0 && scale < 1) {
    item.fontSize *= scale;
    m = measure();
  }
  const w = m.width * sx;
  const x = box.x + (box.w - w) * inner.alignFraction(item.columnAlign || item.align);
  const y = box.y + (box.h - m.height) / 2;
  item.box = {x, y, w, h:m.height};
  item.x = x + m.left * sx;
  item.y = y + m.ascent;
  item.advance = m.advance;
  item.runs = m.runs;
}

export async function carryDrawFonts(state, designs, editor) {
  const chosen = new Map();
  const settings = state.settings.fonts || {};
  const explicit = k => settings[k] && !['auto','none'].includes(settings[k]);
  for (const group of state.groups) {
    if (group.manual || group.hidden) continue;
    for (const item of group.items) {
      if (!text(item) || item.hidden || !item.family) continue;
      const id = key(group, item, state.copy);
      if (!id) continue;
      const override = group.fontOverride || item.fontOverride;
      const lang = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(item.value) ? 'zh' : 'en';
      if (override || (!chosen.has(id) && (explicit(lang) || explicit(lang+'W'))))
        chosen.set(id, {family:item.family, weight:item.weight, override});
    }
  }
  if (!chosen.size) return;

  const changed = new Map();
  for (const design of designs) for (const [index, source] of design.groups.entries()) {
    if (source.manual || source.locked || source.hidden) continue;
    // Reference candidates can share objects with earlier editions.
    const group = design.referenceLayout ? structuredClone(source) : source;
    const items = group.items.filter(text);
    const matches = [];
    for (const item of items) {
      const font = chosen.get(key(group, item, state.copy));
      if (!font) continue;
      item.family = font.family;
      item.weight = font.weight;
      if (item.fontId) item.fontId = editor.fonts.parse(font.family)?.en || item.fontId;
      if (font.override) item.fontOverride = true;
      matches.push(item);
    }
    if (!matches.length) continue;
    // A new layout can combine a customized caption with an automatic date.
    if (items.every(i => i.fontOverride)) group.fontOverride = true;
    design.groups[index] = group;
    changed.set(group, matches);
  }
  if (!changed.size) return;
  await editor.fonts.ensure([...changed.values()].flat());
  for (const [group, items] of changed) {
    for (const item of items) fit(item, editor);
    editor.inner.refit(group);
  }
}

// Inline highlights use UTF-16 offsets within a rendered row. Match characters
// across soft wraps, which can insert or remove spaces between rows.
function restoreHighlights(before, after) {
  const compact = rows => rows.map(i=>i.value).join('').replace(/\s/g,'');
  if (compact(before) !== compact(after)) return;
  const colors = [];
  for (const {value, spans} of before) {
    for (let i=0; i<value.length; i++) {
      if (!/\s/.test(value[i])) colors.push(spans?.find(s=>s.from<=i && i<s.to)?.color);
    }
  }
  let index = 0;
  for (const item of after) {
    const spans = [];
    for (let i=0; i<item.value.length; i++) {
      if (/\s/.test(item.value[i])) continue;
      const color = colors[index++];
      if (!color) continue;
      const last = spans.at(-1);
      if (last?.color === color && !item.value.slice(last.to,i).trim()) last.to = i+1;
      else spans.push({from:i, to:i+1, color});
    }
    if (spans.length) item.spans = spans;
    else delete item.spans;
  }
}

// Ordinary templates supply their own text fills, which otherwise override
// the page picker in both the SVG and the exported document. Visual styles
// already apply their palette separately, and references carry original ink.
export function applyPageInk(state, design) {
  if (state.color.mode !== 'custom' || !design || design.signature?.styleId || design.referenceLayout) return false;
  for (const group of design.groups) {
    if (group.manual || group.locked) continue;
    for (const item of group.items) {
      if (text(item) && !item.inkOverride && lineOf(item, state.copy)) delete item.color;
    }
  }
  return true;
}

export function carryDrawColors(state, design) {
  applyPageInk(state, design);
  const ink = new Map(), highlights = new Map();
  for (const group of state.groups) {
    if (group.manual || group.hidden) continue;
    for (const item of group.items) {
      if (!text(item) || item.hidden) continue;
      const id = key(group, item, state.copy);
      if (!id) continue;
      // Templates also have item colors. Only read a per-item color that
      // was explicitly carried into a group with multiple different inks.
      if (item.inkOverride && item.color && !item.autoInk) ink.set(id,item.color);
      else if (group.color && !group.autoInk) ink.set(id,group.color);
      if (item.spans?.length) highlights.set(id,[]);
    }
  }
  if (!ink.size && !highlights.size) return;
  if (highlights.size) for (const group of state.groups) {
    if (group.manual || group.hidden) continue;
    for (const item of group.items)
      if (text(item) && !item.hidden) highlights.get(key(group,item,state.copy))?.push(item);
  }

  const rows = new Map();
  for (const [index, source] of design.groups.entries()) {
    if (source.manual || source.locked || source.hidden) continue;
    const group = design.referenceLayout ? structuredClone(source) : source;
    const items = group.items.filter(text);
    const ids = items.map(item=>key(group,item,state.copy));
    if (!ids.some(id=>ink.has(id) || highlights.has(id))) continue;
    design.groups[index] = group;
    const common = ink.get(ids[0]);
    const uniform = common && ids.every(id=>ink.get(id)===common);
    if (uniform) {
      group.color = common;
      delete group.autoInk;
    }
    items.forEach((item,i)=>{
      const id = ids[i];
      if (ink.has(id)) {
        delete item.autoInk;
        if (uniform) {
          delete item.color;
          delete item.inkOverride;
        } else {
          item.color = ink.get(id);
          item.inkOverride = true;
        }
      }
      if (highlights.has(id)) {
        if (!rows.has(id)) rows.set(id,[]);
        rows.get(id).push(item);
      }
    });
  }
  for (const [id, items] of rows) restoreHighlights(highlights.get(id),items);
}
