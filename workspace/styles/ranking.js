// Scores are deterministic comparisons of one brief, not predictions of personal taste.
import { cards } from './cards.js';
import { rules } from './poster-rules.js';
const clamp = (v) => Math.min(1, Math.max(0, v));
const area = (b) => b.w * b.h;
const center = (b) => [b.x + b.w / 2, b.y + b.h / 2];
const overlap = (a, b) =>
  Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
  Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const compact = (t) => String(t ?? '').replace(/\s/g, '');
const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);

export function luminance(r, g, b) {
  const linear = (v) => (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
}
export function sampleBackground(canvas, paper) {
  const sample = document.createElement('canvas');
  const scale = 128 / Math.max(canvas.width, canvas.height);
  const w = (sample.width = Math.max(1, Math.round(canvas.width * scale)));
  const h = (sample.height = Math.max(1, Math.round(canvas.height * scale)));
  const ctx = sample.getContext('2d');
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(canvas, 0, 0, w, h);
  const data = ctx.getImageData(0, 0, w, h).data;
  const light = Float32Array.from({ length: w * h }, (_, i) =>
    luminance(data[4 * i], data[4 * i + 1], data[4 * i + 2]),
  );
  return (x, y) =>
    light[Math.min(h - 1, Math.floor(clamp(y) * h)) * w + Math.min(w - 1, Math.floor(clamp(x) * w))];
}

export function legibility(box, ink, alpha, sample) {
  const hex = typeof ink === 'string' ? ink : ink?.hex;
  if (!/^#[a-f0-9]{6}$/i.test(hex)) return [0, 0];
  const fg = luminance(...[1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)));
  let clear = 0,
    texture = 0;
  for (let y = 0; y < 4; y++)
    for (let x = 0; x < 10; x++) {
      const u = box.x + (box.w * (x + 0.5)) / 10,
        v = box.y + (box.h * (y + 0.5)) / 4;
      const bg = sample(u, v),
        text = bg + (fg - bg) * alpha;
      const ratio = (Math.max(text, bg) + 0.05) / (Math.min(text, bg) + 0.05);
      clear += clamp((ratio - 1) / 3.5);
      texture += Math.abs(bg - sample(u + 0.012, v + 0.012));
    }
  return [clear / 40, clamp(1 - texture / 10)];
}

// Judge the visible relationship, including the result of fitting and
// reflow. A direction alone never overrides a failed legibility check.
function intentFit(frame, titles, rows, sample) {
  const [x,y,w,h]=frame.photo.rect;
  const [l,t,a,b]=frame.window;
  const title=titles[0].box;
  const cx=center(title)[0];
  const centered=clamp(1-4*Math.abs(cx-l-a/2));
  const top=Number(title.y+title.h<t);
  const below=Number(title.y>t+b);
  const date=rows.find(r=>r.role==='date');
  const emphasis=date ? clamp(date.size/.1) : 1;
  const edge=clamp(1-5*Math.abs(x-title.x));
  // A title can continue the sky or a studio backdrop only when the
  // rendered boundary is quiet. Compare both sides, ignoring any text.
  const continuity=()=>{
    const seam=mean([.2,.4,.6,.8].map(f=>{
      const u=x+w*f;
      return Math.abs(sample(u,y-.02)-sample(u,y+.02));
    }));
    return clamp(1-seam*4);
  };
  switch (frame.intent.kind) {
    case 'panorama': return .25*centered+.2*top+.15*w+.15*emphasis+.25*continuity();
    case 'velocity': return .35*below+.4*clamp(title.w/.9)+.25*emphasis;
    case 'platter': return .45*centered+.25*below+.3*clamp(1-3*Math.abs(y+h/2-.4));
    case 'spine': return .45*clamp(titles.length/4)+.3*Number(title.x+title.w<l)+.25*clamp(h/.75);
    case 'folio': return .35*edge+.25*top+.4*clamp(1-12*Math.abs(x-.065));
    case 'field': return .25*top+.25*clamp(title.w/.86)+.2*w+.3*continuity();
    case 'grid': return .3*edge+.3*top+.4*Number(date && date.box.y<t && date.box.x>title.x+title.w);
    default: return 1;
  }
}

export function inspect(page, sample) {
  const { width: W, height: H, design, copy, color } = page;
  const rows = [],
    lines = new Map(),
    owners = new Map();
  for (const group of design.groups) {
    for (const item of group.items) {
      if (item.line && (item.kind === 'text' || item.kind === 'pathtext')) {
        lines.set(item.line, (lines.get(item.line) || '') + item.value);
        owners.set(item.line, group);
      }
      if (group.hidden || item.hidden || item.kind !== 'text' || !item.box) continue;
      const b = item.box;
      const box = {
        x: (b.x + (group.dx || 0)) / W,
        y: (b.y + (group.dy || 0)) / H,
        w: b.w / W,
        h: b.h / H,
      };
      if (
        ![box.x, box.y, box.w, box.h].every(Number.isFinite) ||
        area(box) <= 0 ||
        box.x < -0.001 ||
        box.y < -0.001 ||
        box.x + box.w > 1.001 ||
        box.y + box.h > 1.001
      )
        return { error: '文字超出画幅' };
      if (
        rows.some(
          (r) => r.group !== group && overlap(box, r.box) > 0.015 * Math.min(area(box), area(r.box)),
        )
      )
        return { error: '文字组重叠' };
      const ink = item.color || group.color || color.hex;
      const [contrast, quiet] = legibility(box, ink, color.alpha ?? 1, sample);
      rows.push({
        box,
        group,
        contrast,
        quiet,
        size: (item.fontSize || b.h) / Math.min(W, H),
        role: item.role,
      });
    }
  }
  const fields = ['title', 'zh', 'brand', 'date', 'note'].map((k) => ['f:' + k, copy[k]]);
  for (const extra of copy.extras) if (!extra.off) fields.push([extra.id, extra.value]);
  if (fields.some(([k, v]) => compact(v) !== compact(lines.get(k)))) return { error: '文案不完整' };
  if (!rows.length) return { error: '没有可见文字' };
  const lead = owners.get('f:title') || owners.get('f:zh');
  const large = rows.filter((r) => r.group === lead);
  const small = rows.filter((r) => r.group !== lead);
  const mass = rows.reduce((s, r) => s + Math.sqrt(area(r.box)), 0);
  const [cx, cy] = [0, 1].map(
    (axis) => rows.reduce((s, r) => s + center(r.box)[axis] * Math.sqrt(area(r.box)), 0) / mass,
  );
  const hierarchy = small.length
    ? clamp((mean(large.map((r) => r.size)) / mean(small.map((r) => r.size)) - 1) / 2.5)
    : 1;
  // On photographs balance the measured type against the protected subject.
  // Otherwise the same centered caption wins even when the image is tiny.
  const frame=design.signature?.artFrame;
  let balance=clamp(1-Math.hypot(cx-.5,cy-.5)*1.35);
  let relation=1;
  if (frame?.photo && large.length) {
    const [x,y,w,h]=frame.window;
    const [,,rw,rh]=frame.photo.rect;
    const [,,cw,ch]=frame.photo.crop;
    const target=cards[design.signature.styleId].title;
    const headline=mean(large.map(r=>center(r.box)[1]));
    const scale=clamp(rw*rh/.58);
    const style=clamp(1-Math.abs(headline-target.y-target.h/2)*1.6);
    const context=clamp(cw*ch/.90);
    const prominence=clamp(mean(large.map(r=>r.size))/target.em);
    relation=.45*scale+.25*style+.15*context+.15*prominence;
    if (frame.intent) {
      const match=intentFit(frame,large,rows,sample);
      relation=.36*relation+.64*match;
    }
    balance=clamp(1-Math.hypot(.42*cx+.58*(x+w/2)-.5,.42*cy+.58*(y+h/2)-.5)*1.65);
  }
  const event = design.stats?.posterPlan?.focus==='event';
  const type = mean(rows.map((r) => clamp(r.size /
    (r.group === lead ? 0.065 : event && r.role==='date' ? rules.review.minDateEm : 0.019))));
  const clarity = mean(rows.map((r) => r.contrast));
  const quiet = mean(rows.map((r) => r.quiet));
  const parts = {
    层级: Math.round(hierarchy * 25),
    平衡: Math.round(balance * 20),
    字号: Math.round(type * 15),
    图文: Math.round(quiet * relation * 15),
    对比: Math.round(clarity * 15),
  };
  const vector = rows.map(({ box, role }) => ({ role, ...box }));
  return {
    parts,
    base: Object.values(parts).reduce((a, b) => a + b, 0),
    vector,
    ...(frame?.intent && {tone:Array.from({length:36},(_,i)=>
      sample((i%6+.5)/6,(Math.floor(i/6)+.5)/6))}),
    warning: rows.some((r) => r.contrast < rules.review.weakContrast) ? '局部反差偏低，建议检查字色' : '',
  };
}

// Compare the same brief against a pinned proof. Novelty must not change this decision.
export function compareHierarchy(left, right) {
  if (left.error) return '对照稿有「' + left.error + '」问题，优先右稿。';
  if (right.error) return '右稿有「' + right.error + '」问题，保留对照稿。';
  const metrics = ['层级', '对比', '字号'];
  const deltas = metrics.map(k => right.parts[k] - left.parts[k]);
  const first = deltas.find(v => v !== 0);
  const choose = !!left.warning !== !!right.warning ? !!left.warning : first > 0;
  const changes = deltas.map((v,i) => metrics[i] + (v ? (v > 0 ? ' +' : ' ') + v : '持平'));
  return '右稿相对左稿 · ' + changes.join('，') + '。' +
    (choose ? '优先右稿。' : '保留对照稿。') + '先排除低反差，再按层级、对比、字号依次比较。缩小后核对主标题是否先被读到。';
}

function distance(a, b) {
  if (a.length !== b.length) return 1;
  return clamp(
    mean(
      a.map((r, i) =>
        r.role !== b[i].role
          ? 1
          : 3 * Math.hypot(r.x - b[i].x, r.y - b[i].y) +
            2 * Math.abs(r.w - b[i].w) +
            4 * Math.abs(r.h - b[i].h),
      ),
    ),
  );
}

function compositionDistance(item, other) {
  const type=distance(item.quality.vector,other.quality.vector);
  const a=item.project.page.design.signature.artFrame;
  const b=other.project.page.design.signature.artFrame;
  if (!a && !b) return type;
  if (!a || !b) return Math.max(.55,type);
  const rect=f=>f.photo?.rect || f.window;
  const change=rect(a).reduce((sum,v,i)=>sum+Math.abs(v-rect(b)[i]),0);
  // Compare the actual rendered plate. Edge-to-edge color or a mask may
  // change the picture substantially without moving its bounding box.
  const tone=item.quality.tone, previous=other.quality.tone;
  const contrast=tone && previous ? mean(tone.map((v,i)=>Math.abs(v-previous[i]))) : 0;
  return clamp(.55*type+.75*change+1.6*contrast);
}

function compositionKey(item) {
  const signature=item.project.page.design.signature;
  const frame=signature.artFrame;
  if (!frame?.photo) return frame?.kind || signature.styleComposition;
  if (frame.intent?.kind===frame.kind) return frame.kind;
  const [x,y,w,h]=frame.photo.rect;
  // A compact stacked headline opposite a caption column reads differently
  // from a line running the width of the picture, even on the same axis.
  const title=item.quality.vector.filter(row=>row.role==='title');
  if (title.length>1 && title.every(row=>row.w<.58) && w>.8)
    return title[0].y>y ? 'stack-below' : 'stack-above';
  if (x>.35) return 'side';
  if (x+w<.8 && x<.1) return 'left';
  return y+h/2<.42 ? 'above' : y+h/2>.59 ? 'below' : 'middle';
}

// Recompute the novelty contribution against the nearest already selected design.
export function shortlist(pool, count = 6, anchors = []) {
  const chosen = [],
    rest = pool.filter((c) => !c.quality.error);
  while (rest.length && chosen.length < count) {
    let best = null;
    const references = [...anchors, ...chosen];
    for (const item of rest) {
      const q = item.quality;
      const delta = Math.min(1, ...references.map((ref) => compositionDistance(item,ref)));
      if (delta < 0.032) continue;
      if (item.project.page.design.signature.artFrame?.photo && references.some(ref=>
        ref.project.page.design.signature.artFrame?.kind===item.project.page.design.signature.artFrame.kind &&
        compositionDistance(item,ref)<.11)) continue;
      const frame = compositionKey(item);
      const similar = references.filter(ref => compositionKey(ref)===frame).length;
      // Repeated structure earns little credit for changes in line breaks.
      const novelty = Math.round(10 * clamp(delta * 1.3) / (1 + similar));
      const score = q.base + novelty;
      // A novel composition should not hide a weak title or an unreadable date.
      const risk = q.reviewRisk ?? 0;
      if (!best || risk < best.risk || (risk === best.risk && score > best.score))
        best = { item, score, novelty, risk };
    }
    if (!best) break;
    const { item, score, novelty } = best;
    chosen.push({ ...item, score, parts: { ...item.quality.parts, 差异: novelty } });
    rest.splice(rest.indexOf(item), 1);
  }
  return chosen;
}
