// Run in the installed workbench. No user data, provider requests or paid generations.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises'),
  path = require('node:path'),
  os = require('node:os');
const { spawn } = require('node:child_process');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');

async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'artnow-proofs-'));
  const srv = spawn('python3', ['-Bu', 'server.py', '--port', '0', '--data-dir', dir], {
    cwd: root,
    env: { ...process.env, ARTNOW_MODEL_DIR: dir },
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  let browser, p;
  const shot = async (name) => {
    if (p && process.env.ARTNOW_PROOFS)
      await p.screenshot({ path: path.join(process.env.ARTNOW_PROOFS, 'proof-' + name + '.png') });
  };
  try {
    const origin = await new Promise((resolve, reject) => {
      srv.once('error', reject);
      srv.once('exit', (code) => reject(Error('server exit ' + code)));
      srv.stdout.once('data', (chunk) => resolve(new URL(String(chunk).trim()).origin));
    });
    browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || 'chrome' });
    p = await browser.newPage({ viewport: { width: 1440, height: 910 }, reducedMotion: 'reduce' });
    const errors = [];
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e);
    });
    await p.route(/^https?:/, (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin || ['/v1/images/style', '/v1/copy/from-image'].includes(url.pathname)) {
        errors.push(url.pathname);
        return route.abort();
      }
      return route.continue();
    });
    p.setDefaultTimeout(13000);
    const $ = (s) => p.locator(s);
    const doc = async (action) => {
      const dl = p.waitForEvent('download');
      await action();
      return JSON.parse(await fs.readFile(await (await dl).path(), 'utf8'));
    };
    const proof = async () =>
      doc(async () => {
        await $('.downloads summary').click();
        await $('#project').click();
        await $('.downloads summary').click();
      });
    await p.request.post(origin + '/local/open');
    await p.goto(origin + '/workspace/#styles');
    await $('#proof-run:enabled').waitFor();
    // Exercise the real offline renderer and font loader, including manual precedence.
    const checks=await p.evaluate(async()=>{
      const {renderStyle}=await import('/styles/render.js');
      const render=async(title, typeStyle='')=>{
        const fields={title,zh:'COAST LIVE',brand:'SEASIDE',note:'西岸仓库',date:'06.08'};
        const r=await renderStyle({style:'editorial',brief:{fields},asset:'sample',typeStyle});
        const {stats,groups}=r.project.page.design;
        return {first:groups[0].items[0].family,date:groups.find(g=>g.roles[0]==='date').items[0].fontSize,
          plan:stats.posterPlan,methods:stats.layoutMethods,review:stats.posterReview, error:r.quality.error};
      };
      return [await render('海岸音乐节'),await render('山水来信'),await render('海岸音乐节','brutal')];
    });
    const [concert,letter,manualType]=checks;
    assert.ok(checks.every(c=>!c.error && c.review));
    assert.ok(concert.date>letter.date && concert.methods.includes('放大日期'));
    assert.notEqual(concert.first,letter.first);
    assert.equal(manualType.plan.profile,null);
    assert.match(manualType.first,/archivocond/);
    await $('#poster-notes summary').click();
    assert.equal((await $('#poster-decisions').innerText()).split('\n').length,5);
    await $('#poster-notes summary').click();
    console.log('PASS 离线活动与书信改变实测字号和字体，保留手选搭配，显示设计判断');
    const trials=await p.evaluate(async()=>{
      const {renderStyle}=await import('/styles/render.js');
      const render=async(style,title,note='朗读会',composition='native')=>{
        const fields={title,zh:'TIDE AND LIGHT',note,date:'07.19',brand:'SHORE'};
        const r=await renderStyle({style,brief:{fields},composition,asset:'sample'});
        const {groups,signature}=r.project.page.design;
        return {lines:groups[0].items.map(i=>i.value), window:signature.artFrame?.window,
          error:r.quality.error, risk:r.quality.reviewRisk, bg:r.project.page.image};
      };
      const poem=await render('type','山与川日与月你与我');
      const shop=await render('editorial','海岸新品','新品香水');
      const live=await render('editorial','海岸演出');
      const manual=await render('type','山与川日与月你与我','朗读会','cover');
      return {poem:{lines:poem.lines,risk:poem.risk}, reframed:shop.bg!==live.bg,
        locked:!manual.window,valid:[poem,shop,live].every(r=>!r.error && r.window)};
    });
    assert.deepEqual(trials.poem.lines,['山与川','日与月','你与我']);
    assert.ok(trials.valid && trials.reframed && trials.locked && !trials.poem.risk);
    console.log('PASS 相同底图按题材改变构图，保留平行分句和指定图窗');
    const draft=await p.evaluate(async()=>{
      const {renderStyle}=await import('/styles/render.js');
      const fields={title:'随风去野',zh:'ROAM FREE',note:'海岸徒步招募',date:'11.24'};
      const {copy,design}= (await renderStyle({style:'brutal',brief:{fields},asset:'sample'})).project.page;
      return {copy,signature:design.signature,groups:design.groups};
    });
    const {renderDesign}=await import('../render-design.mjs');
    const settings={exact:true,archetype:'visual-brutal',lastArchetype:'visual-brutal'};
    const item={copy:{...draft.copy,note:'北线入口'},request:{recent:[draft.signature],settings}};
    const edited=renderDesign(item).drafts[0].design;
    assert.deepEqual(edited.groups.filter(g=>g.roles[0]!=='note'),draft.groups.filter(g=>g.roles[0]!=='note'));
    const variants=renderDesign({...item,operation:'swap',count:4}).drafts;
    assert.equal(new Set(variants.map(d=>JSON.stringify(d.design.groups[0].bounds))).size,4);
    console.log('PASS 改地点保留标题及日期，同一底图重抽四种位置');
    if (process.env.ARTNOW_ALL_STYLES === '1') {
      const ids = await $('#styles [data-id]').evaluateAll((nodes) => nodes.map((n) => n.dataset.id));
      assert.equal(ids.length, 20);
      for (const id of ids) {
        await $('#styles [data-id=' + id + ']').click();
        await $('#proof-run:enabled').click();
        await $('#proof-list button').first().waitFor();
        assert.equal(await $('#proof-list button').count(), 6, id);
        assert.match(await $('#proof-info').innerText(), /30/);
        await $('#proof-back').click();
      }
      console.log('PASS 20 种风格各试排 30 稿，均有六张候选缩略图');
      await $('#styles [data-id=editorial]').click();
      await $('#proof-run:enabled').waitFor();
    }
    await $('#style-library-toggle').click();
    await $('#type-style').selectOption('brutal');
    await $('#open:enabled').waitFor();
    await $('#style-library-toggle').click();
    const original = await proof();
    assert.equal(original.page.design.signature.typeStyle, 'brutal');
    assert.match(original.page.design.groups[0].items[0].family, /archivocond/);
    await $('#proof-run').click();
    await $('#proof-list button').first().waitFor();
    assert.equal(await $('#proof-list button').count(), 6);
    assert.match(await $('#proof-info').innerText(), /30/);
    assert.equal(await $('#proof-view canvas').count(), 2);
    await $('#proof-compare summary').click();
    await $('#proof-compare p').filter({hasText:'右稿'}).waitFor();
    await $('#proof-compare summary').click();
    await shot('compare');
    await $('#proof-star').click();
    await $('#proof-list button').nth(1).click();
    await $('#proof-optimize').click();
    await $('#design-flow #before svg').waitFor();
    await $('#design-flow #cancel').click();
    await $('#design-flow').waitFor({state:'hidden'});
    assert.equal(await $('#proof-list button').nth(1).getAttribute('aria-pressed'),'true');
    assert.equal(await $('#proof-list button').count(),6);
    await $('#proof-star').click();
    const series = await doc(() => $('#proof-series').click());
    assert.equal(series.series.length, 2);
    assert.notDeepEqual(series.series[0].design.groups, series.series[1].design.groups);
    const before = series.series[1];
    await $('#proof-redraw').click();
    await $('#proof-undo:enabled').click();
    assert.deepEqual((await doc(() => $('#proof-series').click())).series.at(-1), before);
    await $('#proof-redraw').click();
    await $('#proof-select').click();
    const selected = (await proof()).page;
    assert.deepEqual(selected.copy, original.page.copy);
    assert.equal(selected.image, before.image);
    assert.notDeepEqual(selected.design.groups[0], before.design.groups[0]);
    assert.deepEqual(selected.design.groups.slice(1), before.design.groups.slice(1));
    await $('#proof-run').click();
    await p.keyboard.press('Escape');
    assert.deepEqual((await proof()).page, selected);
    await $('#style-library-toggle').click();
    await $('#preset-name').fill('海岸系列');
    await $('#preset-save:enabled').click();
    await $('.preset-row').waitFor();
    const saved = await p.evaluate(() =>
      Object.keys(localStorage)
        .filter((k) => k.startsWith('artnow:styles:v1:'))
        .map((k) => localStorage.getItem(k)),
    );
    assert.equal(saved.length, 1);
    assert.doesNotMatch(saved[0], /TIDAL|潮间档案|data:image/);
    await $('#style-reference').setInputFiles({
      name: 'broken.png',
      mimeType: 'image/png',
      buffer: Buffer.from('bad'),
    });
    await $('#library-status').filter({ hasText: '无法读取' }).waitFor();
    assert.deepEqual((await proof()).page, selected);
    await $('#style-reference').setInputFiles(path.join(root, 'site/styles/previews/retro.jpg'));
    await $('#reference-details').waitFor();
    await shot('library');
    await $('#reference-apply').click();
    await $('#open:enabled').waitFor();
    const changed = (await proof()).page;
    assert.deepEqual(changed.copy, original.page.copy);
    assert.notDeepEqual(changed.design.stats.styleColors, selected.design.stats.styleColors);
    await $('#mix-source').selectOption('brutal');
    await $('#mix-apply').click();
    await $('#open:enabled').waitFor();
    assert.notDeepEqual((await proof()).page.design.stats.styleColors, changed.design.stats.styleColors);
    await p.reload();
    await $('#style-library-toggle').click();
    await $('.preset-row button').first().click();
    await $('#open:enabled').waitFor();
    const restored = (await proof()).page;
    // Relative positions are divided by the canvas size and multiplied back on restore.
    const geometry = (groups) =>
      JSON.parse(
        JSON.stringify(groups, (_, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v)),
      );
    assert.deepEqual(geometry(restored.design.groups), geometry(selected.design.groups));
    await $('#open').click();
    await $('#canvas-style-panel').waitFor({ state: 'hidden' });
    const native = () => doc(() => $('#project-export').evaluate((b) => b.click()));
    await $('#work-save:enabled').waitFor({ state: 'attached' });
    const current = await native();
    assert.equal(current.page.copy.zh, selected.copy.zh);
    assert.deepEqual(current.page.design.signature.styleDraw, selected.design.signature.styleDraw);
    await $('#shuffle:enabled').click();
    await $('#shuffle:enabled').waitFor();
    assert.equal((await native()).page.design.signature.typeStyle, 'brutal');
    await $('#desk-tab-layers').click();
    await $('#layer-add').click();
    await $('textarea.text-edit').fill('样张 01');
    await $('#layer-add[title="完成编辑"]').click();
    await $('.desk-styles-link').click();
    await $('#proof-run:enabled').click();
    await $('#proof-list button').first().waitFor();
    await $('#proof-select').click();
    await $('#open').click();
    await $('#canvas-style-panel').waitFor({ state: 'hidden' });
    const manual = (await native()).page.design.groups
      .flatMap((g) => g.items)
      .filter((i) => i.value === '样张 01');
    assert.equal(manual.length, 1);
    await p.setViewportSize({ width: 390, height: 844 });
    await $('.desk-styles-link').evaluate((b) => b.click());
    await $('#proof-run:enabled').click();
    await $('#proof-list button').first().waitFor();
    assert(await $('#proof-board').evaluate((d) => d.scrollWidth <= d.clientWidth + 1));
    await shot('mobile');
    await $('#proof-back').click();
    await $('#style-library-toggle').click();
    p.once('dialog', (d) => d.accept());
    await $('.preset-row button').last().click();
    await $('.preset-row').waitFor({ state: 'detached' });
    assert.deepEqual(errors, []);
    console.log(
      'PASS 30 选 6、对比、收藏工程、局部重抽与撤销、取消、参考图、融合、风格库重载和删除、应用、手动层、手机',
    );
  } catch (e) {
    if (p)
      console.error(
        await p.locator('#proof-info,#proof-warning,#status,#library-status').allTextContents(),
      );
    await shot('failure');
    throw e;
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
