import {gridGeometry, html} from './artwork.js';
import {zoneRects} from './engine/geometry.js';

const EPS = 1e-8;
const layers = {
  primary: {name:'主标题', color:'#a12e21'},
  secondary: {name:'副标题', color:'#155d91'},
  detail: {name:'细节文字', color:'#2b6653'},
  visual: {name:'图形 / 图像', color:'#735387'}
};
const number = (n, fallback=0) => Number.isFinite(+n) ? +n : fallback;
const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
const fmt = n => String(Math.round(n*1000)/1000);
const svgPoints = p => p.map(([x,y])=>fmt(x)+','+fmt(y)).join(' ');
const textLayer = e => e.type==='text'||e.type==='pathText';
const joined = (a,b) => a ? {x:Math.min(a.x,b.x),y:Math.min(a.y,b.y),r:Math.max(a.r,b.r),b:Math.max(a.b,b.b)} : {...b};
const boxOf = p => p.reduce((a,[x,y])=>joined(a,{x,y,r:x,b:y}),null);
const rectOf = box => box && {x:box.x,y:box.y,w:box.r-box.x,h:box.b-box.y};
const boxCorners = b => [[b.x,b.y],[b.r,b.y],[b.r,b.b],[b.x,b.b]];
const rectSvg = r => 'x="'+fmt(r.x)+'" y="'+fmt(r.y)+'" width="'+fmt(r.w)+'" height="'+fmt(r.h)+'"';

function area(poly) {
  let twice=0;
  for(let i=0;i<poly.length;i++) {
    const [x,y]=poly[i], [u,v]=poly[(i+1)%poly.length];
    twice+=x*v-y*u;
  }
  return Math.abs(twice)/2;
}

