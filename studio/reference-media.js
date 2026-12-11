// Identify separable non-type regions on a reference, then sample full-resolution crops locally.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hex = (rgb) =>
  '#' +
  rgb
    .map((c) => Math.round(c).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
const rgbFrom = (s) =>
  /^#[\da-f]{6}$/i.test(s || '')
    ? [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16))
    : [255, 255, 255];
const diff = (r, g, b, v) => Math.max(Math.abs(r - v[0]), Math.abs(g - v[1]), Math.abs(b - v[2]));
function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}
function dimensions(box, W, H) {
  let [x, y, w, h] = [box?.x, box?.y, box?.w, box?.h].map(Number);
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null;
  if (box.pixel || Math.max(x, y, w, h) > 1.05) {
    x /= W;
    w /= W;
    y /= H;
    h /= H;
  }
  const left = clamp(x, 0, 1),
    top = clamp(y, 0, 1),
    right = clamp(x + w, 0, 1),
    bottom = clamp(y + h, 0, 1);
  return right > left && bottom > top ? { x: left, y: top, w: right - left, h: bottom - top } : null;
}
function ranges(lines, W, H, region = { x: 0, y: 0, w: 1, h: 1 }) {
  return lines.flatMap((b) => {
    const px = Math.max(0.0012, Math.min(b.w * 0.06, b.h * 0.15)),
      py = Math.max(0.0015, Math.min(b.h * 0.14, 0.013));
    const x0 = clamp(Math.floor(((b.x - px - region.x) / region.w) * W), 0, W),
      x1 = clamp(Math.ceil(((b.x + b.w + px - region.x) / region.w) * W), 0, W);
    const y0 = clamp(Math.floor(((b.y - py - region.y) / region.h) * H), 0, H),
      y1 = clamp(Math.ceil(((b.y + b.h + py - region.y) / region.h) * H), 0, H);
    return x0 < x1 && y0 < y1 ? [{ x0, y0, x1, y1 }] : [];
  });
}
function maskRanges(boxes, W, H) {
  const mask = new Uint8Array(W * H);
  for (const b of boxes) for (let y = b.y0; y < b.y1; y++) mask.fill(1, y * W + b.x0, y * W + b.x1);
  return mask;
}
function topology(sample, lines, paper) {
  const W = sample.width,
    H = sample.height,
    N = W * H,
    raw = sample.data;
  const colors = new Uint8Array(N * 3),
    blocked = maskRanges(ranges(lines, W, H), W, H);
  const owner = new Int32Array(N).fill(-1),
    queue = new Int32Array(N);
  let end = 0;
  for (let i = 0; i < N; i++) {
    const a = raw[i * 4 + 3] / 255;
    for (let k = 0; k < 3; k++) colors[i * 3 + k] = raw[i * 4 + k] * a + paper[k] * (1 - a);
    if (!blocked[i]) {
      owner[i] = i;
      queue[end++] = i;
    }
  }
  if (!end) return [];
  function adjacent(i, visit) {
    if (i % W) visit(i - 1);
    if (i % W < W - 1) visit(i + 1);
    if (i >= W) visit(i - W);
    if (i < N - W) visit(i + W);
  }
  for (let at = 0; at < end; at++) {
    const i = queue[at];
    adjacent(i, (j) => {
      if (owner[j] < 0) {
        owner[j] = owner[i];
        queue[end++] = j;
      }
    });
  }
  for (let i = 0; i < N; i++)
    if (blocked[i]) {
      const c = owner[i] * 3;
      colors.set(colors.subarray(c, c + 3), i * 3);
    }
  const at = (i, rgb) => diff(colors[i * 3], colors[i * 3 + 1], colors[i * 3 + 2], rgb);
  const pixel = (i) => Array.from(colors.subarray(i * 3, i * 3 + 3));
  const active = new Uint8Array(N),
    border = [0, 0, 0, 0],
    sideTotal = [0, 0, 0, 0],
    palette = new Map();
  let total = 0,
    valid = 0;
  for (let i = 0; i < N; i++) {
    const x = i % W,
      y = Math.floor(i / W);
    active[i] = +(at(i, paper) > 19);
    if (blocked[i]) continue;
    valid++;
    total += active[i];
    const b = (colors[i * 3] >> 4) * 256 + (colors[i * 3 + 1] >> 4) * 16 + (colors[i * 3 + 2] >> 4);
    palette.set(b, (palette.get(b) || 0) + 1);
    const sides = [x < 0.035 * W, x > 0.965 * W - 1, y < 0.035 * H, y > 0.965 * H - 1];
    sides.forEach((yes, s) => {
      if (yes) {
        sideTotal[s]++;
        border[s] += active[i];
      }
    });
  }
  const density = total / Math.max(1, valid),
    edgeCoverage = border.map((b, i) => b / Math.max(1, sideTotal[i]));
  const paletteMass = [...palette.values()].sort((a, b) => b - a),
    top4 = paletteMass.slice(0, 4).reduce((a, b) => a + b, 0) / valid;
  const full = { kind: 'photo', x: 0, y: 0, w: 1, h: 1, full: true };
  const variedEdges = edgeCoverage.filter((n) => n > 0.44).length;
  if (
    (density > 0.65 && variedEdges >= 3 && top4 < 0.72) ||
    (density > 0.54 && variedEdges === 4 && top4 < 0.52)
  )
    return [full];
  function components(mask, compatible, each) {
    const seen = new Uint8Array(N);
    for (let start = 0; start < N; start++) {
      if (!mask[start] || seen[start]) continue;
      let head = 0,
        count = 1,
        x0 = start % W,
        x1 = x0,
        y0 = Math.floor(start / W),
        y1 = y0;
      queue[0] = start;
      seen[start] = 1;
      while (head < count) {
        const i = queue[head++],
          x = i % W,
          y = Math.floor(i / W);
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
        adjacent(i, (j) => {
          if (!seen[j] && mask[j] && compatible(start, j)) {
            seen[j] = 1;
            queue[count++] = j;
          }
        });
      }
      each({
        x0,
        y0,
        x1: x1 + 1,
        y1: y1 + 1,
        w: x1 - x0 + 1,
        h: y1 - y0 + 1,
        count,
        ids: queue.subarray(0, count),
      });
    }
  }
  function sharpSides(b, color) {
    let good = 0;
    for (const [side, edge] of [
      [0, b.x0],
      [1, b.x1],
      [2, b.y0],
      [3, b.y1],
    ]) {
      const vertical = side < 2,
        outer = side === 0 || side === 2 ? edge - 2 : edge + 1,
        limit = vertical ? W : H;
      if (outer < 0 || outer >= limit) {
        good++;
        continue;
      }
      const length = vertical ? b.h : b.w;
      let n = 0,
        contrast = 0;
      for (let l = Math.floor(length * 0.08); l < length * 0.92; l++) {
        const i = vertical ? (b.y0 + l) * W + outer : outer * W + b.x0 + l;
        if (blocked[i]) continue;
        n++;
        if (at(i, color) > 20) contrast++;
      }
      if (n >= 2 && contrast / n > 0.64) good++;
    }
    return good;
  }
  const shapes = [],
    reserved = new Uint8Array(N);
  components(
    active,
    (i, j) =>
      Math.max(
        Math.abs(colors[i * 3] - colors[j * 3]),
        Math.abs(colors[i * 3 + 1] - colors[j * 3 + 1]),
        Math.abs(colors[i * 3 + 2] - colors[j * 3 + 2])
      ) <= 11,
    (b) => {
      if (b.w < W * 0.045 || b.h < H * 0.026 || b.count < N * 0.007 || b.count / (b.w * b.h) < 0.935)
        return;
      let n = 0;
      const mean = [0, 0, 0];
      for (const i of b.ids)
        if (!blocked[i]) {
          n++;
          for (let k = 0; k < 3; k++) mean[k] += colors[i * 3 + k];
        }
      if (n < b.w * b.h * 0.1) return;
      const fill = mean.map((v) => v / n);
      let tight = 0;
      for (const i of b.ids) if (!blocked[i] && at(i, fill) < 5.5) tight++;
      if (tight / n < 0.88 || sharpSides(b, fill) < 3) return;
      shapes.push({ kind: 'color', x: b.x0 / W, y: b.y0 / H, w: b.w / W, h: b.h / H, fill: hex(fill) });
      for (let y = b.y0; y < b.y1; y++) reserved.fill(1, y * W + b.x0, y * W + b.x1);
    }
  );
  const body = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    if (!active[i] || reserved[i]) continue;
    const x = i % W,
      y = Math.floor(i / W);
    let n = 0;
    for (let yy = Math.max(0, y - 1); yy <= Math.min(H - 1, y + 1); yy++)
      for (let xx = Math.max(0, x - 1); xx <= Math.min(W - 1, x + 1); xx++) {
        const p = yy * W + xx;
        n += active[p] && !reserved[p];
      }
    if (n >= 3) body[i] = 1;
  }
  const images = [];
  components(
    body,
    () => true,
    (b) => {
      if (
        b.w < W * 0.05 ||
        b.h < H * 0.045 ||
        b.w * b.h < N * 0.012 ||
        b.count < N * 0.004 ||
        b.count / (b.w * b.h) < 0.11
      )
        return;
      const x0 = Math.max(0, b.x0 - 1),
        y0 = Math.max(0, b.y0 - 1),
        x1 = Math.min(W, b.x1 + 1),
        y1 = Math.min(H, b.y1 + 1);
      const nearFull = x0 < W * 0.018 && y0 < H * 0.018 && x1 > W * 0.982 && y1 > H * 0.982;
      images.push(
        nearFull && density > 0.6 && !shapes.length
          ? full
          : { kind: 'photo', x: x0 / W, y: y0 / H, w: (x1 - x0) / W, h: (y1 - y0) / H }
      );
    }
  );
  // Fold a disconnected highlight or island already covered by the same photograph into its crop.
  images.sort((a, b) => b.w * b.h - a.w * a.h);
  const unique = images.filter(
    (a, i) =>
      !images
        .slice(0, i)
        .some((b) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h)
  );
  return [...shapes, ...unique].sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 24);
}

