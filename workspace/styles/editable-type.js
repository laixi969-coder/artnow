// Adapted from the portable ojo-editable-type proof. Source pixels, top-left boxes.
import { breakLines, columnWidth, splitsRun } from './line-break.js';

const color = (v) => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);
const line = (v) =>
  typeof v === 'string' && v.trim() && !/[\x00-\x1f\u2028\u2029\uFFFE\uFFFF\uD800-\uDFFF]/u.test(v);
const escapeXml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const overlaps = ([a, b, c, d], [x, y, w, h]) => x < a + c && a < x + w && y < b + d && b < y + h;
const eps = 1e-6;
export const font = 'PingFang SC, Noto Sans CJK SC, sans-serif';

function estimated(text, size) {
  const em = [...text].reduce((sum, c) => sum + (/[0-9]/.test(c) ? 0.7 : c === ' ' ? 0.4 : 1), 0);
  return 1.05 * em * size;
}

function bounds(box, width, height) {
  if (!Array.isArray(box) || box.length !== 4 || !box.every(Number.isFinite))
    throw Error('禁入框与文字框都需要 x、y、宽、高。');
  const [x, y, w, h] = box;
  if (x < 0 || y < 0 || w <= 0 || h <= 0 || x + w > width + eps || y + h > height + eps)
    throw Error('越界或空框 ' + box);
}

function checkPage({ width, height, background, avoid }, originals) {
  if (
    ![width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 32768) ||
    !color(background) ||
    !Array.isArray(avoid) ||
    avoid.length > 128
  )
    throw Error('请补充有效的画幅宽高、六位背景色和禁入框数组。');
  avoid.forEach((box) => bounds(box, width, height));
  if (!Array.isArray(originals) || !originals.length || originals.length > 24 || !originals.every(line))
    throw Error('请补充 1 至 24 条单行原文，每条都要有文字。');
}

// Recheck the finished document independently, including hand-edited JSON passed to the CLI.
export function proof(doc, originals, measure) {
  if (doc?.error) throw Error(String(doc.error));
  if (!doc || typeof doc !== 'object') throw Error('请提供排样 JSON。');
  checkPage(doc, originals);
  const { width, height, background, avoid, layers } = doc;
  if (!Array.isArray(layers) || !layers.length || layers.length > 24) throw Error('需要 1 至 24 层。');
  const used = [...avoid];
  let row = 0,
    content = '';
  const svg = layers.map(({ text, x, y, w, size, color: ink }, i) => {
    const id = 'line-' + (i + 1);
    if (!line(text) || !color(ink) || !Number.isFinite(size) || size <= 0)
      throw Error('检查单行文案、字号与颜色 ' + id);
    const box = [x, y, w, 1.2 * size];
    bounds(box, width, height);
    if (used.some((area) => overlaps(area, box))) throw Error('文字框相交或覆盖禁入框 ' + id);
    used.push(box);
    if (Math.max(estimated(text, size), measure?.(text, size) || 0) > w + eps)
      throw Error('字宽超限 ' + id);
    content += text;
    if (!originals[row]?.startsWith(content)) throw Error('文案与逐条原文不符 ' + id);
    if (content === originals[row]) {
      row++;
      content = '';
    } else if (splitsRun(originals[row], content.length)) throw Error('断行分开了金额、型号或标点 ' + id);
    return (
      '<text id="' +
      id +
      '" xml:space="preserve" x="' +
      x +
      '" y="' +
      (y + size) +
      '" fill="' +
      ink +
      '" font-size="' +
      size +
      '" font-family="' +
      font +
      '" font-weight="600">' +
      escapeXml(text) +
      '</text>'
    );
  });
  if (row !== originals.length || content) throw Error('文案与原文不符。');
  return [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      height +
      '" viewBox="0 0 ' +
      width +
      ' ' +
      height +
      '">',
    '<rect width="100%" height="100%" fill="' + background + '"/>',
    ...svg,
    '</svg>',
  ].join('\n');
}

export function grid(width, { left, right, columns, gutter, span }) {
  if (
    ![width, left, right, gutter].every((n) => Number.isFinite(n) && n >= 0) ||
    !Number.isInteger(columns) ||
    !Number.isInteger(span) ||
    columns > 64 ||
    span < 1 ||
    span > columns
  )
    throw Error('检查左右边距、列数、跨列数和沟宽。');
  const column = columnWidth(width, left, right, columns, gutter);
  if (column <= 0) throw Error('边距和沟宽占满了画幅。');
  return {
    column,
    spanWidth: span * column + (span - 1) * gutter,
    total: left + columns * column + (columns - 1) * gutter + right,
  };
}

