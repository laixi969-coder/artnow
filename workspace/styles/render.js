import { photoIntent } from './photo-intent.js';
import { mapPeople, subjectBox } from './photo-frame.js';
import { paintComposition } from './poster-composition.js';
import { reviewPoster } from './poster-review.js';
import { finishLayout, paintTreatment } from './visual-layout.js';
import { cards } from './cards.js';
import { core, contents, fontRequests, typeset } from './typography.js';
import { applyStyleInk } from './palette.js';
import { compositionFrames, samplePlates } from './directions.js';
import { drawDirection, drawSample, frameDirection } from './direction-art.js';
import { editorialFrame, editorialLayout } from './editorial.js';
import { diffusePhoto, makeCanvas, makePlate } from './material.js';

import { protectStyle, move } from './people.js';
import { sampleBackground, inspect } from './ranking.js';

async function detectPeople(plate, subjects=false) {
  const scale = Math.min(1, 960 / Math.max(plate.width, plate.height));
  const preview = makeCanvas(
    Math.max(1, Math.round(plate.width * scale)),
    Math.max(1, Math.round(plate.height * scale)),
  );
  preview.getContext('2d').drawImage(plate, 0, 0, preview.width, preview.height);
  try {
    const response = await fetch('/v1/photos/people', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subjects, image: preview.toDataURL('image/jpeg', 0.9) }),
    });
    if (!response.ok) return null;
    const result = await response.json();
    if (!result.available || !Array.isArray(result.zones)) return null;
    return result;
  } catch {
    return null;
  }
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
  image.src = local
    ? new URL(samplePlates.has(style) ? './plates/' + style + '.jpg' : './scallop.png', import.meta.url)
        .href
    : src;
  try {
    await image.decode();
  } catch {
    throw Error('图片无法读取。');
  }
  return image;
}
const originalStyles = new Set([
  'surreal',
  'brutal',
  'handmade',
  'editorial',
  'collage',
  'type',
  'tactile',
  'retro',
]);

