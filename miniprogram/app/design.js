const {compositionFrames, editorialLayout, canvasContext, suggest, compose} = require('./shared')
const {preparePlate, layout, metrics} = require('./poster')
const {sizeOf, role, patchLayer} = require('./layers')
const {placeRows} = require('./edition')

// A preview owns one read of the final crop. It contains no selection outline
// and is discarded on cancel. Never put the canvas or its pixel map in setData.
function prepare(doc,image) {
  const {width,height}=sizeOf(doc)
  const canvas=wx.createOffscreenCanvas({type:'2d',width,height})
  const ctx=canvas.getContext('2d')
  const {project:{page},quality}=preparePlate(canvas,doc,image)
  page.design.groups=page.design.groups.map((g,id)=>({...g,id}))
  const context=canvasContext(page,canvas)
  const frame=!page.design.signature.artFrame && !doc.fullBleed && (compositionFrames[doc.composition] ||
    (doc.style==='editorial' && editorialLayout().image))
  if(frame) {
    const [x,y,w,h]=frame
    const pad=Math.round(width*.036)
    const left=Math.max(0,x*width-pad), top=Math.max(0,y*height-pad)
    // A catalogue is a sidebar, not a full-width headline above a picture.
    if(doc.composition==='catalog')context.titleColumn=left-page.design.grid.margin
    context.avoid.push([left,top,Math.min(width,(x+w)*width+pad)-left,
      Math.min(height,(y+h)*height+pad)-top])
  }
  context.metrics=metrics(ctx)
  return {doc,context,ctx,recommended:suggest(page,quality)}
}

async function optimize({doc,context,ctx},options,ai={}) {
  const {method,target}=options
  const old=context.page.design.groups
  const chosen=old.find(g=>role(g)===target)
  const result=await compose(context,method,{...options,target:chosen?.id},ai)
  let next=doc
  if(result.doc) {
    next=placeRows(doc,result,{...options,artFrame:context.page.design.signature.artFrame})
    const {quality}=layout(ctx,next)
    if(quality.error)throw Error(quality.error+'，请移动独立层或调整构图。')
  } else {
    // A refinement changes only ink or scale, leaving template flow intact.
    for(const g of result.groups) {
      const before=old[g.id], patch={}
      if(before.items[0].color!==g.items[0].color && !doc.ink)patch.ink=g.items[0].color
      if(g.bounds.w!==before.bounds.w)patch.scale=(before.factor||1)*g.bounds.w/before.bounds.w
      if(Object.keys(patch).length)next=patchLayer(next,role(g),patch)
    }
  }
  return {next,detail:next===doc?'已保留原稿，当前无需调整或字色已指定。':result.detail}
}

module.exports={prepare,optimize}
