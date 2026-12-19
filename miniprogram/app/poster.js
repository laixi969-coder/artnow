const { rowsOf, rowGroup, release } = require('./edition')
const { sizeOf, arrange, role, settings } = require('./layers')
const {
  finishLayout, paintTreatment, paintComposition, reviewPoster, cards, compositionFrames, samplePlates, drawDirection, drawSample, frameDirection,
  editorialLayout, editorialFrame, contents, typeset, inspect, luminance, shortlist,
  drawCycleLength, cycleDraw, defaultBrief, describeProof
} = require('./shared')

const { width, height } = defaultBrief
const originals = new Set(['surreal', 'brutal', 'handmade', 'collage', 'type', 'tactile', 'retro'])

function initial() {
  return { artDirection: true, posterSkills: true, autoLayout: true, style: 'surreal', fields: { ...defaultBrief.fields }, composition: 'native',
    draw: 0, photo: '', ink: '', focus: 'center' }
}

function source(doc) {
  if(doc.artwork==='scallop'&&!doc.photo)return '/assets/scallop.png'
  if (doc.artwork && !doc.photo) return '/assets/' + doc.artwork + '.jpg'
  return doc.photo || (samplePlates.has(doc.style) ? '/assets/' + doc.style + '.jpg' : '/assets/scallop.png')
}

// WeChat supplies system fonts. Measure and paint using exactly the same stack.
function font(spec) {
  const size = parseFloat(spec.split(' ')[1])
  const family = /dmmono/.test(spec) ? 'monospace' : /serif|zillaslab|kai/.test(spec) ? 'serif' : 'sans-serif'
  return (/sourceserifi/.test(spec) ? 'italic ' : '') + (parseInt(spec, 10) >= 600 ? 'bold ' : '') +
    Math.round(size) + 'px ' + family
}

function metrics(ctx) {
  let size
  return {
    set font(spec) {
      ctx.font = font(spec)
      size = Math.round(parseFloat(spec.split(' ')[1]))
    },
    measureText(value) {
      const m = ctx.measureText(value)
      if (Number.isFinite(m.actualBoundingBoxLeft) && Number.isFinite(m.actualBoundingBoxRight) &&
          m.actualBoundingBoxAscent + m.actualBoundingBoxDescent > 0) return m
      return { width: m.width, actualBoundingBoxAscent: size * .84,
        actualBoundingBoxDescent: size * .19, actualBoundingBoxLeft: 0, actualBoundingBoxRight: m.width }
    }
  }
}

function context(canvas) {
  const g = canvas.getContext('2d')
  if (!g.canvas) g.canvas = canvas
  if (!g.ellipse) g.ellipse = (x, y, rx, ry, angle, start, end) => {
    g.save()
    g.translate(x, y)
    g.rotate(angle)
    g.scale(rx, ry)
    g.arc(0, 0, 1, start, end)
    g.restore()
  }
  if (!g.roundRect) g.roundRect = (x, y, w, h, r) => {
    g.moveTo(x + r, y)
    g.arcTo(x + w, y, x + w, y + h, r)
    g.arcTo(x + w, y + h, x, y + h, r)
    g.arcTo(x, y + h, x, y, r)
    g.arcTo(x, y, x + w, y, r)
    g.closePath()
  }
  return g
}

function background(canvas, doc, image, frame) {
  const { style, composition, focus } = doc
  const photo = doc.photo || doc.artwork
  const {width,height} = sizeOf(doc)
  const card = { ...cards[style], ...doc.palette }
  const ctx = context(canvas)
  if(doc.blank){ctx.fillStyle=card.paper;ctx.fillRect(0,0,width,height);return}
  if (frame) return paintComposition(ctx,image,style,card,frame,{width,height})
  ctx.fillStyle = card.paper
  ctx.fillRect(0, 0, width, height)
  if (doc.fullBleed && doc.photo) {
    const factor = Math.max(width/image.width,height/image.height)
    const w = image.width*factor, h = image.height*factor
    ctx.drawImage(image,(width-w)/2,(height-h)/2,w,h)
  } else if (compositionFrames[composition]) {
    frameDirection(canvas, image, compositionFrames[composition], composition, card, 0, focus, false)
  } else if (style === 'editorial') {
    ctx.drawImage(image, ...editorialFrame(editorialLayout(), width, height, image.width, image.height))
  } else if (style === 'surreal' && photo) {
    // Custom full-bleed photos don't have the demo's reserved title space.
    drawDirection(canvas, 'fashion', card, image, true)
  } else if (style === 'tactile' && photo) {
    const h = Math.round(height * 620 / 1333)
    const scale = Math.max(width / image.width, h / image.height)
    const w = width / scale
    ctx.drawImage(image, (image.width - w) / 2, (image.height - h / scale) / 2, w, h / scale, 0, 0, width, h)
  } else if (originals.has(style)) {
    drawSample(canvas, style, card, image)
  } else {
    drawDirection(canvas, style, card, image, !!photo)
  }
}

