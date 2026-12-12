// Run on the installed host. The test creates only a temporary local user and document.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises'), path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root=path.resolve(__dirname,'..');
async function run(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'artnow-samples-'));
  const srv=spawn('python3',['-Bu','server.py','--port','0','--data-dir',dir],
    {cwd:root,env:{...process.env,ARTNOW_FONT_CACHE:path.join(dir,'fonts')},stdio:['ignore','pipe','inherit']});
  let browser,p;
  const shot=async name=>{
    if(p && process.env.ARTNOW_PROOFS) await p.screenshot({path:path.join(process.env.ARTNOW_PROOFS,'type-'+name+'.png')});
  };
  try{
    const origin=await new Promise((resolve,reject)=>{
      srv.once('error',reject);srv.once('exit',code=>reject(Error('server exit '+code)));
      srv.stdout.once('data',chunk=>resolve(new URL(String(chunk).trim()).origin));
    });
    browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
    p=await browser.newPage({viewport:{width:1440,height:920},reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message);});
    const $=s=>p.locator(s);
    p.setDefaultTimeout(14000);
    await p.goto(origin+'/workspace/#portfolio');
    await $('#scene-fields [name=title]').fill('OPEN AIR');
    await $('#scene-fields [name=zh]').fill('露天放映');
    await $('#scene-go').click();
    await $('#scene-dialog').waitFor({state:'hidden'});
    await $('#desk-tab-layers').click();
    const choose=async (line,key,name)=>{
      await $('#layer-tree .layer-pick').filter({hasText:line}).first().click();
      await $('#desk-tab-appearance').click();
      if(key==='hunter') assert.notEqual(await $('#font-one-trigger').innerText(),'混合');
      await $('#font-one-trigger').click();
      if(key==='hunter'){
        await $('[data-font-tab=en]').click();
        await $('.font-picker [data-font="bk-inter"] .font-sample').filter({hasText:'OPEN AIR'}).waitFor();
        await shot('english');
      }
      await $('[data-font-tab=zh]').click();
      const row=$('.font-picker [data-font="bk-'+key+'"]');
      await row.locator('.font-sample').filter({hasText:line}).waitFor();
      await row.scrollIntoViewIfNeeded();
      assert.equal(await row.locator('.font-picker-name').textContent(),name);
      assert.doesNotMatch(await $('.font-picker').innerText(),/小米黑体|硬笔手写|资源圆体|标小智/);
      assert.equal(await $('.font-picker [data-font="bk-hand"]').count(),0);
      assert(await row.locator('.font-sample').evaluate(el=>el.offsetWidth>70 && el.clientWidth>=el.scrollWidth));
      await shot(key);
      await row.locator('.font-picker-choose').click();
      await $('#poster text[font-family*="bk-'+key+'@"]').filter({hasText:line}).first().waitFor();
      await p.evaluate(()=>document.fonts.ready);
    };
    await choose('露天放映','hunter','创意猎人峻黑体');
    await $('#desk-tab-layers').click();
    await $('#layer-add').click();
    await $('textarea.text-edit').fill('周末见');
    await $('#layer-add[title="完成编辑"]').click();
    await choose('周末见','kuaile','站酷快乐体');
    await $('#work-save:enabled').click();
    await $('#work-list:enabled').click();
    await $('.work-open').first().click();
    await $('#works-dialog').waitFor({state:'hidden'});
    for(const key of ['hunter','kuaile']) await $('#poster text[font-family*="bk-'+key+'@"]').first().waitFor();
    await shot('applied');
    const fonts = new Set();
    const outlines=[];
    p.on('response',r=>{
      if(r.url().endsWith('/v1/exports/glyphs')) outlines.push(r.json().then(data=>{
        for(const glyph of data.glyphs) if(glyph.d) fonts.add(glyph.font);
      }));
    });
    for(const type of ['svg','pdf','psd','png']){
      const download=p.waitForEvent('download',{timeout:60000});
      await $(type==='png'?'#save':'#export-'+type).click();
      if(type==='pdf'||type==='psd')await $('dialog[open].local-media-dialog').getByRole('button',{name:'导出',exact:true}).click();
      const raw=await fs.readFile(await (await download).path());
      if(type==='svg') assert(raw.includes('<path') && !raw.includes('<text'));
      if(type==='pdf') assert.equal(raw.toString('ascii',0,5),'%PDF-');
      if(type==='psd') assert(raw.includes('TySh'));
      if(type==='png') assert.equal(raw.toString('hex',0,8),'89504e470d0a1a0a');
    }
    await Promise.all(outlines);
    for(const name of ['HunterNarrowCN-Heavy','ZCOOLKuaiLe-Regular']) assert(fonts.has(name),name);
    assert.deepEqual(errors,[]);
    console.log('PASS 选中文字试字、切换两款标题字、保存重开、矢量字形与 PDF、PSD、PNG 导出');
  } catch(e){await shot('failure');throw e;}
  finally{await browser?.close();srv.kill();await fs.rm(dir,{recursive:true,force:true});}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
