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
    rule: '用局部错位与悬浮弧线打破照片原有的空间关系。',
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
    title: slot(0.102, 0.128, 0.82, 0.216, 0.123, 'sourceserifi', 510),
    zh: sub(0.107, 0.37, 0.72, 0.057, 'kai', 400, 'left', 'accent'),
    brand: caption(0.106, 0.058, 0.65, 0.04),
    note: slot(0.105, 0.866, 0.7, 0.055, 0.026, 'sourceserif', 500),
    date: caption(0.106, 0.928, 0.68, 0.042),
  },
  editorial: {
    name: '极简编辑美学',
    rule: '两行标题共用左轴，译名跟随主标，长留白把题组与页脚分开。',
    paper: '#F4F1E8',
    ink: '#1C2522',
    accent: '#546159',
    title: slot(0.075, 0.16, 0.85, 0.248, 0.167, 'inter', 850),
    zh: sub(0.078, 0.438, 0.74, 0.068, 'hans', 800),
    brand: caption(0.078, 0.066, 0.72, 0.047),
    note: caption(0.078, 0.835, 0.68, 0.057),
    date: caption(0.078, 0.914, 0.55, 0.04),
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
    rule: '衬线标题居中，在原色照片上叠印细网点与纸纹。',
    paper: '#E8D7AA',
    ink: '#223C43',
    accent: '#9C4330',
    title: slot(0.079, 0.109, 0.842, 0.236, 0.145, 'zillaslab', 700, 'center'),
    zh: sub(0.1, 0.374, 0.8, 0.055, 'hanserif', 600, 'center', 'accent'),
    brand: caption(0.12, 0.055, 0.76, 0.042, 'center'),
    note: caption(0.08, 0.847, 0.84, 0.054, 'center'),
    date: caption(0.09, 0.923, 0.82, 0.04, 'center'),
  },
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
export function layoutCard(style, draw, copy) {
  const card = cards[style];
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
  // A short translation can share the title band on the third draw. Longer
  // translations keep the full measure below it.
  const splitBand = column === 2 || (column === 0 && ['tactile','editorial'].includes(style));
  if (splitBand && copy.title && copy.zh && Array.from(copy.zh).length <= 14) {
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