export function titleWidth(width, left, right, price, gap) {
  if (
    ![width, left, right, price, gap].every((n) => Number.isFinite(n) && n >= 0) ||
    width <= left + right + price + gap
  )
    throw Error('标题没有可用宽度，请调整边距或把价格另起一行。');
  return width - left - right - price - gap;
}

// Fit entire lines into free horizontal intervals. Try semantic breaks before smaller type.
// Obstacles can clip a line from either side or split its available space in two.
function openings(start, end, y, h, avoid) {
  let slots = [[start, end]];
  for (const [x, top, w, height] of avoid) {
    if (top >= y + h || top + height <= y) continue;
    slots = slots
      .flatMap(([l, r]) => [
        [l, Math.min(x, r)],
        [Math.max(l, x + w), r],
      ])
      .filter(([l, r]) => r > l);
  }
  return slots.sort(([l, r], [a, b]) => b - a - (r - l));
}

export function typesetLines({
  width,
  height,
  originals,
  avoid = [],
  background = '#F6F1E6',
  ink = '#192725',
  accent = ink,
  lead = 0,
  align = '左对齐',
  keep = [],
  measure,
  frame,
  layout,
}) {
  const page = { width, height, background, avoid };
  checkPage(page, originals);
  if (
    !color(ink) ||
    !color(accent) ||
    !Number.isInteger(lead) ||
    !originals[lead] ||
    !['左对齐', '居中', '右对齐'].includes(align)
  )
    throw Error('请检查主行、对齐与文字颜色。');
  const side = Math.min(width, height),
    inset = Math.round(side * (layout?.inset ?? 0.06));
  const left = frame?.left ?? inset,
    end = width - (frame?.right ?? inset);
  const guides = frame && grid(width, frame);
  const span = guides?.spanWidth;
  const min = Math.max(8, Math.round(side * 0.018));
  const compact = !frame && originals.length <= 5;
  // Try the same scale for all lines so shrinking a long label never reverses the hierarchy.
  for (let base = Math.max(min, Math.round(side * (layout?.base ?? 0.05))); ; base = Math.max(min, Math.floor(base * 0.9))) {
    let y = inset;
    const layers = [];
    const fits = originals.every((source, index) => {
      const factor = layout?.scales?.[index] ?? (index === lead ? (compact ? 2.15 : 1.75) : 1);
      const size = Math.max(min, Math.round(base * factor));
      const h = Math.ceil(1.2 * size);
      const advance = (s) => Math.max(estimated(s, size), measure?.(s, size) || 0);
      let rest = source;
      while (rest) {
        if (layers.length === 24 || y + h > height - inset) return false;
        const areas = openings(left, end, y, h, avoid);
        let placed = false;
        for (const [start, r] of areas) {
          const pitch = frame && guides.column + frame.gutter;
          const l = frame ? left + Math.ceil((start - left) / pitch) * pitch : start;
          if (l >= r) continue;
          const room = Math.min(r - l, index === lead && span ? span : Infinity);
          const text = breakLines(rest, room, advance, keep)[0];
          const w = Math.ceil(advance(text));
          if (!text.trim() || w > room) continue;
          const x = align === '居中' ? (l + r - w) / 2 : align === '右对齐' ? r - w : l;
          layers.push({ text, x, y, w, size, color: index === lead ? ink : accent });
          rest = rest.slice(text.length);
          y += h + Math.ceil(base * (rest ? 0.12 : 0.5));
          placed = true;
          break;
        }
        if (!placed) {
          const bottom = Math.min(
            ...avoid.filter(([, t, , d]) => t < y + h && t + d > y).map(([, t, , d]) => t + d),
          );
          if (!Number.isFinite(bottom)) return false;
          y = Math.ceil(bottom);
        }
      }
      return true;
    });
    if (fits) {
      // Centre short copy optically as a group only if every protected rectangle remains clear.
      if (layout || compact) {
        const last = layers[layers.length - 1];
        const dy = Math.floor((height - last.y - last.size * 1.2 - inset) * (layout?.anchor ?? 0.42));
        if (
          dy > 0 &&
          layers.every((l) => avoid.every((b) => !overlaps(b, [l.x, l.y + dy, l.w, l.size * 1.2])))
        )
          for (const layer of layers) layer.y += dy;
      }
      const doc = { ...page, layers };
      return { doc, svg: proof(doc, originals, measure) };
    }
    if (base === min) throw Error('可读字号下排不下全部原文。请扩展画幅或调整禁入框，最多 24 层。');
  }
}