// Resolve a coarse sampled boundary against the original so a standalone crop does not carry a paper border.
function refineRegion(box, raster, paper, coarse) {
  if (box.full) return box;
  const W = raster.width,
    H = raster.height,
    data = raster.data,
    reference = box.kind === 'color' ? rgbFrom(box.fill) : paper;
  function location(axis, low) {
    const horizontal = axis === 'x',
      len = horizontal ? W : H,
      opposite = horizontal ? H : W;
    const start = horizontal ? box.x : box.y,
      size = horizontal ? box.w : box.h,
      other = horizontal ? box.y : box.x,
      otherSize = horizontal ? box.h : box.w;
    const edge = Math.round((start + (low ? 0 : size)) * len);
    const radius = Math.max(3, Math.ceil((len / (horizontal ? coarse.width : coarse.height)) * 2));
    const first = clamp(Math.floor((other + otherSize * 0.13) * opposite), 0, opposite - 1),
      last = clamp(Math.ceil((other + otherSize * 0.87) * opposite), first + 1, opposite);
    function fraction(coord) {
      let match = 0,
        total = 0;
      const stride = Math.max(1, Math.floor((last - first) / 90));
      for (let j = first; j < last; j += stride) {
        const i = (horizontal ? j * W + coord : coord * W + j) * 4,
          d = diff(data[i], data[i + 1], data[i + 2], reference);
        if (box.kind === 'color' ? d < 13 : d > 22) match++;
        total++;
      }
      return match / Math.max(1, total);
    }
    const sign = low ? 1 : -1;
    const outer = clamp(edge - sign * radius + (low ? 0 : -1), 0, len - 1);
    if (fraction(outer) > 0.16 && outer !== 0 && outer !== len - 1) return edge / len;
    for (let step = 0; step <= 2 * radius; step++) {
      const i = outer + sign * step;
      if (i < 0 || i >= len) break;
      if (fraction(i) > (box.kind === 'color' ? 0.57 : 0.36)) return (i + (low ? 0 : 1)) / len;
    }
    return edge / len;
  }
  const x = location('x', true),
    y = location('y', true),
    x1 = location('x', false),
    y1 = location('y', false);
  return x1 > x && y1 > y ? { ...box, x, y, w: x1 - x, h: y1 - y } : box;
}

