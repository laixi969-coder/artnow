import { upgradeDocument } from './storage-upgrade.js';
// Conversion between a pianke-studio project and the editable local artboard model.
const core=['title','zh','brand','date','note'];
const added=['brandEn','contact','works'];
const known=[...core,...added];
const copy=x=>x==null?x:structuredClone(x);
const asText=x=>String(x??'');
const num=(x,d=0)=>Number.isFinite(Number(x))?Number(x):d;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const hex=(x,d)=>typeof x==='string'&&/^#[0-9a-f]{6}$/i.test(x)?x:d;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const imageURI=/^data:image\/(png|jpeg|webp);base64,[a-z\d+/=]+$/i;
const itemURI=/^(?:data:image\/(?:png|jpeg|webp|svg\+xml);base64,[a-z\d+/=]+|artnow-local:[0-9a-f]{64})$/i;
const localImage=s=>typeof s==='string'&&/^data:image\//i.test(s);
const accepts=(s,page)=>typeof s==='string'&&(page?imageURI:itemURI).test(s)&&s.length<(page?30000000:300001);
const thumbs=new Map();
function crc32(buffer){let crc=-1;for(const b of buffer){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}return (crc^-1)>>>0;}
const u32=n=>[n>>>24,(n>>>16)&255,(n>>>8)&255,n&255];
function solidPNG(color) {
  const rgb=[1,3,5].map(n=>parseInt(color.slice(n,n+2),16)), row=[0,...rgb];
  let a=1,b=0;for(const n of row){a+=n;b+=a;}
  const chunk=(s,d)=>{const t=[...s].map(c=>c.charCodeAt(0));return [...u32(d.length),...t,...d,...u32(crc32([...t,...d]))];};
  const bytes=[137,80,78,71,13,10,26,10,...chunk('IHDR',[0,0,0,1,0,0,0,1,8,2,0,0,0]),...chunk('IDAT',[120,1,1,4,0,251,255,...row,...u32((b<<16)|a)]),...chunk('IEND',[])];
  return 'data:image/png;base64,'+btoa(String.fromCharCode(...bytes));
}
function media(src,whole=false){
  if(!src)return undefined;
  if(accepts(src,whole))return src;
  const cached=thumbs.get(src);
  if(cached&&accepts(cached,whole))return cached;
  throw new Error('图片超出工程格式的大小或格式限制，请先在本地生成工程缩略图。');
}
export async function preparePiankeMedia(doc){
  const sources=new Set();
  const prep=p=>{
    const bg=p?.background?.src;if(bg&&!accepts(bg,true))sources.add(bg);
    for(const e of p?.elements||[]) if(e.type==='image'&&e.src&&!accepts(e.src,false))sources.add(e.src);
  };
  prep(doc);for(const p of doc.candidates||[])prep(p);
  for(const src of sources){
    if(thumbs.has(src))continue;
    if(!localImage(src)||!globalThis.document)throw new Error('有图片需要由浏览器在本地解码。');
    const im=new Image();im.src=src;await im.decode();
    const canvas=document.createElement('canvas');let value;
    for(const size of [1536,1080,800,600,400,240,120]){
      const scale=Math.min(1,size/Math.max(im.naturalWidth,im.naturalHeight));
      canvas.width=Math.max(1,Math.round(im.naturalWidth*scale));canvas.height=Math.max(1,Math.round(im.naturalHeight*scale));
      canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height);
      value=canvas.toDataURL('image/webp',.79);if(accepts(value,false))break;
    }
    if(!accepts(value,false))throw new Error('这张图的工程缩略图无法生成。');
    if(thumbs.size>=128)thumbs.delete(thumbs.keys().next().value);thumbs.set(src,value);
  }
}
function fieldsOf(raw){
  const result=Object.fromEntries(known.map(k=>[k,core.includes(k)?asText(raw?.[k]):''])),extra=[];
  for(const e of raw?.extras||[]){
    if(e.off||!e.value)continue;
    const alias=String(e.field||'').replace(/^(local:|scene:)/,'');
    if(added.includes(alias)&&!result[alias])result[alias]=asText(e.value);
    else extra.push({role:alias==='import:venue'?'venue':alias==='import:date'?'date':e.kind||'note',text:asText(e.value),source:copy(e)});
  }
  if(extra.length)result.extra=extra;return result;
}
function copyOf(fields,source={}){
  const result={...copy(source),emphasis:source.emphasis||'auto',structure:source.structure||'auto'};
  for(const k of core){result[k]=asText(fields?.[k]);if(result[k].length>2000)throw new Error('工程基本文案字段每项最多 2,000 字。');}
  const extra=[];for(const k of added) if(fields?.[k])extra.push({id:'local-'+k,kind:k==='brandEn'?'brand':'note',field:'local:'+k,value:asText(fields[k]),owned:true});
  for(const [i,v] of(fields?.extra??fields?.extras??[]).entries()){
    const val=asText(v.text??v.value);if(!val.trim())continue;
    extra.push({...copy(v.source||{}),kind:core.includes(v.role)||v.role==='body'?v.role:'note',value:val,
      field:v.source?.field||(v.role==='venue'?'import:venue':v.role==='date'?'import:date':'local:extra'),id:v.source?.id||'extra-'+i});
  }
  for(const e of source.extras||[])if(e.off)extra.push(copy(e));
  if(extra.length>16||extra.some(e=>e.value.length>2000))throw new Error('工程附加文案最多 16 条，每条最多 2,000 字。');
  result.extras=extra;return result;
}
function makeGrid(W,H,settings={}){
  const columns=clamp(Math.round(num(settings.columns,8)),1,16),margin=clamp(Math.round(num(settings.margin,64)),0,Math.floor((Math.min(W,H)-1)/2));
  const gutter=clamp(Math.round(num(settings.gutter,12)),0,columns===1?512:Math.floor((W-2*margin-1)/(columns-1)));
  const column=(W-2*margin-(columns-1)*gutter)/columns,unit=Math.min(W,H)/1080,starts=Array.from({length:columns},(_,i)=>margin+i*(column+gutter));
  const ends=starts.map(x=>x+column),xLines=[...new Set([...starts,...ends,W/2])].sort((a,b)=>a-b),yLines=Array.from({length:17},(_,i)=>margin+i*(H-2*margin)/16);
  return {W,H,columns,rows:16,margin,gutter,column,unit,base:unit*8,rhythm:unit*24,starts,ends,xLines,yLines,name:columns+' 栏 · 16 行'};
}
function moveCenter(x,y,g,inverse){
  const a=(inverse?-1:1)*num(g.rot)*Math.PI/180,b=g.bounds||{x:0,y:0,w:0,h:0};
  const cx=b.x+b.w/2,cy=b.y+b.h/2,dx=num(g.dx),dy=num(g.dy);
  const px=x-cx-(inverse?dx:0),py=y-cy-(inverse?dy:0);
  return [cx+px*Math.cos(a)-py*Math.sin(a)+(inverse?0:dx),cy+px*Math.sin(a)+py*Math.cos(a)+(inverse?0:dy)];
}
function boxMap(b,g,inverse){const [cx,cy]=moveCenter(b.x+b.w/2,b.y+b.h/2,g,inverse);return {x:cx-b.w/2,y:cy-b.h/2,w:b.w,h:b.h};}
function familyName(name){
  const s=String(name||'');if(!s.includes('bk-'))return s||'Helvetica Neue';
  if(/hanserif|sourceserif|serif|cinzel/i.test(s))return 'Source Serif 4, Georgia, Songti SC, serif';
  if(/mono|plexmono/i.test(s))return 'Menlo, monospace';
  if(/archivo.*cond/i.test(s))return 'Arial Narrow, Helvetica Neue, PingFang SC, sans-serif';
  return 'Helvetica Neue, PingFang SC, sans-serif';
}
const fontToPianke=n=>/serif|宋|Georgia|Baskerville|Times/i.test(String(n).replace(/sans-serif/gi,''))?'bk-sourceserif':/narrow|condens/i.test(n)?'bk-archivocond':'bk-inter';
function fieldOf(item,page){
  const k=item.line?.replace(/^f:/,'')||item.slot?.match(/(?:^|:)(title|zh|brand|date|note|extras\.\d+)(?::|$)/)?.[1];
  if(known.includes(k))return k;
  const idx=(page.copy?.extras||[]).findIndex((v,i)=>v.id===k||k==='extras.'+i||item.extra===i);
  if(idx>=0){const key=(page.copy.extras[idx].field||'').replace(/^(?:local|scene):/,'');if(added.includes(key))return key;return 'extra-'+(page.copy.extras.slice(0,idx).filter(e=>!e.off&&!added.includes((e.field||'').replace(/^(?:local|scene):/,''))).length);}
  return known.includes(item.role)?item.role:null;
}
const shapeOf=i=>i.kind==='placeholder'?'plate':i.kind==='rule'||i.kind==='plus'||i.kind==='bracket'?'line':/ellipse|circle|disc|ring/.test(i.shape||'')?'circle':/star|burst/.test(i.shape||'')?'star':'rect';
const sourceHashes=new Map();
function sourceHash(src){
  if(typeof src!=='string')return null;
  if(sourceHashes.has(src))return sourceHashes.get(src);
  let hash=2166136261;for(let i=0;i<src.length;i++)hash=Math.imul(hash^src.charCodeAt(i),16777619);
  const value=src.length+':'+(hash>>>0).toString(16);
  if(sourceHashes.size>=64)sourceHashes.delete(sourceHashes.keys().next().value);sourceHashes.set(src,value);return value;
}
const groupStamp=g=>JSON.stringify([num(g.dx),num(g.dy),num(g.rot),g.rot?[g.bounds.x,g.bounds.y,g.bounds.w,g.bounds.h]:null,!!g.locked,!!g.hidden,g.color||null]);
const stamp=i=>JSON.stringify([i.kind,i.value,i.role,i.x,i.y,i.box?.x,i.box?.y,i.box?.w,i.box?.h,i.rotation,i.color,i.family,i.fontSize,i.weight,i.tracking,i.shape,i.fill,i.stroke,i.strokeWidth,i.align,i.hidden,sourceHash(i.src),i.opacity,i.points,i.outline,i.strokeWidth,i.anchors]);
function projectItem(item,g,gi,ii,page){
  if(!item.box||![item.box.x,item.box.y,item.box.w,item.box.h].every(Number.isFinite))throw new Error('工程图层缺少可用边界。');
  const box=boxMap(item.box,g,false),extension=item.studioLocal;
  const e={id:'group-'+gi+'-item-'+ii,group:'pianke-'+gi,role:item.role||'note',field:fieldOf(item,page),...box,
    rotation:num(item.rotation)+num(g.rot),locked:!!g.locked,hidden:!!g.hidden||!!item.hidden,opacity:num(item.opacity,1),color:hex(item.color,hex(g.color,page.color?.hex||'#11110F'))};
  if(item.kind==='text'||item.kind==='pathtext'){
    Object.assign(e,{type:item.kind==='pathtext'?'pathText':'text',text:asText(item.value),sourceText:asText(item.value),fontFamily:familyName(item.family),fontSize:num(item.fontSize,24),fontWeight:num(item.weight,400),
      tracking:num(item.tracking)*100,outlineOnly:!!item.outline,outlineWidth:item.outline?num(item.strokeWidth,2):0,outlineColor:hex(item.color,e.color),align:item.columnAlign||item.align||'left',lineHeight:1.15,fitWidth:item.kind==='text',wrap:false});
    if(e.type==='pathText'){
      e.points=(item.points||[]).map(p=>[p.x-item.box.x,p.y-item.box.y]);e.closed=item.closed!==false;
      if(Array.isArray(item.anchors)){const point=p=>({x:p.x-item.box.x,y:p.y-item.box.y});e.anchors=item.anchors.map(a=>({...point(a),in:point(a.in||a),out:point(a.out||a)}));e.anchorSize={w:e.w,h:e.h};}
    }
  }else if(item.kind==='image'&&item.ground&&page.image||['placeholder','image'].includes(item.kind)&&localImage(item.src)){
    Object.assign(e,{type:'image',src:item.src||page.image,mask:item.shape==='round'?'ellipse':'rect',cropX:num(item.img?.x),cropY:num(item.img?.y),cropZoom:num(item.img?.s,1),flipX:!!item.flipX,flipY:!!item.flipY});
  }else Object.assign(e,{type:'shape',shape:shapeOf(item),fill:item.fill==='ink'?e.color:item.fill||(['rule','enclosure'].includes(item.kind)?'none':e.color),stroke:item.stroke==='ink'?e.color:item.stroke||e.color,strokeWidth:num(item.strokeWidth,1),radius:num(item.radius)});
  if(extension?.v===1&&extension.stamp===stamp(item)&&(!extension.group||extension.group===groupStamp(g)))Object.assign(e,copy(extension.local));
  e._pianke={g:gi,i:ii};return e;
}
const withoutPrivate=e=>Object.fromEntries(Object.entries(e).filter(([k])=>k!=='_pianke'));
function verticalSequence(items,index,g){
  const first=items[index],entry=first?.studioVertical;
  if(!entry?.head||entry.v!==1||!Number.isInteger(entry.count)||entry.count<1||entry.count>5000)return null;
  const run=items.slice(index,index+entry.count);
  return run.length===entry.count&&run.every((item,k)=>(!entry.group||entry.group===groupStamp(g))&&item.studioVertical?.id===entry.id&&item.studioVertical?.index===k&&item.studioVertical?.stamp===stamp(item))?{count:entry.count,local:entry.local}:null;
}
function decodePage(page){
  upgradeDocument(page);
  if(!page||!Number.isFinite(page.width)||!Number.isFinite(page.height)||!Array.isArray(page.design?.groups)||!page.design?.grid)throw new Error('工程页缺少设计图层或网格。');
  if(page.width<10||page.height<10||page.width>7200||page.height>7200||page.design.groups.length>40)throw new Error('工程页尺寸或组数超出支持范围。');
  let elements=[];for(const [gi,g] of page.design.groups.entries()){
    if(!Array.isArray(g.items)||g.items.length>5000)throw new Error('工程图层组格式不正确。');
    for(let i=0;i<g.items.length;i++){
      const run=verticalSequence(g.items,i,g);
      if(run){elements.push({...copy(run.local),_pianke:{g:gi,i,verticalCount:run.count}});i+=run.count-1;}
      else elements.push(projectItem(g.items[i],g,gi,i,page));
    }
  }
  const paper=hex(page.blank?.paper,'#FFFFFF'),ink=hex(page.color?.hex,'#11110F');
  const background=!page.blank&&localImage(page.image)?{src:page.image,width:page.width,height:page.height}:null;
  if(background&&!elements.some(e=>e.type==='image'&&e.src===page.image&&e.w>=page.width-1&&e.h>=page.height-1))elements.unshift({id:'pianke-ground',role:'background',type:'image',x:0,y:0,w:page.width,h:page.height,src:page.image,locked:true,opacity:num(page.ground?.opacity,1)});
  const local=page.studioLocal?.v===1?page.studioLocal:{};
  const clean=copy(page);delete clean.studioLocal;
  for(const g of clean.design.groups)for(const i of g.items)delete i.studioLocal;
  const snapshot={width:page.width,height:page.height,paper,ink,mode:page.design.referenceLayout?'reference':page.scene?'portfolio':background?'photo':'blank',
    elements,fields:fieldsOf(page.copy),background,grid:{locked:false,columns:page.design.grid.columns,margin:page.design.grid.margin,gutter:page.design.grid.gutter,...page.settings?.drawGrid},
    zones:copy(page.zones||[]),seed:page.design.seed??0,...copy(local.extra||{}),meta:{...copy(local.meta||{}),piankePage:clean}};
  if(local.fields&&same(local.copyBaseline,page.copy))snapshot.fields=copy(local.fields);
  if(snapshot.mode==='reference'&&!snapshot.reference)snapshot.reference={width:page.width,height:page.height,paper,ink,elements:copy(elements)};
  return snapshot;
}
function favoriteKey(p){
  return JSON.stringify([p.width,p.height,p.blank?.paper??sourceHash(p.image),p.color?.hex,p.color?.alpha,
    p.design?.grid?.columns,p.design?.grid?.margin,p.design?.grid?.gutter,p.design?.referenceLayout?.key,
    (p.design?.groups||[]).map(g=>[groupStamp(g),(g.items||[]).map(stamp)])]);
}
export function importPianke(obj){
  if(obj?.format!=='pianke-studio'||obj.version!==1||!Array.isArray(obj.series)||!Array.isArray(obj.favorites)||obj.series.length>12||obj.favorites.length>24)throw new Error('请选择 pianke-studio v1 工程。');
  const base=decodePage(obj.page),header=Object.fromEntries(Object.entries(obj).filter(([k])=>!['page','series','favorites','title','format','version','seriesIndex'].includes(k)));
  base.meta.piankeRoot={header:copy(header),favorites:copy(obj.favorites),seriesIndex:obj.seriesIndex};
  const favorites=new Set(obj.favorites.map(favoriteKey)),candidates=obj.series.map(decodePage);
  for(const [d,p] of [[base,obj.page],...candidates.map((c,i)=>[c,obj.series[i]])]){
    const key=favoriteKey(p);if(favorites.has(key)){d.meta.favorite=true;d.meta.piankeFavorite=key;}
  }
  return {...base,name:asText(obj.title)||'导入工程',candidates,activeCandidate:Number.isInteger(obj.seriesIndex)?obj.seriesIndex:-1};
}
function rectangularBounds(items){
  if(!items.length)return {x:0,y:0,w:0,h:0};
  const minX=Math.min(...items.map(i=>i.box.x)),minY=Math.min(...items.map(i=>i.box.y));
  return {x:minX,y:minY,w:Math.max(...items.map(i=>i.box.x+i.box.w))-minX,h:Math.max(...items.map(i=>i.box.y+i.box.h))-minY};
}
function encodeItem(e,old,g,bindings){
  if(![e.x,e.y,e.w,e.h].every(v=>Number.isFinite(v)&&Math.abs(v)<1e5))throw new Error('工程图层包含无效坐标。');
  const i=copy(old||{}),b=boxMap(e,g,true);i.box=b;i.x=b.x;i.y=b.y;
  const role=asText(e.role);i.role=/^[a-z][a-z0-9]{0,23}$/.test(role)?role:core.includes(e.field)?e.field:'note';
  i.rotation=num(e.rotation)-num(g.rot);i.hidden=!!e.hidden&&!g.hidden;i.opacity=clamp(num(e.opacity,1),0,1);
  if(hex(e.color,null))i.color=e.color;
  if(e.type==='text'||e.type==='pathText'){
    const fs=Math.max(1,num(e.fontSize,32));
    if(asText(e.text).length>2000)throw new Error('每个工程文字图层最多 2,000 字。');
    i.kind=e.type==='pathText'?'pathtext':'text';i.value=asText(e.text);i.fontSize=fs;i.weight=clamp(num(e.fontWeight,400),1,1000);
    i.family=old?.family&&e.fontFamily===familyName(old.family)?old.family:fontToPianke(e.fontFamily||'');
    i.tracking=num(e.tracking)/100;i.align=e.align||'left';i.columnAlign=i.align;
    i.x=b.x+(i.align==='center'?.5:i.align==='right'?1:0)*b.w;
    i.y=b.y+(old?.box?(old.y-old.box.y)*fs/Math.max(1,old.fontSize):fs*.82)+num(e.inkOffset);
    if(e.fitWidth){i.advance=Math.max(0,b.w-fs*i.tracking*Math.max(0,[...i.value].length-1));i.trackingMode='spacing';}
    if(!old||old.value!==i.value||old.family!==i.family||old.fontSize!==fs){delete i.runs;delete i.spans;}
    if(e.outlineOnly&&num(e.outlineWidth)>0){i.outline=true;i.strokeWidth=clamp(num(e.outlineWidth),0,100);i.color=hex(e.outlineColor,i.color);}else{delete i.outline;delete i.strokeWidth;}
    if(i.kind==='pathtext'){
      i.points=(e.points||[]).map(p=>({x:b.x+num(p[0]??p.x),y:b.y+num(p[1]??p.y)}));i.closed=!!e.closed;
      if(e.anchors?.length){const ref=e.anchorSize||b,pt=p=>({x:b.x+p.x*(ref.w?b.w/ref.w:1),y:b.y+p.y*(ref.h?b.h/ref.h:1)});i.anchors=e.anchors.map(a=>({...pt(a),in:pt(a.in||a),out:pt(a.out||a)}));}else delete i.anchors;
    }
    if(e.field&&bindings.has(e.field))i.line=bindings.get(e.field);
  }else if(e.type==='image'){
    i.kind=old?.kind==='placeholder'?'placeholder':'image';delete i.ground;
    i.src=media(e.src);i.flipX=!!e.flipX;i.flipY=!!e.flipY;
    if(i.kind==='placeholder'){i.img={...i.img,x:num(e.cropX),y:num(e.cropY),s:clamp(num(e.cropZoom,1),.2,8)};i.shape=e.mask==='ellipse'?'round':'rect';}
  }else if(e.type==='shape'){
    i.fill=hex(e.fill,e.fill==='none'?'none':'ink');i.stroke=hex(e.stroke,e.stroke==='none'?'none':'ink');i.strokeWidth=clamp(num(e.strokeWidth,1),0,60);
    if(e.shape==='line'){i.kind='rule';i.x2=b.x+b.w;i.y2=b.y+b.h;i.length=Math.hypot(b.w,b.h);}
    else if(e.shape==='plate'){i.kind='placeholder';i.shape='rect';delete i.src;}
    else if(e.shape==='star'){i.kind='symbol';i.shape='star';i.variant=0;}
    else {i.kind='enclosure';i.shape=['ellipse','circle'].includes(e.shape)?'ellipse':'box';i.radius=clamp(num(e.radius),0,50);}
  }else throw new Error('未知图层类型：'+e.type);
  const local=copy(withoutPrivate(e));
  // Store editable font names, crop data and text layout when standard fields cannot express them.
  if(local.src===i.src)delete local.src;
  i.studioLocal={v:1,stamp:stamp(i),group:groupStamp(g),local};return i;
}
function makeVerticalItems(e,g,bindings){
  const size=Math.max(1,num(e.fontSize,24)),step=size*Math.max(.15,num(e.lineHeight,1.12)),tracking=size*num(e.tracking)/100;
  const segments=globalThis.Intl?.Segmenter?new Intl.Segmenter('zh',{granularity:'grapheme'}):null;
  const columns=[];
  const baseColumn=()=>({units:[],height:0});
  for(const line of asText(e.text).split(/\r?\n/)){
    let col=baseColumn();
    const chars=segments?[...segments.segment(line)].map(a=>a.segment):Array.from(line);
    for(const ch of chars){
      const sideways=/^[\p{Script=Latin}\p{N}\p{Zs}]+$/u.test(ch),wide=/[（）、。，！？《》「」【】]/u.test(ch);
      const height=(sideways?(ch===' '?.30:.62):1)*size+tracking;
      if(e.wrap&&col.units.length&&col.height+height>e.h&&!/^[，。、；！？：）》」』】〉]$/u.test(ch)){columns.push(col);col=baseColumn();}
      const prev=col.units.at(-1);
      if(sideways&&prev?.sideways){prev.ch+=ch;prev.height+=height;}else col.units.push({ch,sideways,wide,height,y:col.height});
      col.height+=height;
    }
    columns.push(col);
  }
  const items=[];
  for(const [ci,c] of columns.entries()){
    const scale=e.fitWidth&&c.height>0?e.h/c.height:1;
    const offset=(e.align==='center'?.5:e.align==='right'?1:0)*(e.h-c.height*scale);
    for(const u of c.units){
      const width=u.sideways?Math.max(1,u.height*scale-tracking):size;
      const cy=e.y+offset+(u.y+u.height/2)*scale,cx=e.x+e.w-size/2-ci*step;
      const a=num(e.rotation)*Math.PI/180,ex=e.x+e.w/2,ey=e.y+e.h/2;
      const x=ex+(cx-ex)*Math.cos(a)-(cy-ey)*Math.sin(a),y=ey+(cx-ex)*Math.sin(a)+(cy-ey)*Math.cos(a);
      const atom={...e,x:x-width/2,y:y-size/2,w:width,h:size,text:u.ch,align:'left',fitWidth:u.sideways,inkOffset:0,
        writingMode:'horizontal',rotation:num(e.rotation)+(u.sideways||u.wide&&/[（）《》「」【】]/u.test(u.ch)?90:0)};
      const item=encodeItem(atom,null,g,bindings);delete item.studioLocal;
      items.push(item);
    }
  }
  if(!items.length)return [encodeItem(e,null,g,bindings)];
  for(const [index,item] of items.entries())item.studioVertical={v:1,id:asText(e.id),index,stamp:stamp(item),
    ...(index===0?{head:true,count:items.length,group:groupStamp(g),local:copy(withoutPrivate(e))}:{})};
  return items;
}
function encodePage(doc){
  if(!Number.isFinite(doc?.width)||!Number.isFinite(doc?.height)||doc.width<10||doc.height<10||doc.width>7200||doc.height>7200)throw new Error('工程画布宽高须在 10–7,200 像素之间。');
  const source=doc.meta?.piankePage||null,W=doc.width,H=doc.height,paper=hex(doc.paper,'#FFFFFF'),ink=hex(doc.ink,'#11110F');
  const p=copy(source||{}),oldFields=source?fieldsOf(source.copy):null;
  const fields=doc.fields||{};p.copy=source&&same(fields,oldFields)?copy(source.copy):copyOf(fields,source?.copy);
  const own=new Map(core.map(k=>[k,'f:'+k]));let extraNo=0;for(const [idx,e] of(p.copy.extras||[]).entries()){if(e.off)continue;const v=(e.field||'').replace(/^(?:local|scene):/,'');own.set(added.includes(v)?v:'extra-'+extraNo++,e.id||'extras.'+idx);}
  p.width=W;p.height=H;p.color={...p.color,mode:source?.color?.mode||'custom',hex:ink,alpha:num(p.color?.alpha,1)};
  const background=doc.background?.src||doc.elements?.find(e=>e.type==='image'&&e.role==='background')?.src;
  if(background){p.image=media(background,true);delete p.blank;}
  else {p.image=source?.blank?.paper===paper&&accepts(source.image,true)?source.image:solidPNG(paper);p.blank={...p.blank,seed:num(doc.seed),paper};}
  const validOldGrid=source?.design?.grid&&source.width===W&&source.height===H&&doc.grid?.columns===source.design.grid.columns&&doc.grid?.margin===source.design.grid.margin&&doc.grid?.gutter===source.design.grid.gutter;
  const grid=validOldGrid?copy(source.design.grid):makeGrid(W,H,doc.grid);
  p.settings={...p.settings,drawGrid:{columns:clamp(Math.round(num(doc.grid?.columns,grid.columns)),1,16),margin:clamp(Math.round(num(doc.grid?.margin,grid.margin)),0,4096),gutter:clamp(Math.round(num(doc.grid?.gutter,grid.gutter)),0,512),rows:16,locked:!!doc.grid?.locked}};
  p.zones=(doc.zones||[]).map((z,i)=>{const pts=z.points?.map(a=>({x:num(Array.isArray(a)?a[0]:a.x),y:num(Array.isArray(a)?a[1]:a.y)}))||[{x:z.x,y:z.y},{x:z.x+z.w,y:z.y},{x:z.x+z.w,y:z.y+z.h},{x:z.x,y:z.y+z.h}];return {...copy(z),id:z.id||'zone-'+i,points:pts};});
  if(p.zones.length>64||p.zones.some(z=>z.points.length>300||z.points.some(a=>!Number.isFinite(a.x)||!Number.isFinite(a.y))))throw new Error('工程避让区的数量或顶点超出支持范围。');
  const plan=new Map();let n=0;
  for(const e of doc.elements||[]){
    if(e.type==='image'&&e.role==='background'&&e.src===background&&e.locked&&e.w===W&&e.h===H&&e.x===0&&e.y===0)continue;
    const key=e.group||'single-'+n++;if(!plan.has(key))plan.set(key,[]);plan.get(key).push(e);
  }
  if(plan.size>40)throw new Error('工程最多 40 个图层组，请先将部分图层编组。');
  const groups=[];
  for(const [key,els] of plan){
    const origin=els[0]._pianke?.g;
    const old=source?.design?.groups?.[origin];
    const sameGroup=old&&els.every(e=>e._pianke?.g===origin);
    const g=copy(sameGroup?old:{id:groups.length,name:els[0].role||'图层',bounds:{x:0,y:0,w:0,h:0},dx:0,dy:0,rot:0,manual:true});
    g.id=groups.length;g.locked=els.every(e=>e.locked);g.hidden=els.every(e=>e.hidden)&&!!old?.hidden;
    if(els.length>5000)throw new Error('每个工程组最多保留 5,000 个图元。');
    g.items=els.flatMap(e=>{
      if(e.writingMode==='vertical'&&e.type==='text')return makeVerticalItems(e,g,own);
      const gi=e._pianke?.g,ii=e._pianke?.i,oldGroup=source?.design?.groups?.[gi],item=oldGroup?.items?.[ii];
      if(item&&sameGroup){const initial=projectItem(item,oldGroup,gi,ii,source);if(same(withoutPrivate(e),withoutPrivate(initial)))return copy(item);}
      return encodeItem(e,item,g,own);
    });
    if(g.items.length>5000)throw new Error('每个工程组最多保留 5,000 个图元。');
    if(!sameGroup||(!g.rot&&!same(g.items,old.items)))g.bounds=rectangularBounds(g.items);
    groups.push(g);
  }
  p.design={...p.design,seed:num(doc.seed),label:p.design?.label||asText(doc.meta?.strategy)||'本地稿',grid,groups,signature:p.design?.signature||{positions:[],count:groups.length},stats:p.design?.stats||{}};
  const template=asText(doc.meta?.strategyId);
  if(/^[a-z][a-z0-9:_-]{0,79}$/.test(template)){
    p.design.signature.structure=template;
    if(doc.grid?.locked)p.design.stats.lockedGridTemplate=template;
    if(doc.meta?.strategy)p.design.label=asText(doc.meta.strategy);
  }
  const meta=Object.fromEntries(Object.entries(doc.meta||{}).filter(([k])=>!['piankeRoot','piankePage','piankeFavorite'].includes(k)));
  const extra={};for(const k of ['mode','reference','referenceImage','fontPair','spacing','fonts','video'])if(doc[k]!=null)extra[k]=copy(doc[k]);
  p.studioLocal={v:1,meta:copy(meta),extra,fields:copy(fields),copyBaseline:copy(p.copy)};
  return p;
}
export function exportPianke(doc){
  const root=doc.meta?.piankeRoot;
  const deck=doc.candidates||[];if(deck.length>12)throw new Error('原工程系列最多保存 12 页，请减少候选页后再导出。');
  const idx=Number.isInteger(doc.activeCandidate)?doc.activeCandidate:root?.seriesIndex;
  const page=encodePage(doc),series=deck.map(encodePage);
  // A work may carry favorites beyond its series. Keep them, while updating the ones edited in this work.
  const favorites=new Map((root?.favorites||[]).map(p=>[favoriteKey(p),copy(p)]));
  const local=deck.map((d,i)=>[d,series[i]]);
  if(Number.isInteger(idx)&&idx>=0&&idx<deck.length&&typeof doc.meta?.favorite==='boolean')local.splice(idx,1);
  local.push([doc,page]);
  for(const [d,p] of local){
    if(typeof d.meta?.favorite!=='boolean')continue;
    const former=d.meta.piankeFavorite;
    const key=favoriteKey(p);
    if(former&&former!==key)favorites.delete(former);
    if(d.meta.favorite)favorites.set(key,copy(p)); else favorites.delete(key);
  }
  if(favorites.size>24)throw new Error('原工程保留的收藏和当前新增收藏合计超过 24 页，请减少收藏后再导出。');
  return {...copy(root?.header||{}),format:'pianke-studio',version:1,title:asText(doc.name)||'未命名海报',
    page,series,seriesIndex:Number.isInteger(idx)&&idx>=0&&idx<deck.length?idx:-1,favorites:[...favorites.values()]};
}
