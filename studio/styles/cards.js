import { cycleDraw, extendedLayout } from './draw-layouts.js';
import { directionCards, compositionCard } from './directions.js';
import { editorialLayout } from './editorial.js';
const slot = (x, y, w, h, em, face, weight, align = 'left', color = 'ink') => ({
  x,
  y,
  w,
  h,
  em,
  face,
  weight,
  align,
  color,
});
const caption = (x, y, w, h, align = 'left', color = 'ink') =>
  slot(x, y, w, h, 0.022, 'dmmono', 500, align, color);
const sub = (x, y, w, h, face = 'hans', weight = 600, align = 'left', color = 'ink') =>
  slot(x, y, w, h, 0.052, face, weight, align, color);

export const cards = {
  surreal: {
    name: '数字超现实主义',
    rule: '让主体悬在光源与水线之间，用破碎的倒影建立第二层空间。',
    paper: '#17162B',
    ink: '#FAF2DF',
    accent: '#A99CEB',
    title: slot(0.065, 0.59, 0.88, 0.238, 0.154, 'sourceserif', 540),
    zh: sub(0.07, 0.845, 0.7, 0.055, 'hanserif', 500, 'left', 'accent'),
    brand: caption(0.07, 0.045, 0.63, 0.05),
    note: caption(0.07, 0.932, 0.6, 0.046),
    date: caption(0.7, 0.932, 0.23, 0.046, 'right'),
  },
  brutal: {
    name: '新粗野主义',
    rule: '以粗黑边、硬色块和压紧的重体建立版面，资料贴着块边走。',
    paper: '#E8F13B',
    ink: '#11120F',
    accent: '#202F9A',
    title: slot(0.047, 0.092, 0.91, 0.318, 0.215, 'archivocond', 900),
    zh: sub(0.061, 0.434, 0.67, 0.066, 'hans', 900),
    brand: caption(0.056, 0.033, 0.7, 0.045),
    note: caption(0.055, 0.914, 0.55, 0.064, 'left', 'light'),
    date: caption(0.66, 0.914, 0.28, 0.064, 'right', 'light'),
  },
  handmade: {
    name: '人文手作美学',
    rule: '标题像手记落款，铅笔与纸张的痕迹围绕标本，保留不对称的页边。',
    paper: '#E9DFC8',
    ink: '#37322A',
    accent: '#99482F',
    title: slot(.09,.112,.81,.105,.084,'sourceserifi',500),
    zh: sub(.46,.213,.43,.055,'kai',500,'right','accent'),
    brand: caption(.085,.045,.59,.05),
    note: slot(.092,.832,.66,.091,.03,'kai',500),
    date: caption(.70,.925,.21,.041,'right'),
  },
  editorial: {
    name: '极简编辑美学',
    rule: '完整图版与局部特写交替，标题、图注和日期沿图窗边缘排布。',
    paper: '#F4F1E8',
    ink: '#1C2522',
    accent: '#546159',
    title: slot(.055,.084,.90,.12,.123,'inter',820),
    zh: sub(.06,.217,.73,.052,'hans',600),
    brand: caption(.06,.026,.68,.048),
    note: caption(.06,.836,.56,.105),
    date: caption(.735,.855,.21,.07,'right'),
  },
  collage: {
    name: '混合媒介拼贴',
    rule: '撕纸、网纹与裁切照片分层叠放，完整的标题和资料各留一块平整纸面。',
    paper: '#EADFC7',
    ink: '#20282B',
    accent: '#8E342F',
    title: slot(0.058, 0.115, 0.88, 0.23, 0.153, 'zillaslab', 700),
    zh: sub(0.065, 0.38, 0.76, 0.065, 'hanserif', 700),
    brand: caption(0.069, 0.047, 0.76, 0.045),
    note: caption(0.068, 0.877, 0.65, 0.048),
    date: caption(0.064, 0.939, 0.7, 0.036),
  },
  type: {
    name: '实验字体主义',
    rule: '让短行右悬、长行铺开，宽窄字面与错轴构成主视觉，译名保持正读。',
    paper: '#DAD1E9',
    ink: '#242448',
    accent: '#493CA2',
    title: slot(0.035, 0.138, 0.93, 0.41, 0.244, 'archivoexp', 830),
    zh: sub(0.057, 0.603, 0.87, 0.063, 'hans', 700, 'right'),
    brand: caption(0.057, 0.048, 0.73, 0.045),
    note: caption(0.059, 0.879, 0.7, 0.058),
    date: caption(0.062, 0.943, 0.7, 0.041),
  },
  tactile: {
    name: '触感材质美学',
    rule: '保留照片的自然纹理，以毛边纸签、纤维与接触阴影组织标题。',
    paper: '#E6DDC8', ink: '#27231D', accent: '#88432B',
    title: slot(.075, .53, .81, .19, .135, 'zillaslab', 760),
    zh: sub(.08, .742, .76, .055, 'hanserif', 600),
    brand: caption(.08, .465, .77, .044),
    note: caption(.08, .845, .60, .065),
    date: caption(.71, .857, .19, .05, 'right'),
  },
  retro: {
    name: '复古印刷美学',
    rule: '衬线刊头居中，用随明暗变化的网点、套色框和纸纹重构照片。',
    paper: '#E8D7AA',
    ink: '#223C43',
    accent: '#9C4330',
    title: slot(0.079, 0.109, 0.842, 0.236, 0.145, 'zillaslab', 700, 'center'),
    zh: sub(0.1, 0.374, 0.8, 0.055, 'hanserif', 600, 'center', 'accent'),
    brand: caption(0.12, 0.055, 0.76, 0.042, 'center'),
    note: caption(0.08, 0.847, 0.84, 0.054, 'center'),
    date: caption(0.09, 0.923, 0.82, 0.04, 'center'),
  },
  ...directionCards(slot, caption),
};
export const defaultBrief = {
  name: '潮间档案',
  width: 1080,
  height: 1440,
  fields: {
    brand: 'FIELD STUDIES',
    title: 'TIDAL\nARCHIVE',
    zh: '潮间档案',
    note: 'COASTAL FIELD RECORDS',
    date: '2026.06.06',
  },
};

