const NS = 'http://www.w3.org/2000/svg';
const measure = globalThis.document?.createElement('canvas')?.getContext('2d') ?? null;

export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export const uid = () => crypto.randomUUID();
export const copy = (value) => structuredClone(value);
export const html = (value) =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
export const number = (value, fallback = 0) =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;
export const isLocalImage = (src) =>
  typeof src === 'string' && /^data:image\/(?:png|jpeg|webp|gif|avif|svg\+xml)[;,]/i.test(src);
export const PALETTE = ['#141613', '#F6F4EC', '#B9EB84', '#F26834', '#435BDF', '#CB97DD', '#E3FB47'];
export const FONTS = {
  condensed: { display: 'Arial Narrow', body: 'Helvetica Neue', zh: 'PingFang SC' },
  editorial: { display: 'Baskerville', body: 'Georgia', zh: 'Songti SC' },
  grotesk: { display: 'Helvetica Neue', body: 'Arial', zh: 'PingFang SC' },
  mono: { display: 'Menlo', body: 'Menlo', zh: 'PingFang SC' },
};

const fontStack = (fam) => {
  const parts = String(fam || 'Helvetica Neue')
    .split(',')
    .map((v) => v.trim().replace(/^["']|["']$/g, ''))
    .filter(Boolean);
  const fallback = ['PingFang SC', 'Noto Sans CJK SC', 'Microsoft YaHei', 'sans-serif'];
  return [...new Set([...parts, ...fallback])]
    .map((v) =>
      /^(serif|sans-serif|monospace|cursive|fantasy|system-ui)$/.test(v)
        ? v
        : '"' + v.replace(/["\\]/g, '') + '"'
    )
    .join(', ');
};
export function textLines(e) {
  const text = String(e.text ?? ''),
    size = Math.max(1, number(e.fontSize, 48)),
    width = Math.max(1, number(e.w, 400));
  if (!e.wrap || !measure) return text.split(/\r?\n/);
  measure.font = (e.fontWeight || 400) + ' ' + size + 'px ' + fontStack(e.fontFamily);
  const result = [];
  for (const para of text.split(/\r?\n/)) {
    if (!para) {
      result.push('');
      continue;
    }
    const units =
      para.match(/[\u2e80-\u9fff\uf900-\ufaff]|[^\S\n]+|[^\s\u2e80-\u9fff\uf900-\ufaff]+/gu) || [];
    let line = '';
    for (const unit of units) {
      if (
        line &&
        measure.measureText(line + unit).width +
          ((line.length + unit.length) * number(e.tracking) * size) / 100 >
          width
      ) {
        result.push(line.trimEnd());
        line = unit.trimStart();
      } else line += unit;
    }
    result.push(line);
  }
  return result;
}

function verticalColumns(e, size) {
  const lines = String(e.text ?? '').split(/\r?\n/);
  if (!e.wrap) return lines;
  measure.font = `${e.fontWeight || 400} ${size}px ${fontStack(e.fontFamily)}`;
  const limit = Math.max(size, number(e.h, size));
  const gap = (size * number(e.tracking)) / 100;
  const graphemes =
    typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('zh', { granularity: 'grapheme' }) : null;
  return lines.flatMap((line) => {
    const cells = graphemes ? [...graphemes.segment(line)].map((s) => s.segment) : Array.from(line),
      columns = [];
    let value = '',
      length = 0;
    for (const ch of cells) {
      const upright =
        /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\u3000-\u303f\uff00-\uffef\p{Extended_Pictographic}]/u.test(
          ch
        );
      const advance = (upright ? size : measure.measureText(ch).width) + gap;
      if (value && length + advance > limit && !/^[，。、；！？：）》」』】〉]$/u.test(ch)) {
        columns.push(value);
        value = '';
        length = 0;
      }
      value += ch;
      length += advance;
    }
    columns.push(value);
    return columns;
  });
}

function textCurve(e) {
  const anchors = e.anchors || [];
  if (anchors.length > 1) {
    const base = e.anchorSize || { w: e.w, h: e.h },
      sx = base.w ? e.w / base.w : 1,
      sy = base.h ? e.h / base.h : 1;
    const point = (p) => number(p.x) * sx + ' ' + number(p.y) * sy;
    let path = 'M' + point(anchors[0]);
    for (let i = 1; i < anchors.length + (e.closed && anchors.length > 2 ? 1 : 0); i++) {
      const a = anchors[i - 1],
        b = anchors[i % anchors.length];
      path += 'C' + point(a.out || a) + ' ' + point(b.in || b) + ' ' + point(b);
    }
    return path + (e.closed ? 'Z' : '');
  }
  return (
    (e.points || [])
      .map((p, i) => (i ? 'L' : 'M') + number(p[0] ?? p.x) + ' ' + number(p[1] ?? p.y))
      .join(' ') + (e.closed ? 'Z' : '')
  );
}

function textGlyphs(e, mark) {
  const fs = Math.max(1, number(e.fontSize, 48)),
    leading = Math.max(0.15, number(e.lineHeight, 1.12));
  const align = e.align || 'left',
    anchor = { left: 'start', center: 'middle', right: 'end' }[align] || 'start';
  const ink = e.color || '#141613',
    stroke = clamp(number(e.outlineWidth), 0, 100);
  const fill = e.outlineOnly && stroke > 0 ? 'none' : ink;
  const outline =
    stroke > 0
      ? ' stroke="' +
        html(e.outlineColor || ink) +
        '" stroke-width="' +
        stroke +
        '" stroke-linejoin="round" paint-order="stroke fill"'
      : '';
  const attrs =
    'font-family="' +
    html(fontStack(e.fontFamily)) +
    '" font-size="' +
    fs +
    '" font-weight="' +
    html(e.fontWeight || 400) +
    '" fill="' +
    html(fill) +
    '"' +
    outline +
    ' letter-spacing="' +
    (fs * number(e.tracking)) / 100 +
    '"';
  if (e.type === 'pathText' && ((e.points || []).length > 1 || (e.anchors || []).length > 1)) {
    const pathId = 'curve-' + mark;
    return (
      '<defs><path id="' +
      pathId +
      '" d="' +
      textCurve(e) +
      '"/></defs><text ' +
      attrs +
      '><textPath href="#' +
      pathId +
      '" xlink:href="#' +
      pathId +
      '">' +
      html(e.text) +
      '</textPath></text>'
    );
  }
  const vertical = e.writingMode === 'vertical';
  const lines = vertical ? verticalColumns(e, fs) : textLines(e);
  return lines
    .map((line, i) => {
      const length = vertical ? (e.fitWidth ? e.h : 0) : e.lineWidths?.[i] || (e.fitWidth ? e.w : 0);
      const fit =
        length > 0 && line.trim()
          ? ' textLength="' + number(length) + '" lengthAdjust="spacingAndGlyphs"'
          : '';
      const inline = vertical ? number(e.h) : number(e.w);
      const start = align === 'center' ? inline / 2 : align === 'right' ? inline : 0;
      const x = vertical ? number(e.w) - fs / 2 - i * fs * leading : start;
      const y = vertical ? start : i * fs * leading + number(e.inkOffset);
      const orient = vertical
        ? ' writing-mode="vertical-rl" style="writing-mode:vertical-rl;text-orientation:mixed" dominant-baseline="central"'
        : ' dominant-baseline="text-before-edge"';
      return (
        '<text xml:space="preserve" x="' +
        x +
        '" y="' +
        y +
        '"' +
        orient +
        ' text-anchor="' +
        anchor +
        '" ' +
        attrs +
        fit +
        '>' +
        html(line) +
        '</text>'
      );
    })
    .join('');
}

function shape(e) {
  const w = number(e.w),
    h = number(e.h),
    stroke = html(e.stroke || 'none');
  const style =
    'fill="' +
    html(e.fill || 'none') +
    '" stroke="' +
    stroke +
    '" stroke-width="' +
    number(e.strokeWidth) +
    '"';
  if (e.shape === 'cross') {
    const t = Math.min(w, h) * 0.15;
    return (
      '<path d="M0 ' +
      h / 2 +
      'H' +
      w +
      'M' +
      w / 2 +
      ' 0V' +
      h +
      '" fill="none" stroke="' +
      html(e.fill || e.stroke || '#11110f') +
      '" stroke-width="' +
      t +
      '"/>'
    );
  }
  if (e.shape === 'line')
    return (
      '<line x1="0" y1="' +
      h / 2 +
      '" x2="' +
      w +
      '" y2="' +
      h / 2 +
      '" stroke="' +
      html(e.stroke || e.fill || '#141613') +
      '" stroke-width="' +
      Math.max(1, number(e.strokeWidth, 2)) +
      '"/>'
    );
  if (e.shape === 'circle')
    return (
      '<ellipse cx="' +
      w / 2 +
      '" cy="' +
      h / 2 +
      '" rx="' +
      w / 2 +
      '" ry="' +
      h / 2 +
      '" ' +
      style +
      '/>'
    );
  if (e.shape === 'star')
    return (
      '<path transform="scale(' +
      w +
      ' ' +
      h +
      ')" d="M.5 0 Q.57 .41 1 .5 Q.59 .57 .5 1 Q.42 .59 0 .5 Q.43 .42 .5 0Z" fill="' +
      html(e.fill || e.stroke || '#141613') +
      '"/>'
    );
  if (e.shape === 'plate')
    return (
      '<rect width="' +
      w +
      '" height="' +
      h +
      '" fill="' +
      html(e.fill || '#ddd') +
      '" stroke="' +
      stroke +
      '" stroke-width="' +
      number(e.strokeWidth) +
      '"/><path d="M0 0L' +
      w +
      ' ' +
      h +
      'M0 ' +
      h +
      'L' +
      w +
      ' 0" stroke="' +
      stroke +
      '" stroke-width="' +
      Math.max(1, number(e.strokeWidth, 1)) +
      '"/>'
    );
  return (
    '<rect width="' +
    w +
    '" height="' +
    h +
    '" rx="' +
    clamp(number(e.radius), 0, Math.min(w, h) / 2) +
    '" ' +
    style +
    '/>'
  );
}

function elementMarkup(e, index, interactive, prefix) {
  if (e.hidden) return '';
  const w = Math.max(0.001, number(e.w, 1)),
    h = Math.max(0.001, number(e.h, 1));
  const mark = prefix + 'e' + index;
  let inner = '';
  if (e.type === 'text' || e.type === 'pathText') inner = textGlyphs(e, mark);
  else if (e.type === 'shape') inner = shape(e);
  else if (e.type === 'image' && isLocalImage(e.src)) {
    const clip = 'clip-' + mark;
    const frame =
      e.mask === 'ellipse'
        ? '<ellipse cx="' + w / 2 + '" cy="' + h / 2 + '" rx="' + w / 2 + '" ry="' + h / 2 + '"/>'
        : '<rect width="' + w + '" height="' + h + '" rx="' + number(e.radius) + '"/>';
    inner =
      '<defs><clipPath id="' +
      clip +
      '">' +
      frame +
      '</clipPath></defs><g clip-path="url(#' +
      clip +
      ')"><image href="' +
      html(e.src) +
      '" xlink:href="' +
      html(e.src) +
      '" x="' +
      number(e.cropX) +
      '" y="' +
      number(e.cropY) +
      '" width="' +
      w * number(e.cropZoom, 1) +
      '" height="' +
      h * number(e.cropZoom, 1) +
      '" preserveAspectRatio="xMidYMid slice"/></g>';
  }
  const hit =
    interactive && !e.locked
      ? '<rect width="' + w + '" height="' + h + '" fill="transparent" pointer-events="all"/>'
      : '';
  const id = interactive ? ' data-element="' + html(e.id) + '"' : '';
  const mirror =
    e.flipX || e.flipY
      ? ' translate(' +
        (e.flipX ? w : 0) +
        ' ' +
        (e.flipY ? h : 0) +
        ') scale(' +
        (e.flipX ? -1 : 1) +
        ' ' +
        (e.flipY ? -1 : 1) +
        ')'
      : '';
  return (
    '<g' +
    id +
    ' transform="translate(' +
    number(e.x) +
    ' ' +
    number(e.y) +
    ') rotate(' +
    number(e.rotation) +
    ' ' +
    w / 2 +
    ' ' +
    h / 2 +
    ')' +
    mirror +
    '" opacity="' +
    clamp(number(e.opacity, 1), 0, 1) +
    '"' +
    (interactive && e.locked ? ' pointer-events="none"' : '') +
    '>' +
    hit +
    inner +
    '</g>'
  );
}

export function gridGeometry(doc) {
  const g = doc.grid?.locked ? doc.grid : doc.meta || {};
  const columns = clamp(Math.round(number(g.columns, 6)), 1, 16);
  const margin = clamp(number(g.margin, doc.width * 0.04), 0, Math.min(doc.width, doc.height) * 0.49);
  const gutter = clamp(
    number(g.gutter, doc.width * 0.012),
    0,
    (doc.width - 2 * margin) / Math.max(1, columns)
  );
  const col = (doc.width - 2 * margin - (columns - 1) * gutter) / columns;
  return {
    columns,
    margin,
    gutter,
    col,
    rows: doc.grid?.locked ? 16 : Math.max(1, Math.round(number(g.rows, 4))),
  };
}

export function gridMarkup(doc, scale = 1) {
  const { columns, margin: m, gutter: g, col: c, rows } = gridGeometry(doc);
  let lines = '';
  for (let i = 0; i < columns; i++) {
    const x = m + (c + g) * i;
    lines +=
      '<path d="M' +
      x +
      ' ' +
      m +
      'V' +
      (doc.height - m) +
      'M' +
      (x + c) +
      ' ' +
      m +
      'V' +
      (doc.height - m) +
      '"/>';
  }
  for (let i = 0; i <= rows; i++) {
    const y = m + (i * (doc.height - 2 * m)) / rows;
    lines += '<path d="M' + m + ' ' + y + 'H' + (doc.width - m) + '"/>';
  }
  return (
    '<g pointer-events="none" fill="none" stroke="#68be83" stroke-opacity=".64" stroke-width="' +
    0.8 / scale +
    '">' +
    lines +
    '</g>'
  );
}
export function artwork(
  doc,
  {
    interactive = false,
    guides = false,
    scale = 1,
    overlay = '',
    transparent = false,
    only = null,
    view = null,
    prefix = '',
  } = {}
) {
  const rect = view || { x: 0, y: 0, w: doc.width, h: doc.height };
  const root =
    'xmlns="' +
    NS +
    '" xmlns:xlink="http://www.w3.org/1999/xlink" width="' +
    rect.w +
    '" height="' +
    rect.h +
    '" viewBox="' +
    [rect.x, rect.y, rect.w, rect.h].join(' ') +
    '"';
  const paper = transparent
    ? ''
    : '<rect width="' +
      doc.width +
      '" height="' +
      doc.height +
      '" fill="' +
      html(doc.paper || '#f6f4ec') +
      '"/>';
  const elements = doc.elements
    .map((e, i) =>
      !only || only.has(e.id)
        ? elementMarkup(e, i, interactive, String(prefix).replace(/[^a-zA-Z0-9_-]/g, ''))
        : ''
    )
    .join('');
  const fontStyle = (doc.fonts || [])
    .filter(
      (f) =>
        typeof f.name === 'string' &&
        typeof f.src === 'string' &&
        /^data:[-+.\w/]+;base64,[A-Za-z0-9+/=]+$/.test(f.src)
    )
    .map(
      (f) =>
        '@font-face{font-family:"' +
        f.name.replace(/[^\p{L}\p{N} ._-]/gu, '') +
        '";src:url(' +
        f.src +
        ')}'
    )
    .join('');
  const defs = fontStyle ? '<defs><style>' + fontStyle + '</style></defs>' : '';
  return (
    '<svg ' +
    root +
    ' role="img" aria-label="' +
    html(doc.name || '海报画布') +
    '">' +
    defs +
    paper +
    elements +
    (guides ? gridMarkup(doc, scale) : '') +
    overlay +
    '</svg>'
  );
}
export function bounds(elements) {
  if (!elements.length) return null;
  const pts = elements.flatMap((e) => {
    const ang = (number(e.rotation) * Math.PI) / 180,
      c = Math.cos(ang),
      s = Math.sin(ang),
      cx = e.x + e.w / 2,
      cy = e.y + e.h / 2;
    return [
      [-e.w / 2, -e.h / 2],
      [e.w / 2, -e.h / 2],
      [-e.w / 2, e.h / 2],
      [e.w / 2, e.h / 2],
    ].map(([x, y]) => [cx + x * c - y * s, cy + x * s + y * c]);
  });
  const x = Math.min(...pts.map((p) => p[0])),
    y = Math.min(...pts.map((p) => p[1]));
  return { x, y, w: Math.max(...pts.map((p) => p[0])) - x, h: Math.max(...pts.map((p) => p[1])) - y };
}
export function readData(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('文件读取失败'));
    r.readAsDataURL(file);
  });
}
export async function loadImage(src) {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}
export async function samplePhoto(src) {
  const img = await loadImage(src),
    c = document.createElement('canvas');
  c.width = 120;
  c.height = 160;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0, c.width, c.height);
  return {
    src,
    width: img.naturalWidth,
    height: img.naturalHeight,
    samples: {
      width: c.width,
      height: c.height,
      data: Array.from(ctx.getImageData(0, 0, c.width, c.height).data),
    },
  };
}
export async function raster(svg, w, h) {
  await document.fonts.ready;
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' }),
    url = URL.createObjectURL(blob);
  try {
    const img = await loadImage(url),
      c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w));
    c.height = Math.max(1, Math.round(h));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/png');
  } finally {
    URL.revokeObjectURL(url);
  }
}
export function download(data, name, type) {
  const a = document.createElement('a'),
    url =
      typeof data === 'string' && data.startsWith('data:')
        ? data
        : URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  if (url.startsWith('blob:')) setTimeout(() => URL.revokeObjectURL(url), 1500);
}
