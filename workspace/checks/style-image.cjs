// Run from the installed workbench. Uses temporary data and a loopback-only model fixture.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const out=process.env.ARTNOW_PROOFS;
async function run(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'artnow-image-'));
  const calls=[];
  const mock=http.createServer(async(req,res)=>{
    const chunks=[];
    for await(const chunk of req) chunks.push(chunk);
    const raw=Buffer.concat(chunks);
    const gemini=req.url.includes('generateContent');
    calls.push({url:req.url,auth:req.headers.authorization||req.headers['x-goog-api-key'],raw});
    const img=(await fs.readFile(path.join(root,'editor_assets/alpine.jpg'))).toString('base64');
    res.setHeader('Content-Type','application/json');
    if(raw.includes('FAIL-ME')) return res.end(JSON.stringify({data:[{url:'https://example.com/unused'}]}));
    res.end(JSON.stringify(gemini?{
      candidates:[{content:{parts:[{text:'Done'},{inlineData:{data:img}}]}}],
      usageMetadata:{promptTokenCount:110,candidatesTokenCount:300}
    }:{data:[{b64_json:img}],usage:{input_tokens:100,output_tokens:200}}));
  });
  await new Promise(r=>mock.listen(0,'127.0.0.1',r));
  const endpoint='http://127.0.0.1:'+mock.address().port+'/v1';
  const srv=spawn('python3',['-Bu','server.py','--port','0','--data-dir',dir],{cwd:root,env:{...process.env,ARTNOW_MODEL_DIR:dir},stdio:['ignore','pipe','inherit']});
  let browser;
  try{
    const origin=await new Promise((resolve,reject)=>{
      srv.once('error',reject);srv.once('exit',code=>reject(Error('server exit '+code)));
      srv.stdout.once('data',chunk=>resolve(new URL(String(chunk).trim()).origin));
    });
    browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
    const context=await browser.newContext({viewport:{width:1376,height:940}});
    const p=await context.newPage();
    p.setDefaultTimeout(15000);
    const errors=[];
    p.on('pageerror',e=>errors.push(e.message));
    const req=p.request, api='/ops/overview?days=7';
    const read=async()=>await (await req.get(origin+api)).json();
    const post=(route,data,addr=origin)=>req.post(origin+route,{data,headers:{Origin:addr,'X-ArtNow-Admin':'1'}});
    const shot=async label=>{if(out)await p.screenshot({path:path.join(out,'test-'+label+'.png')});};
    assert.equal((await post('/local/open?view=refined',{})).status(),200);
    const crypto=require('node:crypto');
    const enter=async()=>{
      const ticket=crypto.randomBytes(36).toString('hex');
      await fs.writeFile(path.join(dir,'.operator-ticket'),crypto.createHash('sha256').update(ticket).digest('hex'));
      await p.goto(origin+'/ops/enter/'+ticket);
      await p.waitForSelector('#secret');
      assert.equal((await req.get(origin+'/ops/enter/'+ticket)).status(),404);
    };
    const ui=await p.context().newPage();
    ui.setDefaultTimeout(20000);
    ui.on('pageerror',e=>errors.push(e.message));
    const snap=async name=>{if(out)await ui.screenshot({path:path.join(out,'style-'+name+'.png')});};
    await ui.goto(origin+'/workspace/#caption');
    await ui.click('#caption-demo');
    await ui.waitForSelector('#caption-options button');
    const title='#caption-form [name=title]';
    await ui.fill(title,'EDITED');
    await ui.click('#caption-stylize');
    await ui.getByText(/尚未启用生图/).waitFor();
    assert.doesNotMatch(await ui.innerText('#si-policy'),/管理员|模型|接口/);
    assert(await ui.isDisabled('#si-generate'));
    assert.equal(await ui.locator('#si-style option').count(),21);
    assert.equal(await ui.inputValue('#si-style'),'original');
    const original=await ui.inputValue('#si-prompt');
    assert.match(original,/沿用原图风格/);
    assert(!original.includes('EDITED'));
    assert.match(original,/无字底图/);
    await snap('off');
    await ui.setViewportSize({width:390,height:844});
    assert(await ui.locator('#style-image-dialog').evaluate(el=>el.scrollWidth<=el.clientWidth));
    await ui.waitForTimeout(300);
    await snap('mobile');
    await ui.setViewportSize({width:1376,height:940});
    await ui.setInputFiles('#si-file',path.join(root,'editor_assets/alpine.jpg'));
    await ui.waitForSelector('#si-use:visible');
    await ui.selectOption('#si-style','cinema');
    // Switching style while viewing a result must keep the reference aspect ratio.
    const ratio = text => text.match(/\d+:\d+/)[0];
    assert.equal(ratio(await ui.inputValue('#si-prompt')),ratio(original));
    await ui.click('#si-after');
    await ui.click('#si-use');
    await ui.click('#caption-restore');
    await ui.getByText(/已恢复原图/).waitFor();
    assert.equal(await ui.inputValue(title),'EDITED');
    assert.equal(calls.length,0);
    await ui.click('#caption-stylize');
    await ui.waitForSelector('#si-refresh:visible');
    const unsent=await ui.inputValue('#si-prompt');
    await enter();
    const password=crypto.randomBytes(30).toString('hex');
    await p.fill('#secret',password);
    await p.fill('#confirmation',password);
    await p.click('#login-form button');await p.waitForSelector('#view .stat');
    const nav=async name=>{
      if(!await p.isVisible('#sidebar'))await p.click('#menu');
      await p.click('#nav a[href="#'+name+'"]');
      await p.waitForSelector('#nav a[href="#'+name+'"][aria-current="page"]',{state:'attached'});
    };
    const save=async()=>{
      const response=p.waitForResponse(r=>r.url().includes('/ops/overview'));
      await p.click('#config button[type=submit]');assert.equal((await response).status(),200);
      await p.waitForSelector('#reload:enabled');
    };
    await nav('settings');
    const field=k=>'[name="image.'+k+'"]';
    await p.click('#image-advanced summary');
    await p.selectOption(field('mode'),'api');
    for(const [k,v] of Object.entries({model:'image-demo',url:endpoint,key:'fixture-secret',image:'0.25'}))
      await p.fill(field(k),v);
    await save();
    const cfg=(await read()).config;
    assert.equal(cfg.image.hasKey,true);
    await shot('image-settings');
    const route='/v1/images/style';
    const policy=await (await req.get(origin+route)).json();
    assert(!JSON.stringify([policy,cfg]).includes('fixture-secret'));
    assert.equal(policy.fee,0.25);
    assert.equal((await post(route,{revision:cfg.revision})).status(),400);
    assert.equal((await post(route,{revision:0,confirmed:true})).status(),409);
    await ui.click('#si-refresh');
    await ui.waitForSelector('#si-generate:enabled');
    assert.doesNotMatch(await ui.innerText('#style-image-dialog'),/image-demo|127\.0\.0\.1/);
    assert.match(await ui.innerText('#si-policy'),/0\.25.*参考图和提示词.*外部/);
    await ui.click('#si-recipient summary');
    assert.match(await ui.innerText('#si-destination'),/127\.0\.0\.1/);
    await ui.click('#si-recipient summary');
    assert.equal(await ui.inputValue('#si-prompt'),unsent);
    assert.equal(calls.length,0);
    const seen=new Set();
    for(const id of await ui.locator('#si-style option').evaluateAll(xs=>xs.map(x=>x.value))){
      await ui.selectOption('#si-style',id);
      const text=await ui.inputValue('#si-prompt');
      assert(!text.includes('undefined') && text.includes('无字底图'));
      assert(text.length<=2000 && !text.includes('EDITED'));
      if(id!=='original') assert.match(text,/留给后期排版/);
      seen.add(text);
    }
    assert.equal(seen.size,21);
    const variations=await ui.evaluate(async()=>{
      const {stylePrompt}=await import('/styles/style-prompt.js');
      const base={width:1080,height:1440,fields:{title:'PRIVATE',zh:'私有文案'},summary:'海岸上的贝壳'};
      return [
        stylePrompt('retro',base),
        stylePrompt('retro',{...base,fields:{title:'PRIVATE'}}),
        stylePrompt('oriental',base),
        stylePrompt('cinema',{...base,composition:'catalog'}),
        stylePrompt('retro',{...base,composition:'detail',colors:{ink:'#FFFFFF',paper:'#000000',accent:'#ABC123'}}),
        stylePrompt('original',{...base,layoutStyle:'cinema'}),
        stylePrompt('editorial',{...base,layoutStyle:'editorial',draw:7}),
      ];
    });
    for (const text of variations) {
      assert.match(text,/竖幅 3:4/);
      assert(text.includes('海岸上的贝壳'));
      assert.doesNotMatch(text,/PRIVATE|私有文案|undefined|NaN/);
    }
    assert.match(variations[0],/上半幅/);
    assert.match(variations[1],/顶部35%/);
    assert.match(variations[2],/左侧.*右侧/);
    assert.match(variations[3],/左侧/);
    assert.match(variations[4],/底部[\s\S]*#000000.*#ABC123.*偏暗.*#FFFFFF/);
    assert.match(variations[5],/底部/);
    assert.doesNotMatch(variations[5],/电影剧照|环境底色/);
    assert.match(variations[6],/顶部/);
    await ui.selectOption('#si-style','cinema');
    const auto=await ui.inputValue('#si-prompt');
    assert.match(auto,/电影剧照/);
    await ui.fill('#si-prompt','Edited prompt');
    await ui.selectOption('#si-style','retro');
    assert.match(await ui.inputValue('#si-prompt'),/网点/);
    await ui.selectOption('#si-style','cinema');
    assert.equal(await ui.inputValue('#si-prompt'),'Edited prompt');
    await ui.click('#si-reset');
    assert.equal(await ui.inputValue('#si-prompt'),auto);
    await snap('ready');
    assert.equal(calls.length,0);
    await ui.fill('#si-prompt','Warm light');
    await ui.click('#si-generate');
    await ui.waitForSelector('#si-use');
    await snap('result');
    assert.equal(calls.length,1);
    assert.equal(calls[0].url,'/v1/images/edits');
    assert(calls[0].raw.includes('Warm light') && calls[0].raw.includes('filename="reference.jpg"'));
    await ui.click('#si-before');
    assert(await ui.isHidden('#si-use'));
    await ui.click('#si-after');
    await ui.click('#si-use');
    await ui.waitForSelector('#caption-restore');
    assert.equal(await ui.inputValue(title),'EDITED');
    const upload=ui.waitForRequest(r=>r.url().endsWith('/v1/photos/local'));
    await ui.click('#caption-go');
    assert.equal((await upload).postDataJSON().words.copy.title,'EDITED');
    await ui.waitForSelector('#poster svg[data-artwork]');
    await ui.click('#style-photo');
    await ui.waitForSelector('#si-generate:enabled');
    await ui.fill('#si-prompt','FAIL-ME');
    await ui.click('#si-generate');
    await ui.getByText(/未返回可用/).waitFor();
    assert.doesNotMatch(await ui.innerText('#si-status'),/模型|HTTP|接口/);
    assert(await ui.isHidden('#si-use'));
    await ui.click('#si-cancel');
    assert.equal(await ui.inputValue('#copy-title'),'EDITED');
    const sample='data:image/jpeg;base64,'+(await fs.readFile(path.join(root,'site/styles/previews/clay.jpg'))).toString('base64');
    for(const protocol of ['seedream','gemini']){
      const config=(await read()).config;
      Object.assign(config.image,{protocol,key:'fixture-secret',model:protocol+'-id'});
      assert.equal((await post('/ops/config',config)).status(),200);
      const revision=(await read()).config.revision;
      const res=await post(route,{image:sample,confirmed:true,prompt:'draw',revision});
      assert.equal(res.status(),200);
      const body=JSON.parse(calls.at(-1).raw);
      if(protocol==='seedream'){
        assert.equal(calls.at(-1).url,'/v1/images/generations');
        assert.equal(body.image,sample);
      }else{
        assert.equal(calls.at(-1).url,'/v1/models/gemini-id:generateContent');
        assert.equal(body.contents[0].parts[1].inlineData.data,sample.split(',')[1]);
      }
    }
    assert.deepEqual(calls.map(x=>x.auth),['Bearer fixture-secret','Bearer fixture-secret','Bearer fixture-secret','fixture-secret']);
    const report=await read();
    assert.equal(report.totals.image,4);
    assert.equal(report.totals.cost,0.75);
    assert(!JSON.stringify(report).includes('Warm light'));
    const panel=ui.locator('#canvas-style-panel');
    await panel.waitFor({state:'hidden'});
    await ui.click('#style-photo');
    await ui.waitForSelector('#si-generate:enabled');
    await ui.selectOption('#si-style','clay');
    const promptText=await ui.inputValue('#si-prompt');
    assert.match(promptText,/黏土/);
    assert(!promptText.includes('EDITED'));
    const width=Number(await panel.locator('#width').inputValue());
    const height=Number(await panel.locator('#height').inputValue());
    const [w,h]=ratio(promptText).split(':').map(Number);
    assert.equal(w*height,h*width);
    await ui.click('#si-generate');
    await ui.click('#si-use');
    assert.equal(JSON.parse(calls.at(-1).raw).contents[0].parts[0].text,promptText);
    await panel.locator('#restore-photo').waitFor();
    assert.equal(await panel.locator('#title').inputValue(),'EDITED');
    await panel.locator('#open:enabled').click();
    await panel.waitFor({state:'hidden'});
    assert.equal(await ui.inputValue('#copy-title'),'EDITED');
    await snap('editor');
    const trial=await post('/ops/test',{role:'image',confirmed:true,revision:report.config.revision});
    assert.equal(trial.status(),200);
    assert.equal((await read()).totals.tests,1);
    assert.deepEqual(errors,[]);
    console.log('PASS 可选生图、导入恢复、三个接口、异常保护、费用、图层保留、样稿应用');
  } finally{
    await browser?.close();mock.close();srv.kill();await fs.rm(dir,{force:true,recursive:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
