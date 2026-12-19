// Run the shipped JS on real Canvas 2D. Only the WeChat host and file APIs are simulated.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright-core')
const { buildSync } = require('esbuild')
const app = path.join(__dirname, 'app')
const limited = process.argv.includes('--limited')

async function run() {
  const { pages } = require('./app/app.json')
  const entry = pages[1]
  for (const entry of pages) for (const ext of ['js', 'json', 'wxss', 'wxml']) assert(fs.existsSync(path.join(app, entry + '.' + ext)))
  const script = buildSync({
    stdin: { resolveDir: app, contents: `
      window.poster = require('./poster')
      window.core = require('./shared')
      window.drafts = require('./drafts')
      window.library = require('./library')
      require('./pages/home/index')
      window.home = window.editor
      require('./${entry}')` },
    bundle: true, write: false
  }).outputFiles[0].text
  const browser = await chromium.launch(process.env.CHROMIUM_PATH
    ? { executablePath: process.env.CHROMIUM_PATH } : { channel: 'chrome' })
  try {
    const page = await browser.newPage({ viewport: {width: 390, height: 844} })
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('https://artnow.test/**', route => {
      const file = new URL(route.request().url()).pathname
      if (file === '/') return route.fulfill({contentType:'text/html', body:'<!doctype html><body></body>'})
      if (!/^\/(assets|icons)\/[\w.-]+$/.test(file)) return route.abort()
      return route.fulfill({path: path.join(app, file)})
    })
    await page.goto('https://artnow.test/')
    await page.evaluate(limited => {
      if (limited) {
        Intl.Segmenter = undefined
        const proto = CanvasRenderingContext2D.prototype
        const measure = proto.measureText
        proto.measureText = function(value) { return {width: measure.call(this, value).width} }
        proto.ellipse = proto.roundRect = undefined
      }
      const app = {}
      window.getApp = () => app
      window.Page = config => { window.editor = config }
      window.canvas = document.createElement('canvas')
      const files = window.savedFiles = new Map()
      const store = new Map()
      canvas.createImage = () => {
        const image = new Image()
        Object.defineProperty(image, 'src', {set(value) { image.setAttribute('src', files.get(value) || value) }})
        return image
      }
      window.wx = {
        navigateTo: opts => { window.destination = opts.url },
        env: { USER_DATA_PATH: '/private' },
        getWindowInfo: () => ({ windowWidth: innerWidth, windowHeight: innerHeight, statusBarHeight: 47,
          screenHeight: innerHeight, safeArea: { bottom: innerHeight - 34 } }),
        getMenuButtonBoundingClientRect: () => ({ top: 53, height: 32, left: innerWidth - 96 }),
        createOffscreenCanvas: opts => new OffscreenCanvas(opts.width, opts.height),
        showModal: opts => { window.modal = opts; return Promise.resolve({confirm:true}) },
        showToast: opts => { window.toast = opts.title },
        getStorageSync: key => structuredClone(store.get(key)),
        setStorageSync: (key, data) => store.set(key, structuredClone(data)),
        getFileSystemManager: () => ({
          accessSync(file) { if (!files.has(file)) throw Error('missing file') },
          copyFileSync(from, to) { files.set(to, files.get(from) || from) },
          unlinkSync(file) { files.delete(file) }
        }),
        canvasToTempFilePath(opts) {
          const out = document.createElement('canvas')
          out.width = opts.destWidth
          out.height = opts.destHeight
          out.getContext('2d').drawImage(opts.canvas, 0, 0, out.width, out.height)
          window.png = out.toDataURL(opts.fileType === 'jpg' ? 'image/jpeg' : 'image/png', opts.quality)
          opts.success({tempFilePath: png})
          opts.complete?.()
        },
        saveImageToPhotosAlbum: opts => opts.success()
      }
    }, limited)
    await page.addScriptTag({content: script})
    await page.evaluate(() => {
      home.setData = editor.setData = function(patch) { Object.assign(this.data, structuredClone(patch)) }
      home.onLoad()
      home.onShow()
      editor.createSelectorQuery = () => ({
        select() { return this }, fields() { return this }, exec(fn) { fn([{node:canvas}]) }
      })
      editor.onLoad()
      editor.onReady()
    })
    await page.waitForFunction(() => !editor.data.busy)
    assert.equal(await page.evaluate(() => editor.data.problem), '')
    if (process.env.ARTNOW_WXML) await require('./ui-check.cjs')(page, process.env.ARTNOW_WXML)
    const result = await page.evaluate(async () => {
      const check = (value, msg) => { if (!value) throw Error(msg) }
      const event = dataset => ({currentTarget:{dataset}})
      const ctx = canvas.getContext('2d')
      // A fresh poster uses the five local stages. A saved pre-feature doc keeps its geometry.
      const eventDoc={...poster.initial(),style:'editorial',fields:{title:'海岸音乐节',date:'06.08',zh:'COAST LIVE'}}
      check(await editor.commit(eventDoc,'reset'),'new event')
      const eventPage=poster.preparePlate(canvas,eventDoc,editor.image).project.page
      const oldPage=poster.preparePlate(canvas,{...eventDoc,posterSkills:undefined},editor.image).project.page
      const dateSize=page=>page.design.groups.find(g=>g.roles[0]==='date').items[0].fontSize
      check(eventPage.design.stats.posterPlan.focus==='event' && !oldPage.design.stats.posterPlan,'event route and legacy draft')
      check(dateSize(eventPage)>dateSize(oldPage),'small date repaired after review')
      check(editor.data.designNotes.length===5,'in-app explanation')
      editor.showDecisions()
      check(window.modal.content.includes('放大日期'),'actual repair in review')
      const film={...eventDoc,fields:{title:'春日电影',date:'06.08'}}
      const filmPage=poster.preparePlate(canvas,film,editor.image).project.page
      check(filmPage.design.groups[0].items[0].family!==eventPage.design.groups[0].items[0].family,'title font changed')
      check(filmPage.design.stats.posterPlan.focus==='cinema' && dateSize(filmPage)===dateSize(oldPage),'same date, different purpose')
      check(eventPage.design.signature.artFrame && filmPage.design.signature.artFrame &&
        eventPage.design.signature.artFrame.window[1]!==filmPage.design.signature.artFrame.window[1],'image follows brief')
      const legacy=poster.preparePlate(canvas,{...eventDoc,artDirection:undefined},editor.image)
      check(!legacy.project.page.design.signature.artFrame,'old draft re-cropped')
      const verse={...eventDoc,style:'type',fields:{title:'海与浪风与光我与你',zh:'YOU AND THE SEA',note:'海边朗读会',date:'04.21'}}
      check(await editor.commit(verse,'reset'),'verse')
      const winner=poster.proofs(canvas,verse,editor.image)[0]
      for(const draw of [0,winner.draw]) {
        const result=poster.preparePlate(canvas,{...verse,draw},editor.image)
        const lines=result.project.page.design.groups[0].items.map(i=>i.value)
        check(lines.join('/')==='海与浪/风与光/我与你','lost parallel clauses in proof')
        check(!result.quality.error,'verse proof invalid')
      }
      // Render the same busy crop as a flexible picture and a fixed full-bleed plate.
      const photo = wx.createOffscreenCanvas({type:'2d',width:1080,height:1440})
      const tiles=photo.getContext('2d')
      for(let x=0;x<1080;x+=22)for(let y=0;y<1440;y+=22){
        tiles.fillStyle=((x+y)/22)%2?'white':'black'
        tiles.fillRect(x,y,22,22)
      }
      const cover={...poster.initial(),style:'fashion',photo:'test',fields:{title:'ART'}}
      const plans=[false,true].map(fullBleed=>{
        for(let draw=0;draw<=core.drawCycleLength;draw++){
          const doc={...cover,fullBleed,draw}
          const trial=poster.preparePlate(canvas,doc,photo)
          if(!trial.plan || trial.plan.method!==(fullBleed?'局部遮挡':'缩小图片'))continue
          const pixel=()=>Array.from(ctx.getImageData(80,120,1,1).data)
          const first=pixel()
          poster.preparePlate(canvas,doc,photo)
          check(String(first)===String(pixel()),'plate changed on repeat')
          check(!poster.preparePlate(canvas,{...doc,autoLayout:false},photo).plan,'legacy draft changed')
          return trial.plan.rect
        }
      })
      check(plans[0]?.w===plans[0]?.h && plans[0]?.w<1 && plans[1]?.w<.5,'same treatment for different crops')
      const rejected = [], planRejections=[]
      let rendered = 0, sizesChecked=0
      for (const style of Object.keys(core.cards)) {
        const doc = {...poster.initial(), style}
        check(await editor.commit(doc), style + ': ' + window.modal?.content)
        for (const [composition] of core.compositionOptions) {
          const source={...doc,composition}
          check(await editor.commit(source,'reset'),'seed '+style+composition)
          await editor.openPlan(event({method:'editable_type'}))
          if(editor.data.plan.ready) {
            await editor.applyPlan()
            check(editor.data.doc.edition?.rows.length>=5,'missing rows '+style+composition)
            check(JSON.stringify(editor.data.doc.fields)===JSON.stringify(source.fields),'edited input '+style)
            check(!poster.layout(ctx,editor.data.doc).quality.error,'bad suggestion '+style)
            editor.undo()
          } else {
            planRejections.push([style,composition,editor.data.plan.error])
            editor.closeCompare()
          }
          check(JSON.stringify(editor.data.doc)===JSON.stringify(source),'plan undo '+style+composition)
        }
        const picks = poster.proofs(canvas, doc, editor.image)
        check(picks.length > 0 && picks.length <= 3, 'proofs ' + style)
        for (const [composition] of core.compositionOptions) {
          for (const size of editor.data.sizes) {
            const item = {...doc,composition,size:size.id}
            canvas.height=size.height
            try { poster.paint(canvas,item,editor.image) }
            catch (error) { throw Error([style,composition,size.id,error.message].join('/')) }
            sizesChecked++
          }
          canvas.height=poster.height
          for (let draw = 0; draw <= core.drawCycleLength; draw++) {
            const item = {...doc, composition, draw}
            try {
              const candidate = poster.layout(ctx, item)
              poster.paint(canvas, item, editor.image, candidate)
              rendered++
            } catch (error) {
              if (!(error instanceof RangeError) || draw === 0) throw Error([style,composition,draw,error.message].join('/'))
              rejected.push([style,composition,draw,error.message])
            }
          }
        }
      }
      home.like(event({id:'retro'}))
      home.showLiked()
      check(home.data.visible.length === 1 && home.data.visible[0].id === 'retro', 'favorite')
      home.showLiked()
      home.filter(event({index:1}))
      check(home.data.visible.length === 5, 'category')
      home.launch(event({style:'cinema'}))
      check(window.destination === '/pages/editor/index?style=cinema', 'open editor')
      for (const feature of library.features) {
        const doc = library.template(feature.id)
        check(await editor.commit(doc,'reset'), 'template ' + feature.id)
        check(editor.path.endsWith(feature.id + '.jpg'), 'template photo')
      }
      editor.options = {compose:'text'}
      await editor.start()
      check(editor.data.editing && !editor.pending.title && !editor.pending.note, 'text-first')
      editor.closeCopy()
      getApp().nextPhoto = '/assets/folio.jpg'
      editor.options = {compose:'photo'}
      await editor.start()
      check(editor.data.dirty && editor.data.doc.photo === '/assets/folio.jpg', 'photo-first')
      await editor.save(true)
      const first = drafts.list()[0]
      editor.draw()
      await editor.save(true)
      const second = drafts.list()[0]
      check(drafts.list().length === 1 && second.doc.photo === first.doc.photo, 'same session auto replacement')
      check(!savedFiles.has(first.thumbnail) && savedFiles.has(second.thumbnail), 'auto thumbnail cleanup')
      editor.options = {}
      const original = poster.initial()
      await editor.commit(original, 'reset')
      editor.editCopy(event({id:'title'}))
      editor.type({...event({id:'zh'}),detail:{value:'海岸档案'}})
      await editor.applyCopy()
      for (let i=0; i<3; i++) editor.draw()
      check(editor.data.doc.draw === 3 && editor.data.doc.fields.zh === '海岸档案', 'draws')
      editor.undo()
      check(editor.data.doc.draw === 2, 'undo')
      editor.redo()
      const saved = JSON.stringify(editor.data.doc)
      await editor.compare()
      check(editor.data.comparing && editor.data.picks.length === 3, 'proofs')
      editor.selectPick(event({index:1}))
      editor.holdOriginal()
      editor.releaseOriginal()
      check(editor.data.pickIndex === 1 && !editor.data.original, 'press compare')
      editor.closeCompare()
      check(JSON.stringify(editor.data.doc) === saved, 'preview changed original')
      editor.editCopy(event({id:'title'}))
      editor.type({...event({id:'title'}),detail:{value:'字\n'.repeat(40)}})
      await editor.applyCopy()
      check(editor.data.editing && JSON.stringify(editor.data.doc) === saved, 'overflow lost text')
      editor.closeCopy()
      const gesture = (x,y,end) => {
        editor.touchStart({touches:[{x,y}]})
        editor.touchEnd({touches:[], changedTouches:[{x:end,y}]})
      }
      const box = editor.groups[0].bounds
      const factor = editor.data.sheetWidth / 1080
      gesture(box.x*factor,box.y*factor,box.x*factor)
      check(editor.data.editing && editor.data.field.id === 'title', 'canvas tap')
      editor.type({...event({id:'title'}),detail:{value:'SEA'}})
      check(editor.previewCopy() && editor.data.doc.fields.title !== 'SEA', 'live preview')
      editor.closeCopy()
      gesture(110,100,15)
      gesture(15,100,110)
      check(JSON.stringify(editor.data.doc) === saved, 'swipe draw and undo')
      await editor.save(true)
      check(drafts.list()[0].auto && drafts.list()[0].thumbnail, 'autosave with cover')
      await editor.save()
      home.onShow()
      home.openShelf()
      const id = home.data.entries[0].id
      home.search({detail:{value:'海岸'}})
      check(home.data.list.length === 1 && !home.data.list[0].auto, 'draft search and promotion')
      await editor.commit(original,'reset')
      editor.options = {draft:id}
      await editor.start()
      check(JSON.stringify(editor.data.doc) === saved, 'reopen')
      await editor.exportImage(event({}))
      check(!editor.data.exported && editor.data.output, 'preview before save')
      const album = wx.saveImageToPhotosAlbum
      wx.saveImageToPhotosAlbum = opts => opts.fail({errMsg:'auth denied'})
      editor.saveAlbum()
      check(!editor.data.exported && !!editor.data.albumError, 'permission denied')
      let granted = false
      wx.openSetting = opts => opts.success({authSetting:{'scope.writePhotosAlbum': granted}})
      window.modal.success({confirm:true})
      check(!!editor.data.albumError && !editor.data.exported, 'still denied after settings')
      granted = true
      editor.saveAlbum()
      window.modal.success({confirm:true})
      check(!editor.data.albumError && !editor.data.exported && editor.data.output, 'permission is not a save')
      wx.saveImageToPhotosAlbum = album
      editor.saveAlbum()
      check(editor.data.exported, 'save')
      editor.closeExport()
      const output = new Image()
      output.src = window.png
      await output.decode()
      check(output.width === 1080 && output.height === 1440, 'PNG dimensions')
      const uploaded = {...editor.data.doc, photo:'/assets/retro.jpg'}
      check(await editor.commit(uploaded), 'custom image')
      const snapshot = drafts.save(uploaded)
      check(snapshot.doc.photo.startsWith('/private/'), 'photo persistence')
      editor.options = {draft:snapshot.id}
      await editor.start()
      check(editor.data.doc.photo === snapshot.doc.photo, 'open with persisted photo')
      wx.getFileSystemManager().unlinkSync(snapshot.doc.photo)
      editor.options = {draft:snapshot.id}
      await editor.start()
      check(!editor.data.doc.photo && editor.data.doc.fields.zh === '海岸档案', 'missing photo recovery')
      drafts.remove(snapshot.id)
      check(drafts.list().length === 1, 'delete snapshot')
      const before = JSON.stringify(editor.data.doc)
      check(!(await editor.commit({...uploaded, photo:'/missing'})), 'broken image loaded')
      check(JSON.stringify(editor.data.doc) === before, 'failed photo changed document')
      clearTimeout(editor.timer)
      const auto = drafts.save(uploaded, {auto:true})
      const setter = wx.setStorageSync
      wx.setStorageSync = () => { throw Error('quota') }
      let failed = false
      try { drafts.save(uploaded, {previous:{id:auto.id,source:uploaded.photo}}) } catch (_) { failed = true }
      wx.setStorageSync = setter
      check(failed && drafts.list()[0].id === auto.id, 'preserve prior snapshot on quota error')
      wx.getFileSystemManager().accessSync(auto.doc.photo)
      await editor.startAI('caption',editor.path)
      check(editor.data.ai.options.length===3&&editor.data.ai.source.includes('未发送'),'offline caption fallback')
      editor.closeAI()
      await editor.startAI('reference',editor.path)
      check(editor.data.ai.ref && !editor.data.ai.available,'offline reference')
      editor.closeAI()
      await editor.startAI('generate',editor.path)
      check(!editor.data.ai.policy && editor.data.ai.prompt.includes('无字底图'),'offline prompt')
      editor.closeAI()
      check(JSON.stringify(editor.data.doc)===before,'assistant cancel changed draft')
      // Split rows retain offsets into a single manuscript even when their
      // stacking order is reversed. Free and locked layers stay outside reflow.
      const menu={...poster.initial(),style:'editorial',fields:{title:'北岸咖啡',zh:'冰拿铁',
        brand:'NORTH BANK',note:'限定风味 500ml，售价 ¥ 28.50元。\n第二行保留',date:'06.08'},
        free:[{id:'manual',text:'LOGO'}],layers:{manual:{x:.85,y:.52}}}
      check(await editor.commit(menu,'reset'),'start menu')
      const find=id=>editor.groups.find(g=>g.roles[0]===id)
      const lock=JSON.stringify(find('date').bounds), fixed=JSON.stringify(find('manual').bounds)
      editor.selectLayer(event({id:'date'}))
      await editor.layerAction(event({action:'lock'}))
      const locked=JSON.stringify(editor.data.doc)
      editor.setData({tab:'layers'})
      await editor.openPlan()
      check(editor.data.plan.ready,editor.data.plan.error||'no proposal')
      check(JSON.stringify(editor.data.doc)===locked,'premature write')
      await editor.applyPlan()
      check(JSON.stringify(find('date').bounds)===lock && find('date').locked,'locked date')
      check(JSON.stringify(find('manual').bounds)===fixed,'manual position')
      check(editor.groups.some(g=>g.items[0].value.includes('¥ 28.50元')),'money split')
      const rows=editor.groups.filter(g=>g.items[0].field==='note')
      check(rows.length>=2,'explicit lines')
      const last=rows[rows.length-1].roles[0]
      editor.selectLayer(event({id:last}))
      await editor.layerAction(event({action:'back'}))
      check(editor.groups[0].roles[0]===last,'z order')
      const previous=JSON.stringify(editor.data.doc)
      editor.editCopy(event({id:last}))
      editor.type({...event({id:last}),detail:{value:'手作燕麦奶'}})
      await editor.applyCopy()
      check(editor.data.doc.fields.note===menu.fields.note.replace('第二行保留','手作燕麦奶'),'other rows changed')
      check(find(last).items[0].value==='手作燕麦奶','edited row')
      editor.undo()
      check(JSON.stringify(editor.data.doc)===previous,'row undo')
      editor.redo()
      await editor.save(true)
      const savedMenu=drafts.list()[0]
      check(savedMenu.auto,'missing auto draft')
      editor.options={draft:savedMenu.id}
      await editor.start()
      check(find(last).items[0].value==='手作燕麦奶' && find('date').locked,'restored')
      const count=editor.groups.length
      await editor.openPlan()
      await editor.applyPlan()
      check(editor.groups.length===count && editor.data.doc.free.length===1,'duplicate rows after reflow')
      const stable=JSON.stringify(editor.data.doc)
      await editor.openPlan()
      let finish, calls=0
      wx.artnow=()=>new Promise(resolve=>{calls++;finish=resolve})
      const pending=editor.advisePlan()
      editor.advisePlan()
      check(calls===1,'duplicate model call')
      editor.closeCompare()
      finish({id:'custom_ojo_editable_type',model:'test',result:{主行:'1',对齐:'居中'}})
      await pending
      check(!editor.data.plan && JSON.stringify(editor.data.doc)===stable,'stale response')
      await editor.openPlan()
      wx.artnow=async()=>({error:'测试失败'})
      await editor.advisePlan()
      check(!editor.data.plan.ready && editor.data.plan.error==='测试失败','failed model')
      await editor.retryPlan()
      check(editor.data.plan.ready,'offline retry')
      editor.closeCompare()
      delete wx.artnow
      // Smart selection can enter the same workflow without committing the pick.
      await editor.compare()
      check(editor.data.comparing,'smart pick')
      await editor.openPlan(event({method:'grid_reflow'}))
      check(editor.data.plan.ready,editor.data.plan.error||'no optimized pick')
      editor.closeCompare()
      check(JSON.stringify(editor.data.doc)===stable,'pick cancel')
      clearTimeout(editor.timer)
      return {rendered, rejected, sizesChecked, planRejections}
    })
    console.log('Editable type across 20 styles × 4 compositions. Rejected:',result.planRejections.length,result.planRejections.slice(0,3))
    assert.deepEqual(result.planRejections,[])
    assert.deepEqual(errors, [])
    assert.equal(result.sizesChecked,320)
    console.log("Verified 320 style, composition and size combinations.")
    assert.equal(result.rendered + result.rejected.length, 1040)
    if (!limited) assert.equal(result.rejected.length, 0)
    else assert(result.rendered > 1000)
    console.log('Rendered', result.rendered, 'layouts. Safely rejected:', result.rejected.length, result.rejected.slice(0,3))
    console.log('Passed row edits, price, ordering, locked/manual layers, saved draft, late model, retry and pick.')
    console.log('Passed edits, undo/redo, proof cancellation, overflow, drafts, images and 1080 × 1440 export.')
  } finally { await browser.close() }
}
run().catch(error => { console.error(error); process.exitCode = 1 })
