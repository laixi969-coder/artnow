const {prepare,optimize}=require('../../design')
const {directions,methodNames,interfaceReview}=require('../../shared')
const {release}=require('../../edition')
const {sizeOf}=require('../../layers')
const choices=[
  ['editable_type','分层排版'],['aesthetic_direction','审美方向'],['cjk_typesetting','中文断行'],
  ['grid_reflow','网格重排'],['visual_hierarchy','层级精修'],['material_guide','材质取色']
].map(([id,label])=>({id,label,name:methodNames[id]}))
const aligns=['左对齐','居中','右对齐']
const paths=[
  ['plan','编辑器','优化排版','出现可对比的试稿','原稿和画幅'],
  ['edit','图层','编辑','出现所选行的文字框','原文和选区'],
  ['undo','编辑历史','撤销','恢复上一步画布','当前稿和历史'],
  ['save','本机草稿','存草稿','显示已保存，重开可编辑','图层、照片和文案'],
  ['export','成图','导出','显示原尺寸 PNG 预览','当前稿和导出尺寸']
]
const cycle=(list,value)=>list[(list.indexOf(value)+1)%list.length]
const say=title=>wx.showToast({title,icon:'none'})

module.exports={
  async openPlan(e) {
    if(this.data.busy||this.data.plan||this.data.editing||this.data.reviewing)return
    const {doc,tab,pick,comparing,selected}=this.data
    const source=comparing ? {...release(doc),draw:pick.draw} : doc
    try {
      this.session=prepare(source,this.image)
      const {recommended,context}=this.session
      const lines=context.source.lines
      const lead=Math.max(0,lines.findIndex(l=>l.field==='title'))
      const lens=lines.map(l=>l.value).join('').length>42?directions[0]:directions[2]
      const method=e?.currentTarget?.dataset?.method || (tab==='layers'?'editable_type':recommended)
      const plan={method,choices,lead,align:aligns[0],lens,target:selected,local:!!wx.artnow}
      clearTimeout(this.timer)
      this.setData({comparing:true,original:false,plan})
      await this.tryPlan(plan)
    } catch(error) { say(error.message) }
  },
  adjustPlan(e) {
    const {key,value}=e.currentTarget.dataset
    const plan={...this.data.plan}
    if(key)plan.pinned={...plan.pinned,[key]:true}
    if(key==='lead')plan.lead=(plan.lead+1)%Math.max(1,this.session.context.source.lines.length)
    else if(key==='lens')plan.lens=value
    else if(key==='align')plan.align=cycle(aligns,plan.align)
    else plan.method=value
    return this.tryPlan(plan)
  },
  async tryPlan(plan,model=false) {
    const session=this.session
    if(!session||this.data.plan?.working)return
    const {method}=plan, lines=session.context.source.lines
    const run=this.planRun={}
    this.proposed=null
    const current=()=>!this.closed&&this.planRun===run&&session===this.session
    const main=()=>lines[plan.lead]?.value || '无可排文字'
    plan={...plan,working:true,ready:false,error:'',detail:'',name:methodNames[method],
      main:main(),directions,model:'',progress:model?'本机 Qwen 正在复核文案…':'正在试排…'}
    this.setData({plan,original:false})
    try {
      let ai={}
      if(model && wx.artnow) {
        const {ratio}=sizeOf(session.doc)
        const brief=ratio+' 海报，按以下原文顺序排版。\n'+lines.map((l,i)=>(i+1)+' '+l.value).join('\n')
        const data={id:'custom_ojo_'+method,brief,count:lines.length}
        if(plan.pinned?.lens)data.主方向=plan.lens
        if(plan.pinned?.lead)data.主行=String(plan.lead+1)
        if(plan.pinned?.align)data.对齐=plan.align
        const result=await wx.artnow('design',data)
        if(!current())return
        if(!result.result || result.id!=='custom_ojo_'+method)throw Error(result.error||'本机建议不可用，请重试本地排版。')
        ai=result.result
        if(directions.includes(ai.主方向))plan.lens=ai.主方向
        if(aligns.includes(ai.对齐))plan.align=ai.对齐
        if(lines[Number(ai.主行)-1])plan.lead=Number(ai.主行)-1
        plan.model=result.model
      }
      const {lead,align,lens,target}=plan
      const result=await optimize(session,{method,lead,align,lens,target},ai)
      const next=result.next
      const detail=result.detail.replace(/主行「(.{9})[^」]+」/u,'主行「$1…」')
      if(!current())return
      this.render(next)
      this.proposed=next
      this.setData({plan:{...plan,working:false,main:main(),detail,ready:next!==session.doc}})
    } catch(error) {
      if(!current())return
      this.render(this.data.doc)
      this.setData({plan:{...plan,working:false,error:error.message||'试排失败，请重试。'}})
    }
  },
  retryPlan(){return this.tryPlan(this.data.plan)},
  advisePlan(){return this.tryPlan(this.data.plan,true)},
  async applyPlan(){
    const {plan}=this.data
    if(!plan?.ready || !this.proposed || this.loading || this.applying)return
    this.applying=true
    try {
      const next=this.proposed
      if(await this.commit(next)) {
        this.closeCompare()
        this.setData({tab:'layers'})
      }
    } finally {this.applying=false}
  },
  async reflow(doc) {
    if(this.data.busy)return
    this.setData({busy:true,status:'正在适配画幅'})
    try {
      const session=prepare(doc,this.image)
      const {method,lead,lens,align}=doc.edition
      if(!session.context.source.lines.length)return await this.commit(doc)
      const index=Math.min(lead,session.context.source.lines.length-1)
      const result=await optimize(session,{method,lead:index,lens,align})
      if(!this.closed)await this.commit(result.next)
    } catch(err) { if(!this.closed)say(err.message) }
    finally {if(!this.closed)this.setData({busy:false})}
  },
  openAudit() {
    if(this.data.busy||this.data.audit)return
    const data=this.data
    const query=this.createSelectorQuery()
    query.selectAll('.audit-target').fields({id:true,size:true,rect:true,properties:['disabled']}).exec(([nodes])=>{
      if(this.closed)return
      const entries=paths.map(([key,entry,action,goal,retain])=>{
        const node=nodes.find(n=>n.id==='act-'+key)
        const disabled=node?.disabled || (key==='undo'&&!data.canUndo) || (key==='edit'&&data.activeLayer.locked)
        const status=!node?'当前面板未展开':!node.width||!node.height?'未显示':disabled?'当前不可用':
          Math.round(node.width)+' × '+Math.round(node.height)+' px'
        return {key,entry,action,goal,retain,status}
      })
      this.showAudit(entries,0)
    })
  },
  showAudit(entries,index) {
    this.setData({audit:{entries,index,name:methodNames.interface_states,blocks:interfaceReview(entries[index])}})
  },
  pickAudit(e){this.showAudit(this.data.audit.entries,e.currentTarget.dataset.index)},
  closeAudit(){this.setData({audit:null})}
}
