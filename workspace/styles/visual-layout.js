// ArtNow · 视觉排版. Work on a fresh candidate, never on the saved manuscript.
// Geometry is in document pixels. Plate decisions use normalized coordinates.
import { rules } from './poster-rules.js';
import { legibility, luminance } from './ranking.js';
import { compositionFrames } from './directions.js';

const hexColor = channels => '#'+channels.map(c=>Math.round(c).toString(16).padStart(2,'0')).join('');
const rgb = hex => [1,3,5].map(i => parseInt(hex.slice(i,i+2),16));
const paperLight = hex => luminance(...rgb(hex));
const hits = (a,b,pad=0) => a.x < b.x+b.w+pad && b.x < a.x+a.w+pad &&
  a.y < b.y+b.h+pad && b.y < a.y+a.h+pad;
const groupRole = g => g.roles?.[0] || g.items[0]?.role;
const live = g => !g.manual && !g.hidden && !g.locked && !g.rot && !g.dx && !g.dy &&
  g.items.length && g.items.every(i => i.kind==='text' && i.box && !i.hidden && !i.rotation);
const unitBox = (b,w,h) => ({x:b.x/w,y:b.y/h,w:b.w/w,h:b.h/h});

// 04 / 06. Keep the actual title and subtitle as separate editable objects.
// Only close a gap within a text column, never across a picture or a split layout.
export function fitHeadings(groups,W,H,composition,align='left',focus='title') {
  const get = key => groups.find(g=>live(g) && g.items.every(i=>i.role===key));
  const title=get('title'), sub=get('zh');
  if (!title || !sub) return;
  const a=title.bounds, b=sub.bounds, gap=b.y-a.y-a.h;
  const unit=Math.min(W,H), frame=compositionFrames[composition];
  const product=composition==='catalog'||composition==='detail';
  const anchor=align==='right' ? 1 : align==='center' ? .5 : 0;
  const axis=a.x+(a.w-b.w)*anchor;
  const together=gap>=0 && gap<.24*H && Math.abs(b.x-axis)<.12*W;
  if (!together || b.h>.16*H) return;
  const target={...b};
  // The catalogue uses a side rail. A close-up can instead share a centred
  // axis underneath the picture. Keep intentional large offsets in other styles.
  const stagger=Math.abs(b.x-axis);
  if (stagger>.009*W && (product || (gap>.08*H && stagger<.04*W))) target.x=axis;
  if (gap>Math.max(.055*H,1.2*b.h)) {
    const spacing=rules.taste.gapByFocus;
    // Scale both the sheet limit and the optical gap for small subtitles.
    target.y=a.y+a.h+spacing[focus]*Math.min(unit,.55*b.h/spacing.title);
  }
  if (target.x===b.x && target.y===b.y) return;
  if (target.x<.025*unit || target.x+b.w>W-.025*unit || groups.some(g=>g!==sub && !g.hidden &&
      hits(target,g.bounds,.009*unit))) return;
  if (frame && hits(unitBox(target,W,H),{x:frame[0],y:frame[1],w:frame[2],h:frame[3]})) return;
  const dx=target.x-b.x, dy=target.y-b.y;
  for (const i of sub.items) {
    i.x+=dx; i.y+=dy;
    i.box={...i.box,x:i.box.x+dx,y:i.box.y+dy};
  }
  sub.bounds=target;
  return product && dx ? '产品文字整合' : '文字整合';
}

