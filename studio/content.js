export const SAMPLE_FIELDS = Object.freeze({
  title:'FIELD NOTES', zh:'观潮手记', brand:'海岸观察组', brandEn:'TIDE STUDIO',
  note:'潮汐、标本与现场笔记。', date:'2024—2026', contact:'潮汐档案 · 第 01 辑', works:'海岸观察 / 视觉记录'
});
const keys=Object.keys(SAMPLE_FIELDS);
const blankFields=()=>Object.fromEntries(keys.map(k=>[k,'']));
const CJK=/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;
const labelNames={title:'title|main title|headline|英文标题|主标题|标题|封面标题|作品名|项目名',zh:'zh|chinese title|subtitle|中文名|中文标题|中文副标题|副标题|副题',
  brand:'brand|author|studio|姓名|品牌|作者|主办方|机构|工作室|署名',brandEn:'brandEn|brand en|author en|英文名|英文署名|英文作者|品牌英文|英文品牌|机构英文',
  note:'note|notes|about|body|description|介绍|说明|简介|备注|正文|引言|导语|文案',date:'date|dates|time|year|日期|时间|年份|年限|时间范围',
  contact:'contact|email|link|编号|联络|联系方式|联系|邮箱|网址',works:'works|projects|role|practice|项目列表|作品列表|作品|专业|方向|角色|职业|身份',
  venue:'venue|location|address|地点|地點|场馆|会场|地址',event:'event|session|场次|场别'};
