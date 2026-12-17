// In the installed workbench. The opt-in path uses local Qwen3-VL only.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { spawn, execFileSync } = require('node:child_process');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const path = require('node:path');
const os = require('node:os');
const root = path.resolve(__dirname, '..');
const live = process.env.ARTNOW_DESIGN_LOCAL === '1';
const evidence = process.env.ARTNOW_DESIGN_OUTPUT;

async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'artnow-design-check-'));
  const srv = spawn('python3', ['-Bu', 'server.py', '--port', '0', '--data-dir', dir], {
    cwd: root,
    env: live ? process.env : { ...process.env, ARTNOW_MODEL_DIR: dir },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let browser, page;
  try {
    const origin = await new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.once('exit', (code) => reject(Error('server ' + code)));
      srv.stdout.once('data', (chunk) => resolve(new URL(String(chunk).trim()).origin));
    });
    browser = await chromium.launch({ channel: 'chrome' });
    page = await browser.newPage({ viewport: { width: 1320, height: 880 }, reducedMotion: 'reduce' });
    const errors = [],
      calls = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^https?:/, (route) => {
      const req = route.request(),
        url = new URL(req.url());
      if (url.origin !== origin || ['/v1/images/style', '/v1/copy/from-image'].includes(url.pathname)) {
        errors.push(url.pathname);
        return route.abort();
      }
      if (url.pathname === '/v1/copy/design' && req.method() === 'POST') calls.push(req.postDataJSON().id);
      return route.continue();
    });
    const $ = (selector) => page.locator(selector);
    const field = (name) => $('#design-input [name="' + name + '"]');
    const status = $('#design-status');
    const out = $('#design-output');
    const body = async () => out.innerText();
    const shot = async (name) => {
      if (evidence) await page.screenshot({ path: path.join(evidence, name + '.png') });
    };
    const file = async (label) => {
      const wait = page.waitForEvent('download');
      await $('#design-files').getByText(label, { exact: true }).click();
      const dl = await wait;
      const data = await fs.readFile(await dl.path(), 'utf8');
      if (evidence) await fs.writeFile(path.join(evidence, dl.suggestedFilename()), data);
      return data;
    };
    const review = async (name) => {
      const response = page.waitForResponse(
        (r) => r.url().endsWith('/v1/copy/design') && r.request().method() === 'POST',
        { timeout: 115000 },
      );
      await $('#design-model').dblclick();
      const answer = await (await response).json();
      assert.equal(answer.model, 'Qwen3-VL-2B-Instruct', JSON.stringify(answer));
      await status.filter({ hasText: '已复核' }).waitFor();
      console.log(name, JSON.stringify(answer.result));
      return answer.result;
    };
    const api = origin + '/v1/copy/design';
    assert.equal((await page.request.get(api)).status(), 401);
    await page.request.post(origin + '/local/open');
    assert.equal((await page.request.post(api, { data: { id: 'poster', brief: '设计' } })).status(), 400);
    await page.goto(origin + '/workspace/#styles');
    await $('#proof-run:enabled').waitFor();
    const before = await $('#stage canvas').evaluate((c) => c.toDataURL());
    const screenshot = await $('#canvas-style-panel').screenshot();
    await $('#style-library-toggle').click();
    const expanded = await $('#canvas-style-panel').screenshot();
    await $('#style-library-toggle').click();
    await $('#design-open').click();
    await $('#design-input select[name=method]:enabled').waitFor();
    assert.equal(await field('method').locator('option').count(), 8);
    await field('task').fill('设计一张海报');
    assert(await $('#design-run').isDisabled());
    await field('task').fill('跨幅重排和单点精修');
    assert(await $('#design-run').isDisabled());
    const catalog = (await (await page.request.get(api)).json()).methods;
    const liveAnswers = {};
    for (const [index, method] of catalog.entries()) {
      await field('task').fill('请为咖啡店做' + method.name);
      assert(await $('#design-run').isEnabled(), method.name);
      if (index === 5) {
        await field('entry').fill('视觉风格面板');
        await field('action').fill('应用风格');
        await field('goal').fill('当前画布显示选中的样稿');
        await field('retain').fill('当前文案与风格选择');
        await field('screens').setInputFiles([
          {name:'panel.png',mimeType:'image/png',buffer:screenshot},
          {name:'library.png',mimeType:'image/png',buffer:expanded},
        ]);
      }
      if (index === 6) {
        await field('copy').fill('北岸咖啡\n冰拿铁\n¥28.50\n双份浓缩，鲜奶与冰。');
        await field('keep').fill('北岸咖啡');
        await field('lead').fill('2');
        await field('avoid').fill('[[570,150,450,900]]');
      }
      await $('#design-run').click();
      assert.equal(
        await status.getAttribute('data-error'),
        'false',
        method.name + ' ' + (await status.textContent()),
      );
      assert.equal(calls.length, live ? index : 0);
      if (live) {
        const answer = await review(method.name);
        liveAnswers[method.name] = answer;
        if (index === 0)
          assert(
            ['保留现状', '增强目标字色反差', '降低次级字号', '弱化背景装饰'].includes(answer.单点改单),
          );
        if (index === 2) assert.doesNotMatch(answer.重排建议, /\d/);
        if (index === 4) assert.doesNotMatch(answer.缩略图删减, /主体|贝壳|裁掉/);
        if (index === 5) assert(answer.图1?.trim() && answer.图2?.trim());
        if (index === 6) {
          assert.equal(answer.主行, '2');
          assert.deepEqual(Object.keys(answer).sort(),['主行','对齐'].sort());
        }
      }
      const text = await body();
      assert.match(
        text,
        [
          /唯一改单/,
          / = 220/,
          /136。跨 3 列含 2 条沟，宽 456/,
          /选定/,
          /accent/,
          /键盘验收/,
          /主行「冰拿铁」/,
        ][index],
      );
      if (index === 2) {
        await field('otherW').fill('1920');
        await field('otherH').fill('1080');
        await field('otherAvoid').fill('[[1200,0,700,1080]]');
        await $('#design-run').click();
        assert.match(await body(), /1920 × 1080/);
      }
      if (index === 5) {
        assert.match(text, /窄屏验收/);
        for (const state of ['空白', '就绪', '处理中', '成功', '失败', '重试'])
          assert(text.includes(state));
        assert((await file('下载校样报告')).includes('当前文案与风格选择'));
        await shot('review');
      }
    }
    const doc = JSON.parse(await file('图层 JSON'));
    const original = JSON.parse(await file('逐条原文'));
    const svg = await file('可编辑 SVG');
    assert.deepEqual(original, ['北岸咖啡', '冰拿铁', '¥28.50', '双份浓缩，鲜奶与冰。']);
    assert.equal(doc.layers.map((l) => l.text).join(''), original.join(''));
    assert.equal(
      doc.layers.find((l) => l.text === '冰拿铁').size,
      Math.max(...doc.layers.map((l) => l.size)),
    );
    assert.equal(svg.match(/<text /g).length, doc.layers.length);
    assert(
      await $('#design-output img').evaluate(async (img) => {
        await img.decode();
        return !!img.naturalWidth;
      }),
    );
    const edited = await page.evaluate((source) => {
      const svg = new DOMParser().parseFromString(source, 'image/svg+xml');
      const price = [...svg.querySelectorAll('text')].find((t) => t.textContent === '¥28.50');
      price.textContent = '¥29.50';
      return [...svg.querySelectorAll('text')].map((t) => t.textContent).join('');
    }, svg);
    assert.equal(edited, original.join('').replace('¥28.50', '¥29.50'));
    await shot('type');
    await page.setViewportSize({ width: 375, height: 720 });
    await $('#design-run').click();
    await shot('phone');
    assert(await $('#design-review').evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await field('avoid').fill('[[0,0,1080,1440]]');
    await $('#design-run').click();
    assert.equal(await status.getAttribute('data-error'), 'true');
    assert.equal(await $('#design-files button').count(), 0);
    await page.keyboard.press('Escape');
    await $('#design-review').waitFor({ state: 'hidden' });
    assert.equal(await $('#stage canvas').evaluate((c) => c.toDataURL()), before);
    assert.deepEqual(calls, live ? catalog.map((m) => m.id) : []);
    if (!live) {
      // Simulate a stalled provider, then change the input and reject its late response.
      let release;
      const stalled = new Promise((resolve) => {
        release = resolve;
      });
      await page.route(api, async (route) => {
        if (route.request().method() === 'GET')
          return route.fulfill({ json: { methods: catalog, local: true } });
        await stalled;
        return route.fulfill({
          json: {
            id: catalog[6].id,
            model: 'stale',
            result: { 主行: '1', 对齐: '居中' },
          },
        });
      });
      await $('#design-open').click();
      await field('method').selectOption('editable_type');
      const pending = page.waitForRequest((r) => r.url() === api && r.method() === 'POST');
      await $('#design-model').click();
      await pending;
      await field('copy').fill('新稿');
      release();
      await $('#design-run').click();
      assert.match(await body(), /新稿/);
      assert.doesNotMatch(await body(), /居中/);
      await $('#design-close').click();
    }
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
        rows.map((row) => row[2]),
        calls,
      );
      assert(
        rows.every(
          ([provider, task, , ok, i, o]) =>
            provider === 'local' && task === 'design' && ok && i > 0 && o > 0,
        ),
      );
      console.log('Local model_usage', JSON.stringify(rows));
      if (evidence)
        await fs.writeFile(
          path.join(evidence, 'review.json'),
          JSON.stringify({ model:'Qwen3-VL-2B-Instruct',liveAnswers, columns:['provider','task','skill','ok','input_tokens','output_tokens','images','cost'],rows },null,2),
        );
    }
    console.log('PASS 七项精确触发、分流、逐幅坐标、六态审查、逐字回读、SVG、窄屏、取消与拒稿');
  } catch (err) {
    if (page)
      console.error(
        (
          await page
            .locator('#design-review')
            .innerText()
            .catch(() => '')
        ).slice(-510),
      );
    throw err;
  } finally {
    await browser?.close();
    srv.kill();
    await fs.rm(dir, { recursive: true, force: true });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