function clip(poly,axis,edge,keepGreater) {
  if(!poly.length)return [];
  const output=[];
  let a=poly.at(-1),prev=keepGreater?a[axis]>=edge:a[axis]<=edge;
  for(const b of poly) {
    const inside=keepGreater?b[axis]>=edge:b[axis]<=edge;
    if(inside!==prev) {
      const t=(edge-a[axis])/(b[axis]-a[axis]);
      const point=[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
      point[axis]=edge;output.push(point);
    }
    if(inside)output.push(b);
    a=b;prev=inside;
  }
  return output;
}

function clipBox(poly,b) {
  let cut=clip(poly,0,b.x,true);
  cut=clip(cut,0,b.r,false);
  cut=clip(cut,1,b.y,true);
  return clip(cut,1,b.b,false);
}

function frameOf(e) {
  if(![e.x,e.y,e.w,e.h].every(Number.isFinite))return null;
  const cx=e.x+e.w/2,cy=e.y+e.h/2;
  const w=Math.abs(e.w);
  const h=e.type==='shape'&&e.shape==='line'?Math.max(1,number(e.strokeWidth,2)):Math.abs(e.h);
  if(w<=0||h<=0)return null;
  const angle=((number(e.rotation)%180)+180)%180,rad=angle*Math.PI/180;
  const c=Math.cos(rad),s=Math.sin(rad);
  const poly=[[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]].map(([x,y])=>[cx+x*c-y*s,cy+x*s+y*c]);
  return {poly,box:boxOf(poly),key:[cx,cy,w,h,angle].join('/'),axis:angle%90===0};
}

function levelOf(el,maxSize) {
  if(!textLayer(el))return 'visual';
  const role=String(el.role||el.field||'').toLowerCase(), group=el.group;
  if(group==='headline'||/^(title|headline|lead|主标题)$/.test(role))return 'primary';
  if(group==='subhead'||/^(zh|subtitle|subhead|deck|副标题)$/.test(role))return 'secondary';
  if(/^caption-/.test(group)||/^(brand|branden|note|body|date|dates|time|venue|location|event|contact|works|caption|credit|署名|日期|地点|正文)$/.test(role))return 'detail';
  const size=number(el.fontSize);
  if(maxSize>0&&size>=maxSize*.86)return 'primary';
  return maxSize>0&&size>=maxSize*.48?'secondary':'detail';
}

function collect(doc) {
  doc=doc||{};
  const width=Math.max(0,number(doc.width)),height=Math.max(0,number(doc.height)),page={x:0,y:0,r:width,b:height};
  const margin=width&&height?gridGeometry({...doc,width,height}).margin:0;
  const safeBounds={x:margin,y:margin,w:width-2*margin,h:height-2*margin};
  const groups=new Map(),frames=[],unique=new Map();
  let content=null,outsideSafe=0,maxSize=0;
  for(const [index,el] of (Array.isArray(doc.elements)?doc.elements:[]).entries()) {
    if(!el||el.hidden||number(el.opacity,1)<=0||['background','paper','reading-panel'].includes(el.role))continue;
    const isText=textLayer(el);
    if(isText?!String(el.text??'').trim():!['image','shape'].includes(el.type))continue;
    const frame=frameOf(el);
    if(!frame)continue;
    const b=frame.box;
    if(el.type==='image'&&el.src&&el.src===doc.background?.src&&frame.axis&&b.x<=EPS&&b.y<=EPS&&b.r>=width-EPS&&b.b>=height-EPS)continue;
    if(b.r<=0||b.x>=width||b.b<=0||b.y>=height||!width||!height)continue;
    if(b.x<-EPS||b.y<-EPS||b.r>width+EPS||b.b>height+EPS) {
      frame.poly=clipBox(frame.poly,page);
      if(frame.poly.length<3||area(frame.poly)<EPS)continue;
      frame.box=boxOf(frame.poly);
    }
    if(b.x<margin-EPS||b.y<margin-EPS||b.r>width-margin+EPS||b.b>height-margin+EPS)outsideSafe++;
    frames.push({el,frame,index});content=joined(content,frame.box);
    if(isText){
      maxSize=Math.max(maxSize,number(el.fontSize));
      const old=unique.get(frame.key);
      if(old)old.count++;
      else unique.set(frame.key,{...frame,count:1});
    }
  }
  const ranks=Object.keys(layers);
  for(const {el,frame,index} of frames) {
    const member=String(el.id??index),named=el.group!==undefined&&el.group!==null&&el.group!=='';
    const id=named?'group:'+String(el.group):'layer:'+member;
    const tier=levelOf(el,maxSize),label=String(el.name||el.role||'').trim();
    if(!groups.has(id))groups.set(id,{id,level:tier,box:null,members:[],frames:[],names:[]});
    const g=groups.get(id);
    if(ranks.indexOf(tier)<ranks.indexOf(g.level))g.level=tier;
    g.box=joined(g.box,frame.box);g.members.push(member);g.frames.push({frame,tier});
    if(label&&!g.names.includes(label))g.names.push(label);
  }
  return {width,height,margin,safeBounds,outsideSafe,frames,groups:[...groups.values()],text:[...unique.values()],contentBounds:rectOf(content),zones:zoneRects(doc.zones,width,height)};
}

function intersect(a,b) {
  if(a.box.x>=b.box.r-EPS||a.box.r<=b.box.x+EPS||a.box.y>=b.box.b-EPS||a.box.b<=b.box.y+EPS)return false;
  if(a.axis&&b.axis)return true;
  // Positive overlap on each edge normal distinguishes collision from a shared edge.
  for(const poly of [a.poly,b.poly])for(let i=0;i<poly.length;i++) {
    const p=poly[i],q=poly[(i+1)%poly.length],x=p[1]-q[1],y=q[0]-p[0];
    const length=Math.hypot(x,y);
    if(length<EPS)continue;
    let lo=Infinity,hi=-Infinity,left=Infinity,right=-Infinity;
    for(const v of a.poly){const t=v[0]*x+v[1]*y;lo=Math.min(lo,t);hi=Math.max(hi,t);}
    for(const v of b.poly){const t=v[0]*x+v[1]*y;left=Math.min(left,t);right=Math.max(right,t);}
    if(Math.min(hi,right)-Math.max(lo,left)<=EPS*length)return false;
  }
  return true;
}

function countPairs(frames) {
  const ordered=frames.slice().sort((a,b)=>a.box.x-b.box.x);
  let pairs=0;
  for(let i=0;i<ordered.length;i++) {
    const a=ordered[i];
    pairs+=a.count*(a.count-1)/2;
    for(let j=i+1;j<ordered.length&&ordered[j].box.x<a.box.r-EPS;j++) {
      const b=ordered[j];
      if(intersect(a,b))pairs+=a.count*b.count;
    }
  }
  return pairs;
}

function intervals(poly) {
  const result=[];
  for(let i=0;i<poly.length;i++) {
    const [x,y]=poly[i],[r,b]=poly[(i+1)%poly.length],dx=r-x;
    if(Math.abs(dx)<EPS)continue;
    const slope=(b-y)/dx;
    result.push({start:Math.min(x,r),end:Math.max(x,r),slope,offset:y-slope*x});
  }
  return result;
}

function section(x,shapes) {
  const events=[];
  for(const s of shapes) {
    let low=Infinity,high=-Infinity;
    for(const e of s.edges)if(x>=e.start&&x<=e.end) {
      const y=e.slope*x+e.offset;
      low=Math.min(low,y);high=Math.max(high,y);
    }
    if(high>low)events.push([low,s.count],[high,-s.count]);
  }
  events.sort((a,b)=>a[0]-b[0]);
  let depth=0,prev=0,covered=0,overlap=0;
  for(const [y,diff] of events) {
    if(depth>0)covered+=y-prev;
    if(depth>1)overlap+=y-prev;
    depth+=diff;prev=y;
  }
  return [covered,overlap];
}

function axisAreas(pieces) {
  const ys=new Set(),events=[];
  for(const {poly,count} of pieces) {
    const [x,y]=poly[0],[r,b]=poly[2];
    ys.add(y);ys.add(b);
    events.push([x,y,b,count],[r,y,b,-count]);
  }
  const stops=[...ys].sort((a,b)=>a-b),index=new Map(stops.map((y,i)=>[y,i]));
  const length=stops.length*4,depth=new Int32Array(length),once=new Float64Array(length),twice=new Float64Array(length);
  function adjust(node,left,right,from,to,delta) {
    if(from<=left&&right<=to)depth[node]+=delta;
    else {
      const mid=(left+right)>>1;
      if(from<mid)adjust(node*2,left,mid,from,to,delta);
      if(to>mid)adjust(node*2+1,mid,right,from,to,delta);
    }
    const childOnce=right-left>1?once[node*2]+once[node*2+1]:0;
    const childTwice=right-left>1?twice[node*2]+twice[node*2+1]:0;
    const span=stops[right]-stops[left];
    once[node]=depth[node]>0?span:childOnce;
    twice[node]=depth[node]>1?span:depth[node]===1?childOnce:childTwice;
  }
  events.sort((a,b)=>a[0]-b[0]);
  let prev=events[0][0],covered=0,overlap=0;
  for(const [x,y,b,d] of events) {
    covered+=(x-prev)*once[1];overlap+=(x-prev)*twice[1];prev=x;
    adjust(1,0,stops.length-1,index.get(y),index.get(b),d);
  }
  return [covered,overlap,false];
}

function cellAreas(frames,b) {
  const pieces=[],cellSize=(b.r-b.x)*(b.b-b.y);
  let full=0;
  for(const frame of frames){
    const poly=frame.axis?boxCorners({x:Math.max(b.x,frame.box.x),y:Math.max(b.y,frame.box.y),r:Math.min(b.r,frame.box.r),b:Math.min(b.b,frame.box.b)}):clipBox(frame.poly,b);
    const size=area(poly);
    if(size>=cellSize-EPS)full+=frame.count;
    if(full>1)return [cellSize,cellSize,false];
    if(size>EPS)pieces.push({poly,size,count:frame.count,axis:frame.axis});
  }
  if(pieces.length===0)return [0,0,false];
  if(pieces.length===1)return [pieces[0].size,pieces[0].count>1?pieces[0].size:0,false];
  if(pieces.every(p=>p.axis))return axisAreas(pieces);
  for(const piece of pieces)piece.edges=intervals(piece.poly);
  const approximate=pieces.length>48,cuts=new Set([b.x,b.r]);
  if(approximate){
    for(let i=1;i<32;i++)cuts.add(b.x+(b.r-b.x)*i/32);
  }else{
    for(const piece of pieces)for(const [x] of piece.poly)cuts.add(x);
    // Between corners and edge crossings the vertical union length is linear.
    const edges=pieces.flatMap(p=>p.edges);
    for(let i=0;i<edges.length;i++)for(let j=i+1;j<edges.length;j++) {
      const p=edges[i],q=edges[j],d=p.slope-q.slope;
      if(Math.abs(d)<EPS)continue;
      const x=(q.offset-p.offset)/d;
      if(x>Math.max(p.start,q.start)+EPS&&x<Math.min(p.end,q.end)-EPS)cuts.add(x);
    }
  }
  const sorted=[...cuts].sort((a,b)=>a-b);
  let covered=0,overlap=0;
  for(let i=1;i<sorted.length;i++) {
    const left=sorted[i-1],right=sorted[i];
    if(right-left<=EPS)continue;
    const [union,twice]=section((right+left)/2,pieces);
    covered+=union*(right-left);overlap+=twice*(right-left);
  }
  const largest=approximate?pieces.reduce((max,p)=>Math.max(max,p.size),0):0;
  return [clamp(covered,largest,cellSize),clamp(overlap,0,cellSize),approximate];
}

function heatmap(model) {
  const {width,height,text}=model;
  if(!(width&&height))return {cols:0,rows:0,cells:[],covered:0,overlap:0,approximate:false};
  const longest=Math.max(width,height),cols=Math.max(1,Math.round(24*width/longest)),rows=Math.max(1,Math.round(24*height/longest));
  const cw=width/cols,ch=height/rows,bins=Array.from({length:cols*rows},()=>[]);
  for(const f of text) {
    const x0=clamp(Math.floor(f.box.x/cw),0,cols-1),x1=clamp(Math.ceil(f.box.r/cw)-1,0,cols-1);
    const y0=clamp(Math.floor(f.box.y/ch),0,rows-1),y1=clamp(Math.ceil(f.box.b/ch)-1,0,rows-1);
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++)bins[y*cols+x].push(f);
  }
  const cells=[];
  let covered=0,overlap=0,approximate=false;
  for(let i=0;i<bins.length;i++){
    if(!bins[i].length)continue;
    const x=i%cols*cw,y=Math.floor(i/cols)*ch;
    const [a,b,estimated]=cellAreas(bins[i],{x,y,r:x+cw,b:y+ch});
    approximate||=estimated;
    if(a<=EPS)continue;
    cells.push({x,y,w:cw,h:ch,coverage:a/(cw*ch),overlap:b/(cw*ch)});
    covered+=a;overlap+=b;
  }
  return {cols,rows,cells,covered,overlap,approximate};
}

