// Real editor, disposable account. Only the opt-in run starts local vision.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'),
  path = require('node:path'),
  os = require('node:os');
const { spawn, execFileSync } = require('node:child_process');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const live = process.env.ARTNOW_DESIGN_LOCAL === '1';
async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'artnow-flow-'));
  const dest = process.env.ARTNOW_DESIGN_OUTPUT || dir;
  const srv = spawn('python3', ['-Bu', 'server.py', '--port', '0', '--data-dir', dir], {
    cwd: root,
    env: live ? process.env : { ...process.env, ARTNOW_MODEL_DIR: dir },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let browser, p;
  try {
    const origin = await new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.once('exit', (code) => reject(Error('server exit ' + code)));
      srv.stdout.once('data', (chunk) => resolve(new URL(String(chunk).trim()).origin));
    });
    browser = await chromium.launch({ channel: 'chrome' });
    p = await browser.newPage({ viewport: { width: 1420, height: 926 }, reducedMotion: 'reduce' });
    p.setDefaultTimeout(18000);
    const errors = [],
      calls = [],
      answers = {};
    p.on('pageerror', (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    await p.route(/^https?:/, (route) => {
      const req = route.request(),
        u = new URL(req.url());
      if (u.origin !== origin || ['/v1/images/style', '/v1/copy/from-image'].includes(u.pathname)) {
        errors.push(u.pathname);
        return route.abort();
      }
      if (u.pathname === '/v1/copy/design' && req.method() === 'POST') calls.push(req.postDataJSON().id);
      return route.continue();
    });
    const $ = (s) => p.locator(s);
    const flow = (id) => $('#design-flow #' + id);
    const shot = (name) => p.screenshot({ path: path.join(dest, name + '.png') });
    const poster = $('#poster svg[data-artwork]').first();
    const download = async (id) => {
      const wait = p.waitForEvent('download', { timeout: 60000 });
      await $(id).evaluate((b) => b.click());
      return fs.readFile(await (await wait).path());
    };
    // Read intermediate project snapshots from the browser's export link. Chrome
    // throttles bursts of downloads. Keep file delivery checks on real downloads.
    const page = () =>
      p.evaluate(
        () =>
          new Promise((resolve, reject) => {
            const click = HTMLAnchorElement.prototype.click;
            const timer = setTimeout(() => {
              HTMLAnchorElement.prototype.click = click;
              reject(Error('no project link'));
            }, 10000);
            HTMLAnchorElement.prototype.click = function () {
              if (!this.download.endsWith('.json')) return click.call(this);
              clearTimeout(timer);
              HTMLAnchorElement.prototype.click = click;
              fetch(this.href)
                .then((r) => r.json())
                .then((doc) => resolve(doc.page), reject);
            };
            document.querySelector('#project-export').click();
          }),
      );
    const imageDiff = async (first, second) =>
      p.evaluate(
        async (uris) => {
          const [a, b] = await Promise.all(
            uris.map(async (uri) => {
              const image = await createImageBitmap(await (await fetch(uri)).blob());
              const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d');
              ctx.drawImage(image, 0, 0);
              return ctx.getImageData(0, 0, image.width, image.height);
            }),
          );
          if (a.width !== b.width || a.height !== b.height) throw Error('PNG size changed');
          let pixels = 0,
            max = 0;
          for (let i = 0; i < a.data.length; i += 4) {
            let d = 0;
            for (let j = 0; j < 4; j++) d = Math.max(d, Math.abs(a.data[i + j] - b.data[i + j]));
            if (d) {
              pixels++;
              max = Math.max(max, d);
            }
          }
          return { width: a.width, height: a.height, pixels, max };
        },
        [first, second].map((bytes) => 'data:image/png;base64,' + bytes.toString('base64')),
      );
    const png = async (name) => {
      await $('#save:enabled').waitFor({ state: 'attached' });
      const output = await download('#save');
      assert.equal(output.toString('ascii', 1, 4), 'PNG');
      await fs.writeFile(path.join(dest, name + '.png'), output);
    };
    const review = async (id) => {
      if (!live) return;
      const next = p.waitForResponse(
        (r) => r.url().endsWith('/v1/copy/design') && r.request().method() === 'POST',
        { timeout: 115000 },
      );
      await flow('model').dblclick();
      const result = await (await next).json();
      assert.equal(result.model, 'Qwen3-VL-2B-Instruct', JSON.stringify(result));
      await flow('advice').filter({ hasText: 'Qwen3' }).waitFor();
      assert.equal(result.id, 'custom_ojo_' + id);
      answers[id] = result.result;
      console.log(id, JSON.stringify(result.result));
    };
    await p.request.post(origin + '/local/open?view=refined');
    await p.goto(origin + '/workspace/#styles');
    await $('#design-compose:enabled').waitFor();
    await $('.options summary').click();
    const fields = {
      title: '潮间带',
      zh: '海岸自然观察展',
      brand: 'COASTAL STUDIES   /   06',
      note: '循着潮水退去的痕迹，寻找贝壳生长的年轮。',
      date: '06.08 — 08.24',
    };
    for (const [k, v] of Object.entries(fields)) await $('#brief #' + k).fill(v);
    await $('#brief [type=submit]').click();
    await $('#design-compose:enabled').click();
    await flow('method:enabled').waitFor();
    await flow('after svg').waitFor();
    await shot('draft');
    await flow('method').selectOption('aesthetic_direction');
    await flow('lens').selectOption('东方留白');
    await flow('apply:enabled').waitFor();
    await review('aesthetic_direction');
    await shot('compare');
    await flow('spread').screenshot({ path: path.join(dest, 'spread.png') });
    await flow('apply').click();
    await $('#design-flow').waitFor({ state: 'hidden' });
    await $('#desk-tab-layers').click();
    await poster.waitFor();
    await shot('canvas');
    const a = await page();
    console.log(
      'groups',
      a.design.groups.map((g) => g.items.map((i) => i.value).join('|')),
    );
    await $('#layer-undo').click();
    const before = await page();
    assert.deepEqual(before.copy, a.copy);
    assert.notDeepEqual(before.design.groups, a.design.groups);
    assert.equal(before.image, a.image);
    await png('before');
    await $('#layer-redo').click();
    assert.deepEqual((await page()).design.groups, a.design.groups);
    await png('after');
    const file = JSON.parse((await download('#project-export')).toString());
    file.title = '潮间带 · 海岸自然观察展';
    for (const key of ['photoId', 'localMedia', 'analysisTaken']) delete file.page[key];
    const exhibit = path.join(dest, 'coast.pianke.json');
    await fs.writeFile(exhibit, JSON.stringify(file));
    const comparison = [before, a].map((page) =>
      page.design.groups.map((g) => ({
        text: g.items.map((i) => i.value).join(''),
        x: g.bounds.x,
        y: g.bounds.y,
        size: g.items[0].fontSize,
        ink: g.items[0].color || g.color || page.color.hex,
        font: g.items[0].family,
      })),
    );
    await fs.writeFile(
      path.join(dest, 'comparison.json'),
      JSON.stringify({ fields, before: comparison[0], after: comparison[1] }, null, 2),
    );
    console.log('PASS actual canvas, native undo/redo, PNG');
    await $('#desk-tab-layout').click();
    await $('#canvas-optimize').click();
    await flow('method:enabled').waitFor();
    for (const method of [
      'visual_hierarchy',
      'cjk_typesetting',
      'grid_reflow',
      'material_guide',
      'interface_states',
    ]) {
      await flow('method').selectOption(method);
      if (method === 'visual_hierarchy') await flow('target').selectOption({ index: 1 });
      if (method === 'interface_states') {
        await flow('audit').getByText('重试', { exact: true }).first().waitFor({ state: 'attached' });
        assert.equal(await flow('audit details').count(), 3);
        assert(await flow('apply').isHidden());
      } else await flow('after svg').waitFor();
      await review(method);
      if (method === 'interface_states') await shot('audit');
      console.log('PASS', method, await flow('status').innerText());
      if (method !== 'interface_states' && (await flow('apply').isEnabled())) {
        await flow('apply').click();
        await $('#design-flow').waitFor({ state: 'hidden' });
        const variant = await page();
        assert.deepEqual(variant.copy, a.copy);
        assert.equal(variant.image, a.image);
        assert.notDeepEqual(variant.design.groups, a.design.groups);
        await $('#layer-undo').click();
        assert.deepEqual((await page()).design.groups, a.design.groups);
        await $('#desk-tab-layout').click();
        await $('#canvas-optimize').click();
        await flow('method:enabled').waitFor();
      }
    }
    await flow('cancel').click();
    assert.deepEqual((await page()).design.groups, a.design.groups);
    await $('#desk-tab-layers').click();
    const row = (value) =>
      $('#layer-tree .layer-row:not(.layer-ground) .layer-pick').filter({ hasText: value }).first();
    const edit = async (oldText, newText) => {
      await row(oldText).click();
      await $('#layer-edit').click();
      const text = $('textarea.text-edit');
      assert.equal(await text.inputValue(), oldText);
      await text.fill(newText);
      await $('#layer-add[title="完成编辑"]').click();
      await row(newText).waitFor();
    };
    const save = async () => {
      await $('#work-save').click();
      await p.waitForFunction(() => document.querySelector('#desk-status').textContent === '已保存');
      await $('#desk-project').click();
      await $('#desk-file [data-native="work-list"]').click();
      await $('#works-grid .work-open').first().click();
      await $('#works-dialog').waitFor({ state: 'hidden' });
      await $('#desk-tab-layers').click();
    };
    await $('#canvas-typeset').click();
    await flow('apply:enabled').waitFor();
    assert.equal(await flow('method').inputValue(), 'editable_type');
    await flow('lead').selectOption('0');
    await flow('apply:enabled').waitFor();
    await review('editable_type');
    await flow('apply').click();
    await $('#design-flow').waitFor({ state: 'hidden' });
    const layers = await page();
    assert.equal(a.image, layers.image);
    assert.deepEqual(layers.copy, a.copy);
    await $('#layer-undo').click();
    assert.deepEqual((await page()).design.groups, a.design.groups);
    await $('#layer-redo').click();
    assert.deepEqual((await page()).design.groups, layers.design.groups);
    await edit('潮间带', '潮汐录');
    await edit('海岸自然观察展', '海岸自然笔记');
    const edited = await page();
    assert.equal(edited.copy.title, '潮汐录');
    assert.equal(edited.copy.zh, '海岸自然笔记');
    assert.equal(edited.copy.date, fields.date);
    await $('#layer-undo').click();
    await row(fields.zh).waitFor();
    const partial = await page();
    assert.equal(partial.copy.title, '潮汐录');
    assert.equal(partial.copy.zh, fields.zh);
    await $('#layer-redo').click();
    await row('海岸自然笔记').waitFor();
    const editedPng = await download('#save');
    await save();
    const saved = await page();
    assert.deepEqual(saved.copy, edited.copy);
    const shape = (page) =>
      page.design.groups.map((g) =>
        g.items.map((i) => [
          i.value,
          i.line,
          i.fontSize,
          i.family,
          i.box,
          i.color || g.color || page.color.hex,
          !!g.locked,
          !!i.hidden,
        ]),
      );
    assert.deepEqual(shape(saved), shape(edited));
    assert.equal(saved.image, edited.image);
    const reopenedPng = await download('#save');
    const reopened = await imageDiff(editedPng, reopenedPng);
    assert.equal(reopened.max, 0, 'changed pixels after saving and reopening');
    await edit('潮汐录', '潮汐志');
    assert.equal((await page()).copy.title, '潮汐志');
    await shot('edited');
    console.log('PASS independent edits, two histories, real save/reopen and continue editing');
    // Reflow on the existing canvas, with a protected layer and two rows sharing a field.
    const locked = row(fields.date);
    await locked.locator('..').getByTitle('锁定', { exact: true }).click();
    const wasLocked = (await page()).design.groups.find((g) => g.locked);
    assert(wasLocked);
    await $('#canvas-typeset').click();
    await flow('apply:enabled').waitFor();
    assert(!(await flow('words').inputValue()).includes(fields.date));
    await flow('words').fill('新稿\n\n有空行');
    await flow('retry').waitFor();
    assert(await flow('apply').isDisabled());
    await flow('words').fill('看海记\n冬日海岸\n免费入场\n首场导览\n每周六开放');
    await flow('apply:enabled').waitFor();
    await flow('apply').click();
    await $('#design-flow').waitFor({ state: 'hidden' });
    const protectedPage = await page();
    assert.deepEqual(protectedPage.design.groups.find((g) => g.locked).items, wasLocked.items);
    assert.equal(protectedPage.copy.note, '免费入场\n首场导览\n每周六开放');
    await edit('每周六开放', '周末开放');
    assert.equal((await page()).copy.note, '免费入场\n首场导览\n周末开放');
    await $('#layer-undo').click();
    assert.equal((await page()).copy.note, '免费入场\n首场导览\n每周六开放');
    await $('#layer-undo').click();
    await locked.locator('..').getByTitle('解锁', { exact: true }).click();
    console.log('PASS locked objects, invalid input, hard breaks, partial undo');
    await $('#desk-tab-layout').click();
    await $('.desk-style-shelf [data-style=editorial]').click();
    await $('#design-compose:enabled').waitFor();
    await $('.options summary').click();
    await $('#brief #asset').selectOption('none');
    await $('#design-compose:enabled').waitFor();
    await $('#design-open').click();
    const proof = (n) => $('#design-input [name=' + n + ']');
    await proof('method').selectOption('editable_type');
    await proof('copy').fill('北岸咖啡\n冰拿铁\n¥28.50\n双份浓缩，鲜奶与冰。');
    await proof('lead').fill('2');
    await proof('avoid').fill('[[570,150,450,900]]');
    await $('#design-run').click();
    await $('#design-apply').click();
    await flow('apply:enabled').waitFor();
    await flow('apply').click();
    await $('#design-flow').waitFor({ state: 'hidden' });
    const menu = await page();
    assert.deepEqual(
      menu.design.groups.flatMap((g) => g.items.map((i) => i.value)),
      ['北岸咖啡', '冰拿铁', '¥28.50', '双份浓缩，', '鲜奶与冰。'],
    );
    await edit('鲜奶与冰。', '燕麦奶与冰。');
    assert.equal((await page()).copy.note, '双份浓缩，燕麦奶与冰。');
    await edit('¥28.50', '¥32.00');
    const updated = await page();
    assert.equal(updated.copy.zh, '¥32.00');
    assert.equal(updated.copy.note, '双份浓缩，燕麦奶与冰。');
    await save();
    const readback = await page();
    assert.deepEqual(shape(readback), shape(updated));
    await row('¥32.00').waitFor();
    await edit('双份浓缩，', '单份浓缩，');
    assert.equal((await page()).copy.note, '单份浓缩，燕麦奶与冰。');
    await shot('menu');
    console.log('PASS from proof to editor, soft wrap, price, save, reopen, edit other half');
    await $('#canvas-typeset').click();
    await flow('method:enabled').waitFor();
    assert((await flow('words').inputValue()).startsWith('北岸咖啡\n冰拿铁'));
    await p.setViewportSize({ width: 375, height: 800 });
    await flow('apply:enabled').waitFor();
    assert(await $('#design-flow').evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await shot('phone');
    await p.keyboard.press('Escape');
    await $('#design-flow').waitFor({ state: 'hidden' });
    await p.setViewportSize({ width: 1420, height: 926 });
    await save();
    await $('#project-file').setInputFiles(exhibit);
    await p.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('工程已导入'));
    const reimported = await page();
    assert.deepEqual(shape(reimported), shape(a));
    const importedPNG = await download('#save');
    assert.equal(reimported.image, a.image);
    const imported = await imageDiff(await fs.readFile(path.join(dest, 'after.png')), importedPNG);
    // Chromium can round an antialiased edge by one 8-bit level after embedding
    // a different font subset. Also require identical positions, inks and source.
    assert(imported.max <= 1, 'artifact after reimport');
    const fidelity = { reopened, byteIdenticalOnReopen: reopenedPng.equals(editedPng), imported };
    await fs.writeFile(path.join(dest, 'fidelity.json'), JSON.stringify(fidelity, null, 2));
    console.log('PASS portable file and pixel comparison', JSON.stringify(fidelity));
    assert.deepEqual(errors, []);
    if (live) {
      const rows = JSON.parse(
        execFileSync('python3', [
          '-c',
          "import json,sqlite3,sys,pathlib; db=sqlite3.connect(next(pathlib.Path(sys.argv[1]).glob('*.sqlite3'))); print(json.dumps(db.execute('select provider,task,skill,ok,input_tokens,output_tokens,images,cost from model_usage order by at').fetchall()))",
          dir,
        ]),
      );
      assert.deepEqual(
        rows.map((r) => r[2]),
        calls,
      );
      assert.equal(new Set(calls).size, 7);
      assert.equal(calls.length, 7);
      assert(rows.every((r) => r[0] === 'local' && r[1] === 'design' && r[3] && r[4] > 0 && r[5] > 0));
      await fs.writeFile(
        path.join(dest, 'usage.json'),
        JSON.stringify(
          {
            model: 'Qwen3-VL-2B-Instruct',
            answers,
            columns: ['provider', 'task', 'skill', 'ok', 'input_tokens', 'output_tokens', 'images', 'cost'],
            rows,
          },
          null,
          2,
        ),
      );
      console.log(
        'PASS 7 local calls',
        rows.reduce((n, r) => n + r[4], 0),
        rows.reduce((n, r) => n + r[5], 0),
      );
    } else {
      assert.deepEqual(calls, []);
      // The blank starter can itself contain template text. Undo returns to
      // that exact starter, even when it already had several groups.
      await p.close();
      p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      p.setDefaultTimeout(12000);
      await p.request.post(origin + '/local/open?view=refined');
      await p.goto(origin + '/workspace/');
      await $('[data-scene=blank]').click();
      await $('#scene-dialog').waitFor({ state: 'hidden' });
      await $('#desk-tab-layers').click();
      const starter = await page();
      await $('#canvas-typeset').click();
      await flow('method:enabled').waitFor();
      const lines = Array.from({ length: 24 }, (_, i) => '第' + (i + 1) + '场');
      await flow('words').fill(lines.join('\n'));
      await flow('apply:enabled').waitFor();
      await flow('apply').click();
      await $('#design-flow').waitFor({ state: 'hidden' });
      const texts = () => $('#poster [data-artwork] text').allTextContents();
      assert.deepEqual(await texts(), lines);
      await $('#layer-tree .layer-pick').filter({ hasText: '第17场' }).first().click();
      await $('#layer-edit').click();
      await $('textarea.text-edit').fill('第十七场');
      await $('#layer-add[title="完成编辑"]').click();
      await $('#layer-tree .layer-pick').filter({ hasText: '第十七场' }).first().waitFor();
      await $('#poster [data-artwork] text').filter({hasText:'第十七场'}).first().waitFor();
      assert.deepEqual(await texts(), lines.with(16, '第十七场'));
      await $('#layer-undo').click();
      await $('#poster [data-artwork] text').filter({hasText:'第17场'}).first().waitFor();
      assert.deepEqual(await texts(), lines);
      await $('#layer-undo').click();
      const reverted = await page();
      assert.deepEqual(reverted.copy, starter.copy);
      assert.deepEqual(reverted.design.groups, starter.design.groups);
      console.log('PASS 24 independent layers, edit row 17 and undo to original template');
    }
  } catch (e) {
    if (p) {
      console.error(
        await p
          .locator('#design-flow #status,#canvas-style-panel #status,#toast')
          .allTextContents()
          .catch(() => []),
      );
      await p.screenshot({ path: path.join(dest, 'failure.png') }).catch(() => {});
    }
    throw e;
  } finally {
    try {
      await p?.close();
      await browser?.close();
    } finally {
      srv.kill();
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
