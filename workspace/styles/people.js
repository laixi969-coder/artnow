// Shared by the style preview and the Node compositor. Use document coordinates
// on the final cropped plate, not the dimensions of the original upload.
const isPerson = z => z?.auto && /^person-(face|body)-/.test(z.id) && z.points?.length>=3;
const noSpace = '人物周围没有足够留白，请精简文案或换个构图。';
const hit = (a,b,gap) => a.x < b.x+b.w+gap && b.x < a.x+a.w+gap &&
  a.y < b.y+b.h+gap && b.y < a.y+a.h+gap;

export function bounds(zone) {
  const xs=zone.points.map(p=>p.x), ys=zone.points.map(p=>p.y);
  const x=Math.min(...xs), y=Math.min(...ys);
  return {x,y,w:Math.max(...xs)-x,h:Math.max(...ys)-y};
}

function place(group, obstacles, W, H, gap, resize=true) {
  const b=group.bounds;
  if (!obstacles.some(o=>hit(b,o,gap))) return b;
  let best, cost=Infinity;
  for (const scale of resize ? [1,.93,.85,.76,.66,.56,.46] : [1]) {
    if (scale < 1 && group.items.some(i=>i.fontSize*scale<Math.min(W,H)*.011)) continue;
    const w=b.w*scale, h=b.h*scale;
    const xs=[b.x,gap,W-gap-w], ys=[b.y,gap,H-gap-h];
    for (const o of obstacles) {
      xs.push(o.x-w-gap,o.x+o.w+gap);
      ys.push(o.y-h-gap,o.y+o.h+gap);
    }
    for (const x of xs) for (const y of ys) {
      if (x<gap || y<gap || x+w>W-gap+.001 || y+h>H-gap+.001) continue;
      const score=Math.hypot((x-b.x)/W,(y-b.y)/H)+(1-scale)*1.15;
      if (score>=cost) continue;
      const box={x,y,w,h};
      if (!obstacles.some(o=>hit(box,o,gap-.001))) {
        best=box;
        cost=score;
      }
    }
  }
  return best;
}

export function move(group, box) {
  const b=group.bounds;
  if (box===b) return;
  const s=box.w/b.w, X=x=>box.x+(x-b.x)*s, Y=y=>box.y+(y-b.y)*s;
  for (const i of group.items) {
    i.x=X(i.x); i.y=Y(i.y);
    i.box={x:X(i.box.x),y:Y(i.box.y),w:i.box.w*s,h:i.box.h*s};
    for (const k of ['fontSize','strokeWidth','advance','tracking'])
      if (Number.isFinite(i[k])) i[k]*=s;
  }
  group.bounds=box;
}

export function protectStyle(design, zones, W, H, fixed=[]) {
  const people=zones.filter(isPerson);
  const drawn=zones.filter(z=>!z.auto && z.points?.length>=3).map(bounds);
  if (!people.length && !drawn.length && !fixed.length) return;
  const movable=design.groups.filter(g=>!g.locked&&!g.hidden);
  const gap=Math.min(W,H)*.012;
  const areas=[...people.map(bounds),...drawn];
  // First leave unaffected text in its original slot. If that leaves no
  // room for a headline, try the larger blocks first and reflow the rest.
  for (const keep of [true,false]) {
    const blocked=[...areas,...fixed];
    const order=movable.slice().sort((a,b)=>b.bounds.w*b.bounds.h-a.bounds.w*a.bounds.h);
    const positions=new Map();
    if (keep) for (const g of order) {
      if (!blocked.some(o=>hit(g.bounds,o,gap))) {
        positions.set(g,g.bounds);
        blocked.push(g.bounds);
      }
    }
    for (const g of order) {
      if (positions.has(g)) continue;
      const box=place(g,blocked,W,H,gap);
      if (!box) break;
      positions.set(g,box);
      blocked.push(box);
    }
    if (positions.size!==movable.length) continue;
    for (const [g,box] of positions) move(g,box);
    design.signature.positions=design.groups.flatMap(g=>[g.bounds.x,g.bounds.y]);
    if (people.length) design.stats.peopleFit='body';
    return;
  }
  throw new RangeError(people.length?noSpace:'避让区或固定图层周围空间不足，请精简文案或换个构图。');
}

export function extent(group) {
  const b=group.bounds, angle=(group.rot||0)*Math.PI/180;
  const c=Math.abs(Math.cos(angle)), s=Math.abs(Math.sin(angle));
  const w=b.w*c+b.h*s, h=b.h*c+b.w*s;
  return {x:b.x+(group.dx||0)+(b.w-w)/2,y:b.y+(group.dy||0)+(b.h-h)/2,w,h};
}
const visibleText = g=>!g.hidden && g.bounds && g.items.some(i=>!i.hidden && ['text','pathtext'].includes(i.kind));

// Manual additions are restored outside the layout engine. Translate a whole
// group only when it would cover someone. Do not resize, unlock or split it.
export function shiftAdditions(groups, design, zones, W,H) {
  const people=(zones||[]).filter(isPerson).map(bounds);
  if (!people.length) return groups;
  const collision=g=>visibleText(g) && people.some(a=>hit(extent(g),a,0));
  const fixed=[...people,...design.groups.filter(visibleText).map(extent),
    ...groups.filter(g=>visibleText(g)&&!collision(g)).map(extent)];
  return groups.map(group=>{
    if (!collision(group)) return group;
    const b=extent(group);
    const box=!group.locked && place({bounds:b},fixed,W,H,Math.min(W,H)*.008,false);
    if (!box) throw new RangeError(noSpace);
    fixed.push(box);
    return {...group,dx:(group.dx||0)+box.x-b.x,dy:(group.dy||0)+box.y-b.y};
  });
}

// Check the final layout after locks and native fitting. No automatic fallback
// may remove a detected person or leave text over a torso to save a draft.
export function renderWithPeople(input, render) {
  const result=render(input);
  const zones=input.request?.zones;
  if (!Array.isArray(zones) || input.operation==='reflow') return result;
  const people=zones.filter(isPerson).map(bounds);
  if (!people.length) return result;
  result.drafts=result.drafts.filter(({design})=>{
    for (const group of design.groups.filter(visibleText)) {
      const boxes=group.rot ? [extent(group)] : group.items.filter(i=>!i.hidden && i.box &&
        ['text','pathtext'].includes(i.kind)).map(i=>({...i.box,x:i.box.x+(group.dx||0),y:i.box.y+(group.dy||0)}));
      if (boxes.some(box=>people.some(area=>hit(box,area,0)))) return false;
    }
    design.stats.peopleFit='body';
    return true;
  });
  if (!result.drafts.length) throw new RangeError(noSpace);
  return result;
}
