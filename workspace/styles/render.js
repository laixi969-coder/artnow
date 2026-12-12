import { cards } from './cards.js';
import { core, contents, fontRequests, typeset } from './typography.js';
import { applyStyleInk } from './palette.js';
import { compositionFrames, samplePlates } from './directions.js';
import { drawDirection, drawSample, frameDirection } from './direction-art.js';
import { editorialFrame, editorialLayout } from './editorial.js';
import { diffusePhoto, makeCanvas, makePlate } from './material.js';

import { protectStyle } from './people.js';

async function detectPeople(plate,W,H) {
  const scale=Math.min(1,960/Math.max(plate.width,plate.height));
  const preview=makeCanvas(Math.max(1,Math.round(plate.width*scale)),Math.max(1,Math.round(plate.height*scale)));
  preview.getContext('2d').drawImage(plate,0,0,preview.width,preview.height);
  try {
    const response=await fetch('/v1/photos/people',{method:'POST',
      headers:{'Content-Type':'application/json'},body:JSON.stringify({image:preview.toDataURL('image/jpeg',.9)})});
    if (!response.ok) return null;
    const result=await response.json();
    if (!result.available) return null;
    return result.zones.map(zone=>({...zone,points:zone.points.map(({x,y})=>({x:x*W,y:y*H}))}));
  } catch { return null; }
}

const faceCache = new Map();
async function loadFonts(texts) {
  let reply = await fetch('/v1/fonts/glyph-sets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ texts }),
  });
  if (reply.status === 401) {
    await fetch('/local/open', { method: 'POST' });
    reply = await fetch('/v1/fonts/glyph-sets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ texts }),
    });
  }
  if (!reply.ok) throw Error('本机字库暂时无法载入。');
  const manifest = await reply.json(),
    faces = new Map(manifest.faces.map((f) => [f.face, f]));
  await Promise.all(
    manifest.bindings.map((binding) => {
      const face = faces.get(binding.face),
        key = [binding.family, binding.weight, binding.face].join('/');
      if (!faceCache.has(key)) {
        const range = Array.from(face.text, (ch) => 'U+' + ch.codePointAt(0).toString(16)).join(',');
        const font = new FontFace(binding.family, 'url("' + face.url + '")', {
          weight: String(binding.weight),
          unicodeRange: range,
        });
        faceCache.set(
          key,
          font
            .load()
            .then((loaded) => document.fonts.add(loaded))
            .catch((error) => {
              faceCache.delete(key);
              throw error;
            }),
        );
      }
      return faceCache.get(key);
    }),
  );
  if (manifest.missing?.length) throw Error('本机字体缺少这些字形：' + manifest.missing.join(' '));
}
async function decode(src, style) {
  if (!src) return null;
  const local = src === 'sample';
  if (!local && !/^data:image\/(?:png|jpeg|webp);base64,/i.test(src))
    throw Error('请选用本机 PNG、JPEG 或 WebP 图片。');
  const image = new Image();
  image.src = local ? new URL(samplePlates.has(style) ? './plates/' + style + '.jpg' : './scallop.png', import.meta.url).href : src;
  try {
    await image.decode();
  } catch {
    throw Error('图片无法读取。');
  }
  return image;
}
const originalStyles = new Set(['surreal','brutal','handmade','editorial','collage','type','tactile','retro']);

function artwork(style, card, width, height, image, options) {
  const {asset, seed, accent, effect, focus, composition, draw} = options;
  const demo = asset === 'sample';
  const frame = compositionFrames[composition];
  let plate = makeCanvas(width, height);
  let photo = image;
  if (image && effect === 'diffusion' && (options.generatedPlate || demo || style === 'editorial' || !originalStyles.has(style))) {
    const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
    photo = makeCanvas(image.width * scale, image.height * scale);
    photo.getContext('2d').drawImage(image, 0, 0, photo.width, photo.height);
    diffusePhoto(photo, focus);
  }
  if (options.generatedPlate && photo) {
    // The generated image already carries the chosen treatment.
    const scale = Math.max(width/photo.width, height/photo.height);
    const w = photo.width*scale, h = photo.height*scale;
    plate.getContext('2d').drawImage(photo,(width-w)/2,(height-h)/2,w,h);
  } else if (style === 'editorial' && photo) {
    const crop = editorialFrame(editorialLayout(), width, height, photo.width, photo.height);
    plate.getContext('2d').drawImage(photo, ...crop);
  } else if (originalStyles.has(style)) {
    if (demo) drawSample(plate, style, card, photo, false);
    else plate = makePlate(style, card, width, height, image, seed, accent, effect, focus);
  } else {
    drawDirection(plate, style, card, photo, !!asset && !demo, false);
  }
  if (!frame) return plate;
  const output = makeCanvas(width, height);
  const source = photo && ((demo && samplePlates.has(style)) || style === 'editorial') ? photo : plate;
  frameDirection(output, source, frame, composition, card, draw, focus, false);
  return output;
}

