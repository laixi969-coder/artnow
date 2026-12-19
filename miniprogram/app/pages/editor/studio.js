const { sizeOf, settings, role, patchLayer, center, hitTest, clamp } = require('../../layers')
const { revise, rowOf, replaceRow } = require('../../edition')
const { cards } = require('../../shared')
const { source } = require('../../poster')
const say = title => wx.showToast({ title, icon:'none' })
const gap = points => Math.hypot(points[0].x-points[1].x,points[0].y-points[1].y)
const middle = points => points.length===1 ? points[0] :
  {x:(points[0].x+points[1].x)/2,y:(points[0].y+points[1].y)/2}

function changeName(prev,d) {
  if(!prev)return '开始编辑'
  if(sizeOf(prev)!==sizeOf(d))return sizeOf(d).label
  if((prev.free||[]).length!==(d.free||[]).length)return (prev.free||[]).length>(d.free||[]).length?'删除文字':d.free.length-(prev.free||[]).length>1?'参考图转稿':'添加文字'
  if(prev.edition!==d.edition && d.edition && JSON.stringify(prev.fields)===JSON.stringify(d.fields) && JSON.stringify(prev.edition)!==JSON.stringify(d.edition))return '优化排版'
  if(prev.photo!==d.photo)return d.fullBleed?'应用底图':'更换照片'
  if(prev.style!==d.style)return '切换风格'
  if(prev.draw!==d.draw)return d.draw?'第 '+d.draw+' 稿':'初稿'
  if(prev.composition!==d.composition)return '调整构图'
  if(prev.focus!==d.focus)return '调整取景'
  const differs=(a,b)=>JSON.stringify(a)!==JSON.stringify(b)
  if(prev.ink!==d.ink||differs(prev.palette,d.palette))return '更换配色'
  if(differs(prev.fields,d.fields)||differs(prev.free,d.free))return '编辑文案'
  if(differs(prev.order,d.order))return '调整层级'
  for(const id of new Set([...Object.keys(d.layers||{}),...Object.keys(prev.layers||{})])) {
    const a=settings(prev,id),b=settings(d,id)
    if(!differs(a,b))continue
    if(!!a.hidden!==!!b.hidden)return b.hidden?'隐藏文字':'显示文字'
    if(!!a.locked!==!!b.locked)return b.locked?'锁定图层':'解锁图层'
    if((a.scale||1)!==(b.scale||1))return '缩放文字'
  }
  return '调整位置'
}

function outline(group,doc) {
  if(!group || group.hidden) return ''
  const {width,height}=sizeOf(doc)
  const {x,y,w,h}=group.bounds
  return 'left:'+100*x/width+'%;top:'+100*y/height+'%;width:'+100*w/width+'%;height:'+100*h/height+'%'
}

