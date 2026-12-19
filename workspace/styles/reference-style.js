import { cards } from './cards.js';
import { compositionOptions } from './directions.js';
import { luminance } from './ranking.js';

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (values) =>
  '#' +
  values
    .map((x) => Math.round(x).toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
const difference = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const saturation = (a) => Math.max(...a) - Math.min(...a);
export const palette = ({ paper, ink, accent }) => ({ paper, ink, accent });
export function mix(left, right, ratio) {
  return Object.fromEntries(
    ['paper', 'ink', 'accent'].map((key) => {
      const a = rgb(left[key]),
        b = rgb(right[key]);
      return [key, hex(a.map((v, i) => v + (b[i] - v) * ratio))];
    }),
  );
}

// Quantize local pixels, compare border colors to foreground and locate low-detail text bands.
export function analyzePixels(data, n) {
  const bins = new Map(),
    lights = [];
  for (let i = 0; i < n * n; i++) {
    const [r, g, b] = data.subarray(i * 4, i * 4 + 3);
    lights.push(luminance(r, g, b));
    const key = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5);
    const bin = bins.get(key) || { sum: [0, 0, 0], count: 0, border: 0 };
    bin.sum[0] += r;
    bin.sum[1] += g;
    bin.sum[2] += b;
    bin.count++;
    if (i % n < n * 0.08 || i % n >= n * 0.92 || i < n * n * 0.08 || i >= n * n * 0.92) bin.border++;
    bins.set(key, bin);
  }
  const colors = [...bins.values()].map((b) => ({ ...b, rgb: b.sum.map((v) => v / b.count) }));
  const best = (score) => colors.reduce((a, b) => (score(a) >= score(b) ? a : b));
  const paper = best((c) => c.count + 3 * c.border).rgb;
  const light = luminance(...paper);
  const contrast = (c) => Math.abs(light - luminance(...c.rgb));
  const ink = best((c) => contrast(c) * Math.log2(c.count + 1));
  const accent = best(
    (c) => difference(c.rgb, paper) * (40 + saturation(c.rgb)) * Math.log2(c.count + 1),
  ).rgb;
  const bands = { catalog: [], cover: [], detail: [] };
  for (let y = 1; y < n; y++)
    for (let x = 1; x < n; x++) {
      const i = y * n + x;
      const energy =
        Math.abs(lights[i] - lights[i - 1]) +
        Math.abs(lights[i] - lights[i - n]) +
        0.2 * Math.abs(lights[i] - light);
      if (x < n * 0.35) bands.catalog.push(energy);
      if (y < n * 0.3) bands.cover.push(energy);
      if (y > n * 0.64) bands.detail.push(energy);
    }
  const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const composition = Object.keys(bands).sort((a, b) => avg(bands[a]) - avg(bands[b]))[0];
  const text = contrast(ink) > 0.3 ? hex(ink.rgb) : light > 0.2 ? '#16161A' : '#FFFDF6';
  const result = {
    paper: hex(paper),
    ink: text,
    accent: difference(paper, accent) > 50 ? hex(accent) : text,
  };
  const distance = (card) =>
    difference(paper, rgb(card.paper)) +
    difference(accent, rgb(card.accent)) * 0.6 +
    difference(rgb(result.ink), rgb(card.ink)) * 0.4;
  const style = Object.keys(cards).sort((a, b) => distance(cards[a]) - distance(cards[b]))[0];
  return { colors: result, composition, style };
}

export async function analyzeReference(file) {
  if (!/^image\/(jpeg|png|webp|avif)$/.test(file.type) || file.size > 40 * 1024 * 1024)
    throw Error('请选用 40 MB 以内的 JPG、PNG、WebP 或 AVIF。');
  const image = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 96;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, 96, 96);
    ctx.drawImage(image, 0, 0, 96, 96);
    return analyzePixels(ctx.getImageData(0, 0, 96, 96).data, 96);
  } finally {
    image.close();
  }
}

function valid(p) {
  return (
    p &&
    typeof p.name === 'string' &&
    p.name.length <= 32 &&
    Object.hasOwn(cards, p.style) &&
    compositionOptions.some(([key]) => key === p.composition) &&
    ['paper', 'ink', 'accent'].every((k) => /^#[\da-f]{6}$/i.test(p.colors?.[k])) &&
    ['none', 'diffusion'].includes(p.effect) &&
    ['auto', 'center', 'left', 'right'].includes(p.focus) &&
    (!p.typeStyle || Object.hasOwn(cards, p.typeStyle)) &&
    [p.draw, p.plateDraw].every((n) => Number.isSafeInteger(n) && n >= 0)
  );
}

// Brand presets additionally retain the explicitly selected signature and small logo.
export function library(owner) {
  const key = 'artnow:styles:v1:' + owner;
  const read = () => {
    const stored = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(stored)) throw Error('风格库无法读取。');
    return stored.filter(valid);
  };
  return {
    read,
    save(p) {
      if (!valid(p)) throw Error('风格参数无效。');
      const list = read();
      if (list.some((v) => v.name === p.name)) throw Error('已有同名风格，请更换名称。');
      const placements = {};
      for (const role of ['title', 'zh', 'note', 'brand', 'date']) {
        const pos = p.placements?.[role];
        if (pos && [pos.x, pos.y, pos.scale].every(Number.isFinite))
          placements[role] = { x: pos.x, y: pos.y, scale: pos.scale };
      }
      localStorage.setItem(key, JSON.stringify([{ ...p, placements }, ...list]));
    },
    remove(name) {
      localStorage.setItem(key, JSON.stringify(read().filter((v) => v.name !== name)));
    },
  };
}
