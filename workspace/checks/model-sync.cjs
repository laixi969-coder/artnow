// Run from the installed workbench. Uses temporary data and a loopback-only model fixture.
const assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {spawn}=require('node:child_process'),http=require('node:http');
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
const root=path.resolve(__dirname,'..');
const out=process.env.ARTNOW_PROOFS;
async function run(){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'artnow-admin-'));
  const calls=[];
  const photo=(await fs.readFile(path.join(root,'editor_assets/alpine.jpg'))).toString('base64');
  const mock=http.createServer(async(req,res)=>{
    let bytes='';
    for await(const chunk of req) bytes+=chunk;
    const {pathname,searchParams}=new URL(req.url,'http://localhost');
    const auth=req.headers.authorization||req.headers['x-goog-api-key'];
    calls.push({pathname,auth,method:req.method,token:searchParams.get('pageToken')});
    res.setHeader('Content-Type','application/json');
    const send=value=>res.end(JSON.stringify(value));
    if(pathname==='/proxy/models')return send({data:[{model:'company/alpha'},{id:17,model:'company/beta'},{model_id:'other'}]});
    if(pathname==='/unexpected/models')return send({data:[{price:1}]});
    if(pathname.startsWith('/redirect/')){
      res.writeHead(302,{Location:'/never'});return res.end();
    }
    if(pathname.startsWith('/denied/')){
      res.writeHead(401);return send({error:auth});
    }
    if(pathname.startsWith('/missing/')){
      res.writeHead(404);return res.end();
    }
    if(req.method==='GET'){
      if(pathname==='/v1beta/models'){
        if(searchParams.has('pageToken'))return send({models:[{name:'models/gemini-b'}]});
        return send({models:[{name:'models/gemini-a'}],nextPageToken:'next +&'});
      }
      if(pathname==='/api/v3/models')return send({data:['seedream']});
      const ids=Array.from({length:10},(_,i)=>'chat-'+i);
      if(calls.length>1)ids.push('chat-new');
      return send({data:[...ids,'chat-0'].map(id=>({id}))});
    }
    if(pathname.endsWith(':generateContent'))return send({candidates:[{content:{parts:[{inlineData:{data:photo}}]}}]});
    if(pathname.includes('/images/'))return send({data:[{b64_json:photo}]});
    const body=JSON.parse(bytes);
    calls.at(-1).model=body.model;
    const scene={summary:'雪山映在湖里',candidates:['雪线','清晨','山影'].map((zh,i)=>({
      zh,lineZh:'等风把湖水翻过来',en:['Snow','Morning','Shadows'][i],lineEn:'The wind turns the lake over.'}))};
    return send({choices:[{message:{content:JSON.stringify(scene)}}],usage:{prompt_tokens:10,completion_tokens:5}});
  });
  await new Promise(r=>mock.listen(0,'127.0.0.1',r));
  const endpoint='http://127.0.0.1:'+mock.address().port+'/v1';
  const srv=spawn('python3',['-Bu','server.py','--port','0','--data-dir',dir],{cwd:root,stdio:['ignore','pipe','inherit']});
  let browser;
  try{
    const origin=await new Promise((resolve,reject)=>{
      srv.once('error',reject);srv.once('exit',code=>reject(Error('server exit '+code)));
      srv.stdout.once('data',chunk=>resolve(new URL(String(chunk).trim()).origin));
    });
    browser=await chromium.launch({channel:process.env.CHROME_CHANNEL||'chrome'});
    const p=await browser.newPage({viewport:{width:1376,height:940}});
    p.setDefaultTimeout(6000);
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
      assert.equal((await req.head(origin+'/ops/enter/'+ticket)).status(),404);
      await p.goto(origin+'/ops/enter/'+ticket+'#settings');
      await p.waitForSelector('#secret');
      assert.equal((await req.get(origin+'/ops/enter/'+ticket)).status(),404);
    };
    for(const route of [api,'/admin/','/admin/index.html','/admin/console.js']) {
      assert.equal((await req.get(origin+route)).status(),404);
    }
    assert.equal((await post('/ops/login',{secret:'bad'})).status(),404);
    await enter();
    assert.equal((await req.get(origin+api)).status(),401);
    assert.equal((await post('/ops/config',{},'https://example.com')).status(),403);
    const password=crypto.randomBytes(30).toString('hex');
    const email=await p.inputValue('#email');
    assert.equal(email,'66445039@qq.com');
    assert.equal((await post('/ops/login',{email:'someone@example.org',password,setup:true,confirmation:password})).status(),401);
    const base=endpoint.slice(0,-3);
    const save=async()=>{
      const loaded=p.waitForResponse(r=>r.url().includes('/ops/overview'));
      await p.click('#config button[type=submit]');
      assert.equal((await loaded).status(),200);
      await p.waitForSelector('#config button[type=submit]:enabled');
    };
    const advanced=async prefix=>{
      if(!await p.locator('#'+prefix+'-advanced').evaluate(el=>el.open))await p.click('#'+prefix+'-advanced summary');
    };
    const fill=async(prefix,key,v)=>{
      if(['name','call'].includes(key))await advanced(prefix);
      return p.fill('[name="'+prefix+'.'+key+'"]',v);
    };
    const set=async(prefix,key,v)=>{
      await advanced(prefix);
      return p.selectOption('[name="'+prefix+'.'+key+'"]',v);
    };
    const sync=async prefix=>{
      const r=p.waitForResponse(r=>r.url().endsWith('/ops/models'));
      await p.click('[data-sync="'+prefix+'"]');
      assert.equal((await r).status(),200);
      await p.waitForSelector('#'+prefix+'-result[data-state=ok]');
    };
    const test=async prefix=>{
      if(prefix.startsWith('image'))p.once('dialog',d=>d.accept());
      const r=p.waitForResponse(r=>r.url().endsWith('/ops/test'));
      await p.click('[data-test="'+prefix+'"]');
      const response=await r;
      assert.equal(response.status(),200,await response.text());
      await p.waitForSelector('#'+prefix+'-test[data-state=ok]');
    };
    assert.equal((await post('/ops/models',{})).status(),401);
    await p.fill('#secret',password);
    await p.fill('#confirmation',password);
    await p.check('#remember');
    await p.click('#login-form button');
    await p.waitForSelector('#text-card');
    assert.equal(p.url(),origin+'/admin/#settings');
    const guest=await browser.newContext();
    assert.equal((await guest.request.get(origin+'/admin/')).status(),404);
    assert.equal((await guest.request.post(origin+'/ops/models',{data:{}})).status(),404);
    await guest.close();
    const roles=['text','vision','image'];
    await shot('settings-start');
    // The main flow never needs the advanced controls. No credentials or paid requests.
    const live=process.env.ARTNOW_TEST_ATLAS_LIVE==='1';
    if(live)p.setDefaultTimeout(25000);
    for(const role of roles) {
      await p.click('[data-add='+role+']');
      const id=role+'-1';
      assert(await p.isHidden('[name="'+id+'.mode"]'));
      assert(await p.isHidden('[name="'+id+'.name"]'));
      assert.equal(await p.evaluate(()=>document.activeElement.name),id+'.url');
      await fill(id,'url','https://api.atlascloud.ai/'+(role==='vision'?'v1':'api/v1'));
      if(role==='image'){
        assert(await p.isHidden('[name="image-1.protocol"]'));
        assert.equal(await p.inputValue('[name="image-1.protocol"]'),'atlas');
      }
      assert(await p.isVisible('[data-verify='+id+']'));
      if(live) {
        await sync(id);
        const count=await p.locator('#'+id+'-list option').count()-1;
        assert(count>0);
        console.log('Atlas Cloud 公开模型',role,count);
        await p.selectOption('#'+id+'-list',{index:1});
        assert(await p.isHidden('#'+id+'-list'));
        await p.click('#'+role+'-card [data-pick]:visible');
        assert(await p.isVisible('#'+id+'-list'));
        await p.click('#'+role+'-card [data-pick]:visible');
      }
    }
    await p.evaluate(()=>window.scrollTo(0,0));
    await shot(live?'atlas-catalog':'atlas-form');
    await p.click('[data-verify=image-1]');
    await p.waitForSelector('#image-1-verification[data-state=error]');
    assert.match(await p.textContent('#image-1-verification'),/密钥/);
    assert(!(await read()).totals.calls);
    await fill('image-1','url','https://generativelanguage.googleapis.com/v1beta');
    assert.equal(await p.inputValue('[name="image-1.protocol"]'),'gemini');
    await fill('image-1','url','https://ark.cn-beijing.volces.com/api/v3');
    assert.equal(await p.inputValue('[name="image-1.protocol"]'),'seedream');
    await fill('image-1','url','https://api.openai.com/v1');
    assert.equal(await p.inputValue('[name="image-1.protocol"]'),'openai');
    await p.click('#reset');
    p.setDefaultTimeout(6000);
    await set('image','mode','api');
    await set('image','protocol','atlas');
    assert.equal(await p.inputValue('[name="image.url"]'),'https://api.atlascloud.ai/api/v1');
    await p.click('#reset');
    for(const role of roles){
      const id=role+'-1';
      await p.click('[data-add='+role+']');
      if(role==='image')await set(id,'protocol','gemini');
      await fill(id,'name','平台 A');
      await fill(id,'url',role==='image'?base+'/v1beta':endpoint);
      await fill(id,'key','fixture-secret-'+role);
      await sync(id);
      if(role==='image'){
        assert.equal(calls.at(-1).token,'next +&');
        assert.equal(calls.at(-1).auth,'fixture-secret-image');
        assert.equal(await p.locator('#image-1-list option').count(),3);
        await p.selectOption('#image-1-list','gemini-b');
      }else{
        if(role==='text'){
          assert.equal(await p.locator('#text-1-list option').count(),11);
          await fill(id,'model','manual');
          await sync(id);
          assert.equal(await p.inputValue('#text-1-model'),'manual');
          await p.fill('#text-1-filter','new');
          assert.equal(await p.locator('#text-1-list option').count(),2);
        }
        await p.selectOption('#'+id+'-list','chat-new');
        assert.equal(calls.at(-1).auth,'Bearer fixture-secret-'+role);
      }
      await fill(id,'call','0.15');
      await test(id);
      await p.click('[data-profile='+role+']');
      await p.click('[data-profile='+id+']');
      assert(await p.isVisible('#'+id+'-test[data-state=ok]'));
      await p.click('#'+role+'-card [data-default]');
    }
    assert.equal((await read()).config.revision,0);
    assert.equal((await read()).totals.calls,3);
    await save();
    let report=await read(),config=report.config;
    assert(!JSON.stringify(report).includes('fixture-secret'));
    for(const role of roles){
      assert(config[role].hasKey);
      assert.equal(config[role].lastTest.ok,1);
      assert.match(await p.textContent('#'+role+'-test'),/上次测试已连通/);
      assert.equal(config.alternates[role].length,1);
      assert.equal(config.alternates[role][0].mode,role==='image'?'off':'local');
    }
    await sync('text');
    assert.equal(calls.at(-1).auth,'Bearer fixture-secret-text');
    await p.click('#text-card [data-clone]');
    assert.equal(await p.inputValue('[name="text-2.key"]'),'');
    assert.equal(await p.locator('#text-2-list option').count(),12);
    await sync('text-2');
    assert.equal(calls.at(-1).auth,'Bearer fixture-secret-text');
    await fill('text-2','model','other-a');
    await p.click('[data-add=text]');
    await fill('text-3','url',base+'/b/v1');
    await fill('text-3','name','平台 B');
    await fill('text-3','model','chat-new');
    await fill('text-3','key','fixture-secret-b');
    await fill('text-3','call','0.3');
    await test('text-3');
    assert.equal(calls.at(-1).auth,'Bearer fixture-secret-b');
    await p.click('#text-card [data-default]');
    await p.click('[data-add=image]');
    await set('image-2','protocol','seedream');
    await fill('image-2','url',base+'/api/v3');
    await fill('image-2','name','平台 C');
    await fill('image-2','key','fixture-secret-c');
    await sync('image-2');
    assert.equal(calls.at(-1).pathname,'/api/v3/models');
    assert.equal(calls.at(-1).auth,'Bearer fixture-secret-c');
    await p.selectOption('#image-2-list','seedream');
    await p.click('[data-add=vision]');
    await fill('vision-2','url',base+'/b/v1');
    await fill('vision-2','name','平台 B');
    await fill('vision-2','model','vision-b');
    await fill('vision-2','key','fixture-secret-vision-b');
    await p.click('#vision-card [data-default]');
    await save();
    report=await read();
    config=report.config;
    assert.equal(config.alternates.text.length,3);
    assert.equal(config.alternates.image.length,2);
    assert.equal(config.alternates.vision.length,2);
    assert.equal(config.text.name,'平台 B');
    assert.equal(config.image.model,'gemini-b');
    assert.equal(config.vision.model,'vision-b');
    assert(!config.vision.lastTest);
    assert.equal(config.alternates.vision[0].lastTest.ok,1);
    assert(!JSON.stringify(report).includes('fixture-secret'));
    assert.deepEqual(report.models.filter(m=>m.role==='text').map(m=>[m.platform,m.stats.cost]).sort(),[['平台 A',.15],['平台 B',.3]]);
    await p.evaluate(()=>{window.scrollTo(0,0);document.getElementById('message').hidden=true;});
    await shot('multi');
    await p.setViewportSize({width:375,height:810});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot('multi-mobile');
    await p.setViewportSize({width:1376,height:940});
    await test('text');
    assert.equal(calls.at(-1).auth,'Bearer fixture-secret-b');
    await p.click('[data-profile=text-3]');
    await test('text-3');
    assert.equal(calls.at(-1).auth,'Bearer fixture-secret-text');
    assert.equal(calls.at(-1).model,'other-a');
    await advanced('text-3');
    await p.check('[name="text-3.clearKey"]');
    await sync('text-3');
    assert.equal(calls.at(-1).auth,undefined);
    await fill('text-3','url',base+'/other');
    await sync('text-3');
    assert.equal(calls.at(-1).auth,undefined);
    p.once('dialog',d=>d.accept());
    await p.click('#text-card [data-remove]');
    await save();
    config=(await read()).config;
    assert.equal(config.alternates.text.length,2);
    const proxy=path=>post('/ops/models',{role:'text',revision:config.revision,draft:{...config.text,url:base+path}});
    assert.deepEqual((await (await proxy('/proxy')).json()).models,['company/alpha','company/beta','other']);
    assert.match(await (await proxy('/unexpected')).text(),/没有可识别的模型 ID/);
    const before=calls.length;
    const draft={...config.text,url:base+'/denied',key:'fixture-secret-invalid'};
    const probe=(url,revision=config.revision)=>post('/ops/models',{role:'text',revision,draft:{...draft,url}});
    assert.equal((await probe(endpoint,0)).status(),409);
    assert.equal((await post('/ops/test',{role:'image',revision:config.revision})).status(),409);
    assert.equal(calls.length,before);
    for(const [route,msg] of [['denied','401'],['missing','手动'],['redirect','跳转']]){
      const r=await probe(base+'/'+route);
      assert.equal(r.status(),502);
      const body=await r.text();
      assert(body.includes(msg)&&!body.includes(draft.key));
    }
    assert(!calls.some(c=>c.pathname==='/never'));
    const picture=await post('/v1/copy/from-image',{image:'data:image/jpeg;base64,'+photo,revision:config.revision});
    assert.equal((await picture.json()).source,'api');
    assert.equal(calls.at(-1).model,'vision-b');
    assert.equal(calls.at(-1).auth,'Bearer fixture-secret-vision-b');
    assert.equal(calls.length,before+4);
    const denied=await post('/ops/test',{role:'text',revision:config.revision,draft});
    assert.equal(denied.status(),502);
    assert(!(await denied.text()).includes(draft.key));
    assert.equal((await read()).config.text.lastTest.ok,1);
    await fill('text','key','fixture-secret-replaced');
    assert.equal(await p.textContent('#text-test'),'');
    await save();
    assert(!(await read()).config.text.lastTest);
    assert.equal((await read()).config.alternates.text[0].lastTest.ok,1);
    await p.click('#logout');await p.waitForURL(origin+'/workspace/');
    assert.equal((await req.get(origin+api)).status(),404);
    await p.goto(origin+'/admin/#settings');await p.waitForSelector('#secret');
    assert.equal((await req.get(origin+api)).status(),401);
    assert(await p.isChecked('#remember'));
    await p.fill('#secret',password);
    await p.click('#login-form button');await p.waitForSelector('#text-card');
    await post('/api/auth/sign-out',{});
    assert.equal((await req.get(origin+'/admin/')).status(),404);
    assert.deepEqual(errors,[]);
    console.log('PASS 受限直达、每类多平台、同步与筛选、未保存测试、切换默认、克隆、移除、密钥隔离、平台费用与工作台调用');
  }finally{
    await browser?.close();mock.close();srv.kill();await fs.rm(dir,{force:true,recursive:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
