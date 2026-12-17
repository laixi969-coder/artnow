// Run from the installed workbench. Exercise regrouping without random layout seeds.
import assert from 'node:assert/strict';
import {carryDrawColors} from '../site/styles/draw-fonts.js';

const blue = '#1E6BFF', red = '#FF5A1F', black = '#11110F';
const row = (line,value) => ({kind:'text',line,value,color:black});
const group = (...items) => ({items});
const state = {
  color:{mode:'auto'}, copy:{},
  groups:[
    {...group(row('f:title','OPEN AIR')),color:blue},
    {...group(row('f:date','2026')),color:red,autoInk:true},
    group({...row('caption','露天放映'),spans:[{from:1,to:3,color:red}]})
  ]
};
const original = structuredClone(state);
const merged = {groups:[
  group(row('f:title','OPEN'),row('f:title','AIR'),row('f:date','2026')),
  group(row('caption','露天'),row('caption','放映'))
]};
carryDrawColors(state,merged);
assert.deepEqual(state,original);
assert.deepEqual(merged.groups[0].items.map(i=>i.color),[blue,blue,black]);
assert.deepEqual(merged.groups[1].items.map(i=>i.spans),[
  [{from:1,to:2,color:red}],[{from:0,to:1,color:red}]
]);
const split = {groups:[
  group(row('f:date','2026')), group(row('caption','露天放映')), group(row('f:title','OPEN AIR'))
]};
carryDrawColors({...state,...merged},split);
assert.equal(split.groups[0].items[0].color,black);
assert.deepEqual(split.groups[1].items[0].spans,[{from:1,to:3,color:red}]);
assert.equal(split.groups[2].color,blue);
assert.equal(split.groups[2].items[0].color,undefined);
console.log('PASS 拆行合行、混合分组、局部字色、自动色隔离与原稿保护');