export function diagnosticSummary(doc) {
  const model=collect(doc),map=heatmap(model),page=model.width*model.height;
  const coverage=page?clamp(map.covered/page,0,1):0;
  const groupDetails=model.groups.map(g=>({id:g.id,level:g.level,label:layers[g.level].name,members:g.members,roles:g.names,bounds:rectOf(g.box)}));
  const notes=['覆盖率按画布内文字与路径文字的可编辑外框并集计算，包含字内及行间空白。重叠对数按面积相交计算，接边与画布外部分不计。','空间以可见前景的占位框判断，图形和图版计入，纸张、背景及阅读底色跳过。紫框标出用户指定的避让区。对象间有意设计的叠印也会显示。'];
  if(map.approximate)notes.push('有旋转字框且局部单格超过 48 种不同文字框时，以 32 条剖面估算该格的面积。');
  return {coverage,overlapCoverage:page?clamp(map.overlap/page,0,1):0,occupiedCells:map.cells.length,totalCells:map.cols*map.rows,
    columns:map.cols,rows:map.rows,overlapPairs:countPairs(model.text),groups:groupDetails.length,groupDetails,
    textLayers:model.text.reduce((sum,f)=>sum+f.count,0),outsideSafe:model.outsideSafe,contentBounds:model.contentBounds,safeBounds:model.safeBounds,zoneCount:model.zones.length,
    approximate:map.approximate,description:'字框覆盖 '+(coverage*100).toFixed(1)+'%，画布内有 '+groupDetails.length+' 个前景组。',notes};
}

