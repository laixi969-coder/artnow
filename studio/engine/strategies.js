import {rect} from './geometry.js';
import {fitText,isChinese,relation} from './typography.js';

const frame=(x,y,w,h,opts={})=>({x,y,w,h,...opts});
const single=(x,y,w,h,align='left',valign='top')=>frame(x,y,w,h,{align,valign});
const WIDE=1.16;
export const STRUCTURES=[
  ['low-title','压底巨字'],['split-lead','左轴双栏'],['center-label','中轴展签'],
  ['side-column','侧栏题页'],['masthead','通栏刊头'],['footnote','底栏目录'],
  ['index-rail','左栏索引'],['stepped','阶梯标题'],['lower-diptych','底部双栏'],
  ['crosshead','横贯中题'],['upper-register','上栏题注'],['corner-caption','对角题签'],
  ['photo-left','照片左侧留白'],['photo-right','照片右侧留白'],['photo-top','照片上沿'],['open-field','连续留白'],['text-flow','连续文本'],
];
export const nameOf=id=>STRUCTURES.find(row=>row[0]===id)?.[1]||id;

function definition(id,ratio) {
  const wide=ratio>=WIDE;
  switch(id) {
  case 'low-title':
    return {title:frame(wide?.18:0,.64,wide?.82:1,.36,{max:.42,align:'right',valign:'bottom',lines:2,condense:1.32}),
      sub:wide?frame(.24,.565,.47,.082,{max:.044}):frame(0,.44,1,.145,{max:.118,valign:'bottom'}),
      lanes:wide?[single(.03,.505,.175,.175),single(.24,.41,.51,.14)]:[single(0,.055,.47,.3),single(.53,.02,.47,.35,'right')],
      body:wide?.027:.034};
  case 'split-lead':
    return {title:frame(0,.10,wide?.56:.67,wide?.44:.40,{max:.34,split:true,lines:3}),
      sub:frame(wide?.62:.72,.12,wide?.36:.28,wide?.35:.33,{max:.185,split:true,lines:4}),
      lanes:[single(0,.58,wide?.52:.57,.40),single(wide?.62:.63,.57,wide?.38:.37,.41,'right')],
      body:wide?.044:.042,rule:[0,.55,1,.002]};
  case 'center-label':
    return {title:frame(wide?.13:.015,.265,wide?.74:.97,.34,{max:.34,align:'center',valign:'center',lines:3,condense:1.32}),
      sub:frame(.13,.63,.74,.16,{max:wide?.09:.125,align:'center',valign:'center'}),
      lanes:[single(0,0,.475,.22),single(.525,0,.475,.22,'right'),single(.075,.835,.85,.16,'center','bottom')],
      body:wide?.03:.033,style:'serif'};
  case 'side-column':
    return {title:frame(.34,.08,.66,.45,{max:.28,split:true,lines:4}),
      sub:frame(.34,.56,.66,.20,{max:.128,lines:3}),
      lanes:[single(0,0,.245,.56),single(0,.63,.245,.36),single(.35,.785,.65,.21,'right','bottom')],
      body:wide?.033:.030,rule:[.291,0,.002,.95]};
  case 'masthead':
    return {title:frame(0,0,1,wide?.30:.25,{max:.31,lines:3}),
      sub:frame(0,.305,wide?.57:.80,.265,{max:.148,lines:3}),
      lanes:[single(0,.645,wide?.55:.54,.35),single(wide?.62:.60,.61,wide?.38:.4,.385,'right','bottom')],
      body:wide?.041:.040};
  case 'footnote':
    return {title:frame(0,wide?.135:.18,wide?.82:1,.40,{max:.3,lines:3,style:'serif'}),
      sub:frame(.12,.56,.88,.135,{max:.108,align:'right',lines:2}),
      lanes:[single(0,.76,1,.23)],body:wide?.035:.033,rule:[0,.723,1,.002],style:'serif'};
  case 'index-rail':
    return {title:frame(.32,.24,.68,.40,{max:.28,lines:3}),sub:frame(.32,.69,.68,.23,{max:.12}),
      lanes:[single(0,.04,.25,.86)],rule:[.285,0,.002,1],body:.03};
  case 'stepped':
    return {title:frame(0,.04,.71,.34,{max:.27,lines:3}),sub:frame(.30,.42,.70,.23,{max:.14}),
      lanes:[single(.52,.70,.48,.30)],body:.033};
  case 'lower-diptych':
    return {title:frame(0,.58,.56,.41,{max:.24,lines:3,valign:'bottom'}),
      sub:frame(.61,.58,.39,.41,{max:.14,valign:'bottom'}),
      lanes:[single(0,.03,.43,.40),single(.54,.03,.46,.40,'right')],body:.035,rule:[0,.52,1,.002]};
  case 'crosshead':
    return {title:frame(0,.35,1,.29,{max:.30,lines:2,align:'center'}),
      sub:frame(.32,.74,.68,.25,{max:.13,align:'right'}),
      lanes:[single(0,0,.43,.27),single(.54,0,.46,.27,'right')],body:.03};
  case 'upper-register':
    return {title:frame(0,.41,.60,.47,{max:.28,lines:4}),
      sub:frame(.64,.58,.36,.29,{max:.13,lines:3}),
      lanes:[single(0,0,.64,.27),single(.7,0,.30,.27,'right')],body:.032,rule:[0,.32,1,.002]};
  case 'corner-caption':
    return {title:frame(.36,0,.64,.42,{max:.28,lines:3,align:'right'}),
      sub:frame(0,.51,.52,.24,{max:.13}),
      lanes:[single(.55,.57,.45,.42,'right','bottom'),single(0,.80,.48,.19)],body:.032};
  case 'photo-right':case 'photo-left': {
    const right=id==='photo-right', w=wide?.47:.60, x=right?1-w:0,justify=right?'right':'left';
    return {title:frame(x,.025,w,.35,{max:.18,align:justify,lines:4}),
      sub:frame(x,.42,w,.175,{max:.097,align:justify,lines:3}),
      lanes:[single(x,.64,w,.35,justify,'bottom')],body:.033};
  }
  case 'photo-top':
    return {title:frame(0,0,1,.22,{max:.23,align:'center',lines:2}),
      sub:frame(0,.235,.63,.13,{max:.091,lines:3}),
      lanes:[single(.675,.23,.325,.22,'right'),single(.02,.74,.58,.24,'left','bottom')],body:.031};
  default:
    return {title:frame(0,0,1,.36,{max:.235,lines:4}),
      sub:frame(0,.392,1,.18,{max:.116,lines:4}),
      lanes:[single(0,.61,1,.39)],body:.038};
  }
}
function absolute(area,f) { return rect(area.x+f.x*area.w,area.y+f.y*area.h,area.w*f.w,area.h*f.h); }
function asElement(f,shape,group,color) {
  return {id:f.elementId||'field-'+f.key,type:'text',role:f.role,field:f.key,group,color,rotation:0,opacity:1,locked:false,hidden:false,...shape};
}
function roleWeight(role) { return /^(brand|brandEn|date|event|venue|location)$/i.test(role)?600:400; }