// Reuse a small luminance map while the user moves text over the same photo.
const lightMaps=new WeakMap()
function backgroundLight(ctx,doc,image,frame) {
  const key=[doc.blank,frame?.kind,frame?.window,doc.style,doc.composition,doc.focus,doc.size,!!doc.fullBleed,doc.palette?.paper,doc.palette?.accent,doc.palette?.ink].join('/')
  const last=lightMaps.get(ctx)
  if(last?.image===image&&last.key===key)return last.sample
  const {width,height}=ctx.canvas
  const data=ctx.getImageData(0,0,width,height).data
  const grid=new Float32Array(72*96)
  for(let y=0;y<96;y++)for(let x=0;x<72;x++){
    const i=4*(Math.floor((y+.5)*height/96)*width+Math.floor((x+.5)*width/72))
    grid[y*72+x]=luminance(data[i],data[i+1],data[i+2])
  }
  const sample=(x,y)=>grid[Math.max(0,Math.min(95,Math.floor(y*96)))*72+Math.max(0,Math.min(71,Math.floor(x*72)))]
  lightMaps.set(ctx,{image,key,sample})
  return sample
}
function readable(design,doc,sample) {
  if(!sample||!doc.palette||doc.ink)return
  const {width,height}=sizeOf(doc)
  for(const group of design.groups){
    if(group.hidden||group.locked||(doc.autoLayout && (group.manual||group.placed))||settings(doc,role(group)).ink)continue
    const box=group.bounds, lights=[]
    for(let y=0;y<5;y++)for(let x=0;x<10;x++)
      lights.push(sample((box.x+box.w*(x+.5)/10)/width,(box.y+box.h*(y+.5)/5)/height))
    const hex=group.items[0].color||doc.palette.ink
    const rgb=[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16))
    const score=values=>{
      const ink=luminance(...values)
      return lights.reduce((sum,bg)=>sum+Math.min(4.5,(Math.max(ink,bg)+.05)/(Math.min(ink,bg)+.05)),0)/lights.length
    }
    const target=score([255,255,255])>score([0,0,0])?255:0
    let chosen=rgb
    for(const amount of [.35,.65,.9,1]){
      if(score(chosen)>=3.9)break
      const adjusted=rgb.map(c=>Math.round(c+(target-c)*amount))
      if(score(adjusted)>score(chosen))chosen=adjusted
    }
    const color='#'+chosen.map(n=>n.toString(16).padStart(2,'0')).join('')
    for(const item of group.items)item.color=color
  }
}

function layout(ctx, doc, sample, compose=doc.artDirection) {
  const {width,height} = sizeOf(doc)
  const { style, draw, fields, composition, ink } = doc
  const prepared = contents(fields)
  const rows = rowsOf(doc), type = metrics(ctx)
  for (const row of rows) prepared.buckets[row.field]=[]
  const auto=!!doc.autoLayout && !rows.length
  const source=!doc.blank && compose && auto && !doc.fullBleed &&
    (doc.photo?'photo':doc.artwork ? doc.subject : 'sample')
  let design
  try {
    design=typeset(type, style, prepared, width, height, 1, undefined, draw, composition, doc.typeStyle,
      auto, !!doc.posterSkills && auto && (!!source || (!doc.layers?.title && !doc.layers?.zh)), source)
  } catch(error) {
    if (!source || !(error instanceof RangeError)) throw error
    return layout(ctx,doc,sample,false)
  }
  if(rows.length && doc.edition.artFrame) design.signature.artFrame=doc.edition.artFrame
  for (const row of rows) design.groups.push(rowGroup(type,doc,row))
  arrange(ctx, doc, design, cards[style])
  // Inspect copy in manuscript order even after an individual row was brought to front.
  const sequence = new Map(rows.map((r,i)=>[r.id,i]))
  const groups = rows.length ? [...design.groups].sort((a,b)=>
    (sequence.get(role(a))??-1)-(sequence.get(role(b))??-1)) : design.groups
  const page = { width, height, copy: prepared.copy, design, color: { hex: ink || doc.palette?.ink || cards[style].ink } }
  const quality = inspect({ ...page, design:{...design,groups} }, sample || (()=>.5))
  // Explicit overlaps are allowed in the manual editor only. Never rank them.
  const manualOverlap = quality.error === '文字组重叠' && (rows.length || doc.free?.length || Object.values(doc.layers||{}).some(l=>l.locked || l.scale || l.x!=null))
  if (quality.error && !manualOverlap && source && design.signature.artFrame) return layout(ctx,doc,sample,false)
  if (quality.error && !manualOverlap) throw new RangeError(quality.error + '，请换构图或精简文案。')
  const result = { project: { page }, quality, draw }
  if (sample) finish(result,doc,sample)
  return result
}

