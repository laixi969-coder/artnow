import assert from 'node:assert/strict';
import {generateLayout} from './layout.js';
import {contains,footprint,overlaps,rect} from './geometry.js';
import {keyText} from './typography.js';

const fields={title:'FIELD NOTES',zh:'观潮手记',brand:'海岸观察组',brandEn:'TIDE STUDIO',note:'潮汐、标本与现场笔记。',
  date:'2024—2026',contact:'hello@tide.example',works:'海岸观察 / 视觉记录'};
const options={width:1920,height:1080,fields,seed:1};
function accepted(params){const doc=generateLayout(params);assert.equal(doc.meta.accepted,true,doc.meta.reason);return doc;}
const textElements=doc=>doc.elements.filter(e=>e.type==='text'&&!e.hidden);
function complete(doc,copy) {
  for(const [key,value] of Object.entries(copy)) if(typeof value==='string'&&value.trim()){
    const el=textElements(doc).find(e=>e.field===key);assert.ok(el,'缺失字段 '+key);assert.equal(keyText(el.text),keyText(value),key);
  }
}
const first=accepted(options);
assert.deepEqual(first,accepted(options));
assert.equal(first.meta.strategyId,'low-title');
for(const [width,height] of [[1920,1080],[1080,1440],[420,420]]) {
  const strategies=new Set();
  let previous;
  for(let seed=1;seed<=12;seed++) {
    const doc=accepted({...options,width,height,seed,previous});
    complete(doc,fields);strategies.add(doc.meta.strategyId);
    const text=textElements(doc);
    for(const e of text) assert.ok(contains(rect(0,0,width,height),footprint(e)),e.field);
    for(let i=0;i<text.length;i++)for(let j=0;j<i;j++)assert.ok(!overlaps(footprint(text[i]),footprint(text[j])),text[i].field+' / '+text[j].field);
    previous=doc;
  }
  assert.equal(strategies.size,12);
}
const grid={locked:true,columns:8,margin:64,gutter:12};
const snapped=accepted({...options,grid});assert.equal(snapped.meta.yLines.length,17);assert.equal(snapped.meta.columns,8);
const immutable={id:'stamp',type:'shape',role:'stamp',shape:'circle',x:125,y:124,w:100,h:100,fill:'#555555',locked:true};
const prev={...first,elements:[...first.elements,immutable]};
const frozen=JSON.stringify(prev);
const withLock=accepted({...options,seed:3,previous:prev});assert.deepEqual(withLock.elements.find(e=>e.id==='stamp'),immutable);
assert.equal(JSON.stringify(prev),frozen);
for(const bad of [{grid:{...grid,margin:601}},{zones:[{x:0,y:0,w:1920,h:1080}]},{grid,previous:prev}]){
  const doc=generateLayout({...options,previous:prev,...bad});assert.equal(doc.meta.accepted,false);assert.ok(doc.meta.reason);
  assert.deepEqual(doc.elements,prev.elements);
}
const original=first.elements.find(e=>e.field==='title');
const revisited=accepted({...options,seed:2,previous:{...first,elements:first.elements.map(e=>e===original?{...e,text:'NEW NOTES'}:e)}});
assert.equal(keyText(revisited.elements.find(e=>e.field==='title').text),'NEWNOTES');
const manual={id:'manual-x',type:'text',role:'text',text:'自己写的那一行',x:50,y:50,w:200,h:40,fontSize:24};
const fromBlank=accepted({...options,fields:{},previous:{elements:[manual]}});
assert.equal(fromBlank.elements[0].id,manual.id);assert.equal(keyText(fromBlank.elements[0].text),keyText(manual.text));
assert.equal(accepted({...options,fields:{}}).elements.length,0);
const long='潮汐与测绘记录，抵达港湾。'.repeat(95);
const essay=accepted({width:600,height:800,fields:{note:long}});complete(essay,{note:long});
const withURL=accepted({width:480,height:720,fields:{title:'目录',contact:'example.com/'+ 'a'.repeat(130)}});
assert.equal(keyText(withURL.elements.find(e=>e.field==='contact').text),'example.com/'+'a'.repeat(130));
const facts={title:'夏季巡演',extra:[{role:'date',text:'六月三日'},{role:'venue',text:'苏州剧院'},{role:'date',text:'六月四日'},{role:'venue',text:'上海礼堂'}]};
const schedule=accepted({...options,fields:facts,grid});
const ordered=schedule.elements.filter(e=>e.field?.startsWith('extra-'));
assert.deepEqual(ordered.map(e=>e.text),facts.extra.map(v=>v.text));
assert.deepEqual(ordered.map(e=>e.y),ordered.map(e=>e.y).toSorted((a,b)=>a-b));
const sw=20,sh=20,data=new Uint8ClampedArray(4*sw*sh);
for(let k=0;k<sw*sh;k++)data.set(k%sw<10?[19,21,28,255]:[248,244,236,255],k*4);
const photo={src:'data:image/png;base64,fixture',width:900,height:1200,samples:{width:sw,height:sh,data}};
for(const [zone,expected] of [[rect(0,0,460,1200),'#11110f'],[rect(440,0,460,1200),'#fffef1']]) {
  const doc=accepted({width:900,height:1200,fields:{title:'FIELD NOTES',note:'随岸观察'},background:photo,zones:[zone]});
  assert.equal(doc.meta.photoSampled,true);assert.equal(doc.elements[0].type,'image');
  for(const t of textElements(doc)){assert.ok(!overlaps(footprint(t),zone));assert.equal(t.color,expected);}
}
// Check rendered geometry, since a new candidate ID can still repeat the previous layout.
const geometry=doc=>JSON.stringify(textElements(doc).map(e=>[e.field,e.x,e.y,e.w,e.h,e.fontSize]));
for(const textured of [false,true]){
  const rgba=Array.from(data,(_,i)=>i%4===3?255:textured?(Math.floor(i/4)%2)*255:240);
  const background={...photo,samples:{width:sw,height:sh,data:rgba}};
  const params={width:900,height:1200,fields,background};
  const batch=new Set();
  let previous;
  for(let seed=0;seed<6;seed++){
    batch.add(geometry(accepted({...params,seed})));
    const next=accepted({...params,previous,seed});
    if(previous)assert.notEqual(geometry(next),geometry(previous));
    assert.equal(next.elements[0].src,background.src);
    complete(next,fields);
    previous=next;
  }
  assert.ok(batch.size>=3,'照片候选应包含不同构图');
}
const reference={width:400,height:500,elements:[{id:'a',type:'text',role:'memo',x:25,y:40,w:125,h:22,fontSize:18,text:'盛夏阅读节',color:'#222222'},
  {id:'b',type:'text',role:'memo',x:195,y:383,w:135,h:29,fontSize:21,text:'另一组文本',color:'#222222'}]};