module.exports = {
  layerState(doc,id=this.data.selected) {
    const group=this.groups.find(g=>role(g)===id) || this.groups[0]
    const rows=this.groups.map(g=>({id:role(g),name:g.name,hidden:!!g.hidden,locked:!!g.locked}))
    return { rows, selected:role(group), activeLayer:rows.find(row=>row.id===role(group)),
      selection:outline(group,doc), manual:!!group.manual, zoom:Math.round((group.factor||1)*100) }
  },
  selectLayer(e) {
    this.setData(this.layerState(this.data.doc,e.currentTarget.dataset.id))
  },
  layerAction(e) {
    const a=e.currentTarget.dataset.action
    const doc=this.data.doc, id=this.data.selected
    const g=this.groups.find(group=>role(group)===id)
    if (a==='add') {
      if ((doc.free||[]).length>=24) return say('最多添加 24 个文字层')
      return this.editFree('free'+Date.now(),'')
    }
    if (a==='visible') return this.commit(patchLayer(doc,id,{hidden:!g.hidden}))
    if (a==='lock') {
      const patch=g.locked ? {locked:false,frozen:null} :
        { locked:true,frozen:g,size:doc.size||'portrait' }
      return this.commit(patchLayer(doc,id,patch))
    }
    if (g.locked) return say('请先解锁该图层')
    if (a==='edit') return this.editCopy({currentTarget:{dataset:{id}}})
    if (a==='delete' && g.manual) {
      const layers={...doc.layers}
      delete layers[id]
      return this.commit({...doc, free:doc.free.filter(l=>l.id!==id),layers,order:doc.order?.filter(k=>k!==id)||[]})
    }
    if (a==='reset') {
      const layers={...doc.layers}
      delete layers[id]
      return this.commit({...doc,layers})
    }
    if (a==='front'||a==='back') {
      const order=this.groups.map(role).filter(k=>k!==id)
      if (a==='front') order.push(id)
      else order.unshift(id)
      return this.commit({...doc,order})
    }
    const scale=clamp((g.factor||1)*(a==='larger'?1.1:1/1.1),.2,5)
    this.commit(patchLayer(doc,id,{scale,span:0}))
  },
  editFree(id,value) {
    this.freeId=id
    this.pending={ [id]:value }
    const row=rowOf(this.data.doc,id)
    const field={id,name:row?'排样文字':'独立文字',max:160}
    if(row)field.max=this.data.fields.find(f=>f.id===row.field).max-this.data.doc.fields[row.field].length+value.length
    this.setData({ editing:true,placedEdit:!!row,field,copy:{...this.pending},freeEdit:true,count:value.length,
      copyError:'',...this.geometryFor(this.data.doc,0,true) })
  },
  pendingDoc() {
    const doc=this.data.doc
    if (!this.freeId) return revise(doc,this.pending)
    const row=rowOf(doc,this.freeId)
    if(row)return replaceRow(doc,row.id,this.pending[row.id],this.data.fields.find(f=>f.id===row.field).max)
    const id=this.freeId, text=this.pending[id].trim()
    if (!text) throw Error('请输入文字，或取消编辑。')
    const free=[...(doc.free||[])]
    const i=free.findIndex(l=>l.id===id)
    if (i<0) free.push({id,text})
    else free[i]={id,text}
    return {...doc,free}
  },
  beginMove(e) {
    const points=e.touches.map(t=>this.localPoint(t))
    if (!points.length || points.length>2) return
    if(this.drag?.points)this.moveFrame(this.drag,this.drag.points)
    const doc=this.drag?.next||this.data.doc, {width,height}=sizeOf(doc)
    const ratio=width/this.data.sheetWidth, point=middle(points)
    const group=points.length===2 ? this.groups.find(g=>role(g)===this.data.selected&&!g.hidden)
      : hitTest(this.groups,point.x*ratio,point.y*ratio,10*ratio)
    if (!group) return
    this.setData(this.layerState(doc,role(group)))
    if (group.locked) return say('图层已锁定')
    this.drag={doc, next:this.drag?.next, id:role(group), point, ratio, scale:group.factor||1,
      center:center(group.bounds,width,height), gap:points.length===2?gap(points):0}
  },
  touchMove(e) {
    const d=this.drag
    if (!d || !e.touches.length) return
    const pts=e.touches.map(t=>this.localPoint(t))
    if(!this.canvas.requestAnimationFrame)return this.moveFrame(d,pts)
    // Coalesce rapid native touch events. The final event is flushed on release.
    d.points=pts
    if(d.queued)return
    d.queued=true
    this.canvas.requestAnimationFrame(()=>{
      d.queued=false
      if(this.drag===d&&d.points)this.moveFrame(d,d.points)
    })
  },
  moveFrame(d,pts) {
    d.points=null
    const p=middle(pts), {width,height}=sizeOf(d.doc)
    let x=d.center.x+(p.x-d.point.x)*d.ratio/width
    let y=d.center.y+(p.y-d.point.y)*d.ratio/height
    if (Math.abs(x-.5)<.012) x=.5
    if (Math.abs(y-.5)<.012) y=.5
    const scale=clamp(d.scale*(d.gap && pts.length===2?gap(pts)/d.gap:1),.2,5)
    const doc=patchLayer(d.doc,d.id,{x:clamp(x,0,1),y:clamp(y,0,1),scale,span:0})
    try { this.render(doc) } catch (_) { return }
    d.next=doc
    const g=this.groups.find(g=>role(g)===d.id)
    this.setData({selection:outline(g,doc),zoom:Math.round(g.factor*100),snapX:x===.5,snapY:y===.5})
  },
  finishMove(cancel=false) {
    const drag=this.drag
    if (!drag) return
    if(!cancel&&drag.points)this.moveFrame(drag,drag.points)
    this.drag=null
    this.setData({snapX:false,snapY:false})
    if (!cancel && drag.next) this.commit(drag.next)
    else {
      this.render(this.data.doc)
      this.setData(this.layerState(this.data.doc))
    }
  },
  touchCancel() { this.touch=null; this.finishMove(true) },
  showSizes() { this.setData({tab:'size'}) },
  async showHistory() {
    if(!this.history.length) return say('编辑后可在这里回看之前的版本')
    const versions=[...this.history].reverse().map((d,i)=>({
      index:i,label:cards[d.style].name,ratio:sizeOf(d).ratio,change:changeName(this.history[this.history.length-2-i],d)
    }))
    this.setData({versions,reviewing:true,version:-1})
    await this.review(0)
  },
  async review(index) {
    if(this.data.busy) return
    const doc=this.history[this.history.length-1-index]
    this.setData({busy:true,status:'载入版本'})
    try {
      const img=await this.withLogo(doc,await this.imageFor(source(doc)))
      if(this.closed) return
      this.render(doc,img)
      this.reviewDoc=doc
      this.reviewImage=img
      const versions=this.data.versions.slice()
      versions[index]={...versions[index],thumbnail:await this.snapshot(true).catch(()=>null)}
      this.setData({versions,version:index,...this.geometryFor(doc)})
    } catch (_) { this.closeReview();say('该版本已无法载入') }
    finally { if(!this.closed)this.setData({busy:false}) }
  },
  chooseVersion(e) { this.review(e.currentTarget.dataset.index) },
  closeReview() {
    this.render(this.data.doc)
    this.setData({reviewing:false,original:false,...this.geometryFor(this.data.doc)})
    this.reviewDoc=null
    this.reviewImage=null
    this.scheduleSave()
  },
  async restoreVersion() {
    const doc=this.reviewDoc
    this.closeReview()
    if(doc) await this.commit(doc)
  }
}