function treatment(page,sample,options) {
  const {width:w,height:h,design,paper}=page;
  const groups=design.groups;
  if (!options.art || !groups.every(live) || page.zones?.length) return;
  const lead=groups.find(g=>groupRole(g)==='title') || groups.find(g=>groupRole(g)==='zh');
  if (!lead) return;
  const b=unitBox(lead.bounds,w,h);
  const boxes=groups.map(g=>unitBox(g.bounds,w,h));
  if (options.art==='type') {
    // 01. A short rule only bridges an actual gap on plain paper.
    const next=boxes.filter(box=>box.y>b.y+b.h).sort((a,b)=>a.y-b.y)[0];
    if (!next || next.y-b.y-b.h<rules.layout.markGap || Math.abs(next.x-b.x)<.16) return;
    const face=design.signature?.typeStyle || design.signature?.styleId;
    const motif=rules.taste.round.includes(face) ? '圆点' :
      rules.taste.square.includes(face) ? '方块' :
      !face && options.focus==='event' ? '圆点' :
      !face && options.focus==='product' ? '方块' : '短线';
    const rect={x:b.x,y:(b.y+b.h+next.y)/2,w:Math.min(.09,b.w),h:(motif==='短线'?.003:.014)*w/h};
    if (rect.w<.05 || rect.y+rect.h>=next.y) return;
    const gap=next.y-b.y-b.h;
    const far=gap>rules.layout.longGap && Math.abs(next.x-b.x)>.38;
    const marks=far ? [0,.5,1].map(t=>({
      x:b.x+(next.x-b.x)*t,y:b.y+b.h+gap*(.22+.56*t),
      w:rect.w*(1-t*.48),h:rect.h,
    })) : [rect];
    for (const mark of marks) {
      if (mark.x+mark.w>1 || boxes.some(box=>hits(mark,box,.025))) return;
      for (let i=0;i<7;i++)
        if (Math.abs(sample(mark.x+mark.w*i/6,mark.y)-paperLight(paper))>.035) return;
    }
    return {method:motif==='短线'?'线条点缀':motif+'点缀',rect:marks[0],marks,fill:page.color.hex,motif};
  }
  // 02 / 03. On a textured edge, try ink first. Keep full-bleed art full size.
  const best=Math.max(...['#111111','#FFFFFF'].map(c=>legibility(b,c,1,sample)[0]));
  const quiet=legibility(b,page.color.hex,1,sample)[1];
  if (best>.79 || quiet>rules.taste.busyBelow) return;
  const top=b.y+b.h<.32, bottom=b.y>.68;
  if (!top && !bottom) return;
  const inset=(top ? b.y+b.h : 1-b.y)+.024;
  if (options.art==='photo' && inset<=rules.layout.maxInset) {
    // If the opposite edge carries a caption, keep it entirely on paper.
    const opposite=boxes.filter(box=>top ? box.y>.88 : box.y+box.h<.12);
    const reserve=Math.max(0,...opposite.map(box=>(top ? 1-box.y : box.y+box.h)+rules.layout.captionClearance));
    const footer=reserve+inset<=.39 ? reserve : 0;
    const scale=1-inset-footer;
    const x=footer ? (1-scale)/2 : b.x<.11 ? b.x : b.x+b.w>.89 ? 1-scale-(1-b.x-b.w) : (1-scale)/2;
    const left=Math.max(0,Math.min(1-scale,x));
    return {method:'缩小图片',rect:{x:left,y:top?inset:footer,w:scale,h:scale},fill:paper};
  }
  const rect={x:Math.max(0,b.x-.02),y:Math.max(0,b.y-.014),w:0,h:0};
  rect.w=Math.min(1,b.x+b.w+.02)-rect.x;
  rect.h=Math.min(1,b.y+b.h+.014)-rect.y;
  // A very small gap between a backing and the trim looks accidental.
  if (rect.x<.035) { rect.w+=rect.x; rect.x=0; }
  else if (rect.x+rect.w>.965) rect.w=1-rect.x;
  if (rect.w*rect.h>rules.layout.maxBackingArea || boxes.some((box,i)=>groups[i]!==lead && hits(rect,box))) return;
  return {method:'局部遮挡',rect,fill:paper};
}

// Paint on a separate plate so other proofs still see the original crop.
export function paintTreatment(ctx,source,plan,w,h) {
  const {x,y,w:width,h:height}=plan.rect;
  ctx.save();
  ctx.fillStyle=plan.fill;
  if (plan.method==='缩小图片') {
    ctx.fillRect(0,0,w,h);
    ctx.drawImage(source,x*w,y*h,width*w,height*h);
  } else if (plan.marks) {
    for (const mark of plan.marks) {
      const side=mark.h*h, left=mark.x*w, top=mark.y*h;
      if (plan.motif==='圆点') {
        ctx.beginPath();
        ctx.arc(left+side/2,top+side/2,side/2,0,Math.PI*2);
        ctx.fill();
      } else ctx.fillRect(left,top,plan.motif==='方块'?side:mark.w*w,side);
    }
  } else ctx.fillRect(x*w,y*h,width*w,height*h);
  ctx.restore();
}

