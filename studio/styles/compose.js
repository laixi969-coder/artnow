import { compositionFrames, samplePlates } from './directions.js';
import { drawDirection, drawSample, frameDirection } from './direction-art.js';
import { cards, layoutCard } from './cards.js';
import { contents, typeset } from './typography.js';
import { makeCanvas, makePlate, diffusePhoto, preparePhoto } from './material.js';

const context = makeCanvas(1, 1).getContext('2d');
const samples = new Map();
const originalStyles = new Set(['surreal','brutal','handmade','editorial','collage','type','tactile','retro']);

export async function prepareStyleImage(source, style, sourceMode) {
  if (source && source !== 'sample' && sourceMode !== 'demo') {
    const image = new Image();
    image.src = source;
    await image.decode();
    return image;
  }
  const name = samplePlates.has(style) ? 'plates/' + style + '.jpg' : 'scallop.png';
  if (!samples.has(name)) {
    const image = new Image();
    image.src = new URL(name, import.meta.url);
    samples.set(name, image);
  }
  const image = samples.get(name);
  await image.decode();
  return image;
}

export function stylePlate(doc,image,draw = doc.seed || 0) {
  const {width,height,visualStyle:id} = doc;
  const card = {...cards[id],paper:doc.paper,accent:doc.accent,ink:doc.ink};
  const kind = doc.composition || 'native';
  const framed = compositionFrames[kind];
  const upload = Boolean(doc.background?.src && doc.background.src !== 'sample' && doc.styleSource !== 'demo');
  const demo = !upload && samplePlates.has(id);
  const framing = framed ? draw % 3 : id === 'editorial' ? draw % 4 : 0;
  const plateKey = ['plate-v5',kind,upload,framing,doc.editorialFocus,id,width,height,
    doc.ink,doc.accent,doc.imageEffect,doc.effectFocus,doc.paper].join(':');
  let plate = doc.elements.find(el=>el.id==='style-plate');
  if (plate?.plateKey !== plateKey) {
    const scale = Math.min(1, 1600 / Math.max(width, height));
    let canvas = makeCanvas(width*scale,height*scale);
    if (originalStyles.has(id) && (!demo || id === 'editorial')) {
      const tint = doc.accent !== cards[id].accent ? doc.accent : undefined;
      canvas=makePlate(id,card,canvas.width,canvas.height,image,1,tint,doc.imageEffect,doc.effectFocus,framing,doc.editorialFocus);
    } else {
      const photo=preparePhoto(image,doc.imageEffect,doc.effectFocus);
      if (originalStyles.has(id)) drawSample(canvas,id,card,photo);
      else drawDirection(canvas,id,card,photo,upload);
    }
    if(framed) {
      const output=makeCanvas(canvas.width,canvas.height);
      // Photographic styles can reframe the original image directly, without a second set of margins.
      const subject=demo || (originalStyles.has(id) && id==='editorial') ? preparePhoto(image,doc.imageEffect,doc.effectFocus) : canvas;
      frameDirection(output,subject,framed,kind,card,draw,doc.editorialFocus);
      canvas=output;
    }
    plate = {
      id: 'style-plate',
      plateKey,
      type: 'image',
      role: 'background',
      x: 0,
      y: 0,
      w: width,
      h: height,
      locked: true,
      src: canvas.toDataURL('image/webp', 0.94),
    };
  }
  return plate;
}
export function freePhoto(image,effect,focus) {
  const scale=Math.min(1,1800/Math.max(image.width,image.height));
  const canvas=makeCanvas(image.width*scale,image.height*scale);
  canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
  if(effect==='diffusion') diffusePhoto(canvas,focus);
  return canvas.toDataURL('image/webp',.96);
}
export function composeStyle(doc, seed, image) {
  const { width, height, fields } = doc;
  const card = layoutCard(doc.visualStyle,seed,fields,doc.composition);
  let design;
  try {
    design = typeset(
      context,
      doc.visualStyle,
      contents(fields),
      width,
      height,
      seed,
      null,
      seed,
      doc.composition,
    );
  } catch (error) {
    return { meta: { accepted: false, reason: error.message } };
  }
  const existing = new Map(doc.elements.map((el) => [el.id, el]));
  const plate = stylePlate(doc,image,seed);
  const elements = [
    plate,
    ...design.groups.flatMap((group) =>
      group.items.map((item) => {
        const id = item.slot;
        const original = existing.get(id);
        if (original?.locked) return original;
        const tone = card[item.role].color;
        const color =
          original?.styleColor ||
          (tone === 'accent'
            ? doc.accent
            : tone === 'light'
              ? '#FBF7EB'
              : doc.ink);
        return {
          id,
          type: 'text',
          role: item.role,
          field: item.field.replace(/^extras\./, 'extra:'),
          x: item.box.x,
          y: item.box.y,
          w: item.box.w,
          h: item.box.h,
          text: item.value,
          fontFamily: item.family,
          fontWeight: item.weight,
          fontSize: item.fontSize,
          color,
          styleColor: original?.styleColor,
          outlineOnly: !!item.outline,
          outlineWidth: item.strokeWidth,
          lineWidths: [item.box.w],
        };
      }),
    ),
  ];
  elements.push(
    ...doc.elements.filter(
      (el) =>
        el.role !== 'background' &&
        !el.id.startsWith('style:') &&
        (el.locked || !el.field),
    ),
  );
  return {
    elements,
    meta: { ...design.grid, strategy: card.name, accepted: true },
  };
}
