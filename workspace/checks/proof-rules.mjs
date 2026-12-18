// Pure regression cases, run in whole/ after installation.
import assert from 'node:assert/strict';
import { inspect, shortlist } from '../site/styles/ranking.js';
import { library, analyzePixels, mix } from '../site/styles/reference-style.js';
import { redraw } from '../site/styles/proof-board.js';

const text = (role, value, x, y, fontSize) => ({
  kind: 'text',
  role,
  line: 'f:' + role,
  value,
  fontSize,
  x,
  y,
  box: { x, y, w: 40, h: fontSize },
});
const page = {
  width: 200,
  height: 240,
  color: { hex: '#101010', alpha: 1 },
  zones: [],
  copy: { title: '大海', date: '2026', extras: [] },
  design: {
    groups: [text('title', '大海', 10, 10, 20), text('date', '2026', 10, 210, 6)].map((i, id) => ({
      id,
      roles: [i.role],
      items: [i],
      bounds: { ...i.box },
    })),
    signature: { styleComposition: 'native', styleRoles: { title: {}, date: {} } },
    stats: {},
  },
};
const white = () => 1;
const quality = inspect(page, white);
assert.ok(quality.base > 0 && quality.base <= 90);
assert.ok(quality.base > inspect(page, () => 0).base);
assert.match(inspect(page, () => 0).warning, /反差/);
for (const [prop, value, error] of [
  ['x', -12, /画幅/],
  ['y', 210, /重叠/],
]) {
  const broken = structuredClone(page);
  broken.design.groups[0].items[0].box[prop] = value;
  assert.match(inspect(broken, white).error, error);
}
assert.match(inspect({ ...page, copy: { ...page.copy, title: '丢失' } }, white).error, /不完整/);
const original = { project: { page }, sample: white, quality };
assert.equal(shortlist([original, original]).length, 1);
assert.equal(shortlist([original], 6, [original]).length, 0);
const snapshot = structuredClone(page);
const changed = redraw(original, 0, [page.design.groups[0].bounds]);
assert.ok(changed);
assert.deepEqual(changed.project.page.design.groups[1], page.design.groups[1]);
assert.deepEqual(page, snapshot);
const blocked = {
  ...page,
  zones: [
    {
      points: [
        { x: 0, y: 0 },
        { x: 200, y: 0 },
        { x: 200, y: 240 },
        { x: 0, y: 240 },
      ],
    },
  ],
};
assert.equal(redraw({ ...original, project: { page: blocked } }, 0, []), undefined);

const data = new Uint8ClampedArray(32 * 32 * 4);
for (let i = 0; i < 1024; i++)
  data.set(i < 384 ? [255, 255, 255, 255] : i % 2 ? [255, 0, 0, 255] : [0, 0, 0, 255], 4 * i);
const ref = analyzePixels(data, 32);
assert.equal(ref.composition, 'cover');
assert.equal(ref.colors.paper, '#FFFFFF');
assert.equal(ref.colors.accent, '#FF0000');
assert.deepEqual(mix(ref.colors, ref.colors, 0.5), ref.colors);
const storage = new Map();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key) => storage.get(key),
    setItem: (key, value) => storage.set(key, value),
  },
});
const first = library('one'),
  second = library('two');
const preset = { ...ref, name: '海报', effect: 'none', focus: 'auto', draw: 0, plateDraw: 0 };
first.save(preset);
assert.equal(first.read().length, 1);
assert.deepEqual(second.read(), []);
assert.throws(() => first.save(preset), /同名/);
first.remove(preset.name);
assert.deepEqual(first.read(), []);
console.log('PASS 评分、去重、越界与重叠淘汰、局部重抽隔离、参考图取色与留白、风格库账号隔离');

// Widely separated people and a salient object between them share one
// projection. Every automatic mode must keep all three, including extremities.
const {photoFrame,subjectBox,mapPeople}=await import('../site/styles/photo-frame.js');
const edges=[.01,.88].map(x=>({points:[{x,y:.38},{x:x+.1,y:.74}]}));
const subject=subjectBox(edges,[{x:.4,y:.02,w:.31,h:.73}]);
assert.deepEqual(subjectBox([],[]),[0,0,1,1]);
for (const ratio of [.55,1,1.8,3]) for (const aspect of [.56,.75,1,1.78])
  for (const mode of ['native','cover','catalog','detail']) for(let draw=0;draw<13;draw++) {
    const {photo,window}=photoFrame({ratio,box:subject},aspect,mode,draw,'title');
    const [u,v,cw,ch]=photo.crop,[x,y,w,h]=photo.rect;
    assert(u<=.01 && u+cw>=.98 && v<=.02 && v+ch>=.75);
    assert(Math.abs(w*aspect/h-ratio*cw/ch)<1e-6);
    for(const [l,t,a,b] of [window,photo.rect,photo.crop])
      assert(l>=-1e-6 && t>=-1e-6 && a>0 && b>0 && l+a<=1.000001 && t+b<=1.000001);
    for (const z of mapPeople(edges,photo,1,1)) for (const p of z.points)
      assert(p.x>=x && p.x<=x+w && p.y>=y && p.y<=y+h);
  }
const alternative=(rect,risk=0)=>({
  project:{page:{design:{signature:{artFrame:{photo:{rect},window:rect}}}}},
  quality:{...quality,reviewRisk:risk}
});
const top=alternative([0,0,1,.5]),bottom=alternative([0,.5,1,.5]);
const picks=shortlist([top,top,bottom,alternative([0,0,.4,1],1)],2);
assert.deepEqual(picks.map(p=>p.project),[top.project,bottom.project]);
console.log('PASS 原图多人、边缘主体、横竖画幅、识别缺失与同字不同图窗去重');

// Same photo and style, different use. An unrelated topic or conflicting
// subject geometry must keep the original alternatives available.
const {photoIntent}=await import('../site/styles/photo-intent.js');
const pixels=new Uint8ClampedArray(32*32*4);
const scene=(note,box,rgba=pixels,people=[])=>{
  const source={ratio:1.5,box};
  source.intent=photoIntent(source,people,{title:'破晓',note},rgba,32);
  const choose=mode=>photoFrame(source,.75,mode,6,'title');
  assert.equal(choose('catalog').kind,'catalog');
  return choose('native');
};
const wide=[0,.25,1,.45];
const film=scene('毕业放映',wide);
const race=scene('田径比赛',wide);
assert.notEqual(film.name,race.name);
assert.notDeepEqual(film.photo.rect,race.photo.rect);
for(const [note,box] of [['田径比赛',[0,.05,1,.94]],['毕业放映',[0,0,1,.65]]])
  assert.equal(scene(note,box).kind,scene('随笔',box).kind);
const fruit=new Uint8ClampedArray(pixels);
for(let i=0;i<32*32;i++)
  if(Math.hypot((i%32-15.5)/10,(Math.floor(i/32)-15.5)/14)<1)
    fruit.set([205,50,15,255],4*i);
const still=[.16,.02,.68,.96];
assert.equal(scene('周末料理',still,fruit).kind,'platter');
assert.notEqual(scene('周末料理',still,pixels).kind,'platter');
assert.notEqual(scene('周末料理',still,fruit,edges).kind,'platter');
assert.notEqual(scene('周末料理',[0,.02,.68,.96],fruit).kind,'platter');
console.log('PASS 相同取景按主题选构图，边缘人物、偏心主体与不明确的轮廓禁止圆裁');
