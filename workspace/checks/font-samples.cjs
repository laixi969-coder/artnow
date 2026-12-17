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
      // Wrapped rows are shown as one layer, e.g. 露天 · 放映.
      const label=new RegExp([...line].join('[\\s·]*'));
      await $('#layer-tree .layer-pick').filter({hasText:label}).first().click();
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
      await $('#poster text[font-family*="bk-'+key+'@"]').first().waitFor();
      assert.equal((await $('#poster text[font-family*="bk-'+key+'@"]').allTextContents()).join(''),line);
      await p.evaluate(()=>document.fonts.ready);
    };
    const draw=async()=>{
      const [response]=await Promise.all([
        p.waitForResponse(r=>r.url().endsWith('/v1/swap')),
        $('#shuffle').click()
      ]);
      assert(response.ok());
      await $('#shuffle[aria-busy=false]').waitFor();
    };
    const subtitle=$('#poster text[data-role=zh]');
    const checkSubtitle=async()=>{
      const fonts=await subtitle.evaluateAll(nodes=>nodes.map(el=>el.getAttribute('font-family')));
      assert.equal((await subtitle.allTextContents()).join(''),'露天放映');
      assert(fonts.every(f=>f===picked),JSON.stringify(fonts));
    };
    await choose('露天放映','hunter','创意猎人峻黑体');
    const blue='rgb(30, 107, 255)';
    await $('#quick-colors [data-hex="#1E6BFF"]').click();
    await p.waitForFunction(ink=>getComputedStyle(document.querySelector('#poster text[data-role=zh]')).fill===ink,blue);
    const colors=rows=>rows.evaluateAll(nodes=>nodes.map(el=>getComputedStyle(el).fill));
    const checkInk=async()=>{
      assert.deepEqual([...new Set(await colors(subtitle))],[blue]);
      assert(!(await colors($('#poster text[data-role=title]'))).includes(blue));
    };
    await checkInk();
    const picked=await subtitle.first().getAttribute('font-family');
    assert.match(picked,/bk-hunter@/);
    const layouts=new Set();
    for(let i=0;i<3;i++){
      await draw();
      await checkSubtitle();
      await checkInk();
      assert.equal((await $('#poster text[data-role=title]').allTextContents()).join('').replace(/\s/g,''),'OPENAIR');
      assert.equal(await $('#poster text[data-role=title][font-family*="bk-hunter"]').count(),0);
      const titleBox=await subtitle.first().boundingBox();
      layouts.add(JSON.stringify(titleBox));
    }
    assert(layouts.size>1,'抽卡应改变版式');
    await shot('redrawn');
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
    await draw();
    await checkSubtitle();
    await checkInk();
    assert.equal((await $('#poster text[font-family*="bk-kuaile@"]').allTextContents()).join(''),'周末见');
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
    // An explicit page color should reach automatic text but leave the
    // customized subtitle intact until the user clicks Follow.
    await $('#desk-tab-appearance').click();
    await $('#quick-colors [data-hex="#FF5A1F"]').click();
    const orange='rgb(255, 90, 31)';
    await p.waitForFunction(ink=>getComputedStyle(document.querySelector('#poster text[data-role=title]')).fill===ink,orange);
    await draw();
    await checkInk();
    assert.deepEqual([...new Set(await colors($('#poster text[data-role=title]')))], [orange]);
    await $('#desk-tab-layers').click();
    await $('#layer-tree .layer-pick').filter({hasText:/露[\s·]*天[\s·]*放[\s·]*映/}).first().click();
    await $('#desk-tab-appearance').click();
    await $('#sel-color-reset').click();
    await p.waitForFunction(ink=>getComputedStyle(document.querySelector('#poster text[data-role=zh]')).fill===ink,orange);
    await draw();
    await checkSubtitle();
    assert.deepEqual([...new Set(await colors(subtitle))],[orange]);
    assert.deepEqual(errors,[]);
    console.log('PASS 选中文字试字、三次抽卡保留字体与字色、跟随整页颜色、保存重开再抽卡保留两款字、矢量字形与 PDF、PSD、PNG 导出');
  } catch(e){await shot('failure');throw e;}
  finally{await browser?.close();srv.kill();await fs.rm(dir,{recursive:true,force:true});}
}
run().catch(err=>{console.error(err);process.exitCode=1;});