function headline(f,settings,area,layout,primary) {
  const target=absolute(area,settings);
  const family=isChinese(f.text)?layout.fonts.zh:primary?layout.fonts.display:layout.fonts.body;
  const min=layout.base*(primary?.025:.016);
  const stretch=settings.condense && f.text.length<=26 && !isChinese(f.text) && !f.text.includes('\n')?settings.condense:1;
  const measure=stretch>1?{...target,w:target.w*stretch}:target;
  const options={family,weight:primary?(layout.style==='serif'?700:800):650,
    min,max:layout.base*settings.max,lines:settings.lines||3,lineHeight:primary?1:1.08,
    align:settings.align||'left',valign:settings.valign||'top',split:settings.split};
  let fit=fitText(f.text,measure,options);
  if(!fit) return null;
  if(stretch>1) {
    if(fit.w>target.w && !fit.text.includes('\n')) {
      fit.w=target.w; fit.lineWidths=[target.w/1.016];
    } else if(fit.w>target.w) {
      fit=fitText(f.text,target,options);
      if(!fit) return null;
    }
    fit.x=target.x+(settings.align==='center'?(target.w-fit.w)/2:settings.align==='right'?target.w-fit.w:0);
  }
  return {align:settings.align,valign:settings.valign,items:[asElement(f,fit,primary?'headline':'subhead',layout.ink)]};
}

function caption(f,area,layout,size,maxLines) {
  const family=isChinese(f.text)?layout.fonts.zh:layout.fonts.body;
  return fitText(f.text,area,{family,weight:roleWeight(f.role),min:size,max:size,
    lines:maxLines,lineHeight:1.22,align:layout.align,breakWords:true});
}

