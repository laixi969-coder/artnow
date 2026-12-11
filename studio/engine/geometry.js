const EPS = .02;
export const clamp = (v, min, max) => Math.max(min, Math.min(max,v));
const finite = v => Number.isFinite(v);
export function rect(x,y,w,h) { return {x,y,w,h}; }
export function contains(a,b) { return b.x >= a.x-EPS && b.y >= a.y-EPS && b.x+b.w <= a.x+a.w+EPS && b.y+b.h <= a.y+a.h+EPS; }
export function overlaps(a,b,gap=0) {
  return Math.min(a.x+a.w,b.x+b.w) - Math.max(a.x,b.x) > EPS-gap &&
    Math.min(a.y+a.h,b.y+b.h) - Math.max(a.y,b.y) > EPS-gap;
}
export function bounds(items) {
  const x=Math.min(...items.map(e=>e.x)), y=Math.min(...items.map(e=>e.y));
  return rect(x,y,Math.max(...items.map(e=>e.x+e.w))-x,Math.max(...items.map(e=>e.y+e.h))-y);
}
export function footprint(e) {
  const angle=(Number(e.rotation)||0)*Math.PI/180, c=Math.abs(Math.cos(angle)), s=Math.abs(Math.sin(angle));
  const w=e.w*c+e.h*s, h=e.w*s+e.h*c;
  return rect(e.x+(e.w-w)/2,e.y+(e.h-h)/2,w,h);
}
export function solid(e) { return !e.hidden && e.role!=='background' && e.role!=='paper' && e.role!=='reading-panel'; }

export function gridFor(W,H,settings={}) {
  const locked=!!settings.locked, unit=Math.min(W,H);
  const columns=locked ? (settings.columns ?? 8) : W/H>1.35?8:6;
  const margin=locked ? (settings.margin ?? 64) : Math.round(unit*.049);
  const gutter=locked ? (settings.gutter ?? 12) : Math.max(1,Math.round(unit*.014));
  const cw=(W-2*margin-(columns-1)*gutter)/columns;
  const issue=!Number.isInteger(columns)||columns<1||columns>16?'栏数必须是 1–16 之间的整数':
    !Number.isInteger(margin)||margin<0||margin>4096?'四边距必须是 0–4096 之间的整数':
    !Number.isInteger(gutter)||gutter<0||gutter>512?'栏沟必须是 0–512 之间的整数':
    cw<=0||H-2*margin<=0?'扣除边距与栏沟后，画布没有可用的栏宽或行高':'';
  const area=rect(margin,margin,W-2*margin,H-2*margin);
  const xLines=[], yLines=[];
  if (!issue) {
    for(let col=0;col<columns;col++) { const x=margin+col*(cw+gutter); xLines.push(x,x+cw); }
    xLines.push(W/2);
    for(let row=0;row<=16;row++) yLines.push(margin+row*area.h/16);
  }
  return {locked,columns,margin,gutter,rows:16,columnWidth:cw,area,xLines,yLines,issue};
}

export function zoneRects(zones,W,H) {
  if (!Array.isArray(zones)) return [];
  return zones.flatMap(z=>{
    if(!z||![z.x,z.y,z.w,z.h].every(finite)) return [];
    const l=clamp(Math.min(z.x,z.x+z.w),0,W),r=clamp(Math.max(z.x,z.x+z.w),0,W);
    const t=clamp(Math.min(z.y,z.y+z.h),0,H),b=clamp(Math.max(z.y,z.y+z.h),0,H);
    return r>l&&b>t?[rect(l,t,r-l,b-t)]:[];
  });
}

