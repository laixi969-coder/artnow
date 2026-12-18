import { rules } from './poster-rules.js';
import { inspect, legibility } from './ranking.js';
import { move } from './people.js';
import { compositionFrames } from './directions.js';

const { review, layout, taste, directions } = rules;
const size = g => Math.max(0,...g.items.map(i=>i.fontSize || 0));
const movable = g => !g.locked && !g.manual && !g.hidden && !g.placed && !g.rot && !g.dx && !g.dy &&
  g.items.every(i=>i.kind==='text' && i.box && !i.hidden && !i.rotation && !i.spans?.length && !i.outline);
const overlaps = (a,b) => a.x < b.x+b.w && b.x < a.x+a.w && a.y < b.y+b.h && b.y < a.y+a.h;

// Check measured type, not a prediction of the reader's taste. No saved copy is rewritten.
export function reviewPoster(page, sample, quality, repair=false) {
  const { width:W,height:H,design }=page, { stats,signature }=design;
  const plan=stats.posterPlan;
  const concept=plan && directions.find(r=>r.focus===plan.focus);
  if (!concept) return quality;
  const { focus,role,profile }=plan;
  const visible=design.groups.filter(g=>!g.hidden);
  const find=key=>visible.find(g=>g.items.some(i=>i.role===key && !i.hidden));
  const lead=find(role), sub=find('zh'), date=find('date');
  const frame=signature?.artFrame?.window || compositionFrames[signature?.styleComposition];
  const measure=box=>({x:box.x/W,y:box.y/H,w:box.w/W,h:box.h/H});
  const unit=Math.min(W,H), minDate=unit*review.minDateEm;
  const context=lead && sample && legibility(measure(lead.bounds),lead.items[0].color||lead.color||page.color.hex,page.color.alpha??1,sample);
  const weak=()=>sub && sub!==lead && size(sub)*review.minLeadRatio>size(lead) &&
    !sub.items.some(i=>i.autoInk) && signature?.styleId!=='type';
  const smallDate=()=>focus==='event' && date && size(date)<minDate-.1;
  const methods=stats.layoutMethods;
  // Try one local change. Keep the existing alignment, check for collisions and
  // sample the actual new footprint before accepting it. No repaint loop.
  if (lead && repair && sample && !quality.error && !page.zones?.length && !stats.placements?.date &&
      !stats.placements?.zh && visible.every(movable)) {
    let target, factor, action;
    if (smallDate() && date.items.length===1 && !methods.includes('放大日期')) {
      target=date;
      factor=Math.min(layout.dateGrowthLimit,minDate/size(date),.75*size(lead)/size(date));
      action='放大日期';
    } else if (weak() && !methods.includes('收小副标题') && !sub.items.some(i=>/[¥￥$€£]|\d/.test(i.value))) {
      target=sub;
      factor=Math.max(.78,size(lead)/review.minLeadRatio/size(sub));
      action='收小副标题';
    }
    if (target && target!==lead && (target===date ? factor>1.01 : factor<.99)) {
      const b=target.bounds, w=b.w*factor, h=b.h*factor;
      const align=target.items[0].columnAlign ||
        (Math.abs(b.x+b.w/2-W/2)<.02*W?'center':b.x+b.w/2>W/2?'right':'left');
      const x=b.x+(b.w-w)*(align==='right'?1:align==='center'?.5:0);
      const box={x,y:b.y+(b.h-h)/2,w,h};
      const blocked=visible.some(g=>g!==target && overlaps(box,g.bounds)) ||
        (frame && overlaps(measure(box),{x:frame[0],y:frame[1],w:frame[2],h:frame[3]}));
      if (!blocked && box.x>=0 && box.y>=0 && box.x+w<=W && box.y+h<=H) {
        const trial={...target,items:target.items.map(i=>({...i}))};
        move(trial,box);
        const groups=design.groups.map(g=>g===target?trial:g);
        const q=inspect({...page,design:{...design,groups}},sample);
        const contrast=b=>Math.min(...b.items.map(i=>legibility(measure(i.box),
          i.color||b.color||page.color.hex,page.color.alpha??1,sample)[0]));
        // The generic hierarchy score rewards smaller captions. For events,
        // judge the date by readability while keeping the title clearly larger.
        const better = target===date
          ? size(trial)>size(target) && size(trial)*review.minLeadRatio<size(lead)
          : size(trial)<size(target) && size(trial)>=minDate && q.parts?.层级>=quality.parts.层级;
        if (!q.error && better && (!q.warning || quality.warning) && contrast(trial)>=contrast(target)-.02 &&
            q.parts.对比>=quality.parts.对比 && q.parts.图文>=quality.parts.图文) {
          Object.assign(target,trial);
          // A saved style stores relative placements, not the rendered groups.
          if (stats.placements) stats.placements={...stats.placements,
            [target===date?'date':'zh']:{x:box.x/W,y:box.y/H,scale:factor}};
          methods.push(action);
          if (signature?.styleRoles) signature.positions=design.groups.flatMap(g=>[g.bounds.x,g.bounds.y]);
          quality=q;
        }
      }
    }
  }
  const risks=[];
  const art=signature?.artFrame;
  const obstructed=frame && visible.some(g=>overlaps(measure(g.bounds),
    {x:frame[0],y:frame[1],w:frame[2],h:frame[3]}));
  const phrases=plan.lines?.split('\n');
  const cut=phrases?.length>1 && lead && lead.items.map(i=>i.value).join('')===phrases.join('') &&
    lead.items.map(i=>i.value).join('\n')!==plan.lines;
  const separated=lead && sub && lead!==sub && (
    Math.max(sub.bounds.y-lead.bounds.y-lead.bounds.h,lead.bounds.y-sub.bounds.y-sub.bounds.h)>review.maxTranslationGap*H ||
    Math.max(sub.bounds.x-lead.bounds.x-lead.bounds.w,lead.bounds.x-sub.bounds.x-sub.bounds.w)>.07*W);
  if (separated && (frame || page.image || sub.bounds.y-lead.bounds.y-lead.bounds.h>.2*H)) risks.push('主副标题分离');
  const orphan=lead && !phrases && lead.items.length>1 &&
    lead.items[lead.items.length-1].value?.trim().length===1 && lead.items[0].value?.length>1;
  if(orphan) risks.push('标题末行落单');
  if(cut) risks.push('标题分句被拆开');
  if(obstructed) risks.push(art?.photo?'文字压住主体':'文字压住图窗');
  if (quality.error) risks.push(quality.error);
  else if (!lead) risks.push('主标题不可见');
  else {
    if (context && context[0]<review.weakContrast) risks.push('标题反差低');
    else if (quality.warning) risks.push('局部反差低');
    if (weak()) risks.push('副标题可能抢读');
    if (smallDate()) risks.push('日期偏小');
  }
  const texture=context ? (context[1]<taste.busyBelow?'标题区纹理密集':'标题区较平静') : '仅检查几何';
  const type=profile ? profile.label+'方向 · '+profile.reference+' '+profile.example :
    (plan.isHan?'沿用当前中文字形':'沿用当前字体搭配');
  const detected={whole:'保留全图',saliency:'按原图显著区域取景',people:'按人物轮廓取景'}[stats.subjectFit];
  stats.posterReview={
    concept:art?.intent && art.kind===art.intent.kind ? art.intent.reason : concept.brief,
    visual:[art?.name || taste.axes[focus],detected,texture].filter(Boolean).join(' · '), type,
    result:risks.join('、') || (sample?'文字未重叠，反差检查通过':'未发现层级提醒'),
    risks
  };
  // Reuse the existing 15-point image/type budget. A blank patch by itself
  // cannot earn full marks when a translation is stranded across the artwork.
  if (quality.parts) {
    const dateGap=focus==='event' && date ? Math.max(0,1-size(date)/(review.eventDateTarget*unit)) : 0;
    const penalty=Math.min(quality.parts.图文,(separated?7:0)+(cut?5:0)+(obstructed?8:0)+Math.round(12*dateGap));
    quality={...quality,base:quality.base-penalty,parts:{...quality.parts,图文:quality.parts.图文-penalty}};
  }
  return {...quality,reviewRisk:risks.length,advice:risks.join('、')};
}

export function posterNotes(stats) {
  const r=stats.posterReview;
  return r ? ['创意　'+r.concept,'构图　'+r.visual,'字形　'+r.type,
    '排版　'+(stats.layoutMethods.join('、')||'保留原版'),'复查　'+r.result] : [];
}
