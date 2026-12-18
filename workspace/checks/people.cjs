// Return original-image coordinates even on machines without Vision.
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs/promises'), path=require('node:path'),os=require('node:os');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root=path.resolve(__dirname,'..');

async function run(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'artnow-people-'));
  const server=spawn('python3',['-Bu','server.py','--port','0','--data-dir',dir],
    {cwd:root,env:{...process.env,ARTNOW_MODEL_DIR:dir},stdio:['ignore','pipe','inherit']});
  let browser;
  try {
    const origin=await new Promise((resolve,reject)=>{
      server.once('error',reject);
      server.stdout.once('data',chunk=>resolve(new URL(String(chunk).trim()).origin));
    });
    browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
    const page=await browser.newPage({viewport:{width:1220,height:610},reducedMotion:'reduce'});
    page.setDefaultTimeout(12000);
    const errors=[];
    page.on('pageerror',err=>errors.push(err.message));
    const $=s=>page.locator(s);
    const dialog=$('#canvas-style-panel');
    const apply=dialog.locator('#open');
    await page.request.post(origin+'/local/open');
    await page.goto(origin+'/workspace/');
    await $('[data-scene=blank]').click();
    await $('#scene-dialog').waitFor({state:'hidden'});
    const image=path.join(root,'editor_assets/alpine.jpg');
    if(process.env.ARTNOW_PORTRAIT){
      await $('#upload:enabled').click();
      await $('#upload-own-background').click();
      await $('#file').setInputFiles(process.env.ARTNOW_PORTRAIT);
      await $('#write-photo-hint').filter({hasText:'上一稿'}).waitFor({timeout:35000});
      assert.match(await $('#zone-draw').getAttribute('title'),/已识别人物/);
      const downloaded=page.waitForEvent('download');
      await $('#project-export').evaluate(b=>b.click());
      const native=JSON.parse(await fs.readFile(await (await downloaded).path(),'utf8')).page;
      const zones=native.zones.filter(z=>z.id.startsWith('person-'));
      assert(zones.some(z=>z.id.startsWith('person-body-')));
      for (const group of native.design.groups) for (const item of group.items) {
        if (item.kind!=='text') continue;
        const {x,y,w,h}=item.box;
        assert(zones.every(({points:[a,,b]})=>x>=b.x || y>=b.y || x+w<=a.x || y+h<=a.y));
      }
      console.log('PASS 本机 Vision 上传、人物轮廓与普通排版文字区域分离');
    }
    await $('.desk-styles-link').click();
    await dialog.locator('#open:enabled').waitFor();
    const visible=async()=>{
      const ok=await apply.evaluate(b=>{
        const rect=b.getBoundingClientRect();
        const at=b.getRootNode().elementFromPoint(rect.left+rect.width/2,rect.top+rect.height/2);
        return rect.top>=0 && rect.bottom<=innerHeight && b.contains(at);
      });
      assert(ok,'应用风格应完整可见且可点击');
    };
    const shot=async key=>{
      if(process.env.ARTNOW_PROOFS)await page.screenshot({path:path.join(process.env.ARTNOW_PROOFS,'people-'+key+'.png')});
    };
    await visible();
    await dialog.locator('.options summary').click();
    for (const [width,height] of [[1220,610],[390,670],[320,568],[1280,690]]) {
      await page.setViewportSize({width,height});
      for(const end of [false,true]){
        await dialog.locator('.style-scroll').evaluate((el,end)=>el.scrollTop=end?el.scrollHeight:0,end);
        await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
        await visible();
        assert(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1));
      }
      if(width===390) await shot('phone');
    }
    console.log('PASS 矮屏、桌面、手机展开选项后首尾滚动均可应用');
    await dialog.locator('#title').fill('SPRING');
    await dialog.locator('#zh').fill('春日');
    await dialog.locator('#asset').selectOption('upload');
    const endpoint=origin+'/v1/photos/people';
    const sample=await page.request.post(endpoint,{data:{image:'data:image/jpeg;base64,'+(await fs.readFile(image)).toString('base64')}});
    assert.equal(sample.status(),200);
    assert(Array.isArray((await sample.json()).zones));
    const face={id:'person-face-0',kind:'subject',auto:true,hard:true,label:'人脸',
      points:[{x:.05,y:0},{x:.95,y:0},{x:.95,y:.32},{x:.05,y:.32}]};
    const body={...face,id:'person-body-1',label:'人物',points:
      [{x:.48,y:.25},{x:.78,y:.25},{x:.78,y:.91},{x:.48,y:.91}]};
    const {shiftAdditions}=await import(path.join(root,'site/styles/people.js'));
    const custom={items:[{kind:'text'}],bounds:{x:55,y:40,w:15,h:15}};
    const zone={...body,points:body.points.map(p=>({x:p.x*100,y:p.y*100}))};
    const [moved]=shiftAdditions([custom],{groups:[]},[zone],100,100);
    assert(Math.abs(moved.dx)>0 || Math.abs(moved.dy)>0);
    assert.equal(custom.dx,undefined);
    assert.throws(()=>shiftAdditions([{...custom,locked:true}],{groups:[]},[zone],100,100),RangeError);
    let crowded=true;
    const full={...body,points:[{x:0,y:0},{x:1,y:0},{x:1,y:1},{x:0,y:1}]};
    await page.route(endpoint,r=>r.fulfill({json:{available:true,zones:[face,crowded?full:body]}}));
    await dialog.locator('#photo').setInputFiles(image);
    // Even a subject filling the source now fits: reserve a separate type area.
    await dialog.locator('#people-note').filter({hasText:'已避开人物'}).waitFor();
    await dialog.locator('.downloads summary').click();
    const crowdedFile=page.waitForEvent('download');
    await dialog.locator('#project').click();
    const crowdedPage=JSON.parse(await fs.readFile(await (await crowdedFile).path(),'utf8')).page;
    await dialog.locator('.downloads summary').click();
    const {crop,rect}=crowdedPage.design.signature.artFrame.photo;
    assert.deepEqual(crop,[0,0,1,1]);
    const [x,y,w,h]=rect.map((v,i)=>v*(i%2?crowdedPage.height:crowdedPage.width));
    assert(crowdedPage.design.groups.every(g=>g.items.every(({box:b})=>
      b.x>=x+w || b.x+b.w<=x || b.y>=y+h || b.y+b.h<=y)));
    crowded=false;
    await dialog.locator('#avoid-people').uncheck();
    await dialog.locator('#people-note').filter({hasText:'已关闭'}).waitFor();
    await dialog.locator('#avoid-people').check();
    await dialog.locator('#open:enabled').waitFor();
    await dialog.locator('#people-note').filter({hasText:'已避开人物'}).waitFor();
    await dialog.locator('#people-control').scrollIntoViewIfNeeded();
    await visible();
    await shot('desktop');
    await apply.click();
    await dialog.waitFor({state:'hidden'});
    const check=async()=>{
      const download=page.waitForEvent('download');
      await $('#project-export').evaluate(b=>b.click());
      const project=JSON.parse(await fs.readFile(await (await download).path(),'utf8')).page;
      assert(project.zones.some(z=>z.id===face.id));
      const items=project.design.groups.flatMap(g=>g.items).filter(i=>i.kind==='text');
      assert(items.length);
      for (const source of [face,body]) {
        const zone=project.zones.find(z=>z.id===source.id);
        assert(zone);
        const [a,,b]=zone.points;
        const {rect:[x,y,w,h],crop:[u,v,cw,ch]}=project.design.signature.artFrame.photo;
        for (const [i,p] of source.points.entries()) {
          assert(Math.abs(zone.points[i].x-project.width*(x+(p.x-u)*w/cw))<.01);
          assert(Math.abs(zone.points[i].y-project.height*(y+(p.y-v)*h/ch))<.01);
        }
        assert(items.every(({box:r})=>r.x>=b.x || r.x+r.w<=a.x ||
          r.y>=b.y || r.y+r.h<=a.y),'文字不能压住人物');
      }
      return project.design.signature.styleDraw;
    };
    const first=await check();
    await Promise.all([page.waitForResponse(r=>r.url().endsWith('/v1/swap')&&r.ok()),$('#shuffle').click()]);
    await $('#shuffle[aria-busy=false]').waitFor();
    assert.notEqual(await check(),first);
    assert.deepEqual(errors,[]);
    console.log('PASS 人物避让开关、应用、工程导出和再次抽卡');
  } finally {
    await browser?.close();server.kill();await fs.rm(dir,{recursive:true,force:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
