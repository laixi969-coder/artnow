// Browser adapter for the two native pages. Reuse their templates, controllers and Canvas.
const view = document.querySelector('#view')
const frame = view.parentElement
const dialog = document.querySelector('dialog')
dialog.onclick = () => dialog.close()
const app = {}
const pages = {}
let active, toastTimer, homeScroll = 0
window.getApp = () => app
window.Page = page => { pages[page.onReady ? 'editor' : 'home'] = page }
const file = src => src?.startsWith('/browser/') ? localStorage.getItem(src) : src
function buffer(w,h) {
  const el = document.createElement('canvas')
  el.getContext("2d",{willReadFrequently:true})
  el.width = w
  el.height = h
  return el
}
function toast({title}) {
  const box = document.getElementById('toast')
  box.textContent = title
  clearTimeout(toastTimer)
  toastTimer = setTimeout(()=>{box.textContent=''},1900)
}
window.wx = {
  env:{USER_DATA_PATH:'/browser'},
  getWindowInfo:()=>({windowWidth:frame.clientWidth,windowHeight:frame.clientHeight,screenHeight:frame.clientHeight,statusBarHeight:6}),
  getMenuButtonBoundingClientRect:()=>({top:14,height:34}),
  createOffscreenCanvas:({width,height})=>buffer(width,height),
  showToast:toast,
  hideToast:()=>{document.getElementById("toast").textContent=""},
  setClipboardData:({data,success,fail})=>navigator.clipboard.writeText(data).then(success,fail),
  async artnow(action,data){
    const res=await fetch('/mini/'+action,{method:'POST',headers:{'X-ArtNow':'mini','Content-Type':'application/json'},body:JSON.stringify(data)})
    if(!res.ok)throw Error('本机服务暂不可用')
    return res.json()
  },
  showModal:async opts=>{
    const text=opts.title+'\n'+opts.content
    const result={confirm:opts.showCancel===false ? (alert(text),true) : confirm(text)}
    opts.success?.(result)
    return result
  },
  navigateTo:({url})=>{homeScroll=view.querySelector('.feed').scrollTop; history.pushState({},'','#editor'); openPage('editor',Object.fromEntries(new URL(url,location.href).searchParams))},
  navigateBack:()=>history.back(),
  showLoading:()=>{},
  getStorageSync:key=>JSON.parse(localStorage.getItem(key)||'null'),
  setStorageSync:(key,value)=>localStorage.setItem(key,JSON.stringify(value)),
  getFileSystemManager:()=>({
    accessSync(path){if(!file(path))throw Error('文件不可用')},
    copyFileSync(src,target){localStorage.setItem(target,file(src))},
    unlinkSync(path){localStorage.removeItem(path)}
  }),
  chooseMedia(opts){
    const input=document.createElement('input')
    input.type='file'
    input.accept='image/jpeg,image/png,image/webp'
    input.onchange=async()=>{
      if(!input.files[0])return
      const url=URL.createObjectURL(input.files[0])
      try {
        const img=new Image()
        img.src=url
        await img.decode()
        const scale=Math.min(1,1800/Math.max(img.width,img.height))
        const c=buffer(Math.max(1,Math.round(img.width*scale)),Math.max(1,Math.round(img.height*scale)))
        c.getContext('2d').drawImage(img,0,0,c.width,c.height)
        opts.success({tempFiles:[{tempFilePath:c.toDataURL('image/jpeg',.88)}]})
      } catch { opts.fail({errMsg:'无法读取图片'}) }
      finally {URL.revokeObjectURL(url)}
    }
    input.click()
  },
  canvasToTempFilePath(opts){
    try {
      const c=buffer(opts.destWidth,opts.destHeight)
      c.getContext('2d').drawImage(opts.canvas,0,0,c.width,c.height)
      opts.success({tempFilePath:c.toDataURL(opts.fileType==='jpg'?'image/jpeg':'image/png',opts.quality)})
    } catch (e) {opts.fail(e)}
  },
  saveImageToPhotosAlbum(opts){
    const link=document.createElement('a')
    link.href=opts.filePath
    link.download='ArtNow-'+Date.now()+'.png'
    link.click()
    opts.success()
  },
  previewImage({urls}){dialog.querySelector('img').src=urls[0];dialog.showModal()}
}
require('../app/pages/home/index')
require('../app/pages/editor/index')
const tags={image:'img',button:'button',canvas:'canvas',input:'input',textarea:'textarea',text:'span'}
const messages={'保存到相册':'下载 PNG','已保存到相册':'已发起下载','相册或拍照':'选择照片','仅保存在本机，清理微信数据可能移除草稿。':'草稿仅保存在当前浏览器。'}
function update(parent,children,page) {
  let i=0
  for(const v of children) {
    const tag=v.tag?.slice(3)
    const a=v.attr||{}
    const key=tag ? tag+':'+(a.id||'') : '#text'
    let el=parent.childNodes[i++]
    const fresh=el?.key!==key
    if(fresh){
      const next=tag ? document.createElement(tags[tag]||'div') : document.createTextNode('')
      next.key=key
      if(el)el.replaceWith(next)
      else parent.append(next)
      el=next
    }
    if(!tag){
      const value=Object.hasOwn(messages,v)?messages[v]:String(v)
      if(el.data!==value)el.data=value
      continue
    }
    const data={}
    if(!a.style&&el.hasAttribute('style'))el.removeAttribute('style')
    if(!a.class&&el.hasAttribute('class'))el.removeAttribute('class')
    for(const [k,value] of Object.entries(a)){
      if(k.startsWith('data-')) data[k.slice(5)]=value
      if(['style','id','class','mode','placeholder','maxlength'].includes(k)&&el.getAttribute(k)!==String(value))el.setAttribute(k,value)
    }
    if(a.ariaLabel)el.setAttribute('aria-label',a.ariaLabel)
    if(tag==='image'&&el.getAttribute('src')!==file(a.src))el.src=file(a.src)||''
    if(['button','textarea','input'].includes(tag))el.disabled=!!a.disabled
    // The ranking loop reads pixels repeatedly. Keep Chrome on the same renderer across undo.
    if(tag==='canvas'&&fresh)el.getContext('2d',{willReadFrequently:true})
    if(tag==='canvas'&&fresh)el.requestAnimationFrame=fn=>window.requestAnimationFrame(fn)
    if(tag==='canvas'&&fresh)el.createImage=()=>{
      const img=new Image()
      Object.defineProperty(img,'src',{set(src){img.setAttribute('src',file(src)||'')}})
      return img
    }
    if((tag==='textarea'||tag==='input')&&(fresh||el.field!==data.id||document.activeElement!==el)){
      el.value=a.value||''
      el.field=data.id
      if(a.focus)queueMicrotask(()=>el.focus({preventScroll:true}))
    }
    const call=(handler,extra={})=>page[handler]({currentTarget:{dataset:data},...extra})
    el.onclick=a.bindtap?()=>call(a.bindtap):null
    if(a.bindinput)el.oninput=()=>call(a.bindinput,{detail:{value:el.value}})
    if(a.binderror)el.onerror=()=>call(a.binderror)
    if(a.bindtouchstart){
      const point=e=>({x:e.clientX-el.getBoundingClientRect().left,y:e.clientY-el.getBoundingClientRect().top})
      const points=el.points ||= new Map()
      el.onpointerdown=e=>{
        el.setPointerCapture(e.pointerId)
        points.set(e.pointerId,point(e))
        call(a.bindtouchstart,{touches:[...points.values()]})
      }
      el.onpointermove=e=>{
        if(!points.has(e.pointerId)||!a.bindtouchmove)return
        points.set(e.pointerId,point(e))
        call(a.bindtouchmove,{touches:[...points.values()]})
      }
      el.onpointerup=e=>{
        if(!points.delete(e.pointerId))return
        call(a.bindtouchend,{touches:[...points.values()],changedTouches:[point(e)]})
      }
      el.onpointercancel=()=>{points.clear();if(a.bindtouchcancel)call(a.bindtouchcancel)}
    } else if(tag!=='swiper') el.onpointerdown=el.onpointermove=el.onpointerup=el.onpointercancel=null
    if(tag==='swiper-item'){
      el.className='hero-item'
      el.hidden=i-1!==page.data.slide
    }
    if(tag==='swiper'&&fresh){
      let start
      el.style.touchAction='pan-y'
      el.onpointerdown=e=>{start=e.clientX}
      el.onclick=e=>{
        if(Math.abs(e.clientX-start)>40){
          page.setData({slide:(page.data.slide+(e.clientX<start?1:2))%3})
          e.stopPropagation()
        }
      }
      el.addEventListener('click',el.onclick,true)
      el.onclick=null
    }
    if(el.classList.contains('dash')){
      const index=i-1
      el.onclick=()=>page.setData({slide:index})
    }
    if(el.classList.contains('strip')||el.classList.contains('layer-scroll'))el.onwheel=e=>{if(Math.abs(e.deltaY)>Math.abs(e.deltaX)){el.scrollLeft+=e.deltaY;e.preventDefault()}}
    update(el,v.children||[],page)
    const target=a.scrollIntoView||page.data.selected
    if(el.classList.contains('layer-scroll')&&el.layer!==target){
      el.layer=target
      el.querySelector('.focus-layer')?.scrollIntoView({block:'nearest',inline:'nearest'})
    }
    if(el.classList.contains('strip')&&el.target!==page.data.target){
      el.target=page.data.target
      document.getElementById(el.target)?.scrollIntoView({block:'nearest',inline:'nearest'})
    }
  }
  while(parent.childNodes.length>i)parent.lastChild.remove()
}
function openPage(name, options={}) {
  active?.onUnload?.()
  const base=pages[name]
  const page=active=name==='home'&&app.home?app.home:{...base,data:structuredClone(base.data)}
  view.replaceChildren()
  document.querySelector('link[href="/home.css"]').disabled=name!=='home'
  document.querySelector('link[href="/editor.css"]').disabled=name!=='editor'
  const render=$gwx('./pages/'+name+'/index.wxml')
  page.setData=(patch,done)=>{
    Object.assign(page.data,patch)
    if(page!==active)return
    update(view,render({...page.data}).children,page)
    if(done)queueMicrotask(()=>{if(active===page)done()})
  }
  page.createSelectorQuery=()=>({
    select(selector){this.nodes=[view.querySelector(selector)];return this},
    selectAll(selector){this.nodes=[...view.querySelectorAll(selector)];this.all=true;return this},
    fields(fields){this.fieldsSpec=fields;return this},
    exec(fn){
      const items=this.nodes.map(node=>this.fieldsSpec?.node?{node}:{
        id:node.id,disabled:node.disabled,width:node.offsetWidth,height:node.offsetHeight
      })
      fn(this.all?[items]:items)
    }
  })
  if(page!==app.home)page.onLoad(options)
  if(name==='home')app.home=page
  page.onShow?.()
  page.onReady?.()
  if(name==='home')view.querySelector('.feed').scrollTop=homeScroll
}
window.onpopstate=()=>{
  const d=active?.data
  if(active!==app.home && !active.leaving && (d.audit||d.ai||d.editing||d.comparing||d.reviewing||d.output)){
    history.pushState({},'','#editor')
    if(d.output)active.closeExport()
    else active.back()
    return
  }
  openPage('home')
}
window.onkeydown=e=>{
  if(dialog.open||e.isComposing||active.data.busy)return
  const d=active.data
  if(e.key==='Escape'){
    if(active===app.home){if(d.shelf)active.closeShelf()}
    else if(d.output)active.closeExport()
    else if(d.audit||d.ai||d.editing||d.comparing||d.reviewing)active.back()
    return
  }
  if(active===app.home||d.output||d.audit||d.ai||d.comparing||d.reviewing||!(e.metaKey||e.ctrlKey))return
  if(d.editing){
    if(e.key==='Enter'){e.preventDefault();active.applyCopy()}
  }else if(e.key.toLowerCase()==='z'){
    e.preventDefault()
    if(e.shiftKey)active.redo()
    else active.undo()
  }else if(e.key.toLowerCase()==='s'){e.preventDefault();active.save()}
}
window.onpagehide=()=>active?.onHide?.()
window.onresize=()=>active?.onResize()
if(location.hash)history.replaceState({},'','/')
openPage('home')