// Preview, ranking and export use the same crop, ink and layout decisions.
function finish(result,doc,sample) {
  const page=result.project.page
  const {design}=page
  page.paper=doc.palette?.paper || cards[doc.style].paper
  if(doc.autoLayout && !rowsOf(doc).length) {
    const canTreat=!design.signature.artFrame && doc.composition==='native' && !doc.free?.length && !Object.keys(doc.layers||{}).length
    const art=!canTreat ? null : doc.fullBleed && doc.photo ? 'bleed' :
      doc.photo && ['fashion','cinema','surreal'].includes(doc.style) ? 'photo' : null
    const adjusted=finishLayout(page,sample,{
      art, fixedInk:g=>doc.ink || doc.palette || settings(doc,role(g)).ink
    })
    sample=adjusted.sample
    result.plan=adjusted.plan
  }
  readable(design,doc,sample)
  if(!rowsOf(doc).length) {
    const repair=!result.plan && !doc.free?.length && !Object.keys(doc.layers||{}).length
    result.quality=reviewPoster(page,sample,inspect(page,sample),repair)
  }
}

function preparePlate(canvas,doc,image,candidate) {
  const ctx=context(canvas)
  const result=candidate || layout(ctx,doc)
  const frame=result.project.page.design.signature.artFrame
  background(canvas,doc,image,frame)
  finish(result,doc,backgroundLight(ctx,doc,image,frame))
  if(frame && !rowsOf(doc).length && (result.quality.error || result.quality.reviewRisk) &&
      !doc.free?.length && !Object.keys(doc.layers||{}).length)
    return preparePlate(canvas,doc,image,layout(ctx,doc,null,false))
  if(result.plan) {
    const {width,height}=sizeOf(doc)
    let source
    if(result.plan.method==='缩小图片') {
      source=wx.createOffscreenCanvas({type:'2d',width:ctx.canvas.width,height:ctx.canvas.height})
      source.getContext('2d').drawImage(ctx.canvas,0,0)
    }
    paintTreatment(ctx,source,result.plan,width,height)
  }
  return result
}

function paint(canvas, doc, image, candidate) {
  const ctx = context(canvas)
  const result = preparePlate(canvas,doc,image,candidate)
  const { design, color } = result.project.page
  for (const group of design.groups) if (!group.hidden) for (const item of group.items) {
    ctx.save()
    ctx.translate(item.x, item.y)
    ctx.scale(item.sx, 1)
    ctx.font = font(item.weight + ' ' + item.fontSize + 'px ' + item.family)
    ctx.fillStyle = item.color || color.hex
    if (item.outline) {
      ctx.strokeStyle = ctx.fillStyle
      ctx.lineWidth = item.strokeWidth
      ctx.lineJoin = 'round'
      ctx.strokeText(item.value, 0, 0)
    } else ctx.fillText(item.value, 0, 0)
    ctx.restore()
  }
  if (doc.logo && image.artnowLogo) {
    const logo=image.artnowLogo
    const factor=Math.min(150/logo.width,78/logo.height)
    ctx.drawImage(logo, width-44-logo.width*factor,40,logo.width*factor,logo.height*factor)
  }
  return result
}

function nextDraw(ctx, doc) {
  doc=release(doc)
  for (let i = 1; i <= drawCycleLength; i++) {
    const draw = cycleDraw(doc.draw + i)
    if (doc.draw === draw) break
    try {
      if (layout(ctx, { ...doc, draw }).quality.error) continue
      return draw
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
    }
  }
  throw Error('没有其他能放下全部文字的版式，请换构图或精简文案。')
}

// Reuse one sample for unchanged crops. Measure each new window on its own pixels.
function proofs(canvas, doc, image) {
  doc=release(doc)
  const ctx = context(canvas)
  background(canvas, doc, image)
  const sample = backgroundLight(ctx,doc,image)
  const pool = []
  for (let draw = 0; draw <= drawCycleLength; draw++) {
    try {
      const variant={...doc,draw}
      let result=layout(ctx,variant)
      if (result.project.page.design.signature.artFrame) result=preparePlate(canvas,variant,image,result)
      else finish(result,variant,sample)
      if (!result.quality.error) pool.push(result)
    } catch (error) {
      if (!(error instanceof RangeError)) throw error
    }
  }
  return shortlist(pool, 3).map(({ draw, score, quality, project }) => ({ draw, score, reason:describeProof(project.page), warning: quality.warning || quality.advice }))
}

module.exports = { width, height, initial, source, paint, layout, nextDraw, proofs, metrics, background, backgroundLight, preparePlate }
