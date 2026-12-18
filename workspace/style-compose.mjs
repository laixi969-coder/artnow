import { protectStyle } from './site/styles/people.js';
import { footprint, overlaps } from '../studio/engine/geometry.js';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { posterPlan } from './site/styles/poster-plan.js';
import { reviewPoster } from './site/styles/poster-review.js';
import { tunePlainDraft } from './site/styles/visual-layout.js';
import { inspect, luminance } from './site/styles/ranking.js';
import { cards } from './site/styles/cards.js';
import { contents, fontRequests, typeset } from './site/styles/typography.js';

// Ordinary editor drafts share the brief and review, but use the host's
// own photo crop and protected layers. Never infer picture contrast from paper.
export function planDraft(copy, settings) {
  return posterPlan(copy, null, 'native', !!(settings.fonts?.zh || settings.fonts?.zhW));
}
export function finishDraft(groups, copy, width, height, paper, plan, photo) {
  const design={groups,stats:{layoutMethods:[],posterPlan:plan}};
  if (!photo) design.stats.layoutMethods=tunePlainDraft(groups,width,height,paper,plan.focus);
  const flat=!photo && /^#[a-f0-9]{6}$/i.test(paper) && !groups.some(g=>g.items.some(i=>i.kind==='image'||i.kind==='enclosure'));
  const light=flat ? luminance(...[1,3,5].map(i=>parseInt(paper.slice(i,i+2),16))) : null;
  const sample=flat ? ()=>light : null;
  const page={design,width,height,paper,color:{hex:light>.2?'#181818':'#FFFFFF'},copy:{...copy,extras:copy.extras||[]}};
  reviewPoster(page,sample,flat ? inspect(page,sample) : {},flat);
  return design.stats;
}

function measuringContext(requests) {
  const script = fileURLToPath(new URL('./tools/style_metrics.py', import.meta.url));
  const run = spawnSync('python3', ['-B', script], {
    input: JSON.stringify(requests),
    encoding: 'utf8',
    maxBuffer: 8 * 1024 * 1024,
  });
  if (run.error || run.status !== 0)
    throw Error(
      run.error?.message || run.stderr.split('\n').filter(Boolean).at(-1) || '本机字面测量失败。',
    );
  const tables = JSON.parse(run.stdout);
  let size, table;
  return {
    set font(value) {
      const match = /^[\d.]+ ([\d.]+)px (.+)$/.exec(value);
      size = Number(match[1]);
      table = tables[match[2]];
    },
    measureText(value) {
      let pen = 0,
        left = Infinity,
        right = -Infinity,
        ascent = 0,
        descent = 0;
      for (const ch of value) {
        const glyph = table[ch];
        if (!glyph) continue;
        const [advance, x0, y0, x1, y1] = glyph;
        if (x1 !== x0 || y1 !== y0) {
          left = Math.min(left, pen + x0);
          right = Math.max(right, pen + x1);
          ascent = Math.max(ascent, y1);
          descent = Math.max(descent, -y0);
        }
        pen += advance;
      }
      return {
        width: pen * size,
        actualBoundingBoxLeft: Number.isFinite(left) ? -left * size : 0,
        actualBoundingBoxRight: Number.isFinite(right) ? right * size : 0,
        actualBoundingBoxAscent: ascent * size,
        actualBoundingBoxDescent: descent * size,
      };
    },
  };
}
export function composeVisualStyle({
  request,
  copy,
  width,
  height,
  operation,
  seed,
  zones = [],
  count,
}) {
  const settings = request.settings || {};
  const shuffle =
    operation === 'swap' ||
    (operation === 'compose' && !settings.exact && !settings.first && request.count === 4);
  if (!shuffle && !(operation === 'compose' && settings.exact)) return null;
  const archetype = shuffle ? settings.lastArchetype : settings.archetype;
  if (typeof archetype !== 'string' || !archetype.startsWith('visual-')) return null;
  const style = archetype.slice(7);
  if (!Object.hasOwn(cards, style)) return null;
  const prepared = contents(copy);
  const previous = (request.recent || []).findLast((s) => s.styleId === style);
  const adapt=shuffle ? !request.lockedGroups?.length : previous?.posterSkills===true;
  const ctx = measuringContext(fontRequests(cards[style], style, prepared.copy, prepared.buckets, previous?.styleComposition, previous?.typeStyle, adapt));
  const lastDraw = Number.isSafeInteger(previous?.styleDraw) ? previous.styleDraw : 0;
  // The registered plate can be a smaller raster than the editable document.
  const W = previous?.width || width,
    H = previous?.height || height;
  const wanted = shuffle ? Math.min(12, Math.max(1, count ?? request.count ?? 1)) : 1;
  const drafts = [];
  const attempts = shuffle ? wanted + 8 : 1;
  for (let index = 0; index < attempts && drafts.length < wanted; index++) {
    const draw = shuffle ? lastDraw + index + 1 : lastDraw;
    let design;
    try {
      design = typeset(ctx, style, prepared, W, H, (seed ?? request.seed ?? 1) + index, previous, draw, previous?.styleComposition, previous?.typeStyle, shuffle, adapt);
    } catch (error) {
      if (shuffle && error instanceof RangeError) continue;
      throw error;
    }
    applyLocks(design, request.lockedGroups);
    {
      const fixed = design.groups
        .filter((g) => g.locked && !g.hidden)
        .map((g) =>
          footprint({
            ...g.bounds,
            x: g.bounds.x + (g.dx || 0),
            y: g.bounds.y + (g.dy || 0),
            rotation: g.rot,
          }),
        );
      const obstacles = zones.concat(fixed);
      try {
        protectStyle(design,request.zones||[],W,H,obstacles);
      } catch (error) {
        if (shuffle && error instanceof RangeError) continue;
        throw error;
      }
      const movable = design.groups.filter((g) => !g.locked && !g.hidden);
      if (shuffle && (
        !movable.length ||
        movable.some((g) => g.items.some((item) => obstacles.some((box) => overlaps(item.box, box))))
      )) continue;
    }
    if (adapt) reviewPoster({design,width:W,height:H},null,{});
    drafts.push({ design });
  }
  return { copy, drafts };
}

function applyLocks(design, lockedGroups = []) {
  for (const locked of lockedGroups) {
    const index = design.groups.findIndex((g) =>
      g.items.some((i) => locked.items?.some((old) => old.field && old.field === i.field)),
    );
    if (index < 0) design.groups.push(structuredClone(locked));
    else {
      const original = locked.items
        .filter((i) => i.kind === 'text')
        .map((i) => i.value)
        .join('')
        .replace(/\s+/g, '');
      const current = design.groups[index].items
        .map((i) => i.value)
        .join('')
        .replace(/\s+/g, '');
      if (original !== current) throw Error('请先解锁要修改文字的组。');
      design.groups[index] = structuredClone(locked);
    }
  }
  design.groups.forEach((g, i) => {
    g.id = i;
    const saved = design.signature.styleRoles[g.roles?.[0]];
    if (saved) saved.group = g;
  });
  design.signature.positions = design.groups.flatMap((g) => [g.bounds.x, g.bounds.y]);
}
