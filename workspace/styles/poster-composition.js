// Joint image/type layouts. The window and all slots are fractions of the same page.
// Only the chosen geometry crosses the editor boundary. Never store a canvas there.
import { rules } from './poster-rules.js';
import { photoWindow, contourField, pixelImage } from './direction-art.js';
import { samplePlates } from './directions.js';
import { drawPhoto, isPhotoKind } from './photo-frame.js';
import { move } from './people.js';

const names = {
  margin:'沿图形留白排标题', sky:'片名嵌入天际', orbit:'圆形图窗与标题错位',
  arch:'拱形图窗与日期呼应', halo:'沿产品中轴展开', screen:'像素图与信息栏对齐',
  split:'标题与主图分栏', head:'图窗承接标题', foot:'图下整合标题'
};

export function chooseFrame(plan, style, draw, copy, source, W, H) {
  if (!source || !plan || plan.role!=='title' || (!plan.isHan && plan.focus==='title') ||
      copy.extras?.length || draw>3 || W/H<.58 || W/H>.87) return;
  // A generated geometric plate has no photo source. Never substitute a demo shell.
  if (source==='sample' && !samplePlates.has(style) && !['atlas','digital','deco','industrial'].includes(style)) return;
  const art=source==='sample' && rules.taste.artwork[style];
  // A short, unclassified headline alone is not a reason to crop an editorial photo.
  if (plan.focus==='title' && !plan.lines && !art?.space) return;
  const route=rules.directions.find(r=>r.focus===plan.focus);
  const options=route.frames.filter(k=>k!=='orbit' || (source==='sample' && style==='atlas'));
  const choices=new Set([art?.space,art?.[plan.focus],...options].filter(Boolean));
  const kind=[...choices][draw];
  if (kind && Object.hasOwn(names,kind)) return {kind,source,focus:plan.focus,variant:0};
}

// The native editor already has a rendered plate. A text-only shuffle can
// change the axis within its safe column but cannot move the image underneath.
export function savedFrame(previous, draw) {
  const frame=previous?.artFrame;
  if (!frame || (frame.photo ? !isPhotoKind(frame.kind) : !Object.hasOwn(names,frame.kind)) || !Array.isArray(frame.window) ||
      frame.window.length!==4 || !frame.window.every(n=>Number.isFinite(n) && n>=0 && n<=1)) return;
  return {...frame,variant:((frame.variant||0)+draw-previous.styleDraw)%5};
}

