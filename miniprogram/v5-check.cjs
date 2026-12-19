// Compiled WXML, actual editor and Canvas. The model check is opt-in and loopback only.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const sharp=require('sharp')
const env=process.env, out=env.ARTNOW_PREVIEW
const fields=require('../docs/design-review/canvas/comparison.json').fields
const url=port=>'http://127.0.0.1:'+Number(port)
// Use the actual exported bytes at the same scale for both panels.
async function comparison(browser,before,after){
  const page=await browser.newPage({viewport:{width:1200,height:864}})
  const panel=(label,name,png)=>'<section><header><b>'+label+'</b><span>'+name+
    '</span></header><img src="data:image/png;base64,'+png.toString('base64')+'"></section>'
  await page.setContent('<meta charset="utf-8"><style>body{margin:0 36px;display:flex;gap:48px;color:#232927;background:#e6e7e4;font:20px -apple-system,sans-serif}header{display:flex;align-items:baseline;justify-content:space-between;margin:27px 0 20px}b{font-size:25px}span{font-size:18px;color:#59615c}img{display:block;width:540px;box-shadow:0 6px 17px #171d1915}</style>'+
    panel('优化前','极简编辑 · 原版构图',before)+panel('优化后','东方留白 · 五个可编辑文字层',after))
  await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  await page.screenshot({path:out+'/spread.png'})
  await page.close()
}
async function test(){
  if(out)fs.mkdirSync(out,{recursive:true})
  const browser=await chromium.launch(env.CHROMIUM_PATH?{executablePath:env.CHROMIUM_PATH}:{channel:'chrome'})
  const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
  const errors=[],requests=[]
  const el=s=>p.locator(s)
  const click=t=>p.getByText(t,{exact:true}).first().click()
  const ready=()=>el('.loading').waitFor({state:'detached'})
  const pixel=()=>el('#poster').evaluate(c=>c.toDataURL())
  const save=async()=>{
    await click('存草稿')
    await ready()
    return p.evaluate(()=>JSON.parse(localStorage.getItem('artnow.posters.v1'))[0].doc)
  }
  const shot=async name=>{
    if(!out)return
    await el('#toast').waitFor({state:'hidden'})
    await p.waitForTimeout(220)
    await p.screenshot({path:out+'/'+name+'.png'})
  }
  const exportPNG=async name=>{
    await click('导出')
    const png=Buffer.from((await el('.result').getAttribute('src')).split(',')[1],'base64')
    const {width,height}=await sharp(png).metadata()
    assert.deepEqual([width,height],[1080,1440])
    if(out)fs.writeFileSync(out+'/'+name+'.png',png)
    await click('继续编辑')
    return png
  }
  const advise=async()=>{
    const response=p.waitForResponse(r=>r.url().endsWith('/mini/design'),{timeout:103000})
    await click('本机模型建议')
    const ai=await (await response).json()
    assert(ai.model?.includes('Qwen'),JSON.stringify(ai))
    await p.getByText('本机 Qwen 建议').waitFor()
    console.log(ai)
    return ai
  }
  const start=async port=>{
    await p.goto(url(port))
    await click('极简编辑')
    await ready()
    await click('文案')
    await click('编辑文案')
    for(const [i,text] of Object.values(fields).entries()){
      await el('.field-tabs button').nth(i).click()
      await el('textarea').fill(text)
    }
    await click('完成')
    await el('.editor').waitFor({state:'detached'})
  }
  p.setDefaultTimeout(4500)
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.stack.slice(0,400))})
  p.on('dialog',async d=>{errors.push(d.message());await d.dismiss()})
  p.on('request',r=>{if(r.url().includes('/mini/'))requests.push(r.url().split('/').pop())})
  try{
    let baseline
    if(env.ARTNOW_BASE_PORT){
      await start(env.ARTNOW_BASE_PORT)
      baseline=await exportPNG('baseline')
    }
    await start(env.ARTNOW_MINI_PORT||8789)
    const before=await exportPNG('before')
    if(baseline)assert(baseline.equals(before),'Unmodified template differs from baseline')
    const original=await pixel()
    await click('优化排版')
    const choose=async label=>{
      await click(label)
      console.log(label,await el('.planning>.muted').innerText())
      assert(!await el('.planning .warning').count(),label)
    }
    for(const label of ['中文断行','网格重排','层级精修','材质取色','分层排版','审美方向'])await choose(label)
    assert.deepEqual(requests,[])
    await choose('东方留白')
    await shot('proposal')
    const trial=await pixel()
    assert(trial!==original)
    await el('.compare-btn').hover()
    await p.mouse.down()
    assert(await pixel()===original)
    await p.mouse.up()
    assert(await pixel()===trial)
    await click('取消')
    assert(await pixel()===original)
    await click('优化排版')
    await click('审美方向')
    await click('东方留白')
    const advice=env.ARTNOW_LOCAL_MODEL==='1'?await advise():null
    if(advice)assert.equal(advice.result.主方向,'东方留白')
    const accepted=await pixel()
    await shot('selected')
    await click('应用到画布')
    assert(await pixel()===accepted)
    await el('#act-undo').click()
    assert(await pixel()===original)
    await el('button:has(img[src="/icons/redo.svg"])').click()
    assert(await pixel()===accepted)
    const after=await exportPNG('after')
    assert(!before.equals(after))
    const initial=await save()
    assert.deepEqual(initial.fields,fields)
    assert.equal(initial.edition.rows.length,5)
    if(out)await comparison(browser,before,after)
    await shot('layers')
    await click('更多')
    await click('状态审查')
    await el('.delivery').getByText('存草稿',{exact:true}).click()
    await el('.audit-block').first().waitFor()
    const audit=await el('.delivery').innerText()
    for(const state of ['空白','就绪','处理中','成功','失败','重试','键盘验收','窄屏验收'])assert(audit.includes(state),state)
    await shot('audit')
    await el('.delivery .square').click()
    await el('#layer-date').click()
    await click('编辑')
    await el('textarea').fill('06.08 — 09.07')
    await shot('edit')
    await click('完成')
    const edited=await pixel()
    assert(edited!==accepted)
    await el('#act-undo').click()
    assert(await pixel()===accepted)
    await el('button:has(img[src="/icons/redo.svg"])').click()
    assert(await pixel()===edited)
    const saved=await save()
    assert.deepEqual(saved.fields,{...fields,date:'06.08 — 09.07'})
    assert.deepEqual(saved.edition.rows,initial.edition.rows)
    const final=await exportPNG('edited')
    await p.reload()
    await click('草稿箱')
    await el('.draft').first().click()
    await ready()
    const reopened=await exportPNG('reopened')
    assert(final.equals(reopened),'Reopened PNG differs')
    await click('图层')
    await shot('reopened-editor')
    await el('#layer-title').click()
    await click('编辑')
    assert.equal(await el('textarea').inputValue(),fields.title)
    await click('取消')
    console.log('Preview, cancel, apply, undo/redo, date edit, save, reopen, PNG equality verified')
    for(const label of ['朋友圈','手机壁纸','印刷竖版','小红书']){
      await el('.format').click()
      await el('.layouts button').filter({hasText:label}).click()
      await ready()
      const reflow=await save()
      assert.equal(reflow.size,{'朋友圈':'square','手机壁纸':'wall','印刷竖版':'print','小红书':'portrait'}[label])
      assert.deepEqual(reflow.fields,saved.fields)
      assert(reflow.edition.rows.length>=5)
    }
    const result={fields,advice,beforeMatchesBaseline:baseline?baseline.equals(before):undefined,
      applied:initial.edition,edited:saved.fields.date,reopenedEqual:final.equals(reopened)}
    if(env.ARTNOW_LOCAL_MODEL==='1'){
      await click('图层')
      await click('优化排版')
      await click('分层排版')
      const ai=await advise()
      await shot('qwen')
      await click('应用到画布')
      const modelDoc=await save()
      assert.equal(modelDoc.edition.align,ai.result.对齐)
      assert.equal(modelDoc.edition.lead,Number(ai.result.主行)-1)
      assert.deepEqual(modelDoc.fields,saved.fields)
      assert.deepEqual(requests,['design','design'])
      result.model=ai
      const generated=await exportPNG('model')
      const modelPixels=await pixel()
      await el('#layer-date').click()
      await click('编辑')
      await el('textarea').fill(fields.date)
      await click('完成')
      assert(await pixel()!==modelPixels)
      await el('#act-undo').click()
      assert(await pixel()===modelPixels)
      await save()
      await p.reload()
      await click('草稿箱')
      await el('.draft').first().click()
      await ready()
      const restored=await exportPNG('model-reopened')
      assert(generated.equals(restored),'Model layout did not survive editing, undo and reopen')
      result.modelReopenedEqual=true
    }
    if(out)fs.writeFileSync(out+'/comparison.json',JSON.stringify(result,null,2)+'\n')
    assert.deepEqual(errors,[])
  }catch(err){
    console.error((await el('body').innerText()).slice(-540),errors)
    if(out)await p.screenshot({path:out+'/error.png'})
    throw err
  }finally{await browser.close()}
}
test().catch(e=>{console.error(e.message.slice(0,520));process.exitCode=1})
