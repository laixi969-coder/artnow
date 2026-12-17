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
  let onCall;
  const mock=http.createServer(async(req,res)=>{
    let bytes='';
    req.setEncoding('utf8');
    for await(const chunk of req) bytes+=chunk;
    const body=JSON.parse(bytes);
    calls.push({url:req.url,auth:req.headers.authorization,body});
    const scene={summary:'雪山映在湖里',candidates:['雪线','清晨','山影'].map((zh,i)=>({
      zh,lineZh:'等风把湖水翻过来',en:['Snow','Morning','Shadows'][i],lineEn:'The wind turns the lake over.'}))};
    if(onCall) await onCall();
    res.setHeader('Content-Type','application/json');
    res.end(JSON.stringify({choices:[{message:{content:JSON.stringify(scene)}}],
      usage:calls.length===3?undefined:{prompt_tokens:500,completion_tokens:100}}));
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
    const context=await browser.newContext({viewport:{width:1376,height:940}});
    const p=await context.newPage();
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
      await p.goto(origin+'/ops/enter/'+ticket);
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
    // A stale setup form should stop before sending any password.
    assert.match(await p.innerText('#entry-note'),/10 分钟/);
    await p.fill('#secret','temporary-test-only');
    await p.fill('#confirmation','temporary-test-only');
    let logins=0;
    const countLogin=r=>{ if(new URL(r.url()).pathname==='/ops/login') logins++; };
    p.on('request',countLogin);
    await p.context().clearCookies({name:'artnow_entry'});
    await p.click('#login-form button');
    await p.waitForFunction(()=>document.querySelector('#login-error').textContent.includes('入口已失效'));
    assert.equal(logins,0);
    assert.equal(await p.inputValue('#secret'),'');
    assert.equal(await p.inputValue('#confirmation'),'');
    assert(await p.isDisabled('#login-form button'));
    p.off('request',countLogin);
    await enter();
    // Also cover expiry between preflight and submit.
    await p.route('**/ops/login',route=>route.fulfill({status:404,body:'Not Found'}),{times:1});
    await p.fill('#secret','temporary-test-only');
    await p.fill('#confirmation','temporary-test-only');
    await p.click('#login-form button');
    await p.waitForFunction(()=>document.querySelector('#login-error').textContent.includes('入口已失效'));
    assert(await p.isDisabled('#login-form button'));
    await p.context().clearCookies({name:'artnow_entry'});
    await enter();
    // Empty the disposable owner's ledger before signing in. A login prompt,
    // the admin header and a client-supplied flag must confer no exemption.
    const credits=async(request=req)=>(await request.get(origin+'/v1/credits/me')).json();
    assert.equal((await credits()).balance,100);
    for(let i=0;i<5;i++)assert((await post('/v1/exports',{format:'video'})).ok());
    assert.equal((await post('/v1/exports',{format:'video',unlimited:true})).status(),402);
    const currentUser=async(request=req)=>(await request.get(origin+'/v1/me')).json();
    const ordinary=await currentUser();
    // Opening the ordinary workspace auto-claims today's reward. Settle it before comparing ledgers.
    assert.equal((await (await post('/v1/credits/claim',{})).json()).amount,5);
    assert((await post('/v1/exports',{format:'pdf'})).ok());
    const empty=await credits();
    assert.equal(empty.balance,0);
    assert.equal(empty.policy.costs.photo,10);
    const password=crypto.randomBytes(30).toString('hex');
    const email=await p.inputValue('#email');
    assert.equal(email,'66445039@qq.com');
    const passwordPath='/api/auth/sign-in/password';
    assert.equal((await post(passwordPath,{email,password,setup:true,confirmation:password})).status(),401);
    assert.equal((await post('/api/auth/email-otp/send-verification-otp',{email})).status(),400);
    assert.deepEqual(await currentUser(),ordinary);
    const previous=await browser.newContext();
    await previous.addCookies((await context.cookies()).filter(c=>c.name==='local_session'));
    const oldDesk=await context.newPage();
    await oldDesk.goto(origin+'/workspace/');
    await oldDesk.locator('#account-settings-name').filter({hasText:ordinary.email}).waitFor({state:'attached'});
    assert.equal((await post('/ops/login',{email:'someone@example.org',password,setup:true,confirmation:password})).status(),401);
    await p.fill('#secret',password);
    await p.fill('#confirmation',password);
    await p.click('#login-form button');await p.waitForSelector('#view .stat');
    const operator=await currentUser();
    assert.equal(operator.email,email);
    assert.equal(operator.role,'admin');
    assert.notEqual(operator.id,ordinary.id);
    assert.equal((await previous.request.get(origin+'/v1/me')).status(),401);
    await previous.close();
    await oldDesk.locator('#account-settings-name').filter({hasText:email}).waitFor({state:'attached'});
    await oldDesk.close();
    const admin=await credits();
    assert.equal(admin.balance,0);
    assert.equal(admin.unlimited,true);
    assert(Object.values(admin.policy.costs).every(cost=>cost===0));
    const desk=await p.context().newPage();
    await desk.goto(origin+'/workspace/');
    await desk.locator('#credits-balance').filter({hasText:'无限'}).waitFor({state:'attached',timeout:8000});
    await desk.locator('#credits-open').evaluate(b=>b.click());
    await desk.waitForSelector('#credits-dialog[open]');
    assert.equal(await desk.textContent('#credits-big'),'无限');
    assert.match(await desk.textContent('#credits-today'),/外部模型费用另计/);
    assert(await desk.locator('#credits-invite-link').isHidden());
    if(out)await desk.locator('#credits-dialog').screenshot({path:path.join(out,'credits.png')});
    await desk.close();
    const png='data:image/png;base64,'+(await fs.readFile(path.join(root,'checks/fixtures/reference-archive.png'))).toString('base64');
    const documentFile=JSON.parse(await fs.readFile(path.join(root,'../engineering/fixtures/one-page.pianke.json')));
    const work=await (await post('/v1/works',{title:'积分验证',document:documentFile})).json();
    assert(work.id);
    assert((await post('/v1/works/'+work.id+'/shares',{png})).ok());
    assert((await post('/v1/photos/local',{image:png,draft:false,width:800,height:640})).ok());
    assert((await post('/v1/split',{text:'海岸观察展\n潮间带\n六月八日开幕'})).ok());
    for(const format of ['svg','pdf','psd','video'])assert((await post('/v1/exports',{format})).ok(),format);
    assert.equal((await post('/v1/exports',{format:'unknown'})).status(),400);
    assert.deepEqual(await credits(),admin);
    console.log('PASS 超级管理员零余额上传、拆解、四种导出、分享，账本未变');
    const standard=await browser.newContext({viewport:{width:390,height:844}});
    const login=await standard.newPage();
    login.setDefaultTimeout(6000);
    await login.goto(origin+'/sign-in/?mode=login');
    await login.getByText('使用密码登录').click();
    await login.fill('#email',email.toUpperCase());
    await login.fill('#password','wrong-password');
    await login.click('button[type=submit]');
    await login.waitForSelector('#error');
    assert.equal((await login.request.get(origin+'/v1/me')).status(),401);
    await login.fill('#password',password);
    await login.click('button[type=submit]');
    await login.waitForURL(origin+'/workspace/');
    await login.locator('#credits-balance').filter({hasText:'无限'}).waitFor({state:'attached'});
    assert.deepEqual(await currentUser(login.request),{...operator,role:'user'});
    assert.equal((await login.request.get(origin+'/v1/works/'+work.id)).status(),200);
    assert.equal((await login.request.get(origin+api)).status(),404);
    assert.equal((await login.request.post(origin+'/ops/login',{data:{email,password},
      headers:{Origin:origin,'X-ArtNow-Admin':'1'}})).status(),404);
    assert.equal((await login.request.get(origin+'/admin/')).status(),404);
    assert((await login.request.post(origin+'/v1/exports',{data:{format:'video'}})).ok());
    assert.deepEqual(await credits(login.request),admin);
    await login.request.post(origin+'/api/auth/sign-out',{data:{}});
    await login.request.post(origin+'/local/open',{data:{}});
    assert.notEqual((await currentUser(login.request)).id,operator.id);
    assert.equal((await credits(login.request)).policy.costs.export_video,20);
    assert((await login.request.delete(origin+'/v1/account',{data:{confirm:(await currentUser(login.request)).email}})).ok());
    await standard.close();
    console.log('PASS 手机密码登录同一工作台、无限积分、无后台权限，退出后本机档案无法恢复管理员');
    assert(!(await fs.readFile(path.join(dir,'artnow-operator.json'),'utf8')).includes(password));
    await p.click('#logout');await p.waitForURL(origin+'/workspace/');
    assert.equal((await req.get(origin+api)).status(),404);
    assert.deepEqual(await credits(),admin);
    await post('/api/auth/sign-out',{});
    await post('/local/open',{});
    assert.deepEqual(await currentUser(),ordinary);
    assert.equal((await req.get(origin+'/v1/works/'+work.id)).status(),404);
    assert.deepEqual(await credits(),empty);
    assert.equal((await post('/v1/exports',{format:'video'})).status(),402);
    await enter();
    assert(await p.isHidden('#confirmation'));
    assert.equal((await post('/ops/login',{email,password:'incorrect'})).status(),401);
    await p.fill('#secret',password);
    await p.click('#login-form button');await p.waitForSelector('#view .stat');
    const old=await read();
    assert.equal(old.days.length,7);assert.equal(old.totals.accounts,2);
    assert.equal(old.skill.name,'hiccai-wenan');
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
    for(const role of ['text','vision']){
      const field=k=>'[name="'+role+'.'+k+'"]';
      await p.click('#'+role+'-advanced summary');
      await p.selectOption(field('mode'),'api');
      for(const [k,v] of Object.entries({model:role+'-demo',url:endpoint,key:'fixture-secret',input:'20',output:'30',call:'0.2'}))
        await p.fill(field(k),v);
    }
    await p.fill('[name="vision.image"]','0.5');
    await p.fill('[name=budget]','10');
    await save();
    assert.equal((await post('/ops/config',old.config)).status(),409);
    await nav('skills');
    await p.check('[name=refine]');await save();
    const saved=await read();
    assert.equal(saved.config.text.hasKey,true);
    assert.equal(saved.config.refine,true);
    assert(!JSON.stringify(saved).includes('fixture-secret'));
    const image='data:image/jpeg;base64,'+(await fs.readFile(path.join(root,'editor_assets/alpine.jpg'))).toString('base64');
    assert.equal((await post('/v1/copy/from-image',{image,revision:0})).status(),409);
    const result=await post('/v1/copy/from-image',{image,revision:saved.config.revision});
    assert.equal(result.status(),200);
    const draft=await result.json();
    assert.equal(draft.refined,true);assert.equal(draft.source,'api');
    assert.equal(calls.length,2);
    assert(calls.every(c=>c.auth==='Bearer fixture-secret'&&c.url==='/v1/chat/completions'&&JSON.stringify(c.body).includes('hiccai-wenan')));
    assert(JSON.stringify(calls[0].body).includes('data:image/'));
    assert(!JSON.stringify(calls[1].body).includes('data:image/'));
    await post('/v1/events',{name:'image_copy_apply',props:{language:'both',entry:'editor'}});
    await nav('settings');await p.click('#text-advanced summary');await p.fill('[name="text.input"]','200');await save();
    for (const role of ['vision','text']) {
      const stale=await post('/ops/test',{role,revision:saved.config.revision});
      assert.equal(stale.status(),409);
    }
    assert.equal(calls.length,2);
    await p.fill('[name="text.url"]','invalid');
    await p.click('#text-advanced summary');
    await p.selectOption('[name="text.mode"]','local');
    assert(await p.locator('#config').evaluate(form=>form.checkValidity()));
    await p.click('#reset');
    await p.click('[data-test=text]');
    await p.waitForSelector('#text-test:has-text("已连通")');
    const data=await read();
    assert.equal(data.totals.calls,3);assert.equal(data.totals.unknown,1);
    assert.equal(data.totals.tokensIn,1000);assert.equal(data.totals.tokensOut,200);
    assert.equal(data.totals.aiUsers,1);assert.equal(data.languages.both,1);assert.equal(data.contexts.editor,1);
    assert.equal(data.models.length,2);assert(Math.abs(data.totals.cost-.926)<1e-8);
    assert(!JSON.stringify(data.logs).includes('雪山'));
    await nav('cost');
    await p.click('[data-days="7"]');await p.waitForSelector('[data-days="7"][aria-pressed=true]');
    await p.waitForSelector('canvas');await shot('cost');
    await nav('logs');
    const download=p.waitForEvent('download');
    await p.click('#csv');assert((await download).suggestedFilename().endsWith('.csv'));
    await p.setViewportSize({width:390,height:844});await p.click('#theme');
    for(const page of ['overview','models','cost','users','usage','skills','settings','logs']){
      await nav(page);await p.waitForTimeout(100);
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth),page);
      if(['overview','settings','cost'].includes(page))await shot('mobile-'+page);
    }
    assert.deepEqual(errors,[]);
    // A second account only uses local suggestions, then leaves mid-request.
    const guest=await browser.newContext();
    const other=guest.request;
    await other.post(origin+'/local/open');
    const me=await (await other.get(origin+'/v1/me')).json();
    assert.equal((await other.get(origin+api)).status(),404);
    const quick=await (await post('/ops/config',{...data.config,refine:false,
      vision:{mode:'off',rates:{}}})).json();
    const suggest=await other.post(origin+'/v1/copy/from-image',{data:{image,revision:quick.revision}});
    assert.equal((await suggest.json()).source,'local');
    const after=await read();
    assert.equal(after.totals.quickSuggestions,1);
    for(const key of ['calls','unknown','monthUnknown','aiUsers','cost'])
      assert.equal(after.totals[key],data.totals[key],key);
    assert.equal(after.logs[0].provider,'system');
    const live=await (await post('/ops/config',{...data.config,revision:quick.revision,refine:false,
      vision:{...data.config.vision,key:'fixture-secret'}})).json();
    let deleted;
    onCall=async()=>{
      onCall=null;
      deleted=await other.delete(origin+'/v1/account',{data:{confirm:me.email}});
    };
    const pending=await other.post(origin+'/v1/copy/from-image',{data:{image,revision:live.revision}});
    assert.equal(deleted.status(),200);
    assert.equal(pending.status(),200);
    const closed=await read();
    assert.equal(closed.totals.calls,4);
    assert.equal(closed.logs[0].owner,'已注销用户');
    assert.equal(closed.logs[0].task,'from-image');
    assert.equal(closed.totals.tests,1);
    await guest.close();
    await p.click('#menu');await p.click('#logout');await p.waitForURL(origin+'/workspace/');
    assert.equal((await req.get(origin+api)).status(),404);
    // Starting from a signed-out browser also signs the operator into the workspace.
    await post('/api/auth/sign-out',{});
    await enter();
    assert.equal((await post('/ops/login',{email,password})).status(),200);
    assert.equal((await req.get(origin+api)).status(),200);
    assert.deepEqual(await currentUser(),operator);
    await post('/api/auth/sign-out',{});
    assert.equal((await req.get(origin+api)).status(),404);
    console.log('PASS 身份切换、模型配置版本、快速推荐单独统计、注销时保留已发生用量');
    console.log('PASS 管理员鉴权、模型设置、技能、图片与文字分流、历史费率、缺失用量、用户分析、CSV、八页窄屏和退出');
  } finally{
    await browser?.close();mock.close();srv.kill();await fs.rm(dir,{force:true,recursive:true});
  }
}
run().catch(e=>{console.error(e);process.exitCode=1;});