// Reserve the type area here and tighten the image edge after measurement.
export function frameCard(card, frame) {
  const event=frame.focus==='event';
  const slot=(x,y,w,h,em,align='left',color='ink')=>({x,y,w,h,em,align,color,natural:true});
  const center=(y,h,em)=>slot(.075,y,.85,h,em,'center');
  let title, zh, brand=slot(.06,.043,.88,.04,.024),
    note=slot(.06,.914,.57,.066,.03), date=slot(.65,.907,.29,.066,event ? .067 : .022,'right');
  switch(frame.kind) {
    case 'panorama':
      brand=slot(.1,.048,.8,.043,.03,'center');
      title=slot(.037,.135,.926,.161,.201,'center');
      zh=center(.305,.051,.041);
      note=slot(.055,.874,.524,.066,.042,'left','light');
      date=slot(.668,.861,.29,.09,.096,'center','light');
      break;
    case 'velocity':
      brand=slot(.047,.038,.52,.044,.029);
      date=slot(.58,.031,.37,.1,.099,'right','accent');
      note=slot(.048,.114,.68,.047,.034);
      title=slot(.033,.759,.936,.152,.226);
      zh=slot(.045,.92,.91,.06,.048);
      break;
    case 'platter':
      brand=center(.038,.037,.026);
      title=center(.7,.116,.155);
      zh=center(.84,.047,.042);
      note=slot(.062,.917,.6,.055,.032);
      date=slot(.667,.9,.271,.07,.074,'right','accent');
      break;
    case 'field':
      title=slot(.044,.031,.912,.149,.218,'left','light');
      zh=slot(.054,.21,.82,.04,.036,'left','light');
      brand=slot(.05,.873,.45,.045,.031,'left','light');
      note=slot(.05,.93,.55,.045,.032,'left','light');
      date=slot(.58,.874,.38,.09,.111,'right','light');
      break;
    case 'grid':
      title=slot(.05,.045,.595,.178,.148);
      zh=slot(.056,.237,.57,.047,.034);
      date=slot(.684,.048,.262,.093,.091,'right','accent');
      brand=slot(.687,.184,.258,.078,.028);
      note=slot(.065,.896,.85,.058,.045);
      break;
    case 'spine':
      title={...slot(.033,.124,.195,.614,.18,'center'),stack:true};
      zh=slot(.03,.784,.201,.104,.037,'center');
      brand=slot(.045,.037,.9,.045,.032);
      note=slot(.05,.926,.49,.049,.036);
      date=slot(.61,.914,.34,.067,.064,'right','accent');
      break;
    case 'folio':
      title=slot(.059,.038,.66,.114,.157);
      zh=slot(.065,.165,.59,.042,.032);
      date=slot(.74,.051,.195,.057,.049,'right','accent');
      note=slot(.063,.85,.874,.054,.043);
      brand=slot(.063,.937,.88,.034,.024);
      break;
    case 'jacket':
      title=slot(.041,.037,.918,.147,.22);
      zh=slot(.047,.18,.9,.038,.034);
      brand=slot(.77,.268,.19,.18,.028);
      note=slot(.77,.547,.19,.19,.036);
      date=slot(.77,.866,.2,.083,.065,'left','accent');
      break;
    case 'spread':
      title=slot(.04,.592,.55,.283,.188);
      zh=slot(.05,.881,.55,.063,.042);
      brand=frame.photo.rect[1]>.09 ? slot(.046,.035,.54,.046,.032) : slot(.64,.641,.31,.087,.025);
      note=slot(.64,.76,.31,.095,.033);
      date=slot(.64,.878,.31,.073,.088,'left','accent');
      break;
    case 'horizon':
      title=slot(.044,.042,.912,.157,.216);
      zh=slot(.05,.21,.9,.053,.05);
      brand=slot(.05,.814,.6,.042,.026);
      note=slot(.05,.88,.51,.07,.041);
      date=slot(.58,.848,.37,.11,.121,'right','accent');
      break;
    case 'column':
      title=slot(.043,.155,.38,.42,.182);
      zh=slot(.047,.58,.36,.092,.041);
      brand=slot(.047,.055,.37,.062,.024);
      note=slot(.047,.753,.36,.08,.029);
      date=slot(.047,.875,.37,.074,.073,'left','accent');
      break;
    case 'mast':
    case 'strip':
      brand=slot(.05,.036,.49,.042,.024);
      date=slot(.585,.027,.365,.064,.069,'right','accent');
      title=slot(.045,.102,.91,.145,.214);
      zh=slot(.05,.253,.9,.046,.045);
      note=slot(.05,.91,.9,.052,.036);
      if (frame.kind==='mast') {
        zh=slot(.05,.253,.47,.044,.036);
        note=slot(.54,.253,.41,.044,.028,'right');
      }
      break;
    case 'base':
    case 'inset':
      brand=slot(.055,frame.kind==='base' ? .681 : .031,.89,.04,.024);
      title=slot(.05,frame.kind==='base' ? .723 : .676,.9,.123,.18);
      zh=slot(.055,.854,.88,.045,.041);
      note=slot(.055,.925,.51,.044,.029);
      date=slot(.58,.909,.365,.067,.077,'right','accent');
      break;
    case 'band':
      title=slot(.046,.039,.908,.138,.206);
      zh=slot(.05,.185,.9,.041,.042);
      brand=slot(.05,.874,.49,.034,.023);
      note=slot(.05,.923,.49,.046,.031);
      date=slot(.56,.873,.39,.095,.114,'right','accent');
      break;
    case 'margin':
      title=slot(.058,.138,.49,.38,.165);
      zh=slot(.06,.55,.48,.063,.043);
      note=slot(.06,.641,.45,.049,.029);
      date=slot(.06,.568,.42,.061,.062);
      brand=slot(.06,.05,.46,.05,.026);
      break;
    case 'sky':
      title=slot(.50,.046,.44,.292,.20,'right');
      zh=slot(.56,.355,.38,.05,.039,'right','accent');
      brand=slot(.06,.055,.405,.051,.021);
      note=slot(.06,.156,.39,.085,.03);
      date=slot(.06,.245,.38,.054,.052,'left','accent');
      break;
    case 'split':
      title=slot(.05,.128,.434,.392,.219);
      zh=slot(.052,.55,.424,.105,.049);
      note=slot(.052,.756,.407,.102,.034);
      date=slot(.05,.89,.90,.092,event ? .112 : .038,'left',card.note.color==='light'?'light':'ink');
      break;
    case 'orbit':
      title=slot(.06,.117,.49,.346,.218);
      zh=slot(.063,.5,.46,.086,.043);
      date=slot(.61,.047,.33,.045,.031,'right','accent');
      brand=slot(.06,.047,.53,.045,.024);
      note=slot(.063,.896,.40,.074,.028);
      break;
    case 'arch':
      brand=slot(.06,.04,.61,.04,.024);
      title=center(.118,.185,.147);
      zh=center(.303,.055,.049);
      date=slot(.63,.033,.31,.061,.067,'right','accent');
      note=center(.916,.055,.034);
      break;
    case 'halo':
      brand=center(.06,.046,.028);
      title=center(.633,.132,.152);
      zh=center(.769,.061,.046);
      note=slot(.083,.902,.57,.052,.028);
      date=slot(.66,.901,.26,.05,.03,'right');
      break;
    case 'screen':
      title=slot(.06,.105,.88,.177,.204);
      zh=slot(.065,.29,.85,.06,.06,'left','accent');
      date=slot(.57,.884,.37,.078,.092,'right','accent');
      note=slot(.065,.902,.49,.065,.032);
      break;
    case 'head':
      title=slot(.055,.099,.89,.256,.153);
      zh=slot(.06,.36,.88,.07,.047);
      break;
    case 'foot':
      title=slot(.055,.531,.89,.242,.146);
      zh=slot(.06,.79,.88,.061,.051);
      break;
  }
  if (frame.photo && frame.variant && frame.intent?.kind===frame.kind) {
    for(const line of [title,zh]) {
      line.align=line.align==='center' ? 'left' : 'center';
      line.em*=.91;
    }
  } else if (frame.photo && frame.variant) {
    for(const line of [title,zh]) line.align=frame.variant===1?'center':'right';
  } else if (frame.variant) {
    const align=['left','center','right','left','center'][frame.variant];
    const scale=[1,.91,.84,.77,.71][frame.variant];
    for (const line of [title,zh]) {
      line.em*=scale;
      line.align=align;
    }
  }
  const result={...card};
  for(const [key,value] of Object.entries({title,zh,brand,note,date}))
    result[key]={...card[key],...value, lineStyle:undefined,composed:true};
  return result;
}

