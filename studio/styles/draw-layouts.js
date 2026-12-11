// Each frame is relative to the style's existing title area. This keeps the
// artwork and its protected image windows intact when the editor redraws type.
const layouts = [
  // Colophon alongside a flush-right title.
  {title:[.32,0,.68,1,'right'], note:[0,.08,.27,.84,'left']},
  // Bilingual masthead with the translation above the headline.
  {title:[0,.33,1,.67,'left'], zh:[0,0,.94,.28,'left']},
  // Centered nameplate with running furniture on both sides.
  {title:[.20,.12,.60,.81,'center'], brand:[0,0,.18,.74,'left'], date:[.82,.20,.18,.72,'right']},
  // Left headline, stacked translation and date in a right-hand column.
  {title:[0,0,.55,1,'left'], zh:[.59,0,.41,.62,'left'], date:[.59,.68,.41,.32,'left']},
  // Stepped heading with an indented translation below it.
  {title:[0,0,.80,.64,'left'], zh:[.31,.68,.69,.32,'right']},
  // A right-hand reading column with its own running head.
  {title:[.42,.23,.58,.77,'left'], brand:[.42,0,.58,.18,'left']},
  // Low, centered headline with a split dateline above it.
  {title:[.03,.38,.94,.62,'center'], brand:[0,0,.55,.27,'left'], date:[.61,0,.39,.27,'right']},
  // Narrow headline facing a wider annotation column.
  {title:[0,0,.44,1,'right'], note:[.49,.08,.51,.84,'left']},
];

export const drawCycleLength = 4 + layouts.length;

export function cycleDraw(draw) {
  return draw > 0 ? 1 + (draw - 1) % drawCycleLength : 0;
}

export function extendedLayout(card, draw, copy) {
  const index = cycleDraw(draw) - 5;
  const layout = layouts[index];
  if (!layout) return null;
  const result = {...card};
  const band = card.title;
  for (const [role, cell] of Object.entries(layout)) {
    let [x, y, w, h, align] = cell;
    // On a narrow title rail, put facing columns in stacked rows.
    if (band.w < .4 && (index === 2 || index === 7)) [x, y, w, h] = [y, x, h, w];
    result[role] = {...card[role], x:band.x + x * band.w, y:band.y + y * band.h,
      w:w * band.w, h:h * band.h, align, color:band.color};
  }
  if (!copy.title && copy.zh) {
    result.zh = {...result.title, face:card.zh.face, weight:card.zh.weight};
  }
  return result;
}
