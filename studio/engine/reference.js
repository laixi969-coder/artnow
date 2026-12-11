import {bounds,footprint,overlaps,rect} from './geometry.js';
import {fitText,keyText} from './typography.js';

export const referenceNames={original:'参考原占位',mirror:'参考左右换位',bands:'参考上下换位',axis:'参考共边对齐',inset:'参考留白对位',
  reverse:'参考对角换位', clockwise:'参考顺向转位', counter:'参考逆向转位',
  leftRail:'参考左侧栏', rightRail:'参考右侧栏', topRail:'参考上题带', bottomRail:'参考下题带'};

export function referenceBlocks(ref,mode,W,H,area,fixed,ink) {
  const sw=Number(ref.width)||W, sh=Number(ref.height)||H, sx=W/sw,sy=H/sh;
  const rows=[], background=[], hidden=[], sourceOrder=new Map();
  if(!Array.isArray(ref.elements)) return {error:'参考稿缺少可编辑的图层'};
  for(const [i,raw] of ref.elements.entries()) {
    if(!raw||!['text','image','shape'].includes(raw.type)) continue;
    const id=String(raw.id??'reference-'+i);
    sourceOrder.set(id,i);
    if(fixed.some(e=>e.id===id||e.referenceId===id)) continue;
    if(![raw.x,raw.y,raw.w,raw.h].every(Number.isFinite)||raw.w<=0||raw.h<0)
      return {error:'参考稿中有无法测量的图层'};
    const e={...raw,id,referenceId:id,x:raw.x*sx,y:raw.y*sy,w:raw.w*sx,h:raw.h*sy};
    if(e.type==='text') {
      e.text=String(raw.text??'');e.sourceText=e.text;
      e.fontSize=Math.max(1,(Number(raw.fontSize)||raw.h*.69)*Math.min(sx,sy));
      e.fontFamily=raw.fontFamily||'Arial, "PingFang SC", sans-serif';e.fontWeight=raw.fontWeight||500;
      e.color=raw.color||ink;e.align=raw.align||'left';e.lineHeight=raw.lineHeight||1.16;
    }
    if(raw.hidden) {hidden.push(e);continue;}
    if(e.role==='background'||e.role==='paper'||(e.type==='image'&&e.x<=2&&e.y<=2&&e.w>=W-3&&e.h>=H-3)) {
      background.push({...e,role:'background'});continue;
    }
    if(e.locked){hidden.push(e);continue;}
    rows.push(e);
  }
  // Preserve intentional layers and same-group associations as one movable unit.
  const owner=rows.map((_,i)=>i);
  const root=id=>{let node=id;while(owner[node]!==node)node=owner[node];return node;};
  for(let i=0;i<rows.length;i++)for(let j=0;j<i;j++){
    const a=rows[i],b=rows[j];
    if((a.group!=null&&a.group!==''&&a.group===b.group)||overlaps(footprint(a),footprint(b))) owner[root(i)]=root(j);
  }
  const sets=new Map();
  rows.forEach((row,i)=>{const parent=root(i);if(!sets.has(parent))sets.set(parent,[]);sets.get(parent).push(row);});
  const groups=[...sets.values()], blocks=[];
  for(const items of groups){
    const box=bounds(items.map(footprint));
    let x=box.x,y=box.y;
    if(mode==='mirror')x=W-box.x-box.w;
    if(mode==='bands')y=H-box.y-box.h;
    if(mode==='axis')x=box.x+box.w/2<W/2?area.x:area.x+area.w-box.w;
    if(mode==='inset'){
      x=box.x+box.w/2<W/2?area.x+area.w*.095:area.x+area.w-box.w-area.w*.055;
      y=box.y+box.h/2<H/2?box.y+area.h*.07:box.y-area.h*.06;
    }
    // Reposition whole groups. Text orientation and intentional overlaps within a group stay intact.
    const u = Math.max(0, Math.min(1, (box.x + box.w/2) / W));
    const v = Math.max(0, Math.min(1, (box.y + box.h/2) / H));
    const targets = {
      reverse:[1-u,1-v], clockwise:[1-v,u], counter:[v,1-u],
      leftRail:[.04+.25*u,v], rightRail:[.71+.25*u,v],
      topRail:[u,.03+.30*v], bottomRail:[u,.67+.30*v],
    };
    if (targets[mode]) {
      const [across, down] = targets[mode];
      x = area.x + across * (area.w - box.w);
      y = area.y + down * (area.h - box.h);
    }
    blocks.push({items:items.map(e=>({...e,x:e.x+x-box.x,y:e.y+y-box.y})),align:items[0].align});
  }
  return {blocks,background,hidden,sourceOrder};
}

export function referenceRemainder(fields,ref,fixed) {
  const original=ref.elements.filter(e=>e?.type==='text').map(e=>keyText(e.text)).join('');
  const known=new Set(fixed.map(e=>e.field));
  return fields.filter(f=>!known.has(f.key)&&!original.includes(keyText(f.text)));
}

export function addReferenceFields(fields,area,fonts,base,ink) {
  const result=[];
  let y=area.y;
  for(const f of fields) {
    const size=base*.034;
    const fit=fitText(f.text,rect(area.x,y,area.w,area.y+area.h-y),{
      family:fonts.body,weight:500,min:base*.015,max:size,lines:10,lineHeight:1.18,align:'left'});
    if(!fit)return null;
    result.push({id:'field-'+f.key,field:f.key,role:f.role,type:'text',group:'added-reference-fields',color:ink,...fit});
    y+=fit.h+size*.45;
  }
  return {items:result};
}
