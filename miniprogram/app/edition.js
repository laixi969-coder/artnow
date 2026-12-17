// A row points into fields, never a second copy of the text. start/end are UTF-16
// offsets in the manuscript, independent of the layer stacking order.
const {settings, sizeOf, clamp} = require('./layers')
const rowsOf = doc => doc.edition?.rows || []
const rowOf = (doc,id) => rowsOf(doc).find(r=>r.id===id)
const textOf = (doc,r) => doc.fields[r.field].slice(r.start,r.end)
const protectedField = (doc,field) => [field,...rowsOf(doc).filter(r=>r.field===field).map(r=>r.id)]
  .some(id=>settings(doc,id).locked || settings(doc,id).hidden)

// Return to template placement for the movable fields only. Keep any field
// with a locked/hidden fragment intact, including across template draws.
function release(doc, fields) {
  const rows=rowsOf(doc)
  if(!rows.length) return doc
  const removed=rows.filter(r=>fields ? fields.includes(r.field) : !protectedField(doc,r.field))
  const kept=rows.filter(r=>!removed.includes(r))
  const ids=new Set(removed.map(r=>r.id))
  const layers={...doc.layers}
  for(const id of ids)delete layers[id]
  return {...doc,layers,order:(doc.order||[]).filter(id=>!ids.has(id)),
    edition:kept.length ? {...doc.edition,rows:kept} : null}
}

function revise(doc,fields) {
  const changed=Object.keys(fields).filter(k=>fields[k]!==doc.fields[k])
  if(!changed.length)return doc
  for(const key of changed) {
    if(settings(doc,key).locked || rowsOf(doc).some(r=>r.field===key && settings(doc,r.id).locked))
      throw Error('请先解锁要修改的文字层。')
  }
  // A full field replacement may change its line count. Other fields keep
  // their positions. A single-line replacement can keep its original slot.
  const reset=changed.filter(k=>!fields[k].trim() || /[\r\n]/.test(fields[k]) ||
    rowsOf(doc).filter(r=>r.field===k).length>1)
  const next=release(doc,reset)
  if(next.edition) next.edition={...next.edition,rows:rowsOf(next).map(r=>changed.includes(r.field)
    ? {...r,start:0,end:fields[r.field].length} : r)}
  return {...next, fields:{...fields}}
}

function replaceRow(doc,id,text,max) {
  const row=rowOf(doc,id)
  if(!row || settings(doc,id).locked)throw Error('请先解锁该图层。')
  if(!text.trim() || /[\r\n]/.test(text))throw Error('此处只改一行。整段换行请到文案面板。')
  const {field,start,end}=row, old=doc.fields[field]
  const value=old.slice(0,start)+text+old.slice(end)
  if(value.length>max)throw Error('整段文字最多 '+max+' 字。')
  const delta=value.length-old.length
  const rows=rowsOf(doc).map(r=>r===row ? {...r,end:end+delta} :
    r.field===field && r.start>=end ? {...r,start:r.start+delta,end:r.end+delta} : r)
  return {...doc,fields:{...doc.fields,[field]:value},edition:{...doc.edition,rows}}
}

function placeRows(doc,result,options) {
  const {height}=sizeOf(doc), offsets={}, counts={}
  const base=release(doc)
  const layers={...base.layers}, rows=[...rowsOf(base)]
  let index=0
  for(const g of result.groups) {
    const i=g.items[0], field=i.field
    if(!i.slot?.startsWith('artnow:') || protectedField(doc,field))continue
    const start=doc.fields[field].indexOf(i.value,offsets[field]||0)
    if(start<0)throw Error('排样与原文不符，请重新排版。')
    const end=offsets[field]=start+i.value.length
    const n=counts[field]=(counts[field]||0)+1
    const id=n===1?field:field+'_'+n
    delete layers[id]
    // The solver reserves a conservative width. Align the actual glyphs to
    // the requested edge of that box, including after editing Latin text.
    const {x,w}=result.doc.layers[index++]
    rows.push({id,field,start,end,slot:i.slot,x,w,align:options.align,cy:(i.box.y+i.box.h/2)/height,
      size:i.fontSize,weight:i.weight,family:i.family,color:i.color})
  }
  if(rows.length>24)throw Error('排样超过 24 层，请减少分行。')
  return {...base,layers,edition:{...options,rows}}
}

function rowGroup(ctx,doc,r) {
  const {width,height}=sizeOf(doc), value=textOf(doc,r)
  let size=r.size, m, w, h
  const anchor=r.align==='右对齐'?1:r.align==='居中' ? .5 : 0
  const axis=r.x+r.w*anchor
  const room=anchor===1?axis:anchor===0?width-axis:2*Math.min(axis,width-axis)
  for(;;) {
    ctx.font=r.weight+' '+size+'px '+r.family
    m=ctx.measureText(value)
    w=Math.max(1,m.actualBoundingBoxLeft+m.actualBoundingBoxRight)
    h=Math.max(1,m.actualBoundingBoxAscent+m.actualBoundingBoxDescent)
    if(w<=room+1 && h<=size*1.2+1)break
    size=Math.min(size-1,Math.floor(size*room/w))
    if(size<18)throw Error('这一行太长，请缩短或重新排版。')
  }
  const box={x:clamp(axis-w*anchor,0,width-w),y:clamp(r.cy*height-h/2,0,height-h),w,h}
  const item={kind:'text',field:r.field,role:r.field,line:'f:'+r.field,slot:r.slot,value,
    fontSize:size,weight:r.weight,family:r.family,sx:1,x:box.x+m.actualBoundingBoxLeft,
    y:box.y+m.actualBoundingBoxAscent,box:{...box},color:r.color}
  return {roles:[r.id],name:value.slice(0,10),bounds:box,items:[item],placed:true}
}

module.exports={rowsOf,rowOf,textOf,protectedField,release,revise,replaceRow,placeRows,rowGroup}