const rr=accepted({width:400,height:500,reference});
const rr2=accepted({width:400,height:500,reference,previous:rr,seed:2});
assert.equal(rr.meta.strategyId,'ref-original');assert.notEqual(rr2.meta.strategyId,rr.meta.strategyId);
assert.deepEqual(textElements(rr).map(e=>e.text),textElements(rr2).map(e=>e.text));
assert.notDeepEqual(textElements(rr).map(e=>[e.x,e.y]),textElements(rr2).map(e=>[e.x,e.y]));
const referencePositions = new Set();
let currentReference = rr;
for (let draw = 0; draw < 12; draw++) {
  const items = textElements(currentReference);
  referencePositions.add(JSON.stringify(items.map(e => [e.x,e.y])));
  assert.deepEqual(items.map(e => e.text), reference.elements.map(e => e.text));
  currentReference = accepted({width:400,height:500,reference,previous:currentReference,seed:draw+1});
}
assert.equal(referencePositions.size,12);
const augmented=accepted({width:400,height:500,reference,fields:{title:'新增说明'}});
assert.deepEqual(new Set(textElements(augmented).map(e=>keyText(e.text))),new Set(['新增说明','盛夏阅读节','另一组文本']));
console.log('通过：多画幅与十二种构图、确定性、无交叠、锁定与回退、完整长文、场次读序、照片取色、参考全稿与新增字段。');
