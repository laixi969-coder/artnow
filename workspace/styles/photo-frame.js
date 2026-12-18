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
  const kind=composition==='native' ? kinds[draw%kinds.length] : composition;
  const [name,area,anchor]=layouts[kind];
  const placement=projectPhoto(source,area,aspect,anchor);
  if (kind==='horizon') {
    // Use only the measured space above the subject. Keep the same scale
    // when sliding the picture behind a caption.
    const shift=Math.min(placement.window[1]-.298,placement.photo.rect[1]-.14);
    placement.photo.rect[1]-=shift;
    placement.window[1]-=shift;
  }
  return {kind,name,focus,source:'photo',variant:Math.floor(draw/kinds.length),...placement};
}

export function drawPhoto(ctx,image,card,frame) {
  const {width:W,height:H}=ctx.canvas;
  const pixels=([x,y,w,h],W,H)=>[x*W,y*H,w*W,h*H];
  ctx.fillStyle=card.paper;
  ctx.fillRect(0,0,W,H);
  const [x,y,w,h]=pixels(frame.photo.rect,W,H);
  ctx.drawImage(image,...pixels(frame.photo.crop,image.width,image.height),x,y,w,h);
  if (frame.kind==='horizon') {
    const fade=ctx.createLinearGradient(0,y,0,frame.window[1]*H);
    fade.addColorStop(0,card.paper);
    fade.addColorStop(1,card.paper+'00');
    ctx.fillStyle=fade;
    ctx.fillRect(x,y,w,frame.window[1]*H-y);
  }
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