function captions(fields,settings,canvas,layout,index) {
  if(!fields.length) return {items:[]};
  const area=absolute(canvas,settings), scale=Math.min(layout.base,Math.max(area.w,area.h));
  const start=scale*layout.body,min=layout.base*.0128,gapUnit=layout.spacing;
  const align=settings.align||'left';
  const trySize=size=>{
    const items=[];
    let y=0;
    const gap=gapUnit ? gapUnit*.5 : size*.43;
    for(const f of fields) {
      const box=rect(area.x,area.y+y,area.w,area.h-y);
      const shape=caption(f,box,{...layout,align},size,Math.max(1,Math.floor(area.h/size)));
      if(!shape) return null;
      items.push(asElement(f,shape,'caption-'+index,layout.ink));
      y+=shape.h+gap;
    }
    const offset=settings.valign==='bottom'?area.h-(y-gap):settings.valign==='center'?(area.h-(y-gap))/2:0;
    return items.map(e=>({...e,y:e.y+Math.max(0,offset)}));
  };
  let items=trySize(Math.max(min,start));
  if(!items) {
    items=trySize(min);
    if(!items) return null;
    let low=min,high=Math.max(min,start);
    for(let i=0;i<6;i++) {
      const mid=(low+high)/2, candidate=trySize(mid);
      if(candidate) { items=candidate;low=mid; } else high=mid;
    }
  }
  return {items,align,valign:settings.valign};
}

function splitLanes(fields,lanes) {
  const buckets=lanes.map(()=>[]);
  if(lanes.length===1) { buckets[0]=fields.slice(); return buckets; }
  const related=fields.filter(f=>relation(f.role));
  const reserved=related.length>1;
  const normal=reserved?fields.filter(f=>!relation(f.role)):fields;
  const count=reserved?lanes.length-1:lanes.length;
  if(reserved) buckets[count]=related;
  // Assign contiguous runs. Within each run the edition preserves the source order.
  let pos=0;
  const capacities=lanes.slice(0,count).map(f=>f.w*f.h);
  let budget=capacities.reduce((a,b)=>a+b,0);
  for(let i=0;i<count;i++) {
    const remaining=normal.length-pos;
    const n=i===count-1?remaining:Math.min(remaining,Math.max(remaining>0?1:0,Math.round(remaining*capacities[i]/budget)));
    buckets[i]=normal.slice(pos,pos+n);pos+=n;budget-=capacities[i];
  }
  return buckets;
}

export function buildStrategy(id,fields,area,{fonts,base,ink,spacing,ratio,style}) {
  const def=definition(id,ratio),layout={fonts,base,ink,spacing,body:def.body,style:style||def.style};
  const blocks=[];
  if(!fields.length) return blocks;
  if(id==='text-flow'||(fields.length>1&&fields.every(f=>relation(f.role)))) {
    const large=fields.find(f=>f.key==='title'&&f.text.length<170);
    if(large) {
      const head=headline(large,frame(0,0,1,.20,{max:.155,lines:3}),area,layout,true);
      if(!head) return null;
      blocks.push(head);
    }
    const rest=fields.filter(f=>f!==large), lane=large?single(0,.245,1,.755):single(0,0,1,1);
    if(rest.length) {
      const cap=captions(rest,lane,area,{...layout,body:.04},0);
      if(!cap) return null;
      blocks.push(cap);
    }
    return blocks;
  }
  const lead=fields.find(f=>f.key==='title')||fields.find(f=>f.key==='zh')||fields[0];
  const second=fields.find(f=>f!==lead&&f.key==='zh');
  const remaining=fields.filter(f=>f!==lead&&f!==second);
  let title=def.title;
  if(id==='open-field'&&!second) title={...title,h:remaining.length?.42:1,valign:remaining.length?'top':'center'};
  const major=headline(lead,title,area,layout,true);
  if(!major) return null;
  blocks.push(major);
  if(second) {
    const minor=headline(second,def.sub,area,layout,false);
    if(!minor) return null;
    blocks.push(minor);
  }
  let lanes=def.lanes;
  if(id==='open-field'&&!second&&remaining.length) lanes=[single(0,.48,1,.52)];
  const bins=splitLanes(remaining,lanes);
  for(let i=0;i<bins.length;i++) {
    const block=captions(bins[i],lanes[i],area,layout,i);
    if(!block) return null;
    if(block.items.length) blocks.push(block);
  }
  if(def.rule && remaining.length>=2) {
    const geometry=absolute(area,frame(...def.rule));
    blocks.push({optional:true,items:[{id:'rule-'+id,type:'shape',role:'separator',shape:'rect',group:'rule-'+id,
      ...geometry,fill:ink,stroke:'none',strokeWidth:0,opacity:.65,rotation:0,locked:false,hidden:false}]});
  }
  return blocks;
}

export function planStyle(id) { return ['center-label','footnote'].includes(id)?'serif':'sans'; }
