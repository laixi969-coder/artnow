import { cards } from './cards.js';
import { contents, typeset } from './typography.js';
import { makeCanvas, makePlate, diffusePhoto } from './material.js';

const context = makeCanvas(1, 1).getContext('2d');
let sample;
export async function prepareStyleImage(source) {
  if (source && source !== 'sample') {
    const image = new Image();
    image.src = source;
    await image.decode();
    return image;
  }
  if (!sample) {
    sample = new Image();
    sample.src = new URL('./scallop.png', import.meta.url);
  }
  await sample.decode();
  return sample;
}

export function stylePlate(doc,image,draw = doc.seed || 0) {
  const {width,height}=doc, card=cards[doc.visualStyle];
  const framing = doc.visualStyle === 'editorial' ? draw % 4 : 0;
  const plateKey = ['effect-v3', framing, doc.editorialFocus, doc.visualStyle, width, height, doc.accent, doc.imageEffect, doc.effectFocus, doc.paper].join(':');
  let plate = doc.elements.find(el=>el.id==='style-plate');
  if (plate?.plateKey !== plateKey) {
    const scale = Math.min(1, 1600 / Math.max(width, height));
    const tinted = doc.accent !== card.accent ? doc.accent : undefined;
    const canvas = makePlate(
      doc.visualStyle,
      {...card, paper:doc.paper},
      width * scale,
      height * scale,
      image,
      1,
      tinted, doc.imageEffect, doc.effectFocus, framing, doc.editorialFocus,
    );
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
  const card = cards[doc.visualStyle];
  const { width, height, fields } = doc;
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
