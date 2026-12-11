import {bounds,clamp,contains,emptyRects,footprint,gridFor,overlaps,placeBlocks,rect,solid,validFixed,zoneRects} from './geometry.js';
import {families,fieldList,keyText,relation} from './typography.js';
import {inkOnPaper,photoReader} from './photo.js';
import {buildStrategy,nameOf,planStyle} from './strategies.js';
import {addReferenceFields,referenceBlocks,referenceNames,referenceRemainder} from './reference.js';

function hash(value) {
  let h=2166136261;
  for(const char of String(value)){h^=char.codePointAt(0);h=Math.imul(h,16777619);}
  return h>>>0;
}
function seedOf(value) { return Number.isFinite(value)?Math.abs(Math.trunc(value)):hash(value??'edition'); }
const clone=v=>globalThis.structuredClone?structuredClone(v):JSON.parse(JSON.stringify(v));
function cycle(list,n) { const i=n%list.length;return list.slice(i).concat(list.slice(0,i)); }
const hexColor=c=>/^#[\da-f]{6}$/i.test(c||'')?c:null;
function photoElement(bg,W,H) {
  return bg?.src?{id:'background-image',type:'image',role:'background',src:bg.src,x:0,y:0,w:W,h:H,
    fit:'cover',opacity:1,rotation:0,hidden:false,locked:false}:null;
}
function resolveSpacing(input) {
  const n=typeof input==='number'?input:input?.unit;
  return Number.isFinite(n)&&n>0?clamp(n,4,400):null;
}
function editableFields(source,previous) {
  const fields=fieldList(source);
  for(const e of previous) {
    if(e?.type!=='text'||e.hidden||e.referenceId||!String(e.text??'').trim())continue;
    const field=fields.find(f=>f.key===e.field);
    if(field&&e.sourceText&&keyText(e.sourceText)===keyText(field.text)&&keyText(e.text)!==keyText(e.sourceText)) {
      field.text=String(e.text).trim();
    } else if(!field&&(!e.field||String(e.field).startsWith('manual:'))&&e.id!=null) {
      if(fields.some(f=>f.role===e.role&&keyText(f.text)===keyText(e.text)))continue;
      fields.push({key:'manual:'+e.id,elementId:e.id,role:e.role||'note',text:String(e.text).trim()});
    }
  }
  return fields;
}
function fixedFields(fields,fixed) {
  return fields.filter(f=>!fixed.some(e=>e.field===f.key||e.id==='field-'+f.key||
    e.type==='text'&&e.role===f.role&&keyText(e.sourceText??e.text)===keyText(f.text)));
}
function relationCheck(fields,elements) {
  const groups=fields.filter(f=>relation(f.role)).map(f=>{
    const el=elements.find(e=>e.type==='text'&&!e.hidden&&(e.field===f.key||e.id==='field-'+f.key));
    return el?{e:el,t:relation(f.role)}:null;
  }).filter(Boolean);
  for(let i=1;i<groups.length;i++){
    const a=groups[i-1].e,b=groups[i].e;
    const sameRow=Math.abs(a.y-b.y)<Math.min(a.h,b.h)*.38;
    if(sameRow?b.x<a.x-.1:b.y<a.y-.1) return '日期与地点的阅读顺序与输入不一致';
  }
  for(const kind of ['date','venue']) {
    const sizes=groups.filter(g=>g.t===kind).map(g=>g.e.fontSize);
    if(sizes.length>1&&Math.max(...sizes)>=2*Math.min(...sizes))return '同组并列信息的字号级差过大';
  }
  return '';
}
function fontInk(elements,photo,ink,onPanel=false) {
  let weighted=0,weight=0,failed=false;
  const output=elements.map(el=>{
    if(el.type!=='text'||el.hidden)return el;
    if(!photo||onPanel)return {...el,color:el.color||ink};
    const data=photo.read(footprint(el));
    const w=Math.min(4,Math.max(1,Math.sqrt(el.w*el.h)/75));
    weighted+=(data.pass-data.texture*.55)*w;weight+=w;
    failed||=data.pass<.70;
    const color=el.role==='zh'&&photo.accent&&data.accentPass>=Math.max(.86,data.pass-.04)?photo.accent:data.ink;
    return {...el,color};
  });
  return {elements:output,legibility:weight?weighted/weight:1,failed};
}
function shapeDistance(elements,previous,W,H,textOnly=false) {
  if(!previous?.elements?.length)return 1;
  let sum=0,n=0;
  for(const e of elements.filter(solid)) {
    if(textOnly&&(e.locked||e.type!=='text'))continue;
    const p=previous.elements.find(x=>x.id===e.id||x.field&&x.field===e.field);
    if(!p)continue;
    sum+=Math.hypot((e.x+e.w/2-p.x-p.w/2)/W,(e.y+e.h/2-p.y-p.h/2)/H)+.3*(Math.abs(e.w-p.w)/W+Math.abs(e.h-p.h)/H);
    n++;
  }
  return n?sum/n:1;
}
function packMeta(g) {
  return {columns:g.columns,rows:g.rows,margin:g.margin,gutter:g.gutter,locked:g.locked,
    xLines:g.xLines.slice(),yLines:g.yLines.slice()};
}

