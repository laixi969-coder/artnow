const { sizeOf, sizes, settings, hitTest, role } = require('../../layers')
const { cards, compositionOptions, posterNotes } = require('../../shared')
const { initial, width, height, source, paint, layout, nextDraw, proofs } = require('../../poster')
const { styles, template, geometry, choosePhoto } = require('../../library')
const {rowOf,textOf,release} = require('../../edition')
const drafts = require('../../drafts')
const fields = [
  { id: 'title', name: '主标题', max: 80 }, { id: 'zh', name: '副标题', max: 60 },
  { id: 'brand', name: '栏题', max: 60 }, { id: 'note', name: '说明', max: 120 },
  { id: 'date', name: '日期', max: 32 }
]
const toast = title => wx.showToast({ title, icon: 'none' })
function loadImage(canvas, path) {
  return new Promise((resolve, reject) => {
    const image = canvas.createImage()
    image.onload = () => resolve(image)
    image.onerror = () => reject(Error('底图无法读取，请重新选图。'))
    image.src = path
  })
}
function fit(doc, keyboard = 0, editing = false) {
  const { top, nav, menuInset, inset, windowWidth, windowHeight } = geometry()
  const room = windowHeight - top - nav - (keyboard || inset)
  const small = room < 650 || windowWidth < 360
  const panel = editing ? 176 : small ? 215 : 257
  const format = sizeOf(doc)
  const available = room - panel - (editing ? 20 : 62)
  const sheetWidth = Math.floor(Math.min(windowWidth - 38, Math.max(56, available * width/format.height)))
  return { top, nav, menuInset, tightNav: windowWidth - menuInset < 284,
    small, inset, keyboard, format, sheetWidth, sheetHeight:sheetWidth*format.height/width }
}

