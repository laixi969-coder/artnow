// Run under whole/checks without a model server, personal skills or Codex.
import assert from 'node:assert/strict';
import { renderDesign } from '../render-design.mjs';
import { posterPlan, artDirection } from '../site/styles/poster-plan.js';
import { reviewPoster, posterNotes } from '../site/styles/poster-review.js';
import { fitHeadings } from '../site/styles/visual-layout.js';
import { inspect, shortlist } from '../site/styles/ranking.js';

const sample=()=>1;
const brief={title:'海岸音乐节',zh:'COAST LIVE',date:'06.08',extras:[]};
const concept=posterPlan(brief,'editorial','native');
assert.equal(concept.focus,'event');
assert.equal(posterPlan(brief,'editorial','catalog').focus,'event');
assert.equal(posterPlan(brief,'editorial','native',true).profile,null);
assert.equal(posterPlan({title:'小城之春'}).profile.lines,'小城\n之春');
assert.equal(posterPlan({title:'观海'}).profile.example,'C026');
assert.notEqual(artDirection(brief),artDirection({title:'新品香水'}));
assert.ok(!artDirection(brief).includes(brief.title));
const draft=title=>renderDesign({width:1080,height:1440,seed:2,copy:{...brief,title}}).drafts[0].design;
const first=draft(brief.title), second=draft('山水来信');
const headline=d=>d.groups.flatMap(g=>g.items).find(i=>i.role==='title');
assert.notEqual(headline(first).family,headline(second).family);
assert.equal(posterNotes(first.stats).length,5);
const text=(role,x,y,w,h)=>{
  const box={x,y,w,h};
  return {bounds:box,roles:[role],items:[{kind:'text',role,line:'f:'+role,value:brief[role],
    x,y:y+h,box:{...box},fontSize:h}]};
};
function event() {
  return {width:1000,height:1400,color:{hex:'#111111'},copy:structuredClone(brief),design:{
    groups:[text('title',50,50,500,100),text('zh',50,390,200,36),text('date',800,1200,150,20)],
    signature:{styleComposition:'native'},stats:{posterPlan:concept,layoutMethods:[]}}};
}
const gap=focus=>{
  const groups=event().design.groups;
  fitHeadings(groups,1000,1400,'native','left',focus);
  return groups[1].bounds.y;
};
assert.ok(gap('product') < gap('poetry'));
const review=p=>reviewPoster(p,sample,inspect(p,sample),true);
const clean=event(), quality=review(clean);
assert.equal(quality.reviewRisk,0);
assert.equal(clean.design.groups[2].items[0].fontSize,25);
assert.deepEqual(clean.copy,brief);
const saved=structuredClone(clean);
review(clean);
assert.deepEqual(clean,saved);
for (const key of ['locked','manual','placed','hidden']) {
  const fixed=event(), date=fixed.design.groups[2];
  date[key]=true;
  review(fixed);
  assert.equal(date.items[0].fontSize,20);
}
const blocked=event();
blocked.zones=[{points:[{x:774,y:1190},{x:800,y:1190},{x:800,y:1250}]}];
const risk=review(blocked);
assert.ok(risk.reviewRisk>0);
assert.equal(blocked.design.groups[2].items[0].fontSize,20);
const ranked=shortlist([{project:{page:blocked},quality:risk},{project:{page:clean},quality}],1);
assert.equal(ranked[0].project.page,clean);
console.log('PASS 离线起稿、创意与字形、构图间距、审稿修正、保护层与优先选稿');

// A high novelty score must not win back a broken parallel clause.
function reading(lines) {
  const page=event();
  const title=lines.join('');
  page.copy.title=title;
  page.design.stats.posterPlan=posterPlan(page.copy,'type','native');
  const lead=page.design.groups[0];
  lead.items=lines.map((value,i)=>({...text('title',50,50+i*80,300,70).items[0],value}));
  lead.bounds.h=lines.length*80;
  return {project:{page},quality:review(page)};
}
const verse=reading(['山与川','日与月','你与我']);
const broken=reading(['山与川日与','月你与我']);
assert.ok(!verse.quality.error && !broken.quality.error);
assert.ok(broken.quality.reviewRisk>verse.quality.reviewRisk);
assert.equal(shortlist([broken,verse],1)[0].project.page,verse.project.page);
const crossed=event();
crossed.design.signature.artFrame={window:[.04,.02,.4,.23]};
assert.ok(review(crossed).reviewRisk>quality.reviewRisk);
console.log('PASS 陌生并列标题保留整句，压住主图的稿件降级');
