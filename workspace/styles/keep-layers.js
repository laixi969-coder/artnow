import { shiftAdditions } from './people.js';
// User-added objects are canvas layers. A fresh draw should place the template
// around them rather than typeset them again as optional manuscript lines.
function custom(group) {
  if (!group.manual || group.referenceMark || group.ground || group.underlay) return false;
  const item = group.items[0];
  if (item?.kind!=='placeholder' || !item.auto) return true;
  return item.src || item.video || group.dx || group.dy || group.rot || item.rotation ||
    !item.origin || ['x','y','w','h'].some(k=>Math.abs(item.box[k]-item.origin[k])>.5);
}

function region(group) {
  const b=group.bounds;
  return {x:b.x+(group.dx||0),y:b.y+(group.dy||0),w:b.w,h:b.h};
}

// Prefer a candidate that leaves the most room at the actual layer locations.
function overlap(design, protectedAreas) {
  let score=0;
  for (const group of design.groups) {
    if (!group.bounds || group.hidden || group.locked) continue;
    const a=region(group);
    for (const b of protectedAreas) {
      const w=Math.min(a.x+a.w,b.x+b.w)-Math.max(a.x,b.x);
      const h=Math.min(a.y+a.h,b.y+b.h)-Math.max(a.y,b.y);
      if (w>0 && h>0) score+=w*h/Math.max(1,Math.min(a.w*a.h,b.w*b.h));
    }
  }
  return score;
}

export function prepareLayerSwap(state, request) {
  const customGroups=state.groups.filter(custom);
  if (!customGroups.length) return null;
  const extras=state.copy.extras || [];
  const manualLines=new Set(), main=new Set();
  for (const group of customGroups) for (const item of group.items) {
    if (item.kind!=='text' && item.kind!=='pathtext') continue;
    const index=extras.findIndex(line=>line.id && line.id===item.line);
    if (index>=0) manualLines.add(index);
    else if (Number.isInteger(item.extra)) manualLines.add(item.extra);
    else if (item.line?.startsWith('f:')) main.add(item.line);
  }
  // Keep original indexes for the rest of the manuscript. Never mutate the
  // active copy or the preceding draft if the request fails.
  if (request.copy?.extras) request.copy.extras=request.copy.extras.map((line,i)=>
    manualLines.has(i)?{...line,off:true}:line);
  const areas=customGroups.filter(g=>!g.hidden && g.bounds).map(region);
  const manualSet=new Set(customGroups);
  const base=state.groups.filter(g=>!manualSet.has(g));
  // Locked text layers are already sent separately by the native editor.
  const pinned=customGroups.filter(g=>!g.locked || g.pathText || g.items.every(i=>i.role==='decoration'));
  const positions=pinned.map(g=>{
    const index=state.groups.indexOf(g);
    const below=base.filter(b=>state.groups.indexOf(b)<index).length;
    return {group:g,level:base.length?below/base.length:1};
  });
  return {
    base:state.groups.filter(g=>!pinned.includes(g)),
    resolve(response) {
      if (response.copy) response.copy.extras=structuredClone(extras);
      let best=Infinity, choice;
      for (const {design} of response.drafts) {
        const cost=overlap(design,areas);
        if (cost<best) { best=cost; choice=design; }
      }
      if (choice) {
        const moved=shiftAdditions(positions.map(p=>p.group),choice,request.zones,state.width,state.height);
        positions.forEach((p,i)=>{p.group=moved[i];});
      }
      return choice;
    },
    restore(groups,refit) {
      const result=[];
      for (const group of groups) {
        // A user may have grouped a new object with an existing heading.
        // Remove just that heading from the generated layout in this case.
        if (main.size && !group.locked) {
          const keep=group.items.filter(i=>!main.has(i.line));
          if (!keep.length) continue;
          if (keep.length!==group.items.length) {
            group.items=keep;
            refit(group);
          }
        }
        result.push(group);
      }
      const count=result.length;
      positions.forEach(({group,level},i)=>{
        const index=Math.max(result[0]?.underlay || result[0]?.ground ? 1:0,Math.round(count*level)+i);
        result.splice(index,0,structuredClone(group));
      });
      result.forEach((group,i)=>{group.id=i;});
      return result;
    },
  };
}
