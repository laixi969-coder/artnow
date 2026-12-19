// Run after installing workspace/. Uses a disposable project database and real local inference.
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname, '..');
const output = process.env.ARTNOW_PROOFS;

async function run() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'artnow-caption-'));
  const service = spawn('python3', ['-Bu', 'server.py', '--port', '0', '--data-dir', dir],
    {cwd:root, stdio:['ignore','pipe','inherit']});
  let browser;
  try {
    const origin = await new Promise((resolve,reject) => {
      service.once('error', reject);
      service.once('exit', code => reject(Error('server exited ' + code)));
      service.stdout.once('data', chunk => resolve(new URL(String(chunk).trim()).origin));
    });
    browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || 'chrome'});
    for (const [language,width,height,photo] of [
      ['both',1440,850,'site/styles/plates/retro.jpg'],
      ['zh',390,844,'site/styles/plates/editorial.jpg'],
      ['en',1024,768,'editor_assets/alpine.jpg'],
    ]) {
      const context = await browser.newContext({viewport:{width,height},isMobile:width<720,
        hasTouch:width<720,serviceWorkers:'block',reducedMotion:'reduce'});
      const p = await context.newPage();
      const errors = [];
      p.on('pageerror', err => errors.push(err.message));
      await p.route(/^https?:/, route => {
        if (new URL(route.request().url()).origin === origin) return route.continue();
        errors.push(route.request().url());
        return route.abort();
      });
      p.setDefaultTimeout(15000);
      const $ = selector => p.locator(selector);
      const cleanCopy = async () => assert.doesNotMatch(await $('#caption-form').innerText(),
        /Qwen|hiccai|模型设置|管理员配置|快速推荐|复用上次|已润色|HTTP \d+|Failed to fetch/i);
      const shot = async name => {
        if (!output) return;
        await p.evaluate(() => document.fonts.ready);
        await p.mouse.move(0,0);
        await p.screenshot({path:path.join(output, name + '-' + language + '.png')});
      };
      await p.goto(origin + '/workspace/');
      await $('[data-scene=caption]').waitFor();
      assert.equal(await $('#scene-pick [data-scene]').count(), 4);
      await shot('home');
      await $('[data-scene=portfolio]').click();
      await $('#scene-fields input[name=title]').waitFor();
      await shot('cover');
      await $('#scene-fields input[name=title]').fill('TEST');
      assert.equal(await $('[data-print=title]').textContent(), 'TEST');
      await $('#scene-fields summary').click();
      await $('#scene-fields [name=contact]').fill('press@example.com');
      assert.match(await $('[data-print=author]').textContent(),/press@example/);
      await $('#scene-image').setInputFiles(path.join(root,photo));
      await $('#view-original').waitFor();
      await $('#scene-image-clear').click();
      assert(await $('#view-original').isHidden());
      await $('#draft-return').click();
      await $('[data-scene=caption]').click();
      await $('#caption-pick').waitFor();
      await shot('upload');
      await $('#caption-file').setInputFiles({name:'bad.jpg',mimeType:'image/jpeg',buffer:Buffer.from('bad')});
      await $('#caption-status').filter({hasText:'无法读取'}).waitFor();
      await $('[data-lang='+language+']').click();
      const result = p.waitForResponse(r=>r.url().endsWith('/v1/copy/from-image'),{timeout:105000});
      await $('#caption-file').setInputFiles(path.join(root,photo));
      await $('#caption-form [name=title]').waitFor();
      await $('#caption-retry').click();
      const data = await (await result).json();
      console.log(language, data.source, data.summary, data.candidates?.map(x=>x.zh), data.message || '');
      if (process.env.REQUIRE_QWEN) assert.equal(data.source, 'qwen');
      assert.equal(data.candidates?.length, 3);
      await $('#caption-options button').first().waitFor();
      await cleanCopy();
      assert.equal(await $('#caption-status').textContent(), data.summary);
      assert(await $('#scene-dialog').evaluate(e=>e.clientWidth===e.scrollWidth));
      const title = $('#caption-form [name=title]');
      const note = $('#caption-form [name=note]');
      const secondary = $('#caption-form [name=zh]');
      const item = data.candidates[0];
      assert.equal(await title.inputValue(), language==='zh'?item.zh:item.en);
      assert.equal(await secondary.inputValue(), language==='both'?item.zh:'');
      assert.equal(await note.inputValue(), language==='en'?item.lineEn:item.lineZh);
      await shot('options');
      if (language==='both') {
        // Hold decoding while replacing an existing image; no old submission is allowed.
        await p.evaluate(()=>{
          const decode=Image.prototype.decode;
          Image.prototype.decode=function(){
            Image.prototype.decode=decode;
            return new Promise((resolve,reject)=>{window.rejectPhoto=()=>reject(new DOMException('decode'));});
          };
        });
        await $('#caption-file').setInputFiles(path.join(root,'editor_assets/alpine.jpg'));
        await p.waitForFunction(()=>!!window.rejectPhoto);
        assert(await $('#caption-go').isDisabled());
        await p.evaluate(()=>window.rejectPhoto());
        await $('#caption-status').filter({hasText:'无法读取'}).waitFor();
        assert(await $('#caption-go').isEnabled());
        assert.equal(await title.inputValue(),item.en);
        await title.fill('EARLIER TAKE');
        await $('#caption-retry').click();
        await $('#caption-previous:enabled').waitFor({timeout:105000});
        await $('#caption-previous').click();
        await cleanCopy();
        assert.equal(await $('#caption-status').textContent(),data.summary);
        assert.equal(await title.inputValue(),'EARLIER TAKE');
        await title.fill(item.en);
      }
      await $('#view-original').click();
      assert(await $('.proof-type').isHidden());
      await $('#view-original').click();
      await $('#caption-options button').nth(1).click();
      const edited = language==='en'?'Beyond the Ridge':'在路上';
      await title.fill(edited);
      await $('[data-lang='+(language==='en'?'zh':'en')+']').click();
      await $('[data-lang='+language+']').click();
      await $('#caption-options button').nth(0).click();
      await $('#caption-options button').nth(1).click();
      assert.equal(await title.inputValue(), edited);
      await $('#caption-options button').nth(0).click();
      const upload = p.waitForRequest(r=>r.url().endsWith('/v1/photos/local'));
      await $('#caption-go').click();
      const {words} = (await upload).postDataJSON();
      assert(!words.scene);
      assert.equal(words.copy.title, language==='zh'?item.zh:item.en);
      assert.equal(words.copy.zh, language==='both'?item.zh:'');
      assert.equal(words.copy.note, language==='en'?item.lineEn:item.lineZh);
      await p.waitForFunction(t => {
        const art = document.querySelector('#poster svg[data-artwork]');
        return art?.querySelector('image') && art.textContent.replace(/\s/g,'').includes(t.replace(/\s/g,'')) &&
          !document.querySelector('#work-save').disabled;
      }, words.copy.title);
      await $('#scene-dialog').waitFor({state:'hidden'});
      assert.equal(await $('#account').textContent(),'本机用户');
      await shot('canvas');
      assert.equal(await $('#copy-title').inputValue(),words.copy.title);
      assert.equal(await $('#copy-note').inputValue(),words.copy.note);
      // Verify the original page can be recovered and the style dialog only edits its proof.
      if (language === 'both') {
        const choices = async () => {
          await $('#caption-options button').first().waitFor({timeout:105000});
          await cleanCopy();
        };
        await $('#write-photo-hint:enabled').click();
        await choices();
        await shot('current');
        await title.fill('KEEP THIS DRAFT');
        await p.route('**/v1/copy/from-image',route=>route.fulfill({status:502,
          json:{error:'provider',message:'Qwen HTTP 502 hiccai-wenan'}}),{times:1});
        await $('#caption-retry').click();
        await $('#caption-status').filter({hasText:'直接填写'}).waitFor();
        await cleanCopy();
        assert.equal(await title.inputValue(),'KEEP THIS DRAFT');
        await $('#draft-return').click();
        await $('#caption-context').waitFor({state:'hidden'});
        assert.equal(await $('#copy-title').inputValue(),item.en);
        await $('#write-photo').click();
        await choices();
        await title.fill('SECOND TAKE');
        await $('#caption-go').click();
        await $('#caption-context').waitFor({state:'hidden'});
        assert.equal(await $('#copy-title').inputValue(),'SECOND TAKE');
        await $('#write-photo-hint').filter({hasText:'上一稿'}).click();
        assert.equal(await $('#copy-title').inputValue(),item.en);
        await $('.desk-styles-link').click();
        const panel = $('#canvas-style-panel');
        await panel.locator('.options summary').first().click();
        await panel.locator('#asset').selectOption('upload');
        await panel.locator('#photo').setInputFiles(path.join(root,'site/styles/plates/editorial.jpg'));
        await panel.locator('#write-from-upload').click();
        await choices();
        await title.fill('SCALLOP');
        await $('#caption-go').click();
        await $('#caption-context').waitFor({state:'hidden'});
        assert.equal(await panel.locator('#title').inputValue(),'SCALLOP');
        assert.equal(await $('#copy-title').inputValue(),item.en);
        await panel.locator('#open:enabled').click();
        await panel.waitFor({state:'hidden'});
        assert.equal(await $('#copy-title').inputValue(),'SCALLOP');
        console.log('PASS 复用底图、取消、按新稿应用、恢复原稿、风格面板使用自有图');
      }
      assert.deepEqual(errors,[]);
      await context.close();
    }
  } finally {
    await browser?.close();
    service.kill();
    await fs.rm(dir,{recursive:true, force:true});
  }
}
run().catch(err=>{console.error(err);process.exitCode=1;});
