const {cards,analyzePixels,compositionOptions,stylePrompt}=require('../../shared')
const {sizeOf,settings}=require('../../layers')
const {paint}=require('../../poster')
const {choosePhoto,geometry}=require('../../library')
const {revise,rowsOf,protectedField}=require('../../edition')
const service=require('../../ai-service')
const titles={caption:'看图写文案',palette:'智能配色',reference:'参考图转稿',generate:'风格生图'}
const say=title=>wx.showToast({title,icon:'none'})
function analysis(image){
  const c=wx.createOffscreenCanvas({type:'2d',width:96,height:96})
  const ctx=c.getContext('2d')
  ctx.fillStyle='#fff'
  ctx.fillRect(0,0,96,96)
  ctx.drawImage(image,0,0,96,96)
  return analyzePixels(ctx.getImageData(0,0,96,96).data,96)
}
function palettes(ref) {
  const {paper,ink,accent}=ref.colors
  const card=cards[ref.style]
  return [
    {name:'原图取色',paper,ink,accent},
    {name:'反转明暗',paper:ink,ink:paper,accent},
    {name:card.name,paper:card.paper,ink:card.ink,accent:card.accent}
  ]
}
function colorCopy(ref) {
  const [r,g,b]=ref.colors.paper.slice(1).match(/../g).map(s=>parseInt(s,16))
  const light=(r+g+b)>450
  const tint=Math.max(r,g,b)-Math.min(r,g,b)<20?'素':r>=Math.max(g,b)?'暖':g>b?'青':'蓝'
  return [
    {zh:tint+'色切片',en:'COLOR STUDY',lineZh:'在明暗之间，留下一段颜色。'},
    {zh:light?'光落下的地方':'夜的轮廓',en:light?'SOFT LIGHT':'AFTER DARK',lineZh:'从边缘开始，重新看见形状。'},
    {zh:'日常观察',en:'A CLOSER LOOK',lineZh:'这一刻，有自己的色调。'}
  ]
}
async function allow(label) {
  if(wx.artnow)return true
  return (await wx.showModal({title:label,content:'将缩小的图片发送至 '+service.recipient()+' 进行识别。',confirmText:'同意发送'})).confirm
}
module.exports={
  aiUpdate(patch) {
    if(this.closed||!this.data.ai)return
    const ai={...this.data.ai,...patch}
    const job=this.job
    if(patch.options&&['palette','caption'].includes(ai.mode)){
      const {windowHeight,windowWidth,top,nav,inset}=geometry()
      const room=windowHeight-top-nav-inset
      const {height,width}=sizeOf(this.data.doc)
      const reserve=ai.mode==='palette'?(room<650?324:360):(room<650?356:408)
      const h=Math.min(Math.max(135,room-reserve),(windowWidth-38)*height/width)
      ai.sample=true
      ai.proofHeight=Math.floor(h)
      ai.proofWidth=Math.floor(h*width/height)
      this.setData({ai},()=>{
        if(!this.isCurrent(job))return
        this.createSelectorQuery().select('#aiPoster').fields({node:true}).exec(([res])=>{
          if(!this.isCurrent(job)||!res?.node)return
          this.aiCanvas=res.node
          this.aiCanvas.width=width
          this.aiCanvas.height=height
          this.showProposal()
        })
      })
    } else this.setData({ai})
  },
  closeAI(){
    if(this.data.ai?.sending)return say('正在生成，请等待结果')
    this.job=null
    this.refImage=null
    this.aiCanvas=null
    this.setData({ai:null})
  },
  isCurrent(job){return !this.closed&&this.job===job},
  openAI(e){
    const mode=e.currentTarget.dataset.mode
    if(mode==='reference')return choosePhoto(path=>this.startAI(mode,path))
    this.startAI(mode,this.path)
  },
  async startAI(mode,path) {
    if(this.closed)return
    wx.hideToast?.()
    const job=this.job={}
    this.setData({ai:{mode,path,title:titles[mode],index:0,busy:true,
      progress:mode==='caption'?'正在读图和拟稿…':'正在准备…',available:service.available(),local:!!wx.artnow}})
    try {
      const doc=this.data.doc
      if(mode==='generate'){
        this.aiUpdate({prompt:stylePrompt(doc.style,{...doc,...sizeOf(doc),layoutStyle:doc.style,layoutMethods:this.data.layoutMethods,colors:doc.palette||{}})})
        return await this.checkPolicy()
      }
      const image=path===this.path?this.image:await this.imageFor(path)
      if(!this.isCurrent(job))return
      const ref=analysis(image)
      if(mode==='reference'){
        this.refImage=image
        this.aiUpdate({ref,style:cards[ref.style].name,layout:compositionOptions.find(c=>c[0]===ref.composition)[1],options:palettes(ref).slice(0,1)})
      }else if(mode==='palette'){
        this.aiUpdate({options:palettes(ref)})
      }else{
        if(service.available()&&await allow(titles.caption)){
          const jpeg=await service.jpeg(this,image,832)
          if(!this.isCurrent(job))return
          const result=await service.request('caption',{image:jpeg})
          if(!this.isCurrent(job))return
          if(result.error||!result.candidates?.length)throw Error(result.error||'没有合适的文案。')
          this.aiUpdate({options:result.candidates.slice(0,3),source:result.source==='qwen'?'本机 Qwen 识图':result.source==='local'?'本机规则建议':'识图服务',summary:result.summary})
        } else this.aiUpdate({options:colorCopy(ref),source:'本地色彩联想 · 未发送图片'})
      }
    } catch(err) {
      if(!this.isCurrent(job))return
      this.aiUpdate({error:err.message||'图片处理失败，请换一张图片。'})
      if(mode==='caption')this.aiUpdate({source:'本地色彩联想',options:colorCopy({colors:{paper:cards[this.data.doc.style].paper}})})
    } finally { if(this.isCurrent(job))this.aiUpdate({busy:false}) }
  },
  chooseOption(e){
    this.aiUpdate({index:e.currentTarget.dataset.index})
    this.showProposal()
  },
  showProposal(original=false){
    if(!this.aiCanvas||!this.data.ai)return
    try{
      const doc=original?this.data.doc:this.proposal().doc
      paint(this.aiCanvas,doc,this.image)
      this.aiUpdate({original,sampleError:''})
    } catch(err) {
      paint(this.aiCanvas,this.data.doc,this.image)
      this.aiUpdate({original:true,sampleError:err.message||'无法排版，请试试其他方案。'})
    }
  },
  holdProposal(){ this.showProposal(true) },
  releaseProposal(){ this.showProposal() },
  zoomProposal(){
    if(!this.aiCanvas)return
    const job=this.job, canvas=this.aiCanvas
    wx.canvasToTempFilePath({canvas,width:canvas.width,height:canvas.height,destWidth:canvas.width,destHeight:canvas.height,
      fileType:'png',success:r=>{if(this.isCurrent(job))wx.previewImage({urls:[r.tempFilePath]})},
      fail:()=>say('预览失败，请重试')},this)
  },
  async readLines() {
    const job=this.job, ai=this.data.ai
    if(ai.busy||!await allow('识别参考图文字')||!this.isCurrent(job))return
    this.aiUpdate({busy:true,progress:'正在识别文字和位置…',error:''})
    try{
      const jpeg=await service.jpeg(this,this.refImage,1440)
      if(!this.isCurrent(job))return
      const result=await service.request('ocr',{image:jpeg})
      if(!this.isCurrent(job))return
      const lines=(result.lines||[]).filter(l=>l.text?.trim()&&l.text.length<=160&&[l.x,l.y,l.w,l.h].every(Number.isFinite)&&l.w>0&&l.h>0)
      if(!lines.length)throw Error(result.error||'没有识别出文字，仍可沿用配色和构图。')
      const room=24-(this.data.doc.free||[]).length
      if(!room)throw Error('已有 24 个独立图层，请先删除部分文字。')
      this.aiUpdate({lines:lines.slice(0,room),total:result.lines.length})
    }catch(err){ if(this.isCurrent(job))this.aiUpdate({error:err.message||'无法识别这张图片。'}) }
    finally { if(this.isCurrent(job))this.aiUpdate({busy:false}) }
  },
  async checkPolicy(){
    const job=this.job
    this.aiUpdate({busy:true,error:'',policy:null,progress:'正在检查生图设置…'})
    try {
      if(!service.available())throw Error('小程序未连接生图服务，可复制提示词或导入图片。')
      const policy=await service.request('policy')
      if(!this.isCurrent(job))return
      if(!policy.enabled||!policy.host||!policy.model||policy.revision==null)throw Error(policy.error||'工作台尚未启用生图服务。')
      const fee=Number.isFinite(policy.fee)?'预计 ¥'+Number(policy.fee.toFixed(6))+' / 张':'可能产生费用'
      this.aiUpdate({policy,fee})
    }catch(err){ if(this.isCurrent(job))this.aiUpdate({error:err.message||'暂时无法获取生图设置。'}) }
    finally {if(this.isCurrent(job))this.aiUpdate({busy:false})}
  },
  editPrompt(e){ this.aiUpdate({prompt:e.detail.value}) },
  copyPrompt(){
    wx.setClipboardData({data:this.data.ai.prompt,success:()=>say('已复制提示词'),fail:()=>say('请长按提示词复制')})
  },
  importResult(){
    const job=this.job
    choosePhoto(result=>{ if(this.isCurrent(job))this.aiUpdate({result,error:''}) })
  },
  async generate(){
    const {policy,fee,prompt,busy}=this.data.ai
    if(!policy||busy||this.confirming)return
    if(!prompt.trim())return say('请先填写提示词')
    const job=this.job
    this.confirming=true
    try{
      const via=wx.artnow?'本机工作台':service.recipient()
      const {confirm}=await wx.showModal({title:'确认生成一张底图',content:'将通过'+via+'把缩小的底图和提示词发送至 '+policy.host+'（'+policy.model+'）。'+fee+'，以服务商结算为准。',confirmText:'确认生成'})
      if(!confirm||!this.isCurrent(job))return
      this.aiUpdate({busy:true,sending:true,progress:'正在生成底图，请勿重复提交…',error:''})
      const jpeg=await service.jpeg(this,this.image,1440)
      if(!this.isCurrent(job))return
      const result=await service.request('generate',{confirmed:true,revision:policy.revision,prompt,image:jpeg})
      if(!this.isCurrent(job))return
      if(result.error)throw Error(result.error)
      this.aiUpdate({result:service.generated(this,result.image)})
    }catch(err){ if(this.isCurrent(job))this.aiUpdate({policy:null,error:err.message||'请先核对生成记录和费用。'}) }
    finally {this.confirming=false;if(this.isCurrent(job))this.aiUpdate({busy:false,sending:false})}
  },
  proposal(action){
    const ai=this.data.ai
    const doc={...this.data.doc}
    let tab=this.data.tab
    if(ai.mode==='generate'){
      Object.assign(doc,{photo:ai.result,artwork:'',fullBleed:true})
      tab='photo'
    }else if(ai.mode==='caption'){
      const option=ai.options[ai.index]
      const fields={...doc.fields}
      const values={title:option.en,zh:option.zh,note:option.lineZh}
      for(const key of Object.keys(values)){
        if(values[key]&&!protectedField(doc,key)){
          fields[key]=values[key].trim()
        }
      }
      Object.assign(doc,revise(doc,fields))
      tab='copy'
    }else{
      const {paper,ink,accent}=ai.options[ai.index]
      doc.palette={paper,ink,accent}
      if(ai.mode==='reference'&&action!=='palette'){
        if(!doc.photo)doc.artwork=this.path.split('/').pop().split('.')[0]
        Object.assign(doc,{style:ai.ref.style,composition:ai.ref.composition,draw:0,fullBleed:false})
        if(ai.lines){
          doc.free=[...(doc.free||[])]
          doc.layers={...doc.layers}
          for(const key of [...Object.keys(doc.fields),...rowsOf(doc).map(r=>r.id)]) {
            if(!settings(doc,key).locked)doc.layers[key]={...settings(doc,key),hidden:true}
          }
          const stamp=Date.now()
          ai.lines.forEach((line,i)=>{
            const id='ocr'+stamp+'_'+i
            doc.free.push({id,text:line.text.trim()})
            doc.layers[id]={span:line.w,x:line.x+line.w/2,y:line.y+line.h/2}
          })
          tab='layers'
        } else tab='layout'
      }
    }
    return {doc,tab}
  },
  async applyAI(e){
    const ai=this.data.ai
    if(ai.busy||this.loading||ai.sampleError||(!ai.options&&!ai.result))return
    const {doc,tab}=this.proposal(e.currentTarget.dataset.action)
    if(await this.commit(doc)){
      this.closeAI()
      this.setData({tab,...(ai.lines&&e.currentTarget.dataset.action!=='palette'?this.layerState(doc,doc.free[doc.free.length-1].id):{})})
    }
  }
}