const labels=new Map(Object.entries(labelNames).flatMap(([key,names])=>names.split('|').map(n=>[n.toLowerCase(),key])));
const dateLine=s=>/^(?:(?:\d{4}[年/.\s–—−-])?\d{1,4}(?:[年月日/.\s–—−-]\s*\d{1,4}){1,3}[日号]?(?:\s+\d{1,2}[:：]\d{2})?|\d{4}(?:年|年度)?|\d{1,2}[:：]\d{2}(?:\s*[-–—]\s*\d{1,2}[:：]\d{2})?|(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s+\d[\d,–— -]*)$/i.test(s.trim());
const contactLine=s=>/https?:\/\/|\bwww\.|[\w.+-]+@[\w.-]+\.[a-z]{2,}|^@[\p{L}\p{N}_-]+$/iu.test(s);
const orgLine=s=>/(?:工作室|设计院|美术馆|博物馆|出版社|研究所|实验室|观察组|主办方|\bstudio\b|\bcollective\b|\bfoundation\b)/iu.test(s);

export function parseCopy(text) {
  const fields=blankFields(), extra=[], free=[];
  let pending=null;
  function add(key,value) {
    const v=String(value||'').trim(); if(!v)return;
    if(!keys.includes(key)||fields[key]) extra.push({role:key,text:v}); else fields[key]=v;
  }
  for(const raw of String(text??'').normalize('NFC').split(/\r\n|\r|\n/)) {
    const line=raw.trim().replace(/^#{1,6}\s+|^[*•–-]\s+/u,'');
    if(!line){pending=null;continue;}
    const m=/^([^：:=]{1,22})\s*[:：=]\s*(.*)$/.exec(line);
    const key=m&&labels.get(m[1].trim().toLowerCase());
    if(key){pending=m[2]?'':key;add(key,m[2]);continue;}
    if(pending){add(pending,line);pending=null;continue;}
    free.push(line);
  }
  const body=[];
  for(const line of free) {
    if(dateLine(line)){add('date',line);continue;}
    if(contactLine(line)){add('contact',line);continue;}
    if(orgLine(line)&&free.length>1){
      const match=/^(.+?[\u3400-\u9fff])\s+([A-Z][A-Za-z\d& .-]+)$/.exec(line);
      if(match){add('brand',match[1]);add('brandEn',match[2]);} else add(CJK.test(line)||!fields.brand?'brand':'brandEn',line);
      continue;
    }
    body.push(line);
  }
  if(!fields.title && body.length) fields.title=body.shift();
  if(body.length && !fields.zh && fields.title && CJK.test(body[0])!==CJK.test(fields.title) && [...body[0]].length<=48 && !/[。？！!?]$/.test(body[0])) {
    if(CJK.test(fields.title)){fields.zh=fields.title;fields.title=body.shift();} else fields.zh=body.shift();
  }
  if(body.length) {
    if(!fields.note) fields.note=body.join('\n');
    else for(const line of body) extra.push({role:'note',text:line});
  }
  if(!fields.title && !Object.values(fields).some(Boolean) && extra.length) fields.title=extra.shift().text;
  if(extra.length) fields.extra=extra;
  return fields;
}

const clamp=(n,low,high)=>Math.max(low,Math.min(high,n));
const toHex=c=>'#'+c.map(v=>Math.round(clamp(v,0,255)).toString(16).padStart(2,'0')).join('').toUpperCase();
function luminosity(rgb) { const c=rgb.map(x=>x/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .2126*c[0]+.7152*c[1]+.0722*c[2]; }
const contrast=(a,b)=>(Math.max(luminosity(a),luminosity(b))+.05)/(Math.min(luminosity(a),luminosity(b))+.05);
function swatches(sample,area,edgesOnly=false) {
  if(!sample||!(sample.width>0&&sample.height>0)||sample.data?.length<sample.width*sample.height*4)return [];
  const colors=new Map(),sx=sample.width,sy=sample.height;
  const x0=clamp(Math.floor(area.x*sx),0,sx-1),y0=clamp(Math.floor(area.y*sy),0,sy-1);
  const x1=clamp(Math.ceil((area.x+area.w)*sx),x0+1,sx),y1=clamp(Math.ceil((area.y+area.h)*sy),y0+1,sy);
  const step=Math.max(1,Math.floor(Math.sqrt((x1-x0)*(y1-y0)/30000)));
  for(let y=y0;y<y1;y+=step) for(let x=x0;x<x1;x+=step) {
    if(edgesOnly&&x>.08*sx&&x<.92*sx&&y>.08*sy&&y<.92*sy)continue;
    const i=(y*sx+x)*4,a=sample.data[i+3]/255;
    const rgb=[0,1,2].map(j=>sample.data[i+j]*a+255*(1-a));
    const bucket=rgb.map(v=>Math.min(15,Math.floor(v/16))).join('/');
    const val=colors.get(bucket)??{num:0,sum:[0,0,0]};val.num++;rgb.forEach((v,j)=>{val.sum[j]+=v;});colors.set(bucket,val);
  }
  return [...colors.values()].sort((a,b)=>b.num-a.num).map(v=>({n:v.num,rgb:v.sum.map(s=>Math.round(s/v.num))}));
}
function visibleInk(palette,paper) {
  const minCount=Math.max(1,(palette[0]?.n||1)*.006);
  const choices=palette.filter(c=>c.n>=minCount&&contrast(c.rgb,paper)>=2.2);
  choices.sort((a,b)=>Math.sqrt(b.n)*contrast(b.rgb,paper)-Math.sqrt(a.n)*contrast(a.rgb,paper));
  return choices[0]?.rgb ?? (contrast([17,17,15],paper)>contrast([251,250,248],paper)?[17,17,15]:[251,250,248]);
}
const full={x:0,y:0,w:1,h:1};
function normalizedOCR(ocr,W,H) {
  return (Array.isArray(ocr?.lines)?ocr.lines:[]).flatMap((row,i)=>{
    if(!row||!String(row.text??'').trim())return [];
    let [x,y,w,h]=[row.x,row.y,row.w,row.h].map(Number);
    if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)return [];
    if(ocr.coordinateSystem==='pixels'||Math.max(x,y,w,h)>1.05){x/=W;w/=W;y/=H;h/=H;}
    const left=clamp(x,0,1),top=clamp(y,0,1),right=clamp(x+w,0,1),bottom=clamp(y+h,0,1);
    if(right<=left||bottom<=top)return [];
    return [{index:i,text:String(row.text).trim(),x:left,y:top,w:right-left,h:bottom-top,confidence:Number.isFinite(row.confidence)?row.confidence:null}];
  }).sort((a,b)=>a.y-b.y||a.x-b.x);
}
let context;
export function measuredFace(text,family,weight,visibleHeight,inkTop) {
  if(context===undefined)context=globalThis.document?.createElement('canvas').getContext('2d')||null;
  let inkRatio=CJK.test(text)?.9:.72,topMargin=.16;
  if(context){
    context.font=`${weight} 100px ${family}`;
    const metrics=context.measureText(text), measured=(metrics.actualBoundingBoxAscent+metrics.actualBoundingBoxDescent)/100;
    if(measured>.1){inkRatio=measured;topMargin=((metrics.fontBoundingBoxAscent??90)-metrics.actualBoundingBoxAscent)/100;}
  }
  const fontSize=Math.max(1,visibleHeight/inkRatio);
  return {fontSize,inkOffset:inkTop-fontSize*topMargin};
}
function alignment(row,rows) {
  const same=rows.filter(r=>r!==row&&Math.abs(r.y-row.y)<.34&&r.w>.05);
  const close=(a,b)=>Math.abs(a-b)<.018;
  const left=same.filter(r=>close(r.x,row.x)).length,right=same.filter(r=>close(r.x+r.w,row.x+row.w)).length;
  const centre=same.filter(r=>close(r.x+r.w/2,row.x+row.w/2)).length;
  if(centre>left&&centre>right||!left&&!right&&Math.abs(row.x+row.w/2-.5)<.035)return 'center';
  return right>left||!left&&row.x>.54?'right':'left';
}
export function referenceLayout(ocr,photo,replacement) {
  const W=Number(ocr?.width)||Number(photo?.width)||1080,H=Number(ocr?.height)||Number(photo?.height)||1440;
  const rows=normalizedOCR(ocr,W,H),scale=1080/Math.min(W,H),width=Math.round(W*scale),height=Math.round(H*scale);
  const palette=swatches(photo?.samples,full),edges=swatches(photo?.samples,full,true),paper=edges[0]?.rgb??palette[0]?.rgb??[246,244,236];
  const defaultInk=visibleInk(palette,paper),fields=blankFields(),extra=[],slots=new Map();
  const ranked=[...rows].filter(r=>!dateLine(r.text)&&!contactLine(r.text)).sort((a,b)=>b.h-a.h||a.y-b.y);
  if(ranked[0])slots.set(ranked[0],'title');
  const secondary=ranked.slice(1).find(r=>CJK.test(r.text)!==CJK.test(ranked[0].text)&&r.h>=ranked[0].h*.30&&!orgLine(r.text));
  if(secondary)slots.set(secondary,'zh');
  const rep=typeof replacement==='string'?parseCopy(replacement):replacement??{};
  const elements=rows.flatMap(row=>{
    let role=slots.get(row)||(dateLine(row.text)?'date':contactLine(row.text)?'contact':orgLine(row.text)?'brand':'note');
    let key=role;
    if(fields[key]){key='extra-'+extra.length;extra.push({role,text:row.text});}
    else fields[role]=row.text;
    const replacementText=key.startsWith('extra-')?rep.extra?.[Number(key.slice(6))]?.text:rep[key];
    const text=replacementText===undefined?row.text:String(replacementText??'').trim();
    if(key.startsWith('extra-'))extra[Number(key.slice(6))].text=text;else fields[role]=text;
    if(!text)return [];
    const rowPalette=swatches(photo?.samples,row);
    const color=toHex(rowPalette.length>1?visibleInk(rowPalette,paper):defaultInk);
    const family=CJK.test(text)?'"PingFang SC", "Noto Sans CJK SC", sans-serif':'"Helvetica Neue", Arial, sans-serif';
    const weight=role==='title'?700:role==='zh'?600:400;
    const bounds={x:row.x*width,y:row.y*height,w:row.w*width,h:row.h*height};
    return [{id:'ocr-'+row.index,type:'text',role,field:key,...bounds,text,sourceText:text,fontFamily:family,fontWeight:weight,
      ...measuredFace(text,family,weight,bounds.h,0),color,align:alignment(row,rows),lineHeight:1.1,tracking:0,fitWidth:true,
      referenceId:'ocr-'+row.index,confidence:row.confidence,needsReview:row.confidence!==null&&row.confidence<.7}];
  });
  for(const key of keys) if(!fields[key]&&rep[key])fields[key]=String(rep[key]);
  if(extra.length)fields.extra=extra.filter(f=>f.text);
  return {width,height,elements,paper:toHex(paper),ink:toHex(defaultInk),fields,
    meta:{source:'reference',ocrWidth:W,ocrHeight:H,review:elements.filter(e=>e.needsReview).map(e=>e.id)}};
}

// Normalized SVG text bounds and ink extents from the four-column, 1920 × 1080 FIELD NOTES artwork.
const sampleRows=[
  ['title','FIELD NOTES',4.2,28,71.2,32.6,.254,.509,400],
  ['zh','观潮手记',4.4,60.8,20.4,12.3,.152,.662,400],
  ['date','2024—2026',4.5,16.8,5.5,3,.326,.444,400],
  ['brand','海岸观察组 TIDE STUDIO',4.5,19.7,21.4,5.1,.204,.581,300],
  ['works','海岸观察 / 视觉记录',4.6,26.5,10.6,3,.154,.642,300],
  ['contact','潮汐档案 · 第 01 辑',63.8,26.3,9.8,3.2,.207,.602,300],
  ['note','潮汐、标本与现场笔记。',61.1,68.4,13.3,3,.163,.642,300]
];
