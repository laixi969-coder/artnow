// Check a normal background upload, including the editor's actual layer mutation paths.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises'), path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root=path.resolve(__dirname,'..');
async function run(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'artnow-background-'));
  const srv=spawn('python3',['-Bu','server.py','--port','0','--data-dir',dir],
    {cwd:root,stdio:['ignore','pipe','inherit']});
  let browser;
  try{
    const origin=await new Promise((resolve,reject)=>{
      srv.once('error',reject);srv.once('exit',code=>reject(Error('server exit '+code)));
      srv.stdout.once('data',chunk=>resolve(new URL(String(chunk).trim()).origin));
    });
    browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
    const p=await browser.newPage({viewport:{width:1440,height:910},reducedMotion:'reduce'});
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const $=s=>p.locator(s);
    p.setDefaultTimeout(12000);
    await p.request.post(origin+'/local/open?view=refined');
    await p.addInitScript(()=>{delete window.showOpenFilePicker;});
    await p.goto(origin+'/workspace/');
    await $('[data-scene=blank]').click();
    await $('#scene-dialog').waitFor({state:'hidden'});
    await $('#upload:enabled').click();
    await $('#upload-own-background').click();
    const response=p.waitForResponse(r=>r.url().endsWith('/v1/copy/from-image'),{timeout:105000});
    await $('#file').setInputFiles(path.join(root,'site/styles/plates/retro.jpg'));
    const data=await (await response).json();
    if(process.env.REQUIRE_QWEN) assert.equal(data.source,'qwen');
    const item=data.candidates[0];
    await $('#write-photo-hint').filter({hasText:'上一稿'}).waitFor();
    for (const [key,value] of Object.entries({title:item.en,zh:item.zh,note:item.lineZh}))
      assert.equal(await $('#copy-'+key).inputValue(),value);
    await $('#edit-photo-words').click();
    for(const field of ['title','zh','note']) assert(await $('#copy-'+field).isVisible());
    if(process.env.ARTNOW_PROOFS)await p.screenshot({path:path.join(process.env.ARTNOW_PROOFS,'auto-layers.png')});
    await $('#copy-title').fill('WAVES');
    await $('#copy-title').blur();
    await p.waitForFunction(()=>document.querySelector('#panel-layers').textContent.includes('WAVES'));
    await $('#editor .copy-field').filter({has:$('#copy-note')}).getByTitle('删除',{exact:true}).click();
    await p.waitForFunction(()=>!document.querySelector('#copy-note').value);
    assert.equal(await $('#copy-title').inputValue(),'WAVES');
    assert.equal(await $('#copy-zh').inputValue(),item.zh);
    await $('#edit-photo-words').click();
    await $('#upload:enabled').click();
    await $('#upload-own-background').click();
    const second=p.waitForResponse(r=>r.url().endsWith('/v1/copy/from-image'),{timeout:105000});
    await $('#file').setInputFiles(path.join(root,'editor_assets/alpine.jpg'));
    const next=await (await second).json();
    await $('#write-photo-hint').filter({hasText:'上一稿'}).waitFor();
    assert.equal(await $('#copy-title').inputValue(), next.candidates[0].en);
    await $('#write-photo-hint').click();
    await p.waitForFunction(()=>document.querySelector('#copy-title').value==='WAVES');
    assert.deepEqual(errors,[]);
    console.log('PASS 普通换图自动生成、编辑标题、删除短句并保留其他图层',data.source);
  }finally{
    await browser?.close();srv.kill();await fs.rm(dir,{force:true,recursive:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
