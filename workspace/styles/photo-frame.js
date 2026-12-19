// All rectangles here are [left, top, width, height] fractions. Crop belongs
// to the original photograph, rect and window to the page. Never estimate a
// second subject position from a rendered collage or an already cropped plate.
import { bounds } from './people.js';
import { compositionFrames } from './directions.js';

const full = [0,0,1,1];
const clamp = (x,lo,hi) => Math.max(lo,Math.min(hi,x));
export function subjectBox(zones, subjects) {
  const boxes = [...zones.map(bounds), ...subjects].filter(b =>
    [b.x,b.y,b.w,b.h].every(Number.isFinite) && b.w>0 && b.h>0);
  if (!boxes.length) return full;
  // Objectness often misses extremities such as shoe tips. Keep context
  // around the union, even when attention and segmentation disagree.
  const left=Math.max(0,Math.min(...boxes.map(b=>b.x))-.055);
  const top=Math.max(0,Math.min(...boxes.map(b=>b.y))-.045);
  const right=Math.min(1,Math.max(...boxes.map(b=>b.x+b.w))+.055);
  const bottom=Math.min(1,Math.max(...boxes.map(b=>b.y+b.h))+.045);
  return right>left && bottom>top ? [left,top,right-left,bottom-top] : full;
}

export function projectPhoto({ratio,box}, area, aspect, anchor=.5) {
  const [x,y,w,h]=area, [l,t,a,b]=box;
  // Maximize the picture inside the slot subject to retaining the entire
  // protected rectangle. An impossible cover becomes a partial bleed.
  const r=ratio/aspect;
  const scale=Math.min(Math.max(w/r,h),w/(r*a),h/b);
  const width=Math.min(w,r*scale), height=Math.min(h,scale);
  const cw=width/(r*scale), ch=height/scale;
  const u=clamp(l+(a-cw)/2,0,1-cw), v=clamp(t+(b-ch)/2,0,1-ch);
  const X=x+(w-width)/2, Y=y+(h-height)*anchor;
  return {
    photo:{crop:[u,v,cw,ch],rect:[X,Y,width,height]},
    window:[X+(l-u)*width/cw,Y+(t-v)*height/ch,a*width/cw,b*height/ch]
  };
}

export function mapPeople(zones, photo, W, H) {
  const [u,v,w,h]=photo.crop, [X,Y,a,b]=photo.rect;
  return zones.map(z=>({...z,points:z.points.map(({x,y})=>({
    x:(X+(x-u)*a/w)*W, y:(Y+(y-v)*b/h)*H
  }))}));
}

const layouts = {
  panorama:['天际宽银幕与票根',[0,.286,1,.503],1],
  velocity:['横向动作与斜切跑道',[0,.208,1,.514],.5],
  platter:['圆形图版与同心题签',[.106,.106,.788,.545],.5],
  field:['延展底色突出产品',[0,.238,1,.604],.5],
  grid:['建筑网格与展期坐标',[.056,.304,.944,.542],.5],
  spine:['人像与竖排刊名',[.257,.104,.743,.796],.5],
  folio:['自然图版与边注',[.064,.245,.872,.582],.5],
  jacket:['通栏刊头与侧题签',[0,.225,.742,.775],1],
  spread:['横幅下接双栏',[0,0,1,.548],1],
  horizon:['沿上方留白排标题',[0,.24,1,.62],1],
  mast:['标题领起全宽照片',[0,.318,1,.682],0],
  base:['大图下接刊名',[0,0,1,.657],1],
  strip:['宽画幅贯穿版心',[0,.32,1,.55],.5],
  inset:['留边图版与题签',[.055,.09,.89,.58],.5],
  column:['侧栏沿主体展开',[.46,0,.54,1],.5],
  band:['图像与日期分区',[0,.249,1,.59],.5],
  cover:['活动封面',compositionFrames.cover,.5],
  detail:['单品特写',compositionFrames.detail,.5],
  catalog:['器物图录',compositionFrames.catalog,.5],
};

export const isPhotoKind = kind => Object.hasOwn(layouts,kind);

export function photoFrame(source, aspect, composition, draw, focus) {
  const vertical=source.ratio/aspect<1.22;
  const kinds=vertical ? ['column','jacket','base','mast','inset','band'] :
    ['strip','base','mast','band','inset','spread'];
  if (!vertical && source.box[1]>.10) kinds[2]='horizon';
  // Start on the axis of the chosen style. Proofs can then explore the
  // opposite reading direction without changing the source photograph.
  const first=vertical ? 'column' : source.box[1]>.1 ? 'horizon' :
    source.lowTitle ? 'inset' : source.heavy ? 'band' : 'strip';
  const index=kinds.indexOf(first);
  [kinds[0],kinds[index]]=[kinds[index],kinds[0]];
  // Use two of the repeated alignment variants for a subject-led design.
  // Draw zero, explicit compositions and the six general layouts stay available.
  const intent=source.intent;
  const explore=composition==='native' && intent && (draw===6 || draw===10);
  const kind=explore ? intent.kind : composition==='native' ? kinds[draw%kinds.length] : composition;
  const [name,area,anchor]=layouts[kind];
  const placement=projectPhoto(source,area,aspect,anchor);
  if (kind==='horizon') {
    // Use only the measured space above the subject. Keep the same scale
    // when sliding the picture behind a caption.
    const shift=Math.min(placement.window[1]-.298,placement.photo.rect[1]-.14);
    placement.photo.rect[1]-=shift;
    placement.window[1]-=shift;
  }
  const variant=explore ? Number(draw===10) : Math.floor(draw/kinds.length);
  return {kind,name,focus,source:'photo',variant,...placement,...(intent && {intent})};
}