export function joinFrame(frame, roles, W, H, frozen, keepPosition) {
  const {kind}=frame;
  if (keepPosition || !roles.title) return frame;
  const a=roles.title.group.bounds, sub=roles.zh?.group;
  let end=(a.y+a.h)/H;
  if(sub) {
    const gap=(rules.taste.gapByFocus[frame.focus] || rules.taste.gapByFocus.title)*Math.min(W,H);
    const b=sub.bounds;
    move(sub,{...b,y:end*H+gap});
  }
  if(sub) end=(sub.bounds.y+sub.bounds.h)/H;
  if (frame.photo) return frame;
  const top=end+rules.layout.frameClearance;
  const windows={
    margin:[.58,0,.42,1], sky:[0,.47,1,.53], split:[.502,.112,.498,.746],
    orbit:[.54,.26,.46,.61], halo:[.13,.131,.74,.474],
    arch:[.055,top,.89,.88-top], screen:[.06,top,.88,.85-top],
    head:[.055,top,.89,.865-top], foot:[.055,.105,.89,.395]
  };
  const window=frozen ? frame.window : windows[kind];
  if (['head','arch','screen'].includes(kind) && end>window[1] ||
      kind==='margin' && end>.546 || kind==='sky' && end>.413 ||
      kind==='split' && end>.738 || kind==='orbit' && end>.57 ||
      kind==='halo' && end>.842 || kind==='foot' && end>.89)
    throw new RangeError('标题超出图像留白区');
  if (!window || window[3]<.25 || !window.every(Number.isFinite)) throw new RangeError('图窗空间不足');
  return {...frame,window,name:names[kind]};
}