function label(text,x,y,color,scale) {
  return '<text x="'+fmt(x)+'" y="'+fmt(y)+'" fill="'+color+'" font-family="system-ui, sans-serif" font-size="'+fmt(11/scale)+'" font-weight="650" paint-order="stroke" stroke="#fff" stroke-width="'+fmt(2.8/scale)+'" stroke-linejoin="round">'+html(text)+'</text>';
}

function skeleton(model,scale) {
  let outlines='',captions='';
  for(const group of model.groups) {
    const r=rectOf(group.box),tier=layers[group.level];
    for(const {frame,tier:kind} of group.frames) {
      const color=layers[kind].color;
      outlines+='<polygon points="'+svgPoints(frame.poly)+'" fill="'+color+'" fill-opacity="'+(kind==='primary'?'.26':'.14')+'" stroke="'+color+'" stroke-width="'+fmt(1.1/scale)+'"/>';
    }
    if(group.members.length>1)outlines+='<rect '+rectSvg(r)+' fill="none" stroke="'+tier.color+'" stroke-width="'+fmt(1.45/scale)+'" stroke-dasharray="'+fmt(4/scale)+' '+fmt(2/scale)+'"/>';
    if(r.w*scale>54&&r.h*scale>13) {
      const suffix=group.members.length>1?' · '+group.members.length:'';
      captions+=label(tier.name+suffix,r.x+3/scale,r.y+11/scale,tier.color,scale);
    }
  }
  return '<rect width="100%" height="100%" fill="white" opacity=".7"/>'+outlines+captions;
}

