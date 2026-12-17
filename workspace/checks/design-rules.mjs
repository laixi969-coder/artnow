// Node 22+ in whole/. Pure, offline acceptance of the design reports and layer contract.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { breakLines } from '../site/styles/line-break.js';
import { grid, proof, titleWidth, typesetLines } from '../site/styles/editable-type.js';
import { exclusions, interfaceReview, narrow, report, resolve } from '../site/styles/design-reports.js';

const methods = JSON.parse(fs.readFileSync(new URL('../skills/design/methods.json', import.meta.url)));
assert.equal(new Set(methods.map((m) => m.id)).size, 7);
for (const method of methods) {
  for (const term of [method.name, ...method.match])
    assert.deepEqual(resolve(methods, '请为咖啡店做' + term), [method.id.slice('custom_ojo_'.length)]);
  assert.deepEqual(resolve(methods, '不用' + method.name), []);
}
for (const generic of ['海报设计', '排版', '一张咖啡店海报', '文案', '帮我改配色', '视觉风格', '空白页面'])
  assert.deepEqual(resolve(methods, generic), []);
assert.deepEqual(resolve(methods, '不要跨幅重排，只做中文排版'), ['cjk_typesetting']);
assert.equal(resolve(methods, '网格间距与跨幅重排、SVG 排样').length, 2);

const frame = { left: 72, right: 72, columns: 6, gutter: 24, span: 3 };
assert.equal(titleWidth(328, 16, 16, 64, 12), 220);
assert.deepEqual(grid(1080, frame), { column: 136, spanWidth: 456, total: 1080 });
assert.equal(grid(1920, { ...frame, left: 88, right: 88, columns: 4 }).column, 418);
assert.throws(() => grid(328, { ...frame, span: 7 }));
assert.throws(() => titleWidth(60, 16, 16, 64, 12));

const words = '  冰拿铁（加冰）¥ 28.50元，NORTH BANK X-200 500ml。';
const broken = breakLines(words, 11, (s) => [...s].length, ['NORTH BANK']);
assert.equal(broken.join(''), words);
for (const token of ['¥ 28.50元', 'NORTH BANK', 'X-200', '500ml'])
  assert(
    broken.some((row) => row.includes(token)),
    token,
  );
assert(broken.every((s) => !/^([，。）])|[（]$/u.test(s)));
assert.deepEqual(
  breakLines('双份浓缩，鲜奶与冰。', 8, (s) => s.length),
  ['双份浓缩，', '鲜奶与冰。'],
);
const originals = ['北岸咖啡', '冰拿铁', '¥28.50', '双份浓缩，鲜奶与冰。'];
const params = { width: 1080, height: 1440, originals, lead: 1, avoid: [[570, 150, 450, 900]] };
const { doc, svg } = typesetLines(params);
assert.equal(doc.layers.map((l) => l.text).join(''), originals.join(''));
assert.equal(svg.match(/<text /g).length, doc.layers.length);
assert.equal(proof(doc, originals), svg);
assert.deepEqual(typesetLines(params).doc, doc);
assert(
  doc.layers.every((l) => l.y + 1.2 * l.size <= 150 || l.y >= 1050 || l.x + l.w <= 570 || l.x >= 1020),
);
assert.match(
  typesetLines({ ...params, avoid: [], originals: ['<a> & b'], lead: 0 }).svg,
  /&lt;a&gt; &amp; b/,
);
const defaced = (change) => {
  const invalid = structuredClone(doc);
  change(invalid, invalid.layers[0]);
  assert.throws(() => proof(invalid, originals));
};
defaced((d, l) => (l.text = '北 岸咖啡'));
defaced((d, l) => (l.text += ' \n'));
defaced((d, l) => (l.color = 'red" onclick="'));
defaced((d, l) => (l.w = 4));
defaced((d, l) => (l.x = 1080));
defaced((d, l) => (l.y = d.layers[1].y));
defaced((d, l) => (l.x = 590));
defaced((d) => d.layers.pop());
defaced((d) => (d.avoid = [[0, 0, Infinity, 5]]));
const two = typesetLines({ ...params, originals: ['¥', '28.50'] }).doc;
assert.throws(() => proof(two, ['¥28.50']), /断行/);
for (const bad of [
  { width: 0 },
  { height: undefined },
  { originals: [] },
  { originals: Array(25).fill('茶') },
  { avoid: [[0, 0, 1080, 1440]] },
  { avoid: [[-1, 0, 1, 2]] },
])
  assert.throws(() => typesetLines({ ...params, ...bad }));
const next = { width: 1920, height: 1080, avoid: [[0, 0, 300, 1080]] };
const reflow = report('grid_reflow', { originals, frame, sizes: [params, next] });
assert.equal(reflow.blocks.filter((b) => b.rows).length, 2);
assert(reflow.blocks[3].rows.slice(1).every(([, x]) => x >= 300));
assert.throws(() =>
  report('grid_reflow', { originals, frame, sizes: [params, { ...next, avoid: [[0, 0, 1920, 1080]] }] }),
);
assert.deepEqual(
  exclusions({
    zones: [
      {
        points: [
          { x: 0, y: 0 },
          { x: 45, y: 10 },
          { x: 0, y: 20 },
        ],
      },
    ],
    design: { groups: [{ locked: true, dx: 3, dy: 4, bounds: { x: 1, y: 2, w: 3, h: 4 } }] },
  }),
  [
    [0, 0, 45, 20],
    [4, 6, 3, 4],
  ],
);
const cjk = narrow({
  width: 328,
  left: 16,
  right: 16,
  gap: 12,
  price: 64,
  size: 24,
  originals,
  measure: (s, size) => s.length * size,
});
assert.equal(cjk[1].rows[2][0], '价格');
assert(cjk[1].rows[2].includes('¥28.50'));
assert(!cjk[1].rows[2].includes('通过'));
const task = { entry: '画布', action: '批量导出', goal: '显示文件名', retain: '已选画板' };
const states = interfaceReview(task);
assert.match(states[1].text, /仅有任务描述/);
assert.deepEqual(
  states.find((b) => b.title === '建议状态表').rows.map((r) => r[0]),
  ['空白', '就绪', '处理中', '成功', '失败', '重试'],
);
assert.match(JSON.stringify(states), /保留已选画板/);
assert.match(JSON.stringify(states), /减少动态/);
assert.equal(interfaceReview({ ...task, screenCount: 2 }, { 图1: '初始', 图2: '等待' })[2].rows.length, 2);
console.log('PASS 7 个方法、拒绝泛词与否定、窄版断行、跨幅反算、状态表、保护区与 SVG 负例');