export function generateLayout(input={}) {
  const opts=input||{},W=Number(opts.width??1080),H=Number(opts.height??1440);
  const prev=opts.previous||null,seed=seedOf(opts.seed),mode=String(opts.mode||'');
  const previousElements=Array.isArray(prev?.elements)?prev.elements:[];
  const paper=hexColor(opts.background?.paper)||hexColor(opts.background?.color)||hexColor(prev?.paper)||'#f5f3ee';
  const ink=inkOnPaper(paper),g=gridFor(W,H,opts.grid||{}),base=Math.min(W,H);
  const attempts=[];
  const reject=reason=>({elements:clone(previousElements),paper:prev?.paper||paper,ink:prev?.ink||ink,
    meta:{...prev?.meta,...packMeta(g),strategy:prev?.meta?.strategy||'保留当前稿',strategyId:prev?.meta?.strategyId||'unchanged',
      accepted:false,reason,attempts,seed}});
  if(!Number.isFinite(W)||!Number.isFinite(H)||W<=0||H<=0)return reject('画布宽高必须是正数');
  if(g.issue)return reject(g.issue);
  const ref=opts.reference&&Array.isArray(opts.reference.elements)?opts.reference:null;
  const fixed=previousElements.filter(e=>e?.locked).map(e=>clone(e));
  const zones=zoneRects(opts.zones,W,H);
  const fixedError=validFixed(fixed,g,zones);
  if(fixedError)return reject(fixedError);
  const obstacles=zones.concat(fixed.filter(solid).map(footprint));
  const all=ref?fieldList(opts.fields):editableFields(opts.fields,previousElements),fields=fixedFields(all,fixed);
  const bg=fixed.some(e=>e.role==='background')?null:photoElement(opts.background,W,H);
  const reader=photoReader(opts.background,W,H),spacing=resolveSpacing(opts.spacing);
  const layers=bg?[bg,...fixed]:fixed.slice();
  const report=(elements,id,label,more={})=>({elements,paper,ink,meta:{...packMeta(g),strategyId:id,strategy:label,
    accepted:true,reason:'',attempts,seed,photoSampled:!!reader,...more}});
  if(ref) {
    const variantKeys=Object.keys(referenceNames);
    const refKey=String(ref.id||ref.key||hash(JSON.stringify([ref.width,ref.height,ref.elements.map(e=>e&&[e.id,e.type,e.text,e.x,e.y,e.w,e.h])])));
    const previousId = opts.previousReferenceId ||
      (prev?.meta?.referenceKey === refKey ? prev.meta.strategyId : null);
    const previousIndex = variantKeys.findIndex(key => 'ref-' + key === previousId);
    const iteration = previousIndex >= 0;
    const modes = iteration ? cycle(variantKeys, previousIndex + 1) : variantKeys;
    const extra=referenceRemainder(fields,ref,fixed);
    // An unmodified reference can have text at the trim edge or intentional overprint.
    const rg=g.locked?g:{...g,area:rect(0,0,W,H)};
    for(const variant of modes) {
      const id='ref-'+variant, built=referenceBlocks(ref,variant,W,H,rg.area,fixed,ink);
      if(built.error) {attempts.push({id,reason:built.error});continue;}
      const invalid=validFixed(built.hidden,g,zones);
      if(invalid){attempts.push({id,reason:invalid});continue;}
      const blocked=obstacles.concat(built.hidden.filter(solid).map(footprint));
      const hasExtras=extra.length>0;
      let placed;
      if(variant==='original'&&!g.locked&&!blocked.length) placed={elements:built.blocks.flatMap(b=>b.items),travel:0};
      else placed=placeBlocks(built.blocks,rg,blocked);
      if(placed.error){attempts.push({id,reason:placed.error});continue;}
      if(hasExtras){
        const spaces=emptyRects(g.area,blocked.concat(placed.elements.filter(solid).map(footprint)));
        let more;
        for(const space of spaces){
          const f=addReferenceFields(extra,space,families(opts.fontPair),base,ink);
          if(!f)continue;
          const fitted=placeBlocks([f],g,blocked.concat(placed.elements.filter(solid).map(footprint)));
          if(!fitted.error){more=fitted.elements;break;}
        }
        if(!more){attempts.push({id,reason:'参考稿的已有内容与新增文案无法同时容纳'});continue;}
        placed.elements.push(...more);
      }
      const source=placed.elements.concat(built.hidden).sort((a,b)=>(built.sourceOrder.get(a.id)??Infinity)-(built.sourceOrder.get(b.id)??Infinity));
      const refBg=layers.some(e=>e.role==='background')?[]:built.background;
      const elements=[...refBg,...layers,...source], novelty=shapeDistance(elements,prev,W,H);
      if(iteration&&novelty<.035){attempts.push({id,reason:'与上一个参考构图过近'});continue;}
      attempts.push({id,accepted:true});
      return report(elements,id,referenceNames[variant],{reference:true,referenceKey:refKey});
    }
    return reject(attempts.at(-1)?.reason||'原稿在当前约束下没有可用的参考构图');
  }
  if(all.length&&!fields.length)return reject('可排版的文字均已锁定，请解锁至少一组文字再抽卡');
  if(!fields.length)return report(layers,'blank','空白画布');
  const allowPhoto=!!(bg||layers.some(e=>e.role==='background'&&e.type==='image'));
  const normal=['low-title','split-lead','center-label','side-column','masthead','footnote',
    'index-rail','stepped','lower-diptych','crosshead','upper-register','corner-caption'];
  const photoStrategies=['photo-left','photo-right','photo-top',...normal];
  let ids=allowPhoto?cycle(photoStrategies,seed):
    cycle(normal,(seed+normal.length-1)%normal.length);
  if(!prev?.meta?.strategyId&&g.locked)ids=['center-label',...ids.filter(i=>i!=='center-label')];
  if(mode==='reference'&&!ref)ids=['masthead',...ids.filter(id=>id!=='masthead')];
  if(prev?.meta?.strategyId)ids=ids.filter(id=>id!==prev.meta.strategyId).concat(ids.includes(prev.meta.strategyId)?[prev.meta.strategyId]:[]);
  const spaces=emptyRects(g.area,obstacles).slice(0,7);
  const candidates=[];
  const tryOne=(id,area,onPanel=false)=>{
    if(allowPhoto&&opts.excludedPhotoStrategies?.has(id))return;
    const fonts=families(opts.fontPair,planStyle(id));
    const blocks=buildStrategy(id,fields,area,{fonts,base,ink,spacing,ratio:area.w/area.h,style:planStyle(id)});
    if(!blocks) {attempts.push({id,reason:'文字按最小可读字号仍放不进这一组版面'});return;}
    const placed=placeBlocks(blocks,g,obstacles);
    if(placed.error) {attempts.push({id,reason:placed.error});return;}
    const check=relationCheck(all,[...fixed,...placed.elements]);
    if(check){attempts.push({id,reason:check});return;}
    const painted=fontInk(placed.elements,reader,ink,onPanel);
    if(painted.failed&&!onPanel){attempts.push({id,reason:'照片取样显示文字与背景对比不足'});return;}
    const result=layers.slice();
    if(onPanel&&painted.elements.length){
      const b=bounds(painted.elements.filter(solid).map(footprint)),pad=base*.012;
      const x=clamp(b.x-pad,area.x,area.x+area.w),y=clamp(b.y-pad,area.y,area.y+area.h);
      const plate=rect(x,y,Math.min(area.x+area.w,b.x+b.w+pad)-x,Math.min(area.y+area.h,b.y+b.h+pad)-y);
      if(plate.w<=0||plate.h<=0||!contains(plate,b)||obstacles.some(o=>overlaps(o,plate))){
        attempts.push({id,reason:'没有一块完整的留白能放下阅读底色与文字'});return;
      }
      result.push({id:'reading-panel',type:'shape',role:'reading-panel',shape:'rect',...plate,fill:paper,stroke:'none',strokeWidth:0,opacity:1});
    }
    result.push(...painted.elements);
    const novelty=shapeDistance(result,prev,W,H,allowPhoto);
    if((allowPhoto || id===prev?.meta?.strategyId) && novelty < (allowPhoto ? .035 : .012)) {
      attempts.push({id,reason:'当前约束下与上稿的版面相同'});return;
    }
    attempts.push({id,accepted:true});
    candidates.push({id,elements:result,onPanel,score:painted.legibility-placed.travel*.21+
      (prev?Math.min(.20,novelty*.30):0)-(id===prev?.meta?.strategyId?.replace(/-panel$/,'')? .16:0)});
  };
  if(all.length>18||all.some(f=>f.text.length>450))ids=['text-flow',...ids];
  for(const id of ids) {
    tryOne(id,g.area);
    if(candidates.length&&!allowPhoto)break;
  }
  if(!candidates.length||(allowPhoto&&reader&&obstacles.length)){
    for(const space of spaces){
      for(const id of ['open-field','text-flow']){
        tryOne(id,space);
        if(candidates.length&&!allowPhoto)break;
      }
      if(candidates.length&&!allowPhoto)break;
    }
  }
  if(!candidates.length&&allowPhoto&&reader) {
    for(const space of spaces){
      for(const id of [...ids,'open-field','text-flow'])tryOne(id,space,true);
      if(candidates.length)break;
    }
  }
  if(!candidates.length)return reject(attempts.at(-1)?.reason||'避让区与锁定对象占满了可用版心');
  candidates.sort((a,b)=>b.score-a.score||(allowPhoto?a.id.localeCompare(b.id):0));
  // Keep the highest-scoring placement for each readable photo composition.
  let chosen=candidates[0];
  if(allowPhoto){
    const byStrategy=new Map();
    for(const candidate of candidates){
      if(!byStrategy.has(candidate.id))byStrategy.set(candidate.id,candidate);
    }
    const pool=Array.from(byStrategy.values());
    chosen=pool[seed%pool.length];
  }
  const id=chosen.id+(chosen.onPanel?'-panel':'');
  return report(chosen.elements,id,nameOf(chosen.id)+(chosen.onPanel?' · 阅读底色':''));
}