function density(model) {
  const map=heatmap(model);
  let fills='';
  // Blue denotes single-layer coverage. Warm paint records only actual intersections.
  for(const c of map.cells) {
    const rect=rectSvg(c);
    fills+='<rect '+rect+' fill="#1468a1" opacity="'+fmt(.12+.68*c.coverage)+'"/>';
    if(c.overlap>EPS)fills+='<rect '+rect+' fill="#d34918" opacity="'+fmt(.28+.65*Math.sqrt(c.overlap))+'"/>';
  }
  return '<rect width="100%" height="100%" fill="white" opacity=".76"/>'+fills;
}

function maskKey(points) {
  // Stable across redraws, different for multiple boards in the same SVG document.
  let h=2166136261;
  for(let i=0;i<points.length;i++)h=Math.imul(h^points.charCodeAt(i),16777619);
  return 'negative-'+(h>>>0).toString(36);
}

function space(model,scale) {
  const {width,height,safeBounds,contentBounds}=model;
  const points=model.frames.map(({frame})=>svgPoints(frame.poly));
  const zones=model.zones.map(rectSvg);
  const id=maskKey([width,height,...points,...zones].join('|'));
  const page='width="'+fmt(width)+'" height="'+fmt(height)+'"';
  const shapes=points.map(p=>'<polygon points="'+p+'"/>').join('')+zones.map(r=>'<rect '+r+'/>').join('');
  const mask='<defs><mask id="'+id+'" maskUnits="userSpaceOnUse" x="0" y="0" '+page+' style="mask-type:luminance"><rect '+page+' fill="white"/><g fill="black">'+shapes+'</g></mask></defs>';
  let markup=mask+'<rect '+page+' mask="url(#'+id+')" fill="#8edfb2" opacity=".53"/>';
  for(const zone of zones)markup+='<rect '+zone+' fill="#aa7ad0" fill-opacity=".14" stroke="#823dab" stroke-width="'+fmt(1.3/scale)+'" stroke-dasharray="'+fmt(2/scale)+' '+fmt(3/scale)+'"/>';
  markup+='<rect '+rectSvg(safeBounds)+' fill="none" stroke="#007752" stroke-width="'+fmt(1.3/scale)+'" stroke-dasharray="'+fmt(5/scale)+' '+fmt(3/scale)+'"/>';
  if(safeBounds.w*scale>80&&safeBounds.h*scale>22)markup+=label('安全版心',safeBounds.x+3/scale,safeBounds.y+12/scale,'#075a43',scale);
  if(contentBounds) {
    markup+='<rect '+rectSvg(contentBounds)+' fill="none" stroke="#b43a17" stroke-width="'+fmt(1.5/scale)+'"/>';
    if(contentBounds.w*scale>75&&contentBounds.h*scale>22)markup+=label('内容范围',contentBounds.x+3/scale,contentBounds.y+contentBounds.h-4/scale,'#9c3215',scale);
  }
  return markup;
}

export function diagnosticOverlay(doc,mode,scale=1) {
  const names={skeleton:'语义组与文字主次',density:'文字密度与重叠',space:'安全版心与负空间'};
  if(!Object.hasOwn(names,mode))return '';
  const model=collect(doc);
  if(!(model.width&&model.height))return '';
  const zoom=Math.max(.0001,number(scale,1));
  const contents=mode==='skeleton'?skeleton(model,zoom):mode==='density'?density(model):space(model,zoom);
  return '<g data-diagnostic="'+mode+'" pointer-events="none" aria-hidden="true"><title>'+names[mode]+'</title>'+contents+'</g>';
}
