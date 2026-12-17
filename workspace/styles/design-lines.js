// Native inline edits use the shared field id. Preserve explicit line breaks,
// while soft wraps and the z-order of the individual layers stay independent.
export function joinDesignLines(groups, prefix) {
  const rows = groups
    .flatMap((g) => g.items)
    .filter((i) => i.kind === 'text' && i.slot?.startsWith(prefix) && prefix === 'artnow:' + i.line + ':')
    .map((i) => ({ item: i, order: parseInt(i.slot.slice(prefix.length), 10) }))
    .sort((a, b) => a.order - b.order);
  return rows
    .map(
      ({ item, order }, i) =>
        (i && order !== rows[i - 1].order ? (item.slot.endsWith(':br') ? '\n' : '') : i ? '\n' : '') +
        item.value,
    )
    .join('');
}

const keys = ['title', 'zh', 'brand', 'note', 'date'];
export const lineOf = (i, copy) =>
  i.line || copy.extras?.[i.extra]?.id || (keys.includes(i.field) && 'f:' + i.field);
export function sourceFor(page) {
  const { copy, design } = page;
  const rows = new Map(keys.map((k) => ['f:' + k, { field: k, value: copy[k] }]));
  for (const [index, e] of (copy.extras || []).entries())
    if (!e.off && e.id) rows.set(e.id, { field: 'extras.' + index, value: e.value, extra: index });
  const fixed = new Set(),
    keep = new Set();
  for (const g of design.groups) {
    if (
      g.hidden ||
      g.locked ||
      g.manual ||
      g.ground ||
      g.underlay ||
      g.referenceMark ||
      g.flow ||
      g.edge ||
      g.parent ||
      g.items.some((i) => i.kind !== 'text' || i.hidden || !rows.has(lineOf(i, copy)))
    ) {
      keep.add(g);
      for (const i of g.items) fixed.add(lineOf(i, copy));
    }
  }
  // A field may occur in several layers. Protect its full text when any part is locked.
  for (const g of design.groups) if (g.items.some((i) => fixed.has(lineOf(i, copy)))) keep.add(g);
  const lines = [];
  for (const [line, row] of rows) {
    if (fixed.has(line) || !row.value?.trim()) continue;
    for (const [index, value] of row.value.split(/\r?\n/).entries())
      if (value.trim()) lines.push({ ...row, line, value, br: index > 0 });
  }
  // A hand-ordered manuscript may start with the brand, not the title.
  const positions = new Map();
  for (const g of design.groups)
    for (const i of g.items) {
      const prefix = 'artnow:' + i.line + ':';
      if (typeof i.slot !== 'string' || !i.slot.startsWith(prefix)) continue;
      const n = parseInt(i.slot.slice(prefix.length), 10);
      const values = positions.get(i.line) || [];
      values.push({ n, br: i.slot.endsWith(':br') });
      positions.set(i.line, values);
    }
  const order = new Map();
  for (const [line, items] of positions) {
    const sorted = items.sort((a, b) => a.n - b.n);
    order.set(
      line,
      sorted.filter((item, i) => !i || item.br).map((item) => item.n),
    );
  }
  for (const row of lines) row.order = order.get(row.line)?.shift() ?? Infinity;
  lines.sort((a, b) => a.order - b.order);
  return { lines, keep, fixed };
}

// New manuscript from the independent proof desk. Keep protected extra ids
// stable and use newlines in the note field for additional manuscript rows.
export function replaceManuscript(page, source, originals, lead) {
  const copy = structuredClone(page.copy);
  if (source.lines.length === originals.length && source.lines.every((l, i) => l.value === originals[i]))
    return { copy, lines: source.lines };
  if (source.lines.length === originals.length && source.lines.every((l) => !l.br)) {
    const lines = source.lines.map((l, i) => {
      if (l.extra != null) copy.extras[l.extra].value = originals[i];
      else copy[l.field] = originals[i];
      return { ...l, value: originals[i] };
    });
    return { copy, lines };
  }
  const available = keys.filter((k) => !source.fixed.has('f:' + k));
  if (!available.length) throw Error('正文受保护，请先解锁要替换的文字层。');
  const main = available.shift();
  for (const key of keys) if (!source.fixed.has('f:' + key)) copy[key] = '';
  for (const extra of copy.extras || []) if (!source.fixed.has(extra.id)) extra.off = true;
  const lines = originals.map((value, i) => {
    const field =
      i === lead
        ? main
        : i < lead && available.includes('brand') && !copy.brand
          ? 'brand'
          : !copy.zh && available.includes('zh')
            ? 'zh'
            : available.includes('note')
              ? 'note'
              : available[0];
    if (!field) throw Error('其余文字层已受保护，请先解锁或减少原文。');
    const br = !!copy[field];
    copy[field] += (br ? '\n' : '') + value;
    return { field, line: 'f:' + field, value, br };
  });
  return { copy, lines };
}

export function nativeLayers(doc, lines, font, metrics, lead) {
  let index = 0,
    offset = 0;
  const groups = doc.layers.map(({ text, x, y, size, color, w }, n) => {
    const { line, field, extra, value, br } = lines[index];
    const role = extra == null ? field : 'note';
    const main = lead === index,
      m = metrics(text, size, main);
    const width = Math.max(1, m.actualBoundingBoxLeft + m.actualBoundingBoxRight);
    const height = Math.max(1, m.actualBoundingBoxAscent + m.actualBoundingBoxDescent);
    if (width > w + 0.01 || height > size * 1.2 + 0.01)
      throw Error('当前字体越出文字框，请改用较短的一行。');
    const box = { x, y: y + (size * 1.2 - height) / 2, w: width, h: height };
    const group = {
      name: text,
      dx: 0,
      dy: 0,
      roles: [role],
      bounds: { ...box },
      items: [
        {
          kind: 'text',
          role,
          line,
          field,
          ...(extra != null ? { extra } : {}),
          slot: 'artnow:' + line + ':' + n + (br && !offset ? ':br' : ''),
          value: text,
          x: x + m.actualBoundingBoxLeft,
          y: box.y + m.actualBoundingBoxAscent,
          fontSize: size,
          ...font(main),
          tracking: 0,
          advance: m.width,
          sx: 1,
          align: 'left',
          color,
          box,
        },
      ],
    };
    offset += text.length;
    if (offset === value.length) {
      index++;
      offset = 0;
    }
    return group;
  });
  if (index !== lines.length || offset) throw Error('逐行原文校验失败，请重新排版。');
  return groups;
}
