/* Run the archived editor in Chrome with an isolated SQLite database and no WAN. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const child = require('node:child_process');
const assert = require('node:assert/strict');
const readline = require('node:readline');
let playwright;
try { playwright = require('playwright'); }
catch { playwright = require(process.env.PLAYWRIGHT_PATH || '/opt/homebrew/lib/node_modules/playwright'); }

const root = path.resolve(__dirname, '..'), archive = path.resolve(root, '../engineering/raw');
const scratch = fs.mkdtempSync(path.join(os.tmpdir(), 'banka-workflow-'));
const retain = process.argv.includes('--evidence');
const records = [], requests = new Set(), failures = [], external = [], errors = [];
const fmt = process.env.UI_MODE === 'refined' ? 'refined' : 'original';
const record = (label,value) => {records.push({check:label,result:value});console.log(label,JSON.stringify(value));};
const checksum = b => crypto.createHash('sha256').update(b).digest('hex');
const sleep = n=>new Promise(r=>setTimeout(r,n));
const arm = (page,method,pathname) => page.waitForResponse(r=>new URL(r.url()).pathname===pathname && r.request().method()===method,{timeout:50000});
async function until(test, ms=20000) {
  const deadline=Date.now()+ms;
  do {const value=await test();if(value)return value;await sleep(140);} while(Date.now()<deadline);
  throw Error('Timed out waiting for transition');
}
async function run() {
  const server = child.spawn(process.env.PYTHON || 'python3',['-B','-u',path.join(root,'server.py'),'--port','0','--data-dir',path.join(scratch,'state')],{env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'},stdio:['ignore','pipe','inherit']});
  let browser, page;
  try {
    const line = await new Promise((resolve,reject)=>{readline.createInterface({input:server.stdout}).once('line',resolve);server.once('error',reject);server.once('exit',c=>reject(Error('server exited '+c)));});
    const origin = new URL(line).origin;
    browser = await playwright.chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true});
    const context = await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true,serviceWorkers:'block',reducedMotion:'reduce'});
    await context.route(/^https?:/,route=>{
      if(new URL(route.request().url()).origin!==origin) { external.push(new URL(route.request().url()).hostname);return route.abort(); }
      return route.continue();
    });
    page=await context.newPage();
    page.setDefaultTimeout(18000);
    page.on('pageerror',e=>errors.push(e.message));
    page.on('response',r=>{const url=new URL(r.url());if(url.origin===origin){requests.add(r.request().method()+' '+url.pathname.replace(/ph_[\da-f]+|job_[\da-f]+|[\da-f]{32,}/g,'{id}'));if(r.status()>=400) failures.push([r.status(),url.pathname]);}});
    const api=async(method,link,data)=>{
      const res=await context.request.fetch(origin+link,{method,data});
      assert(res.ok(),method+' '+link+' '+res.status()+' '+(await res.text()).slice(0,140));return res.json();
    };
    const published=await (await context.request.get(origin+'/app/')).body();
    assert.equal(checksum(published),checksum(fs.readFileSync(path.join(archive,'app/index.html'))));record('原版入口逐字节校验',true);
    await page.goto(origin+'/local/');
    await page.getByRole('button',{name:fmt==='refined'?'进入优化工作台':'进入原版工作台',exact:true}).click();
    await page.waitForSelector('#scene-dialog[open]');
    await page.locator('#scene-pick [data-scene="portfolio"]').click();
    for(const [key,value] of Object.entries({title:'TIDAL PRESS',zh:'潮间印刷室',brand:'海岸编辑部',brandEn:'COAST STUDIO',note:'设计与出版',date:'2026',contact:'Port 08',works:'Selected Prints'}))
      await page.locator('#scene-fields [name="'+key+'"]').fill(value);
    await page.locator('#scene-go').click();
    const poster=page.locator('#poster svg[data-artwork]').first();
    await until(async()=> (await poster.count())&&(await poster.textContent()).includes('TIDAL'));
    await page.locator('#scene-dialog').waitFor({state:'hidden'});
    await until(()=>page.locator('#shuffle').isEnabled());
    await page.waitForFunction(()=>!document.body.classList.contains('home')&&document.querySelector('#work-save')?.disabled===false);
    await page.waitForTimeout(800);
    await page.evaluate(()=>document.fonts.ready);
    record('填写八项封面字段生成 16:9 可编辑画板',await poster.getAttribute('viewBox'));
    assert.equal(await poster.getAttribute('viewBox'),'0 0 1920 1080');
    const old=await poster.innerHTML();
    for(const [key,value] of Object.entries({columns:'4',margin:'88',gutter:'24'}))await page.locator('#locked-grid-'+key).fill(value);
    await page.locator('#locked-grid-gutter').press('Tab');
    assert.deepEqual(await page.locator('#locked-grid-controls input[type=number]').evaluateAll(nodes=>nodes.map(n=>n.value)),['4','88','24']);
    await page.locator('#locked-grid-toggle').check();
    console.log('冻结网格',await page.locator('#locked-grid-controls input[type=number]').evaluateAll(nodes=>nodes.map(n=>n.value)));
    await page.locator('#shuffle').click();
    await until(async()=>{const result=await page.locator('#locked-grid-controls').getAttribute('data-result');return ['accepted','exhausted','error'].includes(result);},50000);
    const gridResult=await page.locator('#locked-grid-controls').getAttribute('data-result');
    console.log('锁网格求解',gridResult,await page.locator('#locked-grid-status').innerText());
    assert.equal(gridResult,'accepted');
    await until(async()=>{const s=await poster.innerHTML();return s&&s!==old&&(await page.locator('#shuffle').isEnabled());});
    await page.locator('#work-save').click();
    let work=await until(async()=> (await api('GET','/v1/works')).works[0]);
    let doc=(await api('GET','/v1/works/'+work.id)).document;
    record('锁网格后换稿并从原界面保存',{columns:doc.page.design.grid.columns,margin:doc.page.design.grid.margin,revision:work.revision});
    assert.equal(doc.page.design.grid.columns,4);assert.equal(doc.page.design.grid.margin,88);
    assert(doc.page.design.groups.length>0);
    await page.locator('#work-list').click();
    await page.locator('#works-grid [aria-label="改名"]').first().click();
    await page.locator('.work-title-input').fill('潮间印刷室 · 春季目录');
    await page.locator('.work-title-input').press('Enter');
    await until(async()=> (await api('GET','/v1/works/'+work.id)).title==='潮间印刷室 · 春季目录');
    await page.locator('.work-open').first().click();
    await page.waitForSelector('#works-dialog',{state:'hidden'});
    await until(async()=>(await poster.textContent()).includes('潮间'));
    record('我的项目中改名并重新打开',true);
    await page.locator('#work-save').click();
    work=await until(async()=>{const w=await api('GET','/v1/works/'+work.id);return w.revision>=2&&w;});
    const stale=await context.request.put(origin+'/v1/works/'+work.id,{data:{title:work.title,document:work.document,revision:1}});
    assert.equal(stale.status(),409);assert.equal((await stale.json()).error,'work_changed');
    record('二次保存与旧版本冲突',work.revision);
    const img=path.join(scratch,'screen.png');
    await page.screenshot({path:img});
    if(retain)fs.copyFileSync(img,path.join(root,'evidence',fmt+'-workbench.png'));
    const files={};
    for(const [type,button] of Object.entries({png:'#save',pdf:'#export-pdf',psd:'#export-psd',svg:'#export-svg'})){
      await until(()=>page.locator(button).isEnabled());
      const downloading = page.waitForEvent('download',{timeout:80000});
      await page.locator(button).click();
      if(['pdf','psd'].includes(type))await page.locator('dialog[open].local-media-dialog').getByRole('button',{name:'导出',exact:true}).click();
      const download=await downloading;const dest=path.join(scratch,'poster.'+type);
      await download.saveAs(dest);const raw=fs.readFileSync(dest);
      assert(raw.length>300);
      if(type==='png'){assert.equal(raw.toString('hex',0,8),'89504e470d0a1a0a');assert(raw.readUInt32BE(16)>=1920);}
      if(type==='pdf')assert.equal(raw.toString('ascii',0,5),'%PDF-');
      if(type==='psd'){assert.equal(raw.toString('ascii',0,4),'8BPS');assert(raw.includes(Buffer.from('TySh')),'PSD editable type layer');}
      if(type==='svg')assert(raw.toString().includes('<path')&&!/<text\b/.test(raw.toString()),'Outlined SVG');
      files[type]={bytes:raw.length};
      if(type==='png') Object.assign(files[type],{width:raw.readUInt32BE(16),height:raw.readUInt32BE(20)});
      record('原版导出 '+type.toUpperCase(),files[type]);
    }
    record('本机积分与策略面板', (await api('GET','/v1/credits/me')).policy.costs);
    await page.locator('#credits-open').click();await page.waitForSelector('#credits-dialog[open]');assert((await page.locator('#credits-costs').innerText()).includes('导出'));await page.locator('#credits-close').click();
    const png=fs.readFileSync(path.join(scratch,'poster.png'));
    const share=await api('POST','/v1/works/'+work.id+'/shares',{title:work.title,png:'data:image/png;base64,'+png.toString('base64')});
    const anonymous = await browser.newContext();
    try {
      const view=await anonymous.request.get(share.url);assert(view.ok());assert((await view.text()).includes(work.title));assert.equal(checksum(await (await anonymous.request.get(share.url+'/poster.png')).body()),checksum(png));
      assert.equal((await anonymous.request.get(origin+'/v1/works/'+work.id)).status(),401);
      await api('DELETE','/v1/shares/'+share.token);assert.equal((await anonymous.request.get(share.url)).status(),404);
    }finally{await anonymous.close();}
    record('匿名只读分享、预览字节与撤销',true);
    if(fmt==='refined')await checkRefined(page,origin,work,api);
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);assert.deepEqual(failures,[]);
    record('外网调用、页面脚本错误与未预期 HTTP 错误',[external.length,errors.length,failures.length]);
    if(retain)fs.writeFileSync(path.join(root,'evidence',fmt+'-workflow.json'),JSON.stringify({browser:browser.version(),checks:records,requests:[...requests].sort(),files},null,2)+'\n');
  }catch(e){
    console.error('Failures',JSON.stringify(failures),'Page errors',errors,'External',external);
    if(page){console.error('Dialogs',await page.locator('dialog[open]').allTextContents().catch(()=>[]),'Toast',await page.locator('#toast').textContent().catch(()=>''));await page.screenshot({path:path.join(scratch,'error.png')}).catch(()=>{});}
    console.error('Test scratch',scratch);throw e;
  }finally{
    if(browser)await browser.close();
    server.kill();
  }
}
async function checkRefined(page,origin,work,api){
    await page.getByRole('button',{name:'专注画布',exact:true}).click();
    assert(await page.locator('body').evaluate(e=>e.classList.contains('focus-canvas')));
    await page.keyboard.press('Escape');
    assert(!(await page.locator('body').evaluate(e=>e.classList.contains('focus-canvas'))));
    const input=page.locator('#desk-name');
    await input.fill('潮间印刷室 · 再版');await input.press('Enter');
    await until(async()=>(await api('GET','/v1/works/'+work.id)).title==='潮间印刷室 · 再版');
    await page.locator('#desk-project').click();
    await page.waitForSelector('#desk-file[open]');
    await page.locator('#desk-share').click();
    await until(()=>page.locator('#desk-url').inputValue());
    await page.locator('#desk-revoke').click();
    await until(async()=>!(await page.locator('#desk-url').inputValue()));
    await page.keyboard.press('Escape');
    record('优化界面专注切换、项目改名及分享管理',true);
    await page.locator('#desk-project').click();
    const choosing=page.waitForEvent('filechooser');
    await page.locator('#desk-file [data-native="project-import"]').click();
    await (await choosing).setFiles(path.join(root,'evidence','河口现场.pianke.json'));
    await until(async()=> (await page.locator('#desk-name').inputValue())==='河口现场',35000);
    const imported=await until(async()=> (await api('GET','/v1/works')).works.find(w=>w.title==='河口现场'));
    const before=(await api('GET','/v1/works/'+imported.id)).document;
    assert.equal(before.series.length,3);
    await page.locator('#scene-edit').click();
    const textField=page.locator('#scene-fields [name="title"]');
    await textField.fill('ESTUARY PRESS');
    await page.locator('#scene-go').click();
    await until(async()=> (await page.locator('#poster svg[data-artwork]').first().textContent()).includes('PRESS'),24000);
    await page.locator('#work-save').click();
    await until(async()=> (await api('GET','/v1/works/'+imported.id)).document.page.copy.title==='ESTUARY PRESS');
    await page.locator('#desk-project').click();
    const done=page.waitForEvent('download');
    await page.locator('#desk-file [data-native="project-export"]').click();
    const file=await done;const dest=path.join(scratch,'roundtrip.pianke.json');await file.saveAs(dest);
    const roundtrip=JSON.parse(fs.readFileSync(dest,'utf8'));
    assert.equal(roundtrip.page.copy.title,'ESTUARY PRESS');assert.equal(roundtrip.series.length,3);
    record('Skill 三页工程从界面导入、修改印刷标题、保存并重新导出',{pages:3,title:roundtrip.page.copy.title});

}
run().catch(e=>{console.error(e);process.exitCode=1});
