// Run against the local preview in a fresh browser context. Never submit to a provider.
const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const url='http://127.0.0.1:'+(process.env.ARTNOW_MINI_PORT||8789)
const out=process.env.ARTNOW_PREVIEW
const image='data:image/jpeg;base64,'+fs.readFileSync('app/assets/retro-preview.jpg').toString('base64')
;(async()=>{
const browser=await chromium.launch(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'})
const p=await browser.newPage({viewport:{width:390,height:844},hasTouch:true})
const messages=[],errors=[]
let calls=0,approve=false
try{
  p.setDefaultTimeout(4500)
  p.on('pageerror',e=>{errors.push(String(e));console.log(e.stack.slice(0,380))})
  p.on('dialog',async d=>{messages.push(d.message());if(approve)await d.accept();else await d.dismiss()})
  await p.route('**/mini/policy',r=>r.fulfill({json:{enabled:true,revision:12,host:'test.invalid',fee:.32,model:'mock'}}))
  await p.route('**/mini/generate',r=>{
    calls++
    const body=r.request().postDataJSON()
    assert(body.confirmed&&body.revision===12&&body.prompt.includes('无字底图')&&body.image.startsWith('data:image/jpeg'))
    return r.fulfill({json:{image}})
  })
  const shot=async name=>{if(out){ await p.locator('#toast').waitFor({state:'hidden'});await p.waitForTimeout(250); await p.screenshot({path:out+'/'+name+'.png'}) }}
  const label=t=>p.getByText(t,{exact:true}).first()
  const click=t=>label(t).click()
  const wait=()=>p.locator('.loading').waitFor({state:'detached'})
  const doc=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('artnow.posters.v1'))[0].doc)
  const pixel=(selector='#poster')=>p.locator(selector).evaluate(c=>{
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
    let hash=0
    for(let i=0;i<pixels.length;i+=16)hash=(hash*31+pixels[i])>>>0
    return hash
  })
  // GPU and CPU antialiasing can differ on separate canvases. Compare actual
  // channels, allowing under one level of mean error and <1% strong deviations.
  const remember=()=>p.evaluate(()=>{
    const c=document.querySelector('#aiPoster')
    window.proposalPixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data
  })
  const matchesPreview=async()=>{
    const delta=await p.evaluate(()=>{
      const c=document.querySelector('#poster')
      const actual=c.getContext('2d').getImageData(0,0,c.width,c.height).data
      const expected=window.proposalPixels
      let total=0,n=0
      for(let i=0;i<actual.length;i++){
        const diff=Math.abs(actual[i]-expected[i])
        total+=diff
        if(diff>10)n++
      }
      return {mean:total/actual.length,changed:n/actual.length}
    })
    assert(delta.mean<1&&delta.changed<.01,JSON.stringify(delta))
  }
  await p.goto(url)
  await p.locator('.cover:visible').click()
  await wait()
  const original=await pixel()
  for(const [name,h] of [['朋友圈',1080],['手机壁纸',1920],['印刷竖版',1350],['小红书',1440]]){
    await p.locator('.format').click()
    await p.locator('.layouts button').filter({hasText:name}).click()
    await click('导出')
    assert.deepEqual(await p.locator('.result').evaluate(async img=>{await img.decode();return [img.naturalWidth,img.naturalHeight]}),[1080,h])
    await click('继续编辑')
  }
  console.log('PNG: four dimensions verified')
  await click('图层')
  await click('＋ 文字')
  await p.locator('textarea').fill('Studio 04')
  await click('完成')
  await label('Studio 04').waitFor()
  const sel=()=>p.locator('.selection').boundingBox()
  const box=await sel()
  const x=box.x+box.width/2,y=box.y+box.height/2
  await p.mouse.move(x,y);await p.mouse.down()
  await p.mouse.move(x+27,y-44,{steps:5});await p.mouse.up()
  const moved=await sel()
  assert(Math.abs(moved.y-box.y+44)<1)
  const client=await p.context().newCDPSession(p)
  const touch=(type,touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints})
  const center={x:x+27,y:y-44,id:1}
  await touch('touchStart',[center,{...center,x:x+62,id:2}])
  await touch('touchMove',[center,{...center,x:x+84,id:2}])
  await touch('touchEnd',[])
  assert((await sel()).width>1.3*moved.width)
  await click('锁定');await click('隐藏');assert.equal(await p.locator('.selection').count(),0)
  await click('显示');await click('解锁')
  await click('置底');await click('置顶')
  await shot('layers')
  await p.locator('button:has(img[src="/icons/history.svg"])').click()
  await p.locator('.version').nth(1).click()
  await shot('history')
  await click('恢复此版')
  await p.locator('button:has(img[src="/icons/undo.svg"])').click()
  await click('存草稿');await wait()
  const saved=await doc()
  assert(saved.layers[saved.free[0].id].scale>1.3)
  await p.locator('.nav button').first().click()
  await click('草稿箱');await p.locator('.draft').first().click()
  await wait()
  await click('图层');await label('Studio 04').waitFor()
  console.log('Layer add, drag, pinch, lock, visibility, order, history restoration and draft verified')
  await click('AI');await shot('assistant')
  await click('智能配色');await shot('palette');assert((await p.locator('.color-band').first().boundingBox()).height>20)
  const before=await pixel()
  const first=await pixel('#aiPoster')
  await p.locator('.ai-option').nth(1).click()
  const second=await pixel('#aiPoster')
  assert.notEqual(first,second)
  await p.locator('.assistant .compare-btn').hover()
  await p.mouse.down()
  await remember();await matchesPreview()
  await p.mouse.up()
  assert.equal(await pixel('#aiPoster'),second)
  await p.locator('.zoom').click()
  await p.locator('dialog[open]').click()
  await p.locator('.assistant button').first().click()
  assert.equal(await pixel(),before)
  await click('智能配色')
  await p.locator('.ai-option').nth(1).click();await remember();await click('应用配色')
  await matchesPreview()
  console.log('Live preview, hold original, zoom, discard and apply verified')
  await click('存草稿');await wait(); assert((await doc()).palette.ink)
  await click('看图写文案')
  await p.locator('.ai-option').nth(2).waitFor({timeout:105000})
  console.log('Caption source:',(await p.locator('.assistant .info .link').innerText()))
  await shot('caption')
  const caption=await p.locator('.option-title text,.option-title span').first().innerText()
  await remember()
  await click('采用文案')
  await matchesPreview()
  await click('存草稿');await wait()
  assert.equal((await doc()).fields.title,caption)
  await click('AI')
  const chooser=p.waitForEvent('filechooser')
  await click('参考图转稿');await (await chooser).setFiles('app/assets/retro-preview.jpg')
  await click('本机识别文字位置')
  await p.locator('.scan-line').first().waitFor({timeout:30000})
  await shot('reference')
  await click('导入文字与风格')
  await click('存草稿');await wait()
  const ref=await doc()
  assert(ref.free.length>1&&ref.layers.title.hidden&&ref.artwork==='fold')
  console.log('Reference lines:',ref.free.length-1)
  await click('AI');await click('风格生图')
  await shot('generate')
  await click('生成底图')
  assert.equal(calls,0)
  assert(messages.at(-1).includes('test.invalid')&&messages.at(-1).includes('0.32'))
  approve=true
  await click('生成底图')
  await label('应用底图').waitFor()
  assert.equal(calls,1)
  await click('应用底图');await wait()
  await click('存草稿');await wait()
  assert((await doc()).fullBleed)
  assert.notEqual(await pixel(),original)
  assert.deepEqual(errors,[])
  assert.equal(messages.length,2)
  console.log('Generation: cancellation and one simulated request verified')
} catch(e){
  console.error((await p.locator('body').innerText()).slice(-410),messages,errors)
  throw e
} finally {await browser.close()}
})()
