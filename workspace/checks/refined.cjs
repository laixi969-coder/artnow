/* Test the local editorial view using the shipped editor and the real loopback service. */
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.resolve(__dirname,'..'), evidence = path.join(root,'evidence');
const record = process.argv.includes('--record');

async function run() {
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'refined-editor-'));
  const server=spawn(process.env.PYTHON||'python3',['-B','-u',path.join(root,'server.py'),'--port','0','--data-dir',dir],{stdio:['ignore','pipe','pipe']});
  server.stderr.resume();
  const results=[], external=[], errors=[];
  const origin=await new Promise((resolve,reject)=>{
    server.once('error',reject);server.once('exit',code=>reject(new Error('Service stopped '+code)));
    server.stdout.on('data',buf=>{const m=String(buf).match(/http:\/\/127\.0\.0\.1:\d+/);if(m)resolve(m[0]);});
  });
  let browser;
  try {
    browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome',headless:true,args:[
      '--disable-background-networking','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1, EXCLUDE localhost'
    ]});
    for (const device of ['desktop','mobile']) {
      const small=device==='mobile';
      const c=await browser.newContext({viewport:small?{width:390,height:844}:{width:1440,height:900},
        isMobile:small,hasTouch:small,deviceScaleFactor:1,reducedMotion:small?'reduce':'no-preference',acceptDownloads:true,serviceWorkers:'block'});
      await c.route('**/*',r=>{
        const u=new URL(r.request().url());
        if(u.origin===origin||['data:','blob:'].includes(u.protocol))return r.continue();
        external.push(u.origin+u.pathname);return r.abort('blockedbyclient');
      });
      const p=await c.newPage();p.setDefaultTimeout(22000);p.on('pageerror',e=>errors.push(e.message));
      const steps=[],pass=(label,result)=>{assert.ok(result,device+' '+label);steps.push(label);console.log('PASS',device,label);};
      const menu=p.locator('#desk-project'),file=p.locator('#desk-file'),name=p.locator('#desk-name');
      const open=async()=>{await menu.click();await file.waitFor();};
      const screenshot=async key=>{if(record)await p.screenshot({path:path.join(evidence,'refined-'+key+'-'+device+'.png')});};
      try {
        await p.goto(origin+'/local/');
        await p.locator('[data-scene="caption"]').waitFor();
        const account=async()=> (await (await c.request.get(origin+'/v1/me')).json()).id;
        const uid=await account();
        pass('首次打开直接进入新版工作台',!!uid && p.url()===origin+'/workspace/');
        for(const route of ['/','/app/','/app/index.html','/local','/workspace/']){
          const response=await c.request.get(origin+route+'?from=bookmark');
          assert.equal(response.url(),origin+'/workspace/?from=bookmark');
          assert((await response.text()).includes('/local/refined.js'));
        }
        await p.goto(origin+'/app/');
        pass('旧书签保留当前档案',uid===await account());
        await p.waitForURL('**/workspace/');await p.locator('.scene-card[data-scene="portfolio"]').click();
        await p.locator('#scene-fields [name=title]').fill('TIDAL');
        await p.locator('#scene-fields [name=zh]').fill('潮汐档案');
        await p.locator('#scene-go').click();
        await p.waitForFunction(()=>document.querySelector('#poster [data-artwork]')?.textContent.includes('TIDAL') &&
          !document.body.classList.contains('home') && !document.getElementById('work-save').disabled);
        await p.locator('#scene-dialog').waitFor({state:'hidden'});await p.evaluate(()=>document.fonts.ready);
        pass('原工作台创建可编辑双语画布',await p.locator('#poster [data-artwork]').count()>0);
        const title='潮汐档案 · '+(small?'移动校样':'作品集');
        await name.fill(title);await name.press('Enter');
        pass('标题改动传给原输入与待存状态',(await p.locator('#project-name').inputValue())===title && (await p.locator('#desk-status').innerText()).includes('未保存'));
        const visible = await p.evaluate(()=>{
          const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};};
          const dock=document.querySelector('.canvas-actions');
          const buttons=[...dock.querySelectorAll('button')].filter(b=>b.getClientRects().length && b.closest('.tool-pop,.zone-pop,[role=menu]')==null);
          const centers=buttons.map(e=>{const r=e.getBoundingClientRect();return r.top+r.height/2;}).sort((a,b)=>a-b);
          const rows=centers.filter((y,i)=>i===0||y-centers[i-1]>14).length;
          return {viewport:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,
            poster:rect(document.getElementById('poster')),dock:rect(dock),title:rect(document.getElementById('desk-name')),
            project:rect(document.getElementById('desk-project')),focus:rect(document.getElementById('desk-focus')),rows,
            reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
            dockAnimation:getComputedStyle(dock).animationName};
        });
        pass('画布与工具栏均留在视口并互不遮挡', visible.scrollWidth===visible.viewport &&
          visible.poster.w>0 && (small ? visible.poster.y+visible.poster.h<=visible.dock.y+2 :
            visible.dock.y+visible.dock.h<=visible.poster.y+2) && visible.dock.x>=-.1 && visible.dock.x+visible.dock.w<=visible.viewport+1);
        if(small)pass('触摸操作及减动效',visible.title.h>=44&&visible.project.h>=44&&visible.focus.h>=44&&visible.reduced&&visible.dockAnimation==='none');
        await p.locator('#work-save').click();await p.waitForFunction(()=>document.querySelector('#desk-status').textContent==='已保存');
        pass('原生保存回执同步到顶栏',!(await p.locator('#work-save').evaluate(e=>e.classList.contains('dirty'))));
        await p.locator('#toast').waitFor({state:'hidden',timeout:9000}).catch(()=>{});
        await screenshot('editor');
        await p.locator('#desk-focus').focus();await p.keyboard.press('Enter');
        await p.waitForFunction(()=>document.body.classList.contains('focus-canvas')&&document.getElementById('desk-focus').getAttribute('aria-pressed')==='true');
        await p.waitForFunction(w=>document.getElementById('poster').getBoundingClientRect().width>w+1,visible.poster.w);
        const focused=await p.locator('#poster').boundingBox();
        pass('键盘进入专注，作品重新铺满可用区域',focused.width>visible.poster.w&&!(await p.locator('.inspector').isVisible())&&!(await p.locator('.canvas-actions').isVisible()));
        if(!small)await screenshot('focus');
        await p.keyboard.press('Escape');await p.waitForFunction(()=>!document.body.classList.contains('focus-canvas'));
        pass('Esc 退出专注并回到触发控件',await p.locator('#desk-focus').evaluate(e=>e===document.activeElement));
        await menu.focus();await p.keyboard.press('Enter');await file.waitFor();
        pass('键盘打开文件菜单，焦点位于关闭键',await p.locator('#desk-close').evaluate(e=>e===document.activeElement));
        const sharePrice=await p.locator('#credits-costs li').filter({hasText:'分享链接'}).locator('b').textContent();
        pass('分享积分跟随原策略',Number(sharePrice)===0 || (await p.locator('[data-cost-from="share-create"]').textContent())===sharePrice+' 积分');
        await p.keyboard.press('Tab');
        pass('文件菜单内可继续用 Tab 操作并看到焦点',await file.evaluate(e=>e.contains(document.activeElement)&&parseFloat(getComputedStyle(document.activeElement).outlineWidth)>=2));
        await screenshot('file');
        assert.equal(await p.locator('#desk-url').inputValue(),'');
        await p.locator('#desk-share').click();
        await p.waitForFunction(()=>!!document.getElementById('desk-url').value);
        const link=await p.locator('#desk-url').inputValue();
        await p.keyboard.press('Escape');await file.waitFor({state:'hidden'});await open();
        pass('生成真实海报链接，重开菜单仍可读取',(await c.request.get(link)).ok()&&(await p.locator('#share-url').inputValue())===link&&(await p.locator('#desk-url').inputValue())===link);
        await p.locator('#desk-revoke').click();await p.waitForFunction(()=>!document.getElementById('desk-url').value);
        pass('撤回后两个输入清空且原链接失效',(await c.request.get(link)).status()===404&&!(await p.locator('#share-url').inputValue()));
        await p.keyboard.press('Escape');await file.waitFor({state:'hidden'});
        pass('Esc 关闭对话框并恢复项目按钮焦点',await menu.evaluate(e=>e===document.activeElement));
        await open();await p.locator('#desk-file [data-native="work-list"]').click();await p.locator('#works-dialog[open] .work-open').first().waitFor();
        pass('我的项目打开原项目表',await p.locator('#works-grid .work-open').count()>0);
        await p.locator('#works-close').click();await open();
        const dl=p.waitForEvent('download');
        await p.locator('#desk-file [data-native="project-export"]').click();
        const d=await dl,local=path.join(dir,device+'.pianke.json');await d.saveAs(local);
        const project=JSON.parse(await fs.readFile(local,'utf8'));
        pass('原工程可导出',project.format==='pianke-studio' && project.title===title && project.page.design.groups.length>0);
        project.title=title+'导入';
        await open();const pick=p.waitForEvent('filechooser');await p.locator('#desk-file [data-native="project-import"]').click();
        await (await pick).setFiles({name:device+'.pianke.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(project))});
        await p.waitForFunction(expected=>document.getElementById('desk-name').value===expected,project.title);
        pass('原工程重新导入，顶部反映原控制器写回的名称',await p.locator('#project-name').inputValue()===project.title);
        const mobileExports={};
        if(small) {
          // Keep the OS share sheet inside this disposable test. Capture the actual
          // File delivered by the application. Other file types may download normally.
          let receiveShare;
          await p.exposeFunction('receiveShareFile',(name,base64)=>receiveShare?.({name,bytes:Buffer.from(base64,'base64'),delivery:'Web Share'}));
          await p.evaluate(()=>{
            if(typeof navigator.share!=='function')return;
            Object.defineProperty(navigator,'share',{configurable:true,async value({files}) {
              const file=files[0],reader=new FileReader();
              const base64=await new Promise((resolve,reject)=>{
                reader.onload=()=>resolve(reader.result.split(',')[1]);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);
              });
              await window.receiveShareFile(file.name,base64);
            }});
          });
          for (const type of ['pdf','psd','svg']) {
            await open();
            const trigger=p.locator('#desk-file [data-native="export-'+type+'"]');
            assert((await trigger.boundingBox()).height>=44);
            const price=await p.locator('#credits-costs li').filter({hasText:'导出矢量'}).locator('b').textContent();
            assert(!price || (await trigger.locator('[data-cost-from]').textContent())===price+' 积分');
            let timer,onDownload;
            const delivery=new Promise((resolve,reject)=>{
              receiveShare=resolve;
              onDownload=async d=>{
                try {
                  const dest=path.join(dir,'mobile-export.'+type);await d.saveAs(dest);
                  resolve({name:d.suggestedFilename(),bytes:await fs.readFile(dest),delivery:'download'});
                } catch(e) {reject(e);}
              };
              p.once('download',onDownload);
              timer=setTimeout(async()=>reject(new Error('未收到 '+type+' 文件，页面提示 '+(await p.locator('#toast').textContent()))),30000);
            });
            let file;
            try {
              await trigger.click();
              if(type!=='svg') await p.locator('dialog[open].local-media-dialog').getByRole('button',{name:'导出',exact:true}).click();
              file=await delivery;
            } finally {clearTimeout(timer);p.removeListener('download',onDownload);receiveShare=null;}
            const bytes=file.bytes;
            pass('手机项目菜单导出 '+type.toUpperCase(),type==='pdf'?bytes.toString('ascii',0,5)==='%PDF-':type==='psd'?bytes.toString('ascii',0,4)==='8BPS':bytes.includes(Buffer.from('<path'))&&!/<text\b/.test(bytes.toString()));
            mobileExports[type]={bytes:bytes.length,delivery:file.delivery};
          }
        }
        results.push({device,steps,layout:visible,focusPoster:focused,...(small?{mobileExports}:{})});
      } finally {await c.close();}
    }
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
    if(record)await fs.writeFile(path.join(evidence,'refined-ui.json'),JSON.stringify({browser:browser.version(),results,externalRequests:external,pageErrors:errors},null,2)+'\n');
  } finally {
    if(browser)await browser.close();
    if(server.exitCode===null){const end=new Promise(resolve=>server.once('exit',resolve));server.kill();await end;}
    await fs.rm(dir,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
