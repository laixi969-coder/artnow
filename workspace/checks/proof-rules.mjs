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