export async function renderStyle({
  style,
  brief,
  seed = 1,
  draw = 0,
  composition = 'native',
  avoidPeople = true, generatedPlate = false, asset = null, effect = 'none', focus = 'auto',
  colors = {},
  textColor = null,
  sourceGroups = null,
}) {
  if (!Object.hasOwn(cards, style)) throw Error('没有这个视觉风格。');
  const card = { ...cards[style], ...colors };
  const W = Number(brief.width ?? 1080),
    H = Number(brief.height ?? 1440);
  if (![W, H].every((x) => Number.isInteger(x) && x >= 10 && x <= 7200))
    throw Error('画板每边支持 10 至 7200 像素。');
  const prepared = contents(brief.fields || brief),
    { copy, buckets } = prepared;
  const requests = fontRequests(card, style, copy, buckets, composition);
  const [, img] = await Promise.all([loadFonts(requests), decode(asset, style)]);
  const factor = Math.min(1, 1800 / Math.max(W, H)),
    pw = Math.max(1, Math.round(W * factor)),
    ph = Math.max(1, Math.round(H * factor));
  const plate = artwork(style, card, pw, ph, img, {generatedPlate, asset, seed, accent: colors.accent, effect, focus, composition, draw}),
    preview = makeCanvas(W, H),
    ctx = preview.getContext('2d');
  ctx.fillStyle = card.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(plate, 0, 0, W, H);
  const background = plate.toDataURL('image/webp', 0.96);
  const design = typeset(ctx, style, prepared, W, H, seed, undefined, draw, composition),
    grid = design.grid;
  const zones = avoidPeople && asset && asset!=='sample' ? await detectPeople(plate,W,H) : [];
  if (zones?.length) protectStyle(design,zones,W,H);
  Object.assign(design.stats, {
    avoidPeople, peopleFit:design.stats.peopleFit || (zones ? 'none':'unavailable'),
    stylePaperLayer: true,
    generatedPlate, styleSource: asset, imageEffect:effect, effectFocus:focus,
    styleColors: { ...colors },
    styleGlobalInk: !!textColor,
  });
  applyStyleInk(design, !!textColor, sourceGroups);
  for (const group of design.groups)
    for (const i of group.items) {
      const ink = i.color || group.color || textColor?.hex || card.ink;
      ctx.save();
      ctx.globalAlpha = textColor?.alpha ?? 1;
      ctx.translate(i.x, i.y);
      ctx.scale(i.sx, 1);
      ctx.font = i.weight + ' ' + i.fontSize + 'px ' + i.family;
      if (i.outline) {
        ctx.strokeStyle = ink;
        ctx.lineWidth = i.strokeWidth;
        ctx.lineJoin = 'round';
        ctx.strokeText(i.value, 0, 0);
      } else {
        ctx.fillStyle = ink;
        ctx.fillText(i.value, 0, 0);
      }
      ctx.restore();
    }
  const page = {
    width: W,
    height: H,
    copy,
    copyOwned: core.filter((k) => copy[k]),
    paper: card.paper,
    color: textColor || { mode: 'custom', hex: card.ink, alpha: 1 },
    image: background,
    zones: zones || [],
    design,
    edition: 1,
    settings: {
      drawGrid: {
        columns: grid.columns,
        rows: grid.rows,
        margin: grid.margin,
        gutter: grid.gutter,
        locked: false,
      },
    },
  };
  const name = (brief.name || copy.zh || copy.title).replace(/\s+/g, ' ').trim();
  const project = {
    format: 'pianke-studio',
    version: 1,
    title: (name + ' · ' + card.name).slice(0, 40),
    page,
    series: [],
    seriesIndex: -1,
    favorites: [],
  };
  return { project, preview, style, name };
}