Page({
  ...require('./studio'),
  ...require('./delivery'),
  ...require('./design'),
  ...require('./assistant'),
  geometryFor: fit,
  imageFor(path) { return loadImage(this.canvas,path) },
  data: {
    browser:!!wx.artnow, scale:1, sizes, format:sizes[0], reviewing:false, selected:'title',
    doc: initial(), styles, fields, compositions: compositionOptions,
    styleName: styles[0].name, tab: 'style',
    tabs: [['style', '风格'], ['copy', '文案'], ['layout', '构图'], ['photo', '底图'], ['layers','图层'], ['ai','AI']],
    focuses: [['left', '偏左'], ['center', '居中'], ['right', '偏右'], ['top', '偏上'], ['bottom', '偏下']],
    inks: ['', '#191c23', '#fff9ee', '#fadd75', '#ec553c', '#263ea6', '#225645'],
    busy: true, status: '准备画布', dirty: false, problem: '', canUndo: false, canRedo: false,
    sheetWidth: 240, nav: 44, top: 20, editing: false, comparing: false, saveState: '', keyboard: 0
  },
  onLoad(options = {}) {
    this.history = []
    this.future = []
    this.options = options
    this.capture = 0
    this.setData(fit(this.data.doc))
  },
  onResize() { this.setData(fit(this.reviewDoc || this.data.doc,this.data.keyboard, this.data.editing)) },
  onReady() { this.initCanvas() },
  initCanvas() {
    this.createSelectorQuery().select('#poster').fields({ node: true }).exec(([res]) => {
      if (!res || !res.node) {
        this.setData({ problem: '无法打开画布，请升级微信后重试。', busy: false })
        return
      }
      this.canvas = res.node
      this.canvas.width = width
      this.canvas.height = height
      this.start()
    })
  },
  async start() {
    const { draft, style, feature, compose } = this.options
    let doc = template(feature)
    const example = require('../../shared').examples.find(item=>item.id===this.options.example)
    if (example) {
      const {fields,style,photo,draw,subject}=example
      doc={...initial(),fields:{...fields},style,draw,subject,artwork:'case-'+photo}
    } else if (compose==='blank') {
      doc={...initial(),style:'type',blank:true,fields:{title:'我的标题',zh:'',brand:'',date:'',note:''}}
    } else if (draft) {
      try {
        doc = drafts.list().find(item => item.id === draft).doc
      } catch (_) {
        this.setData({ busy: false, problem: '这份草稿暂时无法读取。' })
        return
      }
      if (doc.photo) {
        try { wx.getFileSystemManager().accessSync(doc.photo) }
        catch (_) {
          const result = await wx.showModal({ title: '找不到草稿底图', content: '可先用示范图恢复文案和排版，再到底图面板换图。', confirmText: '用示范图' })
          if (!result.confirm) return this.back()
          doc = { ...doc, photo: '' }
        }
      }
    } else if (compose === 'photo') {
      this.startPhoto = this.startPhoto || getApp().nextPhoto
      delete getApp().nextPhoto
      if (this.startPhoto) doc = { ...doc, photo: this.startPhoto, style: 'editorial' }
    } else if (styles.some(item => item.id === style)) doc.style = style
    if (!doc.journey && !draft) {
      doc.journey={id:Date.now()+'-'+Math.random().toString(36).slice(2),entry:example?'example':compose||'template'}
      this.record('entry',doc)
    }
    if (!await this.commit(doc, 'reset')) return
    this.record('canvas')
    if (compose==='reference' && getApp().reference) {
      const ref=getApp().reference
      delete getApp().reference
      this.startAI('reference',ref)
    }
    if(compose==='blank')this.editCopy(null,true)
    if (compose === 'text') this.editCopy(null, true)
    if (compose === 'photo' && doc.photo) {
      this.saved = ''
      this.setData({ dirty: true, tab: 'copy', saveState: '未保存' })
      this.scheduleSave()
    } else if (draft) this.setData({ saveState: '本机草稿' })
  },
  onHide() { this.flush() },
  onUnload() {
    this.flush()
    this.closed = true
    for(const path of this.tempImages||[]) {
      try { wx.getFileSystemManager().unlinkSync(path) } catch (_) {}
    }
    clearTimeout(this.previewTimer)
  },
  retry() { this.initCanvas() },
  async back() {
    if(this.data.tools)return this.closeTools()
    if(this.data.audit)return this.closeAudit()
    if(this.data.ai) return this.closeAI()
    if (this.data.reviewing) return this.closeReview()
    if (this.data.editing) return this.closeCopy()
    if (this.data.comparing) return this.closeCompare()
    if (this.leaving) return
    this.leaving = true
    if (this.data.dirty && this.auto?.signature !== JSON.stringify(this.data.doc)) {
      await this.save(true)
    }
    if (!this.flush()) {
      this.leaving = false
      wx.showModal({ title: '暂存失败', content: '返回首页将丢失未保存的修改。', confirmText: '仍然返回',
        cancelText: '继续编辑', success: res => { if (res.confirm) wx.navigateBack() } })
      return
    }
    wx.navigateBack({ fail: () => wx.reLaunch({ url: '/pages/home/index' }) })
  },

  render(doc, image = this.image) {
    const candidate = layout(this.canvas.getContext('2d'), doc)
    if (this.canvas.height !== sizeOf(doc).height) this.canvas.height=sizeOf(doc).height
    const result=paint(this.canvas, doc, image, candidate)
    this.groups = result.project.page.design.groups
    return result.project.page.design.stats
  },
  async commit(doc, mode = 'edit') {
    if (!this.canvas || this.loading || this.closed) return false
    const prev = this.data.doc
    const signature = JSON.stringify(doc)
    if (mode === 'edit' && signature === JSON.stringify(prev)) return true
    this.loading = true
    const path = source(doc)
    if (path !== this.path) this.setData({ busy: true, status: '正在载入底图' })
    try {
      const image = this.path===path && doc.logo===prev.logo ? this.image : await this.withLogo(doc,await loadImage(this.canvas,path))
      if (this.closed) return false
      const stats=this.render(doc, image),layoutMethods=stats.layoutMethods
      this.path = path
      this.image = image
      if (mode === 'reset') {
        this.history = []
        this.future = []
        this.saved = signature
      } else if (mode === 'undo') {
        this.history.pop()
        this.future.push(prev)
      } else {
        if (mode === 'redo') this.future.pop()
        else this.future = []
        this.history.push(prev)
        if (this.history.length > 30) this.history.shift()
      }
      const dirty = this.saved !== signature
      this.setData({ steps:this.history.length, doc, designNotes:posterNotes(stats), layoutMethods, layoutNote:layoutMethods.join('、'), ...this.layerState(doc,this.freeId||this.data.selected), ...fit(doc), plate: path, styleName: cards[doc.style].name, problem: '',
        canUndo: !!this.history.length, canRedo: !!this.future.length, dirty,
        saveState: dirty ? '未保存' : (mode === 'reset' ? '' : this.manual ? '已保存' : ''),
        target: 'style-' + doc.style })
      this.scheduleSave()
      return true
    } catch (error) {
      if (this.closed) return false
      if (this.image) {
        this.canvas.width = width
        this.render(prev)
        wx.showModal({ title: '保留了上一稿', content: error.message, showCancel: false })
      } else this.setData({ problem: error.message })
      return false
    } finally {
      this.loading = false
      if (!this.closed && this.data.busy) this.setData({ busy: false })
    }
  },
  undo() {
    if (this.history.length) this.commit(this.history[this.history.length - 1], 'undo')
  },
  redo() {
    if (this.future.length) this.commit(this.future[this.future.length - 1], 'redo')
  },
  changeTab(e) { this.setData({ tab: e.currentTarget.dataset.id }) },
  change(e) {
    const { key, value } = e.currentTarget.dataset
    const doc = this.data.doc
    if (doc[key] === value && !(key === 'photo' && doc.artwork)) return
    const patch = key === 'style' || key === 'composition' ? { draw: 0, autoLayout: true, posterSkills:true, artDirection:true } : {}
    if (key === 'photo') {patch.artwork = '';patch.blank=false}
    if(key==='style'){patch.adopted=0; this.record('style',{...doc,style:value})}
    if (['style','photo','composition'].includes(key)) patch.fullBleed=false
    const next={ ...(key==='style'?release(doc):doc), ...patch, [key]: value }
    if(next.edition && (key==='size'||key==='composition'))return this.reflow(next)
    this.commit(next)
  },
  async draw() {
    try {
      const doc = this.data.doc
      const next={ ...release(doc), autoLayout:true, posterSkills:true, artDirection:true }
      if(await this.commit({ ...next, adopted:0, draw: nextDraw(this.canvas.getContext('2d'), next) }))this.record('draw')
    } catch (error) { toast(error.message) }
  },
  touchStart(e) {
    if(this.data.busy || this.data.editing || this.data.reviewing || this.data.plan) return
    if(this.data.tab==='layers' && !this.data.comparing) return this.beginMove(e)
    this.touch = e.touches.length === 1 ? this.localPoint(e.touches[0]) : null
  },
  localPoint(touch) {
    if (Number.isFinite(touch.x) && Number.isFinite(touch.y)) return touch
    const { windowWidth, windowHeight, nav, top, inset } = geometry()
    const { small, sheetWidth } = this.data
    const stage = windowHeight - nav - top - inset - (small ? 215 : 257) - 62
    return { x: touch.clientX - (windowWidth - sheetWidth) / 2,
      y: touch.clientY - top - nav - 14 - (stage - this.data.sheetHeight) / 2 }
  },
  touchEnd(e) {
    if(this.drag) return this.finishMove()
    const start = this.touch
    this.touch = null
    if (!start || this.data.busy || this.data.editing || e.touches.length) return
    const point = this.localPoint(e.changedTouches[0])
    const dx = point.x - start.x, dy = point.y - start.y
    if (Math.abs(dx) > 42 && Math.abs(dx) > 1.6 * Math.abs(dy)) {
      if (this.data.comparing) {
        const n = this.data.picks.length
        this.previewPick((this.data.pickIndex + (dx < 0 ? 1 : -1) + n) % n)
      } else if (dx < 0) this.draw()
      else if (this.data.canUndo) this.undo()
      else toast('已经是第一步')
      return
    }
    if (Math.hypot(dx, dy) > 9) return
    if (!this.data.comparing) {
      const scale = this.data.sheetWidth / width
      const hit=hitTest(this.groups,point.x/scale,point.y/scale,9/scale)
      if(hit) return this.editCopy({currentTarget:{dataset:{id:role(hit)}}})
    }
    this.preview()
  },

  editCopy(e, blank = false) {
    this.pending = blank ? { title: '', zh: '', note: '', date: '', brand: '' } : { ...this.data.doc.fields }
    const id = e?.currentTarget?.dataset?.id || fields.find(f=>!settings(this.data.doc,f.id).locked)?.id || 'title'
    const extra=this.data.doc.free?.find(item=>item.id===id)
    if(settings(this.data.doc,id).locked) return toast('请在图层中解锁后修改')
    const row=e?.currentTarget?.dataset?.id && rowOf(this.data.doc,id)
    if(row)return this.editFree(id,textOf(this.data.doc,row))
    if(extra) return this.editFree(id,extra.text)
    this.freeId=null
    this.setData({ editing: true, freeEdit:false, copy: { ...this.pending }, copyError: '', field: fields.find(f => f.id === id),
      count: this.pending[id].length, ...fit(this.data.doc,0, true) })
  },
  pickField(e) {
    const id = e.currentTarget.dataset.id
    if(settings(this.data.doc,id).locked) return toast('请在图层中解锁后修改')
    this.setData({ field: fields.find(f => f.id === id), copy: { ...this.pending }, count: this.pending[id].length })
  },
  keyboardChange(e) {
    if (this.data.editing) this.setData(fit(this.data.doc,e.detail.height, true))
  },
  type(e) {
    const id = e.currentTarget.dataset.id
    this.pending[id] = e.detail.value
    this.setData({ count: this.pending[id].length })
    clearTimeout(this.previewTimer)
    this.previewTimer = setTimeout(() => this.previewCopy(), 120)
  },
  previewCopy() {
    if (!this.data.editing || this.closed) return false
    try {
      this.render(this.pendingDoc())
      this.setData({ copyError: '' })
      return true
    } catch (error) {
      this.setData({ copyError: error.message })
      return false
    }
  },
  closeCopy() {
    clearTimeout(this.previewTimer)
    this.render(this.data.doc)
    this.freeId=null
    this.setData({ editing: false, ...fit(this.data.doc) })
    this.scheduleSave()
  },
  async applyCopy() {
    clearTimeout(this.previewTimer)
    if (!this.previewCopy()) return
    if (await this.commit(this.pendingDoc())) this.closeCopy()
  },
  choosePhoto() {
    choosePhoto(photo => this.commit({ ...this.data.doc, photo, blank:false, fullBleed:false }))
  },
  async compare() {
    if (this.data.busy) return
    this.setData({ busy: true, status: '正在试排 13 稿' })
    await new Promise(resolve => setTimeout(resolve, 30))
    if (this.closed) return
    try {
      const picks = proofs(this.canvas, this.data.doc, this.image)
      if (!picks.length) throw Error('没有可用的候选稿')
      this.setData({ comparing: true, picks }, () => this.drawPicks())
      this.previewPick(0)
    } catch (_) {
      this.closeCompare()
      toast('选稿失败，请尝试手动抽卡')
    } finally { this.setData({ busy: false }) }
  },
  drawPicks() {
    const {height}=sizeOf(this.data.doc)
    const picks = this.data.picks
    this.createSelectorQuery().selectAll('.proof').fields({ node: true }).exec(results => {
      if (!this.data.comparing || this.closed || picks !== this.data.picks) return
      results[0].forEach(({ node }, i) => {
        if (!node) return
        node.width = 162
        node.height = Math.round(height*.15)
        node.getContext('2d').scale(.15, .15)
        paint({ width, height, getContext: () => node.getContext('2d') }, { ...release(this.data.doc), draw: picks[i].draw }, this.image)
      })
    })
  },
  previewPick(index) {
    const pick = this.data.picks[index]
    this.render({ ...release(this.data.doc), draw: pick.draw })
    this.setData({ pick, pickIndex: index })
  },
  selectPick(e) { this.previewPick(e.currentTarget.dataset.index) },
  showDecisions() {
    wx.showModal({title:'本稿的设计判断',content:this.data.designNotes.join('\n'),showCancel:false})
  },
  holdOriginal() { this.render(this.data.doc); this.setData({ original: true,...fit(this.data.doc) }) },
  releaseOriginal() {
    if (this.data.plan) this.render(this.proposed||this.data.doc)
    else if (this.data.comparing) this.previewPick(this.data.pickIndex)
    if (this.reviewDoc) {
      this.render(this.reviewDoc,this.reviewImage)
      this.setData(fit(this.reviewDoc))
    }
    this.setData({ original: false })
  },
  closeCompare() {
    this.render(this.data.doc)
    this.planRun=this.session=this.proposed=null
    this.setData({ comparing: false, original: false,plan:null })
    this.scheduleSave()
  },
  async applyPick() {
    if (await this.commit({ ...release(this.data.doc), draw: this.data.pick.draw, adopted:this.data.pickIndex+1 })) {
      this.record('adopt')
      this.closeCompare()
    }
  },

  scheduleSave() {
    clearTimeout(this.timer)
    if (!this.data.dirty) {
      if (this.auto) {
        try { drafts.remove(this.auto.id); this.auto = null } catch (_) { /* Keep the recoverable copy. */ }
      }
      return
    }
    this.timer = setTimeout(() => this.save(true), 1300)
  },
  flush() {
    clearTimeout(this.timer)
    if (!this.data.dirty || this.auto?.signature === JSON.stringify(this.data.doc)) return true
    return this.persist(true)
  },
  persist(auto, thumbnail) {
    const doc = this.data.doc
    const signature = JSON.stringify(doc)
    try {
      const entry = drafts.save(doc, { auto, previous: this.auto, thumbnail })
      this.auto = auto ? { id: entry.id, source: doc.photo, signature } : null
      if (!auto) {
        this.saved = signature
        this.manual = true
        this.record("save")
        toast('已保存到本机草稿箱')
      }
      this.setData({ dirty: auto, saveState: auto ? '已暂存' : '已保存' })
      return true
    } catch (_) {
      this.setData({ saveState: '保存失败' })
      if (!auto) toast('未能保存，请检查本机空间')
      return false
    }
  },
  async save(mode) {
    const auto = mode === true
    if (this.data.busy || this.data.comparing || this.data.reviewing || this.drag || this.data.editing || this.closed) return
    const doc = this.data.doc
    if (auto && this.auto?.signature === JSON.stringify(doc)) {
      this.setData({ saveState: '已暂存' })
      return
    }
    clearTimeout(this.timer)
    if (!auto) this.setData({ busy: true, status: '正在保存草稿' })
    const version = ++this.capture
    let path
    try { path = await this.snapshot(true) } catch (_) { /* Editable content takes priority. */ }
    if (this.closed || this.capture !== version) return
    if (JSON.stringify(doc) === JSON.stringify(this.data.doc) && !this.data.editing && !this.data.comparing && !this.data.reviewing && !this.drag) this.persist(auto, path)
    if (!auto) this.setData({ busy: false })
  },
  snapshot(thumb = false) {
    const canvas = !thumb && this.data.scale===2 ? this.proofCanvas(this.data.doc,this.image,2) : this.canvas
    const height=canvas.height
    return new Promise((resolve, reject) => {
      wx.canvasToTempFilePath({
        canvas, x: 0, y: 0, width:canvas.width, height, destWidth: thumb ? 180 : canvas.width,
        destHeight: thumb ? Math.round(height/6) : height, fileType: thumb ? 'jpg' : 'png', quality: thumb ? .85 : 1,
        success: result => resolve(result.tempFilePath), fail: reject
      }, this)
    })
  },
  async exportImage(e) {
    if (this.data.busy || !this.image || this.data.plan?.working) return
    const preview = e?.currentTarget?.dataset?.preview
    if(!preview)this.record('export_request')
    this.setData({ busy: true, status: '正在生成高清图片' })
    try {
      const file = await this.snapshot()
      if (this.closed) return
      if (preview) wx.previewImage({ urls: [file] })
      else {
        this.record('generated')
        this.setData({ output: file, exported: false, albumError: '' })
      }
    } catch (_) { if(!preview)this.record('failed');toast('图片生成失败，请重试') }
    finally { if (!this.closed) this.setData({ busy: false }) }
  },
  preview() {
    if (this.data.output) wx.previewImage({ urls: [this.data.output] })
    else this.exportImage({ currentTarget: { dataset: { preview: true } } })
  },
  closeExport() { if (!this.data.saving) this.setData({ output: '' }) },
  saveAlbum() {
    if (this.data.saving || !this.data.output) return
    if (this.data.exported) return this.closeExport()
    const filePath = this.data.output
    this.setData({ saving: true, albumError: '' })
    wx.saveImageToPhotosAlbum({
      filePath,
      success: () => {
        this.record(wx.artnow?'download':'success')
        this.setData({ exported: true, saving: false })
      },
      fail: error => {
        this.setData({ saving: false })
        if (/cancel/i.test(error.errMsg)) return
        this.record('failed')
        if (/auth|deny|denied/i.test(error.errMsg)) {
          this.setData({ albumError: '尚未保存，请授权后重试。' })
          wx.showModal({ title: '需要相册写入权限', content: '请在设置中允许保存到相册，再点击保存。',
            confirmText: '去设置', success: res => {
              if (res.confirm) wx.openSetting({
                success: ({ authSetting }) => {
                  if (!this.closed && this.data.output === filePath && authSetting?.['scope.writePhotosAlbum']) {
                    this.setData({ albumError: '' })
                  }
                }
              })
            } })
        } else this.setData({ albumError: '保存失败，请重试，或长按上图保存。' })
      }
    })
  }
})
