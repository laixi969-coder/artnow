// Run in the installed whole/ tree. Units are page pixels except the luminance reader.
import assert from 'node:assert/strict';
import { fitHeadings, finishLayout, tunePlainDraft } from '../site/styles/visual-layout.js';
import { applyStyleInk } from '../site/styles/palette.js';

function group(role,x,y,w,h,color='#111111') {
  const bounds={x,y,w,h};
  return {bounds,roles:[role],items:[{kind:'text',role,value:role,color,x,y:y+h,fontSize:h,box:{...bounds}}]};
}
function page(...groups) {
  return {width:1000,height:1400,paper:'#FFFFFF',color:{hex:'#111111'},design:{groups,stats:{}}};
}
const title=()=>group('title',50,80,280,100);
const sparse=[title(),group('date',690,1250,180,32)];
tunePlainDraft(sparse,1000,1400,'#FFFFFF');
const mark=sparse[2].items[0];
assert.equal(mark.kind,'rule');
assert.ok(mark.y>180 && mark.y<1250 && mark.x===50);
const quiet=[title(),group('date',50,215,180,32)];
tunePlainDraft(quiet,1000,1400,'#FFFFFF');
assert.equal(quiet.length,2);

const texture=(x,y)=> (Math.floor(x*53)+Math.floor(y*43))%2 ? 1 : 0;
for (const art of ['bleed','photo']) {
  const p=page(title());
  const {plan,sample}=finishLayout(p,texture,{art});
  assert.equal(sample(.15,.1),1);
  assert.ok(plan);
  if (art==='photo') {
    assert.ok(plan.rect.w===plan.rect.h && plan.rect.w<1 && plan.rect.y>180/1400);
  } else {
    assert.ok(plan.rect.w*plan.rect.h<.1);
    assert.equal(sample(.5,.5),texture(.5,.5));
  }
  const protectedPage=page(title());
  protectedPage.zones=[{points:[{x:0,y:0},{x:500,y:0},{x:500,y:300}]}];
  assert.equal(finishLayout(protectedPage,texture,{art}).plan,undefined);
}
const side=[title(),group('zh',90,400,185,54)];
fitHeadings(side,1000,1400,'catalog','right');
const b=side[1].bounds;
assert.equal(b.x+b.w,330);
assert.ok(b.y>180 && b.y<240);
assert.deepEqual(side[1].items[0].box,b);
const separated=[title(),group('zh',50,410,180,48)];
fitHeadings(separated,1000,1400,'native');
assert.ok(separated[1].bounds.y<250);
const blocked=[title(),group('zh',50,410,180,48),group('note',50,195,240,70)];
fitHeadings(blocked,1000,1400,'native');
assert.equal(blocked[1].bounds.y,410);

const p=page(title(),group('zh',50,200,200,96),group('date',50,420,150,30));
finishLayout(p,()=>1);
const colors=p.design.groups.map(g=>g.items[0].color);
assert.equal(colors[0],colors[2]);
assert.notEqual(colors[1],colors[0]);
const dark=page(title(),{...group('date',50,420,150,30),locked:true});
finishLayout(dark,()=>0);
const [headline,date]=dark.design.groups;
assert.equal(headline.items[0].color,'#FFFEF5');
assert.equal(date.items[0].color,'#111111');
dark.design.signature={styleId:'fashion'};
applyStyleInk(dark.design,false);
assert.equal(headline.items[0].color,'#FFFEF5');
applyStyleInk(dark.design,true);
assert.equal(headline.items[0].color,undefined);
const manual=page(title());
finishLayout(manual,()=>0,{fixedInk:()=>true});
assert.equal(manual.design.groups[0].items[0].color,'#111111');
console.log('PASS 七种手法、右对齐、避让、手选色、锁定与无须调整的稿件');

import { suggest } from '../site/styles/canvas-design.js';
import { report } from '../site/styles/design-reports.js';
import { stylePrompt } from '../site/styles/style-prompt.js';
for (const [typeStyle,method] of Object.entries({industrial:'方块点缀',clay:'圆点点缀',brutal:'线条点缀'})) {
  const v=page(title(),group('date',690,1250,180,32));
  v.design.signature={typeStyle};
  const {plan}=finishLayout(v,()=>1,{art:'type'});
  assert.equal(plan.marks.length,3);
  assert.deepEqual(v.design.stats.layoutMethods,[method]);
}
const catalog=page(title(),group('zh',50,410,260,94));
catalog.copy={title:'NACRE',zh:'贝光灯'};
const firstMethod=fitHeadings(catalog.design.groups,1000,1400,'catalog','right');
catalog.design.stats.layoutMethods=[firstMethod];
finishLayout(catalog,()=>1);
const {layoutMethods}=catalog.design.stats;
assert.deepEqual(layoutMethods,['产品文字整合','文字虚实']);
assert.equal(suggest(catalog,{}),'visual_hierarchy');
assert.equal(suggest(catalog,{warning:'反差偏低'}),'material_guide');
assert.equal(report('visual_hierarchy',{page:catalog,quality:{}}).blocks[0].text,layoutMethods.join('、'));
const opts={width:1000,height:1400,layoutStyle:'fashion',composition:'catalog',layoutMethods,fields:catalog.copy};
const prompt=stylePrompt('original',opts);
assert.match(prompt,/沿产品外缘/);
assert.doesNotMatch(prompt,/贝光灯|NACRE/);
assert.doesNotMatch(stylePrompt('surreal',opts),/沿产品外缘/);
console.log('PASS 三类点缀、组合排版、校样、风险优先、同风格提示与换风格隔离');