export function drawPhoto(ctx,image,card,frame,size=ctx.canvas) {
  const {width:W,height:H}=size;
  const pixels=([x,y,w,h],W,H)=>[x*W,y*H,w*W,h*H];
  ctx.fillStyle=card.paper;
  ctx.fillRect(0,0,W,H);
  const [x,y,w,h]=pixels(frame.photo.rect,W,H);
  const {kind,intent}=frame;
  const fill=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x*W,y*H,w*W,h*H);};
  const line=(color,x1,y1,x2,y2,weight=.002)=>{
    ctx.beginPath();ctx.moveTo(x1*W,y1*H);ctx.lineTo(x2*W,y2*H);
    ctx.lineWidth=W*weight;ctx.strokeStyle=color;ctx.stroke();
  };
  const fade=(color,start,end)=>{
    const gradient=ctx.createLinearGradient(0,start,0,end);
    gradient.addColorStop(0,color);gradient.addColorStop(1,color+'00');
    ctx.fillStyle=gradient;ctx.fillRect(x,start,w,end-start);
  };
  const [,top,,height]=frame.window;
  if (kind==='field'||kind==='panorama') {
    fill(intent.sky,0,0,1,1);
    fill(intent.floor || card.paper,0,(y+h)/H,1,1);
  }
  // Clip only the two quiet corners outside the projected action band.
  const cut=Math.max(0,Math.min(.112,top-y/H-.014,(y+h)/H-top-height-.014));
  ctx.save();
  if (kind==='velocity') {
    ctx.beginPath();ctx.moveTo(0,y+cut*H);ctx.lineTo(W,y);
    ctx.lineTo(W,y+h-cut*H);ctx.lineTo(0,y+h);ctx.closePath();ctx.clip();
  }
  if (kind==='platter') {
    ctx.beginPath();ctx.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,Math.PI*2);ctx.clip();
  }
  ctx.drawImage(image,...pixels(frame.photo.crop,image.width,image.height),x,y,w,h);
  ctx.restore();
  if (kind==='field'||kind==='panorama') {
    if (top*H-y>1) fade(intent.sky,y,top*H);
    if (kind==='field' && y+h-(top+height)*H>1) fade(intent.floor,y+h,(top+height)*H);
    if (kind==='panorama') {
      const seam=.815;
      fill(card.paper,0,seam,1,1-seam);
      for(let i=0;i<34;i++)fill(intent.sky,(i+.25)/34,seam+.01,.015,.008);
      for(let i=0;i<12;i++)fill(intent.sky,.625,.841+i*.013,.002,.006);
      line(card.paper,.445,.105,.555,.105,.003);
    } else {
      fill(card.paper,.05,.851,.9,.004);
      if (top+height<.772)
        for(let i=0;i<6;i++)line(card.paper,.816+i*.022,.81,.835+i*.022,.782,.009);
    }
  }
  if (kind==='velocity') {
    const edge=y/H;
    for(let j=0;j<3;j++) {
      const offset=.012+j*.014;
      line(card.accent,0,edge+cut-offset,1,edge-offset,j===0 ? .01 : .003);
    }
    line(card.accent,0,(y+h)/H+.009,1,(y+h)/H-cut+.009,.007);
  }
  if (kind==='platter') {
    for(const offset of [.012,.022]) {
      ctx.beginPath();ctx.ellipse(x+w/2,y+h/2,w/2+offset*W,h/2+offset*W,0,0,Math.PI*2);
      ctx.lineWidth=W*(offset<.02 ? .003 : .001);ctx.strokeStyle=card.accent;ctx.stroke();
    }
    line(card.accent,.061,.883,.938,.883);
  }
  if (kind==='grid') {
    line(card.ink,.056,.282,.95,.282,.005);
    line(card.accent,.659,0,.659,.302);
    for(let i=0;i<25;i++)fill(card.ink,.057+i*.037,.862,.002,i%4 ? .006 : .016);
    fill(card.accent,.056,.258,.025,.019);
  }
  if (kind==='spine') {
    line(card.accent,.041,.089,.956,.089);
    line(card.accent,.041,.903,.956,.903);
  }
  if (kind==='folio') {
    line(card.ink,.064,.209,.936,.209,.003);
    line(card.ink,.064,.916,.936,.916,.001);
    for(const a of [x,x+w]) for(const b of [y,y+h]) {
      const dx=a===x?-1:1,dy=b===y?-1:1;
      line(card.accent,a/W,b/H,a/W+dx*.02,b/H);
      line(card.accent,a/W,b/H,a/W,b/H+dy*.015);
    }
  }

  if (kind==='horizon') fade(card.paper,y,top*H);
  ctx.fillStyle=card.accent;
  if (frame.kind==='jacket') ctx.fillRect(.77*W,.5*H,.18*W,.005*H);
  if (frame.kind==='spread') {
    ctx.fillRect(.64*W,.603*H,.31*W,.006*H);
    if (y>.09*H) ctx.fillRect(.64*W,.05*H,.31*W,.002*H);
  }
  if (frame.kind==='column') ctx.fillRect(x-.015*W,y,.004*W,h);
  if (frame.kind==='band') ctx.fillRect(x,y+h,w,.009*H);
  if (frame.kind==='inset') ctx.fillRect(.055*W,.883*H,.89*W,.002*H);
}