function artwork(style, card, width, height, image, options) {
  const { asset, seed, accent, effect, focus, composition, draw } = options;
  const demo = asset === 'sample';
  const frame = compositionFrames[composition];
  let plate = makeCanvas(width, height);
  let photo = image;
  if (
    image &&
    effect === 'diffusion' &&
    (options.generatedPlate || demo || style === 'editorial' || !originalStyles.has(style))
  ) {
    const scale = Math.min(1, 1400 / Math.max(image.width, image.height));
    photo = makeCanvas(image.width * scale, image.height * scale);
    photo.getContext('2d').drawImage(image, 0, 0, photo.width, photo.height);
    diffusePhoto(photo, focus);
  }
  if (options.generatedPlate && photo) {
    // The generated image already carries the chosen treatment.
    const scale = Math.max(width / photo.width, height / photo.height);
    const w = photo.width * scale,
      h = photo.height * scale;
    plate.getContext('2d').drawImage(photo, (width - w) / 2, (height - h) / 2, w, h);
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

export async function prepareStyle({
  style,
  brief,
  seed = 1,
  draw = 0,
  composition = 'native',
  avoidPeople = true,
  generatedPlate = false,
  asset = null,
  effect = 'none',
  focus = 'auto',
  colors = {},
  textColor = null,
  sourceGroups = null,
  plateDraw = draw,
  logo = null,
  fixed = null,
  analysis = {},
  typeStyle,
}) {
  if (!Object.hasOwn(cards, style)) throw Error('没有这个视觉风格。');
  const card = { ...cards[style], ...colors };
  const W = Number(brief.width ?? 1080),
    H = Number(brief.height ?? 1440);
  if (![W, H].every((x) => Number.isInteger(x) && x >= 10 && x <= 7200))
    throw Error('画板每边支持 10 至 7200 像素。');
  const prepared = contents(brief.fields || brief),
    { copy, buckets } = prepared;
  fixed?.prepare(prepared, W, H);
  const requests = fontRequests(card, style, copy, buckets, composition, typeStyle, !fixed);
  const [, img, mark] = await Promise.all([loadFonts(requests), decode(asset, style),
    logo ? decode(logo,style) : null]);
  const factor = Math.min(1, 1800 / Math.max(W, H)),
    pw = Math.max(1, Math.round(W * factor)),
    ph = Math.max(1, Math.round(H * factor));
  const upload = avoidPeople && img && asset !== 'sample';
  const autoPhoto = upload && !fixed && !generatedPlate && effect==='none' &&
    focus==='auto' && copy.title && !copy.extras?.length;
  const original = autoPhoto && await (analysis.original ??= detectPeople(img,true));
  const photo = autoPhoto && {
    lowTitle:card.title.y>.5, heavy:card.title.em>.18,
    ratio:img.width/img.height, box:subjectBox(original?.zones || [],original?.subjects || [])
  };
  if (photo && original && (original.zones.length || original.subjects?.length) && W/H>=.62 && W/H<=.82) {
    const size=80;
    if (!analysis.pixels) {
      const small=makeCanvas(size,size).getContext('2d');
      small.drawImage(img,0,0,size,size);
      analysis.pixels=small.getImageData(0,0,size,size).data;
    }
    photo.intent=photoIntent(photo,original.zones,copy,analysis.pixels,size);
  }
  const plate = !photo && artwork(style, card, pw, ph, img, {
    generatedPlate,
    asset,
    seed,
    accent: colors.accent,
    effect,
    focus,
    composition,
    draw: plateDraw,
  });
  const background = plate && plate.toDataURL('image/webp', 0.96);
  const detected = photo ? original : upload ? await detectPeople(plate) : {zones:[]};
  const baseSample = plate && sampleBackground(plate, card.paper);
  // Type variants of the same photo window share the finished pixels.
  const pictures=new Map();
  const ctx = makeCanvas(1, 1).getContext('2d');

  const source = photo || (!fixed && asset==='sample' && !generatedPlate && effect==='none' && 'sample');
  function candidate(draw, placements, reframe=source) {
    let design;
    try {
      design=typeset(ctx, style, prepared, W, H, seed, undefined, draw, composition, typeStyle,
        !fixed && !placements?.zh && !placements?.title, !fixed, reframe);
    }
    catch(err) {
      if(photo || !reframe || !(err instanceof RangeError)) throw err;
      return candidate(draw,placements,null);
    }
    const frame=design.signature.artFrame;
    const zones = mapPeople(detected?.zones || [],frame?.photo || {crop:[0,0,1,1],rect:[0,0,1,1]},W,H);
    if (fixed) zones.push(...fixed.zones);

    let picture = frame?.photo && pictures.get(frame.kind);
    if (frame && !picture) {
      const canvas=makeCanvas(pw,ph);
      paintComposition(canvas.getContext('2d'),img,style,card,frame);
      picture={surface:canvas,sample:sampleBackground(canvas,card.paper),image:canvas.toDataURL('image/webp',.96)};
      if (frame.photo) pictures.set(frame.kind,picture);
    }
    let {surface,sample,image}=picture || {surface:plate,sample:baseSample,image:background};
    const grid = design.grid;
    for (const group of design.groups) {
      const pos = placements?.[group.roles[0]];
      if (
        !pos ||
        ![pos.x, pos.y, pos.scale].every(Number.isFinite) ||
        pos.scale < 0.6 ||
        pos.scale > 1.5 ||
        pos.x < 0 ||
        pos.y < 0
      )
        continue;
      const box = {
        x: pos.x * W,
        y: pos.y * H,
        w: group.bounds.w * pos.scale,
        h: group.bounds.h * pos.scale,
      };
      if (box.x + box.w <= W && box.y + box.h <= H) move(group, box);
    }
    if (zones.length || fixed?.areas.length) protectStyle(design, zones, W, H, fixed?.areas);

    Object.assign(design.stats, {
      avoidPeople,
      ...(photo && {subjectFit:original?.subjects?.length ? 'saliency' : original?.zones.length ? 'people' : 'whole'}),
      peopleFit: design.stats.peopleFit || (detected ? 'none' : 'unavailable'),
      plateDraw,
      placements: placements || {},
      stylePaperLayer: true,
      generatedPlate,
      styleSource: asset,
      imageEffect: effect,
      effectFocus: focus,
      styleColors: { ...colors },
      styleGlobalInk: !!textColor,
    });
    applyStyleInk(design, !!textColor, sourceGroups);
    fixed?.restore(design, zones);
    design.signature.positions = design.groups.flatMap((g) => [g.bounds.x, g.bounds.y]);
    const page = {
      width: W,
      height: H,
      copy,
      copyOwned: core.filter((k) => copy[k]),
      paper: card.paper,
      color: textColor || { mode: 'custom', hex: card.ink, alpha: 1 },
      image,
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
    const art = frame || fixed || zones.length || placements && Object.keys(placements).length ||
      composition !== 'native' ? null : !asset ? 'type' : asset === 'sample' ? null :
      generatedPlate ? 'bleed' : ['fashion','cinema','surreal'].includes(style) ? 'photo' : null;
    const {plan} = finishLayout(page, sample, {
      art, fixedInk: g => textColor || colors.ink || colors.accent && g.items[0].color === colors.accent,
    });
    let read = sample;
    if (plan) {
      surface = makeCanvas(pw, ph);
      const ctx = surface.getContext('2d');
      ctx.drawImage(plate, 0, 0);
      paintTreatment(ctx, plate, plan, pw, ph);
      page.image = surface.toDataURL('image/webp', 0.96);
      read = sampleBackground(surface, card.paper);
    }
    if(mark) {
      const k=Math.min(.15*W/mark.width,.055*H/mark.height);
      const box={x:.96*W-mark.width*k,y:.03*H,w:mark.width*k,h:mark.height*k};
      const item={kind:'image',role:'decoration',src:logo,x:box.x,y:box.y,box:{...box}};
      design.groups.push({id:design.groups.length,name:'品牌标志',manual:true,locked:true,dx:0,dy:0,
        bounds:box,roles:['decoration'],items:[item],brandMark:true});
    }
    const paint = (page, limit) => paintPage(page, surface, fixed, limit,mark);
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
    const quality=reviewPoster(page,read,inspect(page,read),!fixed && !plan && !placements);
    if (frame && !photo && (quality.error || quality.reviewRisk))
      return candidate(draw,placements,null);
    return { project, style, name, paint, sample: read, quality };
  }
  return candidate;
}

function paintPage(page, plate, fixed, limit = Infinity, mark) {
  const { width: W, height: H } = page;
  const scale = Math.min(1, limit / Math.max(W, H));
  const preview = makeCanvas(Math.max(1, Math.round(W * scale)), Math.max(1, Math.round(H * scale)));
  const ctx = preview.getContext('2d');
  ctx.scale(preview.width / W, preview.height / H);
  ctx.fillStyle = page.paper;
  ctx.fillRect(0, 0, W, H);
  ctx.drawImage(plate, 0, 0, W, H);
  for (const group of page.design.groups) {
    if(group.brandMark && mark){
      const {x,y,w,h}=group.bounds;
      ctx.drawImage(mark,x,y,w,h);
      continue;
    }
    if (group.hidden || fixed?.isFixed(group)) continue;
    for (const i of group.items) {
      if (i.hidden) continue;
      const ink = i.color || group.color || page.color.hex;
      ctx.save();
      ctx.globalAlpha = page.color.alpha ?? 1;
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
  }
  fixed?.paint(ctx, W, H);
  return preview;
}

export async function renderStyle(options) {
  const candidate = await prepareStyle(options);
  const result = candidate(options.draw || 0, options.placements);
  return { ...result, preview: result.paint(result.project.page) };
}
