const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { createInterface } = require('node:readline');
let playwright;
try {
  playwright = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
} catch {
  playwright = require('/opt/homebrew/lib/node_modules/playwright');
}
const root = path.resolve(__dirname, '../..');
const ids = [
  'surreal',
  'brutal',
  'handmade',
  'editorial',
  'collage',
  'type',
  'tactile',
  'retro',
];
const texts = [
  'FIELD STUDIES',
  'TIDAL',
  'ARCHIVE',
  '潮间档案',
  'COASTAL FIELD RECORDS',
  '2026.06.06',
];
async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'artnow-seven-check-'));
  const output = process.argv[2]
    ? path.resolve(process.argv[2])
    : path.join(dir, 'png');
  await fs.mkdir(output, { recursive: true });
  const server = spawn(
    'python3',
    [
      '-B',
      '-u',
      path.join(root, 'whole/server.py'),
      '--port',
      '0',
      '--data-dir',
      dir,
    ],
    { stdio: ['ignore', 'pipe', 'inherit'] },
  );
  const lines = createInterface({ input: server.stdout });
  let browser;
  try {
    const addr = await new Promise((yes, no) => {
      lines.once('line', (l) => yes(new URL(l).origin));
      server.once('error', no);
    });
    browser = await playwright.chromium.launch({
      channel: 'chrome',
      headless: true,
    });
    const ctx = await browser.newContext({
      viewport: { width: 1440, height: 980 },
      acceptDownloads: true,
    });
    const errors = [];
    await ctx.route('**/*', (r) => {
      const u = new URL(r.request().url());
      return ['http:', 'https:'].includes(u.protocol) && u.origin !== addr
        ? r.abort()
        : r.continue();
    });
    const file = path.join(
      root,
      'comparison/styles/潮间档案 · 风格系列.pianke.json',
    );
    const book = JSON.parse(await fs.readFile(file, 'utf8'));
    assert.equal(book.series.length, 7);
    const page = await ctx.newPage();
    page.setDefaultTimeout(25000);
    page.on('pageerror', (err) => errors.push(err.message));
    await ctx.request.post(addr + '/local/open');
    await page.goto(addr + '/styles/?style=surreal');
    const panel = page.locator('#canvas-style-panel');
    const trigger = page.locator('#desk-bar [data-open-styles]');
    await panel.locator('#open:enabled').waitFor();
    assert.equal(new URL(page.url()).pathname, '/workspace/');
    assert.equal(
      await panel.locator('[aria-pressed=true]').getAttribute('data-id'),
      'surreal',
    );
    await panel.locator('#open').click();
    await panel.waitFor({ state: 'hidden' });
    await page.waitForFunction(
      () =>
        !document.body.classList.contains('home') &&
        document.querySelector('#poster svg[data-artwork]'),
    );
    const name = '潮间档案 · 风格校样';
    await page.locator('#desk-name').fill(name);
    await page.locator('#desk-name').press('Enter');
    await page.locator('#work-save').evaluate((b) => b.click());
    await page.waitForFunction(
      () => !document.querySelector('#work-save').classList.contains('dirty'),
    );
    const nativeProject = async () => {
      const [file] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('#project-export').evaluate((button) => button.click()),
      ]);
      return JSON.parse(await fs.readFile(await file.path(), 'utf8'));
    };
    for (const [index, id] of ids.entries()) {
      await trigger.click();
      await panel.locator('#open:enabled').waitFor();
      await panel.locator('[data-id=' + id + ']').click();
      if(id==='tactile') {
        await panel.locator('#image-effect').selectOption('diffusion');
        await panel.locator('#effect-focus').selectOption('center');
      }
      await panel.locator('.palette-options summary').click();
      await panel.locator('#palette-reset').click();
      await panel.locator('.palette-options summary').click();
      await panel.locator('#open:enabled').waitFor();
      if (index === 0) {
        await page.screenshot({ path: path.join(output, 'desktop.png') });
        await page.keyboard.press('Escape');
        await panel.waitFor({ state: 'hidden' });
        assert.equal(
          await trigger.evaluate((b) => b === document.activeElement),
          true,
        );
        await trigger.click();
        await panel.locator('#open:enabled').waitFor();
        await panel.locator('.options summary').click();
        await panel.locator('#project-input').setInputFiles(file);
        await panel.locator('#source-pages:not([hidden])').waitFor();
        await panel.locator('#source-page').selectOption('0');
        await panel.locator('#source-open').click();
      } else {
        await panel.locator('#open').click();
      }
      await panel.waitFor({ state: 'hidden' });
      const expected = id==='tactile' ? '触感材质美学' : book.series[id==='retro'?6:index].design.label;
      assert.equal(await page.locator('#project-name').inputValue(), name);
      assert.equal((await nativeProject()).page.design.label, expected);
      const art = page.locator('#poster svg[data-artwork]').first();
      const read = await art.textContent();
      for (const t of texts) assert.ok(read.includes(t), id + ' 缺少 ' + t);
      if (id === 'type')
        assert.equal(
          await art
            .locator('text[data-role="title"]')
            .first()
            .getAttribute('fill'),
          'none',
        );
      await page.evaluate(() => document.fonts.ready);
      const [download] = await Promise.all([
        page.waitForEvent('download'),
        page.locator('#save:enabled').click(),
      ]);
      const target = path.join(output, id + '.png');
      await download.saveAs(target);
      const png = await fs.readFile(target);
      assert.equal(png.readUInt32BE(16), 2160);
      assert.equal(png.readUInt32BE(20), 2880);
      const applied = (await nativeProject()).page;
      const titleGeometry = () => art.locator('text[data-role="title"]').evaluateAll(nodes =>
        nodes.map(el => {
          const rect = el.getBoundingClientRect();
          return [rect.x, rect.y, rect.width, rect.height].map(Math.round).join(',');
        }).join('|'));
      const variants = new Set([await titleGeometry()]);
      for (let draw = 1; draw <= 3; draw++) {
        await Promise.all([
          page.waitForResponse(r => new URL(r.url()).pathname === '/v1/swap' && r.ok()),
          page.locator('#shuffle').click(),
        ]);
        await page.locator('#shuffle[aria-busy=false]').waitFor();
        const next = (await nativeProject()).page;
        assert.equal(next.design.signature.styleDraw, draw);
        assert.equal(next.design.label, expected);
        assert.equal(next.photoId, applied.photoId);
        if(id==='tactile'||id==='retro'){
          assert.equal(next.design.stats.imageEffect,'diffusion');
          assert.equal(next.design.stats.effectFocus,'center');
          assert.equal(next.image,applied.image);
        }
        assert.deepEqual(next.design.stats.styleSource, applied.design.stats.styleSource);
        assert.equal(next.copy.title, applied.copy.title);
        assert.equal(next.copy.zh, applied.copy.zh);
        for (const text of texts) assert.ok((await art.textContent()).includes(text), id + ' 抽卡丢失原文 ' + text);
        variants.add(await titleGeometry());
        assert.equal(variants.size, draw + 1, id + ' 抽卡后标题与已有稿重合');
        if (id === 'retro' && process.argv[2]) {
          const [png] = await Promise.all([page.waitForEvent('download'), page.locator('#save:enabled').click()]);
          await png.saveAs(path.join(output, 'retro-draw-' + draw + '.png'));
        }
      }
      if (id === 'retro') {
        const original = (await nativeProject()).page;
        await page.locator('#copy-zh').evaluate((input) => {
          input.value = '海岸档案';
          input.dispatchEvent(new Event('input', { bubbles: true }));
          input.dispatchEvent(new Event('change', { bubbles: true }));
        });
        await page.waitForFunction(() =>
          document
            .querySelector('#poster svg[data-artwork]')
            ?.textContent.includes('海岸档案'),
        );
        const [edited] = await Promise.all([
          page.waitForEvent('download'),
          page.locator('#project-export').evaluate((button) => button.click()),
        ]);
        const saved = JSON.parse(
          await fs.readFile(await edited.path(), 'utf8'),
        );
        assert.equal(saved.page.copy.zh, '海岸档案');
        assert.equal(saved.page.design.label, expected);
        assert.equal(saved.page.design.signature.styleDraw, 3);
        for (const group of original.design.groups.filter(
          (g) => !g.roles.includes('zh'),
        )) {
          const kept = saved.page.design.groups.find(
            (g) => g.roles?.[0] === group.roles[0],
          );
          assert.deepEqual(
            kept.items.map((i) => [i.value, i.x, i.y, i.fontSize]),
            group.items.map((i) => [i.value, i.x, i.y, i.fontSize]),
          );
        }
      }
      if (id === 'retro' && process.argv[2]) {
        const [baseline] = await Promise.all([page.waitForEvent('download'), page.locator('#save:enabled').click()]);
        await baseline.saveAs(path.join(output, 'retro-before-color.png'));
      }
      await page.getByRole('tab', {name:'画面外观'}).click();
      const paper = '#1E6BFF', ink = '#FFFEF1';
      const colorOfTitle = () => art.locator('text[data-role="title"]').last().evaluate(el => getComputedStyle(el).fill);
      await page.locator('#paper-colors [data-hex="' + paper + '"]').click();
      await page.locator('#quick-colors [data-hex="' + ink + '"]').click();
      await page.waitForFunction(value => document.querySelector('#poster [data-paper]')?.getAttribute('fill')?.toUpperCase() === value, paper);
      assert.equal(await colorOfTitle(), 'rgb(255, 254, 241)');
      const recolored = (await nativeProject()).page;
      assert.equal(recolored.color.hex, ink);
      assert.equal(recolored.paper, paper);
      if (id === 'retro') {
        const [result] = await Promise.all([page.waitForEvent('download'), page.locator('#save:enabled').click()]);
        const bytes = await fs.readFile(await result.path());
        if (process.argv[2]) await result.saveAs(path.join(output, 'retro-custom-colors.png'));
        const counts = await page.evaluate(async ({encoded, plate, paper}) => {
          const image = new Image();
          image.src = 'data:image/png;base64,' + encoded;
          await image.decode();
          const canvas = document.createElement('canvas');
          canvas.width = 240; canvas.height = 320;
          const ctx = canvas.getContext('2d'); ctx.drawImage(image, 0, 0, 240, 320);
          const rgba = ctx.getImageData(0, 0, 240, 320).data;
          const photo = new Image();
          photo.src = plate;
          await photo.decode();
          ctx.fillStyle = paper;
          ctx.fillRect(0, 0, 240, 320);
          ctx.drawImage(photo, 0, 0, 240, 320);
          const expected = ctx.getImageData(0, 0, 240, 320).data;
          let matches = 0, whiteTitle = 0;
          for (let i = 0; i < rgba.length; i += 4) {
            if ([0,1,2].every(k=>Math.abs(rgba[i+k]-expected[i+k])<20)) matches++;
            if (i / 4 < 240 * 135 && rgba[i] > 245 && rgba[i+1] > 244 && rgba[i+2] > 230) whiteTitle++;
          }
          return {matches, whiteTitle};
        }, {encoded:bytes.toString('base64'), plate:recolored.image, paper});
        assert.ok(counts.matches > 240 * 320 * 0.75 && counts.whiteTitle > 50, JSON.stringify(counts));
      }
      console.log(expected, '连续三次抽卡的标题构图均不同，风格与六行原文完整');
    }
    const savedPath = path.join(dir, 'drawn.pianke.json');
    await fs.writeFile(savedPath, JSON.stringify(await nativeProject()));
    await page.locator('#project-file').setInputFiles(savedPath);
    await page.waitForFunction(() => document.querySelector('#toast')?.textContent.includes('工程已导入'));
    await Promise.all([page.waitForResponse(r => new URL(r.url()).pathname === '/v1/swap' && r.ok()), page.locator('#shuffle').click()]);
    await page.locator('#shuffle[aria-busy=false]').waitFor();
    const reopened = (await nativeProject()).page;
    assert.equal(reopened.design.signature.styleDraw, 4);
    assert.equal(reopened.paper, '#1E6BFF');
    assert.equal(reopened.color.hex, '#FFFEF1');
    assert.equal(await page.locator('#poster svg[data-artwork] text[data-role=title]').last().evaluate(el => getComputedStyle(el).fill), 'rgb(255, 254, 241)');
    await trigger.click();
    await panel.locator('#open:enabled').waitFor();
    await panel.locator('.options summary').click();
    let autoRequests = 0;
    page.on('request', request => {
      if (new URL(request.url()).pathname === '/v1/copy/from-image') autoRequests++;
    });
    await page.locator('#title').fill('河口观察\nTHE RIVER');
    await page.locator('#zh').fill('《河流与岸线》');
    await page.locator('#asset').selectOption('upload');
    await page
      .locator('#photo')
      .setInputFiles(path.join(root, 'whole/editor_assets/alpine.jpg'));
    await page.locator('#brief button[type=submit]').click();
    await page.locator('#open:enabled').waitFor();
    await panel.locator('.downloads summary').click();
    const [projectFile] = await Promise.all([
      page.waitForEvent('download'),
      page.locator('#project').click(),
    ]);
    const item = JSON.parse(
      await fs.readFile(await projectFile.path(), 'utf8'),
    );
    assert.equal(autoRequests, 0, '手填文案后换图应保留原稿，不自动调用模型');
    assert.equal(item.page.copy.zh, '《河流与岸线》');
    assert.equal(item.page.copy.title, '河口观察\nTHE RIVER');
    await panel.locator('.options summary').click();
    await panel.locator('.downloads summary').click();
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      document.activeElement?.blur();
      window.scrollTo(0, 0);
    });
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
    await page.screenshot({ path: path.join(output, 'mobile.png') });
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
    );
    assert.deepEqual(errors, []);
    console.log(
      '工作台交接、七页选页、字体、上传自有图像、替换文案、移动端及工程下载通过。',
    );
  } finally {
    await browser?.close();
    server.kill();
    lines.close();
    await fs.rm(dir, { recursive: true, force: true });
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