// Keep type inside the clear bands of each artwork plate. Alternate the title axis,
// measure and scale while the role's original face, ink and reading order stay intact.
export function layoutCard(style, draw, copy, kind = 'native') {
  draw = cycleDraw(draw);
  const native = kind === 'native';
  let card = compositionCard(cards[style], kind, slot, caption);
  if (native && style === 'editorial') {
    const layout = editorialLayout(draw), result = {...card};
    for (const role of ['title','zh','brand','note','date']) {
      const [x,y,w,h] = layout[role];
      result[role] = {...card[role],x,y,w,h};
    }
    if (layout.detail) result.title = {...result.title,face:'sourceserif',weight:580};
    if (draw <= 4) return result;
    card = result;
  }
  const extended = extendedLayout(card, draw, copy);
  if (extended) return extended;
  if (native && style === 'type' && draw % 4 === 0 && copy.zh && Array.from(copy.zh).length <= 6 && copy.title) {
    return {...card,
      zh: slot(.035,.14,.93,.368,.306,'hanserif',900,'left'),
      title: slot(.049,.535,.89,.175,.093,'archivoexp',850),
    };
  }
  if (!draw) return card;
  const column = (draw - 1) % 4;
  const rhythm = (Math.floor((draw - 1) / 4) * 0.61803398875) % 1;
  const axis = [0, 1, 0.36, 0.8][column];
  const measure = [0.74, 0.86, 0.92, 0.68][column] - rhythm * 0.08;
  function place(slot, isTitle = false) {
    const fraction = isTitle ? measure : 0.87;
    const inset = slot.w * (1 - fraction);
    const rise = [0.14, 0.01, 0.09, 0.22][column] * slot.h;
    return {
      ...slot,
      x: slot.x + inset * axis,
      y: slot.y + rise,
      w: slot.w - inset,
      h: slot.h - rise,
      em: slot.em * (isTitle ? [0.79, 1.08, 0.92, 0.69][column] + rhythm * 0.06 : 1),
      align:
        style === 'retro'
          ? 'center'
          : style === 'editorial'
            ? 'left'
            : ['left', 'right', 'center', 'right'][column],
    };
  }
  const title = place(card.title, true),
    zh = place(card.zh);
  if (native && style === 'tactile' && column === 0 && copy.zh && Array.from(copy.zh).length <= 20) {
    // Set the Chinese as a display line on the specimen label.
    return {...card, zh: slot(.068,.537,.86,.133,.134,'hanserif',700),
      title: slot(.072,.698,.83,.071,.064+rhythm*.009,'dmmono',540),
      brand: caption(.07,.466,.77,.05), note: caption(.07,.817,.56,.092),
      date: caption(.70,.827,.22,.057,'right')};
  }
  if (native && style === 'tactile' && column === 1) {
    // Narrow display column beside an independent register of specimen data.
    return {...card, title: slot(.065,.522,.48,.31,.159-rhythm*.014,'zillaslab',780),
      zh: sub(.625,.568,.30,.092,'hanserif',600),
      brand: caption(.625,.48,.30,.067), note: caption(.625,.707,.30,.127),
      date: caption(.625,.852,.30,.055)};
  }
  // A short translation can share the title band on the third draw. Longer
  // translations keep the full measure below it.
  const splitBand = column === 2 || (column === 0 && ['tactile','editorial'].includes(style));
  if (native && splitBand && copy.title && copy.zh && Array.from(copy.zh).length <= 14) {
    title.x = card.title.x;
    title.w = card.title.w * (column === 0 ? 0.56 : 0.63);
    title.align = 'left';
    zh.x = card.title.x + card.title.w * 0.68;
    zh.w = card.title.w * 0.32;
    zh.y = title.y + title.h * 0.42;
    zh.h = title.h * 0.56;
    zh.align = 'left';
  }
  return {
    ...card,
    title,
    zh,
    brand: place(card.brand),
    note: place(card.note),
    date: place(card.date),
  };
}