export function emptyRects(area, obstacles) {
  let remaining=[area];
  for(const o of obstacles) {
    const next=[];
    for(const r of remaining) {
      if(!overlaps(r,o)) { next.push(r); continue; }
      const right=r.x+r.w, bottom=r.y+r.h;
      if(o.x>r.x) next.push(rect(r.x,r.y,o.x-r.x,r.h));
      if(o.x+o.w<right) next.push(rect(o.x+o.w,r.y,right-o.x-o.w,r.h));
      if(o.y>r.y) next.push(rect(r.x,r.y,r.w,o.y-r.y));
      if(o.y+o.h<bottom) next.push(rect(r.x,o.y+o.h,r.w,bottom-o.y-o.h));
    }
    const keep=[];
    for(const r of next.sort((a,b)=>b.w*b.h-a.w*a.h)) {
      if(r.w>area.w*.085&&r.h>area.h*.085&&!keep.some(a=>contains(a,r))) keep.push(r);
      if(keep.length>=48) break;
    }
    remaining=keep;
  }
  return remaining.sort((a,b)=>b.w*b.h-a.w*a.h);
}

function options(start,span,low,size,lines,locked,obstacles,horizontal,gap,anchor) {
  const values=[];
  if(!locked) {
    values.push(start,low,low+size-span);
    for(const r of obstacles) {
      const p=horizontal?r.x:r.y, extent=horizontal?r.w:r.h;
      values.push(p-span-gap,p+extent+gap);
    }
  }
  const factors=anchor==='right'||anchor==='bottom'?[1,0,.5]:anchor==='center'?[.5,0,1]:[0,1,.5];
  const weights=new Map();
  const add=(n,penalty)=>{
    if(n<low-EPS||n+span>low+size+EPS||locked&&Math.abs(n-start)>size*.27+EPS) return;
    const key=Math.round(n*100);
    const v={n,score:Math.abs(n-start)/Math.max(1,size)+penalty};
    if(!weights.has(key)||v.score<weights.get(key).score) weights.set(key,v);
  };
  values.forEach(n=>add(n,0));
  for(const line of lines) factors.forEach((factor,i)=>add(line-span*factor, i===0?0:.018));
  return [...weights.values()].sort((a,b)=>a.score-b.score).slice(0,16);
}

export function placeBlocks(blocks,grid,obstacles) {
  const occupied=obstacles.slice(), out=[], area=grid.area;
  const gap=Math.min(area.w,area.h)*.003;
  let travel=0;
  for(const block of blocks) {
    if(!block.items.length) continue;
    const boxes=block.items.map(footprint), box=bounds(boxes);
    if(box.w>area.w+EPS||box.h>area.h+EPS) return {error:'有一组内容的原尺寸超过了网格安全区'};
    // The rectangle covers all members of a semantic group, including the whitespace between its lines.
    const usable=candidate=>contains(area,candidate)&&!occupied.some(o=>overlaps(candidate,o,gap));
    let best;
    if(!grid.locked&&usable(box)) best={x:box.x,y:box.y,score:0};
    else {
      const xs=options(box.x,box.w,area.x,area.w,grid.xLines,grid.locked,occupied,true,gap,block.align);
      const ys=options(box.y,box.h,area.y,area.h,grid.yLines,grid.locked,occupied,false,gap,block.valign);
      for(const x of xs) for(const y of ys) {
        const score=x.score+y.score;
        if(best&&score>=best.score) continue;
        if(usable(rect(x.n,y.n,box.w,box.h))) best={x:x.n,y:y.n,score};
      }
    }
    if(!best) {
      if(block.optional) continue;
      return {error:'内容组在安全边界和避让区之间找不到互不遮挡的落点'};
    }
    const dx=best.x-box.x,dy=best.y-box.y;
    for(const e of block.items) out.push({...e,x:e.x+dx,y:e.y+dy});
    occupied.push(rect(best.x,best.y,box.w,box.h));
    travel+=best.score;
  }
  return {elements:out,travel};
}

export function validFixed(elements,grid,zones) {
  if(!grid.locked) return null;
  for(const el of elements.filter(solid)) {
    const box=footprint(el);
    if(!contains(grid.area,box)) return '锁定图层在安全版心之外，无法原位保留';
    if(zones.some(r=>overlaps(r,box))) return '锁定图层与避让区相交，无法同时满足两项约束';
    const on=(pos,size,lines)=>[0,.5,1].some(f=>lines.some(v=>Math.abs(v-pos-size*f)<.08));
    if(!on(box.x,box.w,grid.xLines)||!on(box.y,box.h,grid.yLines)) return '锁定图层原位不在所选网格线上';
  }
  return null;
}