export function paintComposition(ctx, image, style, card, frame,size=ctx.canvas) {
  if (frame.photo) return drawPhoto(ctx,image,card,frame,size);
  const {kind,window,source}=frame, {ink,accent,paper}=card;
  const W=size.width,H=size.height;
  const [x,y,w,h]=window.map((v,i)=>v*(i%2?1333:1000));
  const rect=(color,...box)=>{ctx.fillStyle=color;ctx.fillRect(...box);};
  function oval(cx,cy,r,color,stroke=0) {
    ctx.beginPath();ctx.arc(cx,cy,r,0,2*Math.PI);
    if(stroke){ctx.strokeStyle=color;ctx.lineWidth=stroke;ctx.stroke();}
    else if(color){ctx.fillStyle=color;ctx.fill();}
  }
  function picture(x,y,w,h) {
    ctx.save();
    ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    if(source==='sample' && style==='atlas') {
      const s=Math.max(w/896,h/700);
      ctx.translate(x+w/2-500*s,y+h/2-800*s);
      ctx.scale(s,s);contourField(ctx,ink,accent);
    } else if(source==='sample' && style==='digital') {
      rect('#B7C785',x,y,w,h);
      pixelImage(ctx,image,[x,y,w,h]);
      for(let i=y;i<y+h;i+=7)rect('#1B2B1928',x,i,w,1);
    } else {
      const contain=source==='photo' || style==='deco' || style==='industrial' || style==='editorial';
      photoWindow(ctx,image,x,y,w,h,{contain,fx:style==='brutal' ? .82 : .5,fy:style==='retro' ? .86 : .56});
    }
    ctx.restore();
  }
  ctx.save();
  ctx.scale(W/1000,H/1333);
  rect(paper,0,0,1000,1333);
  if(kind==='sky'||kind==='margin') {
    photoWindow(ctx,image,0,0,1000,1333);
    if(kind==='sky') {
      rect(ink,60,159,340,4);rect(ink,60,170,340,1.5);
    }
  } else if(kind==='halo') {
    const cx=500,cy=473;
    ctx.strokeStyle=accent;ctx.lineWidth=3;ctx.strokeRect(28,28,944,1277);
    ctx.lineWidth=1;ctx.strokeRect(38,38,924,1257);
    for(let i=0;i<64;i++) {
      ctx.save();ctx.translate(cx,cy);ctx.rotate(i*Math.PI/32);
      rect(accent,-1,259,2,i%4?44:76);ctx.restore();
    }
    oval(cx,cy,252,accent,2);
    ctx.save();ctx.filter='sepia(.72)';
    picture(269,242,462,462);ctx.restore();
    rect(accent,84,1153,832,2);
  } else if(kind==='orbit') {
    // The optical centre is deliberately beyond the right-hand text column.
    const cx=935,cy=783,r=380;
    ctx.save();oval(cx,cy,r);ctx.clip();picture(cx-r,cy-r,r*2,r*2);ctx.restore();
    oval(cx,cy,r+14,ink,1.8);
    oval(540,cy,9,accent);rect(accent,64,cy-1,476,2);
  } else if(kind==='arch') {
    ctx.save();
    const r=Math.min(w/2,h*.56);
    ctx.beginPath();ctx.moveTo(x,y+h);ctx.lineTo(x,y+r);
    ctx.quadraticCurveTo(x,y,x+r,y);ctx.lineTo(x+w-r,y);
    ctx.quadraticCurveTo(x+w,y,x+w,y+r);ctx.lineTo(x+w,y+h);
    ctx.closePath();ctx.clip();picture(x,y,w,h);ctx.restore();
    for(const u of [80,920])oval(u,1244,11,accent);
  } else {
    picture(x,y,w,h);
    if(kind==='split') {
      rect(ink,50,110,900,style==='brutal'?9:2);
      rect(card.note.color==='light'?accent:ink,0,1172,1000,card.note.color==='light'?161:3);
    } else if(kind==='screen') {
      for(const u of [x,x+w])for(const v of [y,y+h]){
        rect(accent,u-6,v-6,u===x?54:-42,12);rect(accent,u-6,v-6,12,v===y?54:-42);
      }
      for(let i=0;i<8;i++)rect(accent,65+i*27,1159,17,13);
    }
  }
  ctx.restore();
}
