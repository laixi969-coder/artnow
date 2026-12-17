const sizes = [
  { id:'portrait', label:'小红书', ratio:'3:4', width:1080, height:1440 },
  { id:'square', label:'朋友圈', ratio:'1:1', width:1080, height:1080 },
  { id:'wall', label:'手机壁纸', ratio:'9:16', width:1080, height:1920 },
  { id:'print', label:'印刷竖版', ratio:'4:5', width:1080, height:1350 }
]
const sizeOf = doc => sizes.find(s => s.id === doc.size) || sizes[0]
const clamp = (v,min,max) => Math.min(max, Math.max(min,v))
const role = g => g.roles[0]
const settings = (doc,id) => doc.layers?.[id] || {}
const patchLayer = (doc,id,patch) => ({...doc, layers:{ ...doc.layers, [id]:{ ...settings(doc,id), ...patch } }})
const center = (b,W,H) => ({x:(b.x+b.w/2)/W, y:(b.y+b.h/2)/H})

// Free text is independent of template copy and remains in place on a redraw.
function freeGroup(ctx, line) {
  const size = 60
  ctx.font = 'bold 60px sans-serif'
  const rows = line.text.split('\n')
  const items = rows.map((value,i) => {
    const w = Math.max(1,ctx.measureText(value).width)
    return { value, role:line.id, field:line.id, line:line.id, kind:'text', weight:700, family:'sans',
      fontSize:size, sx:1, x:0, y:i*72+50, box:{x:0,y:i*72,w,h:size} }
  })
  return { roles:[line.id], name:line.text.slice(0,10), items,
    bounds:{x:0,y:0,w:Math.max(...items.map(i=>i.box.w)),h:rows.length*72-12}, manual:true }
}

function position(group, layer, W, H) {
  const b = group.bounds
  const preferred = center(b,W,H)
  const base = group.manual ? Math.min(1,.88*W/b.w,.9*H/b.h) : 1
  const scale = Math.min(layer.span ? layer.span*W/b.w : base*(layer.scale || 1), .995*W/b.w, .995*H/b.h)
  const w = b.w*scale, h = b.h*scale
  const x = clamp((layer.x ?? (group.manual ? .5 : preferred.x))*W - w/2,0,W-w)
  const y = clamp((layer.y ?? (group.manual ? .5 : preferred.y))*H - h/2,0,H-h)
  const X = v => x+(v-b.x)*scale, Y = v => y+(v-b.y)*scale
  for (const item of group.items) {
    item.x=X(item.x)
    item.y=Y(item.y)
    item.fontSize*=scale
    if (item.strokeWidth) item.strokeWidth*=scale
    const r = item.box
    item.box={x:X(r.x),y:Y(r.y),w:r.w*scale,h:r.h*scale}
    if (layer.ink) item.color=layer.ink
  }
  group.bounds={x,y,w,h}
  group.hidden=!!layer.hidden
  group.locked=!!layer.locked
  group.factor=scale/base
}

function arrange(ctx,doc,design,card) {
  const {width:W,height:H}=sizeOf(doc)
  for (const line of doc.free || []) design.groups.push(freeGroup(ctx,line))
  for (const [i,g] of design.groups.entries()) {
    const id=role(g), layer=settings(doc,id)
    if (layer.locked && layer.frozen && layer.size===(doc.size || 'portrait')) {
      design.groups[i]={...layer.frozen,locked:true,hidden:!!layer.hidden}
      continue
    }
    for(const item of g.items) {
      if (doc.ink) item.color=doc.ink
      else if(doc.palette && !g.placed) item.color=item.color===card.accent ? doc.palette.accent : doc.palette.ink
    }
    if (g.manual || doc.layers?.[id]) position(g,layer,W,H)
  }
  if (doc.order) {
    const index = g => doc.order.includes(role(g)) ? doc.order.indexOf(role(g)) : doc.order.length
    design.groups.sort((a,b)=>index(a)-index(b))
  }
}

function hitTest(groups,x,y,margin) {
  return [...groups].reverse().filter(g=>!g.hidden).map(g=>{
    const b=g.bounds
    const d=Math.hypot(Math.max(0,b.x-x,x-b.x-b.w),Math.max(0,b.y-y,y-b.y-b.h))
    return {g,d}
  }).sort((a,b)=>a.d-b.d).find(row=>row.d<=margin)?.g
}
module.exports={ sizes,sizeOf,role,settings,patchLayer,arrange,hitTest,clamp,center }