export function finishLayout(page,sample,options={}) {
  const {width:w,height:h,design,color}=page;
  const methods=new Set(design.stats.layoutMethods || []);
  const plan=treatment(page,sample,options);
  if (plan) {
    methods.add(plan.method);
    const {x,y,w:rw,h:rh}=plan.rect, fill=paperLight(plan.fill), original=sample;
    // Decorations never intersect any type. Keep the unmarked ink sample.
    if (!plan.motif) sample=(u,v)=>{
      const inside=u>=x && u<x+rw && v>=y && v<y+rh;
      if (plan.method==='缩小图片') return inside ? original((u-x)/rw,(v-y)/rh) : fill;
      return inside ? fill : original(u,v);
    };
  }
  // 07 / 05. Never propagate an automatic ink choice as a user override.
  const title=design.groups.find(g=>groupRole(g)==='title' && live(g));
  for (const g of design.groups) {
    if (!live(g) || g.color || options.fixedInk?.(g) ||
        g.items.some(i=>i.spans?.length || i.inkOverride || i.outline)) continue;
    const ink=g.items[0].color || color.hex;
    if (!/^#[0-9a-f]{6}$/i.test(ink) || g.items.some(i=>(i.color||color.hex)!==ink)) continue;
    const b=unitBox(g.bounds,w,h);
    const clarity=c=>legibility(b,c,color.alpha??1,sample)[0];
    const before=clarity(ink);
    let next=ink;
    const secondary=title && groupRole(g)==='zh' && !g.items.some(i=>/[¥￥$€£]|\d{1,2}[:：]\d{2}|\d+元/.test(i.value));
    if (before<rules.review.inkRetry) {
      const choices=['#171816','#FFFEF5'];
      // Retain the original hue if it can reach the same reading contrast.
      const channels=rgb(ink);
      if (Math.max(...channels)-Math.min(...channels)>45) {
        const end=clarity(choices[0])>clarity(choices[1]) ? 0 : 255;
        choices.unshift(hexColor(channels.map(c=>.38*c+.62*end)));
      }
      const best=choices.sort((a,b)=>clarity(b)-clarity(a))[0];
      if (clarity(best)>before+rules.review.minContrastGain) { next=best; methods.add('色彩'); }
    } else if (secondary && before>.94 &&
        g.items[0].fontSize>=.8*title.items[0].fontSize && g.items[0].fontSize>.045*w) {
      const paper=rgb(page.paper);
      const factor=g.items[0].fontSize>title.items[0].fontSize ? .44 : .28;
      for (const amount of [factor,factor/2]) {
        const soft=hexColor(rgb(ink).map((c,i)=>(1-amount)*c+amount*paper[i]));
        if (soft!==ink && clarity(soft)>=rules.review.minSecondaryClarity && Math.abs(paperLight(soft)-paperLight(page.paper))<Math.abs(paperLight(ink)-paperLight(page.paper))) {
          next=soft; methods.add('文字虚实'); break;
        }
      }
    }
    // Mute a competing, saturated secondary ink, not a product or a brand color.
    if (next===ink && secondary && before>.9 && g.items[0].fontSize>.045*w) {
      const channels=rgb(ink);
      if (Math.max(...channels)-Math.min(...channels)>145) {
        const gray=channels[0]*.21+channels[1]*.72+channels[2]*.07;
        const muted=hexColor(channels.map(c=>.45*c+.55*gray));
        if (clarity(muted)>=before-.03) { next=muted; methods.add('色彩'); }
      }
    }
    if (next!==ink) for(const i of g.items) { i.color=next; i.autoInk=true; }
  }
  design.stats.layoutMethods=[...methods];
  return {plan,sample};
}

// The desktop editor's plain text drafts have no raster plate. Return the rule
// as a native object, so it can be moved, hidden or removed like any other layer.
export function tunePlainDraft(groups,width,height,paper,focus='title') {
  if (!groups.length || !groups.every(live) || !/^#[a-f0-9]{6}$/i.test(paper)) return [];
  const title=groups.find(g=>groupRole(g)==='title');
  if (!title) return [];
  const method=fitHeadings(groups,width,height,'native',title.items[0].columnAlign,focus);
  const design={groups,stats:{layoutMethods:method?[method]:[]}};
  const color={hex:title.items[0].color || (paperLight(paper)>.2?'#181818':'#FFFFFF')};
  const {plan}=finishLayout({width,height,paper,color,design},()=>paperLight(paper),{art:'type',focus});
  for (const b of plan?.marks || []) {
    const box={x:b.x*width,y:b.y*height,w:plan.motif==='短线'?b.w*width:b.h*height,h:b.h*height};
    const {x,w,h}=box, y=box.y+h/2;
    groups.push({id:groups.length,name:plan.method,dx:0,dy:0,manual:false,locked:false,bounds:box,
      items:[plan.motif==='短线' ? {kind:'rule',role:'decoration',x,y,x2:x+w,y2:y,length:w,strokeWidth:h,box,color:plan.fill} :
        {kind:'enclosure',role:'decoration',shape:plan.motif==='圆点'?'ellipse':'box',fill:true,strokeWidth:0,x,y:box.y,box,color:plan.fill}]});
  }
  return design.stats.layoutMethods;
}
