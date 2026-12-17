// Keep source offsets intact. Only the poster renderer trims whitespace at a visual break.
const words = new Intl.Segmenter('zh', { granularity: 'word' });
const protectedRun =
  /(?:(?:[¥￥$€£]|CNY|RMB|USD|HK\$)[ \u00a0]*)?\d+(?:[.,:/-]\d+)*(?:[ \u00a0]*(?:元|万|折|件|人|杯|克|毫升|千克|公斤|km|kg|ml|mm|cm|px|mg|g|m|L|%|％|℃|°C))?|[A-Za-z]+[A-Za-z0-9]*(?:[-._/+&][A-Za-z0-9]+)*/gi;
const closing = /^[，。！？；：、）》」』】”’),.:!?%…]/u;
const opening = /[（《「『【(“‘]$/u;

export function singleTail(text) {
  return [...text.replace(/[，。！？；：、）》」』】”’),.:!?%…\s]/gu, '')].length === 1;
}

export function splitsRun(text, index) {
  return (
    [...text.matchAll(protectedRun)].some((m) => m.index < index && m.index + m[0].length > index) ||
    closing.test(text.slice(index).trimStart()) ||
    opening.test(text.slice(0, index).trimEnd())
  );
}

export function breakLines(text, width, measure, keep = []) {
  const pieces = [];
  const fixed = keep.filter(Boolean).sort((a, b) => b.length - a.length);
  const pattern = fixed.length
    ? new RegExp(
        fixed.map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + '|' + protectedRun.source,
        'gi',
      )
    : protectedRun;
  let offset = 0;
  function add(segment) {
    const prev = pieces[pieces.length - 1];
    if (
      prev &&
      (!text.slice(prev.start, offset).trim() ||
        !segment.trim() ||
        closing.test(segment) ||
        opening.test(text.slice(prev.start, offset).trimEnd()))
    )
      prev.end += segment.length;
    else pieces.push({ start: offset, end: offset + segment.length });
    offset += segment.length;
  }
  function plain(chunk) {
    for (const { segment } of words.segment(chunk)) add(segment);
  }
  for (const match of text.matchAll(pattern)) {
    plain(text.slice(offset, match.index));
    add(match[0]);
  }
  plain(text.slice(offset));
  const rows = [];
  let first = 0;
  for (let i = 1; i < pieces.length; i++) {
    const current = text.slice(pieces[first].start, pieces[i].end);
    if (measure(current) <= width) continue;
    let cut = i;
    // Prefer a nearby phrase boundary over a lone final character (including its punctuation).
    if (i === pieces.length - 1 && i > first + 1 && singleTail(text.slice(pieces[i].start))) {
      for (let j = i - 1; j > first; j--) {
        if (measure(text.slice(pieces[j].start)) > width) break;
        if (j === i - 1) cut = j;
        if (/[，。！？；：、,:!?]$/u.test(text.slice(0, pieces[j].start).trimEnd())) {
          cut = j;
          break;
        }
      }
    }
    rows.push(text.slice(pieces[first].start, pieces[cut].start));
    first = cut;
  }
  rows.push(text.slice(pieces[first]?.start || 0));
  return rows;
}

export function columnWidth(width, left, right, columns, gutter) {
  return (width - left - right - gutter * (columns - 1)) / columns;
}
