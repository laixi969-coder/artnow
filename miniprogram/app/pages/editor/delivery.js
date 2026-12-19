const {paint}=require('../../poster')
const {sizeOf,sizes}=require('../../layers')
const {cards}=require('../../shared')
const {choosePhoto}=require('../../library')
const {release}=require('../../edition')
const drafts=require('../../drafts')
const key='artnow.brand.v1', log='artnow.journeys.v1'
const say=title=>wx.showToast({title,icon:'none'})
function snapshotCard({id,name,date,thumbnail,doc}){
  return {id,name,date,thumbnail:thumbnail||'',ratio:sizeOf(doc).ratio}
}
function proof(canvas){
  return new Promise((resolve,reject)=>wx.canvasToTempFilePath({
    canvas,width:canvas.width,height:canvas.height,destWidth:270,destHeight:Math.round(canvas.height/4),
    fileType:'jpg',quality:.86,success:r=>resolve(r.tempFilePath),fail:reject
  }))
}
function stats(){
  const rows=Object.values(wx.getStorageSync(log)||{})
  const eligible=rows.filter(r=>r.entryAt && Date.now()-r.entryAt>=86400000)
  const done=eligible.filter(r=>r.success && r.success-r.entryAt<=86400000)
  return '本机最近 '+rows.length+' 件 · 满 24 小时的作品中，首日保存到相册 '+done.length+' / '+eligible.length+
    ' · 发起下载 '+rows.filter(r=>r.download).length+' 件 · 不含示例'
}
module.exports={
  record(stage,doc=this.data.doc){
    const journey=doc.journey
    if(!journey || journey.entry==='example')return
    try{
      const all=wx.getStorageSync(log)||{}
      const row=all[journey.id]||(all[journey.id]={entry:journey.entry,device:wx.artnow?'preview':'mini'})
      if(stage==='entry')row.entryAt=row.entryAt||Date.now()
      else if(!row[stage])row[stage]=Date.now()
      if(stage==='draw')row.draws=(row.draws||0)+1
      if(stage==='adopt'){row.styleId=doc.style;row.pick=doc.adopted}
      const ids=Object.keys(all)
      if(ids.length>300)delete all[ids[0]]
      wx.setStorageSync(log,all)
    }catch(_){/* Usage counts are optional. */}
  },
  async withLogo(doc,image){
    if(doc.logo&&!image.artnowLogo)image.artnowLogo=await this.imageFor(doc.logo)
    return image
  },
  proofCanvas(doc,image,scale=1){
    const {width,height}=sizeOf(doc)
    const canvas=wx.createOffscreenCanvas({type:'2d',width:width*scale,height:height*scale})
    const ctx=canvas.getContext('2d')
    ctx.scale(scale,scale)
    paint({width,height,getContext:()=>ctx},doc,image)
    return canvas
  },
  async openTools(){
    if(this.data.busy)return
    try{
      const snapshots=drafts.list().filter(d=>!d.auto).map(snapshotCard)
      this.setData({tools:true,kit:wx.getStorageSync(key)||null,counts:stats(),snapshots,pair:[],outputs:[]})
    }catch(_){say('无法读取本机数据')}
  },
  closeTools(){if(!this.data.working)this.setData({tools:false})},
  auditTools(){this.closeTools();this.openAudit()},
  chooseSnapshot(e){
    const {id}=e.currentTarget.dataset
    const card=this.data.snapshots.find(x=>x.id===id)
    if(!card)return
    const pair=this.data.pair.filter(x=>x.id!==id)
    if(pair.length===this.data.pair.length)pair.push(card)
    this.setData({pair:pair.slice(-2)})
  },
  async restoreSnapshot(e){
    let item
    try{item=drafts.list().find(x=>x.id===e.currentTarget.dataset.id)}
    catch(_){return say('无法读取本机数据')}
    if(!item)return say('找不到这份草稿')
    // Use a copy so deleting the saved draft cannot orphan the current photo.
    let doc={...item.doc,journey:this.data.doc.journey}
    if(doc.photo){
      const path=wx.env.USER_DATA_PATH+'/compare-'+Date.now()+'.jpg'
      try{wx.getFileSystemManager().copyFileSync(doc.photo,path)}
      catch(_){return say('该版本缺少底图')}
      ;(this.tempImages||(this.tempImages=[])).push(path)
      doc.photo=path
    }
    if(await this.commit(doc))this.closeTools()
  },
  saveKit(){
    const d=this.data.doc, card=cards[d.style]
    const kit={typeStyle:d.typeStyle||d.style,brand:d.fields.brand,ink:d.ink||d.palette?.ink||card.ink,
      palette:{paper:card.paper,accent:card.accent,ink:card.ink,...d.palette},logo:d.logo||''}
    try{wx.setStorageSync(key,kit);this.setData({kit});say('已保存本机品牌预设')}catch(_){say('本机空间不足')}
  },
  async useKit(){
    const {kit,doc}=this.data
    if(!kit)return
    if(doc.layers?.brand?.locked||Object.values(doc.layers||{}).some(l=>l.locked&&l.frozen?.items?.some(t=>t.field==='brand')))return say('请先解除栏题锁定')
    const {brand,...style}=kit
    if(await this.commit({...release(doc),...style,fields:{...doc.fields,brand}}))this.closeTools()
  },
  setLogo(){
    choosePhoto(async path=>{
      try{
        const image=await this.imageFor(path)
        const k=Math.min(1,250/image.width,130/image.height)
        const c=wx.createOffscreenCanvas({type:'2d',width:Math.max(1,Math.round(image.width*k)),height:Math.max(1,Math.round(image.height*k))})
        c.getContext('2d').drawImage(image,0,0,c.width,c.height)
        const logo=c.toDataURL('image/png')
        if(await this.commit({...this.data.doc,logo}))this.closeTools()
      }catch(_){say('无法读取标志图片')}
    })
  },
  async removeLogo(){if(await this.commit({...this.data.doc,logo:''}))this.closeTools()},
  async resizeCopies(){
    if(this.data.working)return
    const base=release(this.data.doc)
    if(base.edition || Object.values(base.layers||{}).some(l=>l.locked))return say('请先解锁固定位置的图层')
    this.setData({working:true,outputs:[]})
    this.copies=[]
    const outputs=[]
    for(const size of sizes){
      const doc={...base,size:size.id,autoLayout:true}
      this.copies.push(doc)
      try{
        const thumbnail=await proof(this.proofCanvas(doc,this.image))
        outputs.push({...size,thumbnail})
      }catch(error){outputs.push({...size,error:error.message||'请精简文字后重试'})}
    }
    if(!this.closed)this.setData({outputs,working:false})
  },
  saveCopy(e){
    const i=e.currentTarget.dataset.index
    const outputs=this.data.outputs.slice()
    if(!outputs[i]?.thumbnail||outputs[i].saved)return
    try{
      const entry=drafts.save(this.copies[i],{thumbnail:outputs[i].thumbnail})
      outputs[i]={...outputs[i],saved:true}
      this.setData({outputs,snapshots:[snapshotCard(entry),...this.data.snapshots]})
    }catch(_){say('保存失败，请检查本机空间')}
  },
  async changeScale(){
    if(this.data.busy || this.data.saving)return
    const scale=this.data.scale
    this.setData({scale:scale===2?1:2})
    const before=this.data.output
    await this.exportImage()
    if(this.data.output===before)this.setData({scale})
  },
  showScore(){say('排版参考分 '+this.data.pick.score+' · '+(this.data.pick.warning||'已检查层级与对比'))}
}