// Reconstruct only masked OCR strips from surrounding clean pixels on this crop.
function restoreLetters(ctx, W, H, boxes) {
  if (!boxes.length) return true;
  const mask = maskRanges(boxes, W, H),
    N = W * H;
  let pixels = 0;
  for (const m of mask) pixels += m;
  if (pixels === N) return false;
  const frame = ctx.getImageData(0, 0, W, H),
    src = frame.data.slice(),
    dst = frame.data;
  const left = new Int16Array(N).fill(-1),
    right = new Int16Array(N).fill(-1),
    up = new Int16Array(N).fill(-1),
    down = new Int16Array(N).fill(-1);
  for (let y = 0; y < H; y++) {
    let near = -1;
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      if (!mask[i]) near = x;
      else left[i] = near;
    }
    near = -1;
    for (let x = W - 1; x >= 0; x--) {
      const i = y * W + x;
      if (!mask[i]) near = x;
      else right[i] = near;
    }
  }
  for (let x = 0; x < W; x++) {
    let near = -1;
    for (let y = 0; y < H; y++) {
      const i = y * W + x;
      if (!mask[i]) near = y;
      else up[i] = near;
    }
    near = -1;
    for (let y = H - 1; y >= 0; y--) {
      const i = y * W + x;
      if (!mask[i]) near = y;
      else down[i] = near;
    }
  }
  for (let i = 0; i < N; i++)
    if (mask[i]) {
      const x = i % W,
        y = Math.floor(i / W),
        out = [0, 0, 0, 0];
      let sum = 0;
      const add = (dx, dy, distance) => {
        const k = (dy * W + dx) * 4,
          weight = 1 / (distance + 0.75) ** 1.5;
        sum += weight;
        for (let c = 0; c < 4; c++) out[c] += src[k + c] * weight;
      };
      if (left[i] >= 0) add(left[i], y, x - left[i]);
      if (right[i] >= 0) add(right[i], y, right[i] - x);
      if (up[i] >= 0) add(x, up[i], y - up[i]);
      if (down[i] >= 0) add(x, down[i], down[i] - y);
      if (!sum) {
        // A cross-shaped OCR mask can cover a complete row and column at once.
        for (let rad = 2; !sum && rad < 2 * Math.max(W, H); rad *= 2)
          for (const sx of [-1, 1])
            for (const sy of [-1, 1]) {
              const xx = clamp(x + sx * rad, 0, W - 1),
                yy = clamp(y + sy * rad, 0, H - 1);
              if (!mask[yy * W + xx]) add(xx, yy, rad);
            }
      }
      if (!sum) return false;
      for (let c = 0; c < 4; c++) dst[i * 4 + c] = out[c] / sum;
    }
  ctx.putImageData(frame, 0, 0);
  return true;
}
export async function referenceMedia(ocr, photo, ref) {
  const width = Number(ref?.width),
    height = Number(ref?.height);
  if (!photo || !(width > 0 && height > 0)) return { elements: [], notes: [] };
  let source;
  if (typeof photo.src === 'string' && /^(?:data:image\/|blob:)/i.test(photo.src)) {
    try {
      const im = new Image();
      im.src = photo.src;
      await im.decode();
      source = im;
    } catch {}
  }
  const fallback = photo.samples;
  if (
    !source &&
    fallback?.width > 0 &&
    fallback?.height > 0 &&
    fallback.data?.length === fallback.width * fallback.height * 4
  ) {
    source = canvas(fallback.width, fallback.height);
    source
      .getContext('2d')
      .putImageData(
        new ImageData(Uint8ClampedArray.from(fallback.data), fallback.width, fallback.height),
        0,
        0
      );
  }
  if (!source) return { elements: [], notes: ['没有可用于提取图片区域的本地像素。'] };
  const sourceW = source.naturalWidth || source.width,
    sourceH = source.naturalHeight || source.height;
  const W = Number(ocr?.width) || Number(photo.width) || sourceW,
    H = Number(ocr?.height) || Number(photo.height) || sourceH;
  const lines = (ocr?.lines || [])
    .map((b) => dimensions(ocr.coordinateSystem === 'pixels' ? { ...b, pixel: true } : b, W, H))
    .filter(Boolean);
  let sample = fallback;
  if (
    !sample?.data ||
    sample.width < 32 ||
    sample.height < 32 ||
    sample.width * sample.height > 70000 ||
    sample.data.length !== sample.width * sample.height * 4
  ) {
    const scale = Math.min(1, 200 / Math.max(sourceW, sourceH)),
      c = canvas(Math.max(1, Math.round(sourceW * scale)), Math.max(1, Math.round(sourceH * scale)));
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, c.width, c.height);
    sample = ctx.getImageData(0, 0, c.width, c.height);
  }
  const paper = rgbFrom(ref.paper);
  let regions = topology(sample, lines, paper);
  if (regions.some((b) => !b.full)) {
    const scale = Math.min(1, 1000 / Math.max(sourceW, sourceH)),
      preview = canvas(
        Math.max(1, Math.round(sourceW * scale)),
        Math.max(1, Math.round(sourceH * scale))
      );
    const ctx = preview.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, preview.width, preview.height);
    const raster = ctx.getImageData(0, 0, preview.width, preview.height);
    regions = regions.map((b) => refineRegion(b, raster, paper, sample));
    preview.width = preview.height = 1;
  }
  const elements = [],
    notes = [];
  let patched = false;
  for (const [id, b] of regions.entries()) {
    const bounds = { x: b.x * width, y: b.y * height, w: b.w * width, h: b.h * height };
    const common = {
      id: 'reference-media-' + id,
      referenceId: 'reference-media-' + id,
      ...bounds,
      rotation: 0,
      opacity: 1,
      locked: false,
      hidden: false,
      referenceBounds: { x: b.x, y: b.y, w: b.w, h: b.h },
    };
    if (b.kind === 'color') {
      elements.push({
        ...common,
        type: 'shape',
        role: 'decoration',
        shape: 'rect',
        fill: b.fill,
        stroke: 'none',
        strokeWidth: 0,
      });
      continue;
    }
    const sx = Math.max(0, Math.floor(b.x * sourceW)),
      sy = Math.max(0, Math.floor(b.y * sourceH));
    const sw = Math.min(sourceW - sx, Math.ceil((b.x + b.w) * sourceW) - sx),
      sh = Math.min(sourceH - sy, Math.ceil((b.y + b.h) * sourceH) - sy);
    const scale = Math.min(1, 2200 / Math.max(sw, sh));
    const c = canvas(Math.max(1, Math.round(sw * scale)), Math.max(1, Math.round(sh * scale))),
      ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const boxes = ranges(lines, c.width, c.height, {
      x: sx / sourceW,
      y: sy / sourceH,
      w: sw / sourceW,
      h: sh / sourceH,
    });
    if (!restoreLetters(ctx, c.width, c.height, boxes)) {
      notes.push('一处图片被文字完整遮盖，未保留该区域。');
      continue;
    }
    if (boxes.length) patched = true;
    elements.push({
      ...common,
      type: 'image',
      role: b.full ? 'background' : 'illustration',
      src: c.toDataURL('image/png'),
      mask: 'rect',
      cropZoom: 1,
      referenceMedia: {
        full: !!b.full,
        sourceWidth: sw,
        sourceHeight: sh,
        patchedTextRegions: boxes.length,
      },
    });
    c.width = c.height = 1;
  }
  if (patched) notes.push('图片中已识别的原文字使用周边像素修补，遮挡处的纹理为估计。');
  if (!source.naturalWidth) notes.push('当前使用缩小的本机采样作为图片来源。');
  return { elements, notes };
}
