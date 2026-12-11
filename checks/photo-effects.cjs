// Run with NODE_PATH pointing to a Playwright installation and Chrome installed.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const readline = require('node:readline');
const { chromium } = require('playwright');

async function run() {
  const folder = await mkdtemp(path.join(tmpdir(), 'artnow-effect-'));
  const server = spawn('python3', ['-Bu', path.join(__dirname, '../studio/server.py'),
    '--port', '0', '--data-dir', folder], { stdio: ['ignore', 'pipe', 'inherit'] });
  const lines = readline.createInterface({ input: server.stdout });
  let browser;
  try {
    const url = await new Promise(resolve => lines.once('line', line => resolve(line.trim().split(/\s+/).at(-1))));
    browser = await chromium.launch({channel:'chrome'});
    const page = await browser.newPage();
    await page.goto(url);
    const selector = '#artboard svg [data-element="background-image"] image, #artboard svg [data-element="style-plate"] image';
    const plate = () => page.locator(selector).getAttribute('href');
    const waitForPlate = before => page.waitForFunction(([selector, before]) => {
      const current = document.querySelector(selector)?.getAttribute('href');
      return current && current !== before;
    }, [selector, before]);
    async function change(key, value) {
      const before = await plate();
      await page.locator('[data-key="' + key + '"]').selectOption(value);
      await waitForPlate(before);
      return plate();
    }
    // A changed ID or a few pixels of movement would still look like the same draft.
    const structures = await page.evaluate(async () => {
      const {layoutCard} = await import('/styles/cards.js');
      const copy = {title:'FIELD NOTES',zh:'观潮手记'};
      const card = (style,draw) => layoutCard(style,draw,copy);
      const first = card('tactile',1), next = card('tactile',2);
      return {
        headlineTravel: card('editorial',1).title.y - card('editorial',0).title.y,
        switchesLead: first.zh.em > first.title.em && next.title.em > next.zh.em,
        separateColumns: next.title.x + next.title.w <= next.note.x
      };
    });
    assert.ok(structures.headlineTravel > .5);
    assert.ok(structures.switchesLead && structures.separateColumns);
    const sample = await page.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = 180; canvas.height = 240;
      const g = canvas.getContext('2d');
      const sky = g.createLinearGradient(0,0,180,240);
      sky.addColorStop(0,'#fff1c8'); sky.addColorStop(.6,'#2b86aa'); sky.addColorStop(1,'#183529');
      g.fillStyle = sky; g.fillRect(0,0,180,240);
      g.fillStyle = '#191f35'; g.fillRect(75,95,30,50);
      return canvas.toDataURL();
    });
    await page.locator('[data-action=background]').evaluate(el => el.click());
    await page.locator('#file-pick').setInputFiles({name:'ridge.png', mimeType:'image/png',
      buffer:Buffer.from(sample.split(',')[1], 'base64')});
    await page.locator(selector).waitFor();
    const free = await change('imageEffect','diffusion');
    await page.locator('[data-action=generate]').click();
    assert.equal(await plate(),free);
    assert.equal(await change('imageEffect','none'),sample);
    await change('visualStyle','tactile');
    const geometry = () => page.locator('#artboard [data-element^="style:"]').evaluateAll(nodes =>
      nodes.map(n => [n.getAttribute('transform'), n.textContent]));
    const before = await geometry();
    await change('imageEffect','diffusion');
    const centered = await change('effectFocus','center');
    assert.deepEqual(await geometry(),before);
    await page.locator('[data-action=generate]').click();
    await page.waitForFunction(previous => JSON.stringify(Array.from(document.querySelectorAll(
      '#artboard [data-element^="style:"]'), n => [n.getAttribute('transform'),n.textContent])) !== JSON.stringify(previous),before);
    assert.equal(await plate(),centered);
    const overview = await change('visualStyle','editorial');
    await page.locator('[data-action=generate]').click();
    await waitForPlate(overview);
    const detailGeometry = await geometry();
    await change('editorialFocus','right');
    assert.deepEqual(await geometry(), detailGeometry);
    assert.equal(await page.locator('[data-key=editorialFocus]').inputValue(),'right');
    assert.equal(await page.locator('[data-key=imageEffect]').inputValue(),'diffusion');
    assert.equal(await page.locator('[data-key=effectFocus]').inputValue(),'center');
    await change('visualStyle','');
    assert.equal(await change('imageEffect','none'),sample);
    console.log('Passed free layout, effect-only edits, subject protection, redraw and original-photo restoration.');
  } finally {
    await browser?.close();
    lines.close(); server.kill();
    await rm(folder,{recursive:true,force:true});
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
