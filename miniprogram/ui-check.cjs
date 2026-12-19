// Run a compiled WXML tree in a browser to inspect layout and bindings.
// Native controls, keyboard, gestures and the WeChat capsule still need device testing.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')

module.exports = async (page, compiler) => {
  const cwd = path.resolve(__dirname, 'app')
  const { pages } = require('./app/app.json')
  const names = ext => pages.map(name => './' + name + '.' + ext)
  const compile = tool => require(path.resolve(compiler, tool))
  await compile('wcsc')({ cwd, files: [...names('wxss'), './app.wxss'], pageCount: pages.length })
  const compiled = await compile('wcc')({ cwd, files: names('wxml'), pageCount: pages.length })
  await page.addScriptTag({content: compiled})
  const styles = ['app', ...pages].map(file => fs.readFileSync(path.join(cwd,file+'.wxss'),'utf8')
    .replace(/^page /,'html ').replaceAll(' image',' img'))
  await page.evaluate(styles => {
    const style = document.createElement('style')
    document.head.appendChild(style)
    window.view = async name => {
      const controller = window[name]
      const tree = $gwx('./pages/'+name+'/index.wxml')(structuredClone(controller.data))
      style.textContent = 'body{margin:0;height:100%}button{border:0;font:inherit;position:relative;box-sizing:border-box}input,textarea{font:inherit;border:none;background:transparent} .strip,.feed,.layer-scroll,.ai-scroll{overflow:auto}::-webkit-scrollbar{display:none} img[mode=aspectFit]{object-fit:contain}img[mode=aspectFill]{object-fit:cover}.hero{position:relative} .hero-item{height:100%;position:relative} .hero-item:not(:first-child){display:none}' + styles[0] + styles[name==='home'?1:2]
      function build(node) {
        if(typeof node !== 'object')return document.createTextNode(node)
        const type = node.tag.slice(3)
        const el = node.attr?.id==='poster' ? window.canvas :
          document.createElement(({canvas:'canvas',image:'img',button:'button',textarea:'textarea',input:'input',text:'span'})[type]||'div')
        if(type==='swiper-item')el.className='hero-item'
        for(const [k,v] of Object.entries(node.attr || {})){
          if (k==='disabled'&&!v) continue
          if (k==='value'&&type==='textarea') el.value=v
          if (k==='src'&&String(v).startsWith('/private/')) {el.src = window.savedFiles.get(v); continue}
          el.setAttribute(k,v)
          if (k.startsWith('bind') && !controller[v]) throw Error('Missing handler '+v)
        }
        for(const child of node.children || []) el.appendChild(build(child))
        return el
      }
      document.body.replaceChildren(...tree.children.map(build))
      await Promise.all([...document.images].map(el=>el.decode()))
      await Promise.all(document.getAnimations().filter(a=>a.effect.getTiming().iterations===1).map(a=>a.finished))
    }
  },styles)
  const output = process.env.ARTNOW_PREVIEW
  if (output) fs.mkdirSync(output, {recursive:true})
  let checked=0
  for(const [width,height] of [[390,844],[320,630],[430,932]]){
    await page.setViewportSize({width,height})
    for(const state of ['home','style','layout','photo','layers','planning','tools','audit','ai','palette','caption','size','copy','editing','keyboard','compare','export','fold','shelf']){
      const bounds = await page.evaluate(async state => {
        home.onResize()
        editor.onResize()
        if(state==='planning'){
          await editor.openPlan({currentTarget:{dataset:{method:'aesthetic_direction'}}})
          if(!editor.data.plan.ready)throw Error(editor.data.plan.error)
        }else if(state==='tools'){
          editor.closeCompare()
          await editor.openTools()
        }else if(state==='audit'){
          editor.closeTools()
          await window.view('editor')
          const nodes=[...document.querySelectorAll('.audit-target')].map(n=>({
            id:n.id,width:n.offsetWidth,height:n.offsetHeight,disabled:n.disabled
          }))
          editor.createSelectorQuery=()=>({
            selectAll(){return this},fields(){return this},exec(fn){fn([nodes])}
          })
          editor.openAudit()
        }else if(state==='ai'){
          editor.closeAudit()
          editor.setData({tab:'ai'})
        }else if(state==='palette'||state==='caption'){
          await editor.startAI(state,editor.path)
        }else if(state==='size'){
          editor.closeAI()
          editor.setData({tab:'size'})
        }else if (state==='editing') editor.editCopy()
        else if (state==='keyboard') editor.keyboardChange({detail:{height:innerHeight < 700 ? 250 : 315}})
        else if (state==='compare') {
          editor.closeCopy()
          await editor.compare()
        } else if (state==='export') {
          editor.closeCompare()
          await editor.exportImage()
        } else if (state==='fold') {
          editor.closeExport()
          await editor.commit(library.template('fold'),'reset')
          await editor.save()
        } else if (state==='shelf') {
          await editor.commit(poster.initial(),'reset')
          await editor.save()
          home.onShow()
          home.openShelf()
        } else editor.setData({tab:state})
        await window.view(['home','shelf'].includes(state)?'home':'editor')
        if(document.querySelector('.delivery') && canvas.getClientRects().length)throw Error(state+' covered by poster')
        if(state==='tools'||state==='style'){
          const bar=document.querySelector(state==='tools'?'.tools-nav':'.nav')
          const limit=wx.getMenuButtonBoundingClientRect().left
          for(const child of bar.children){
            const box=child.getBoundingClientRect()
            if(box.right>limit || box.width===0 || child.scrollWidth>child.clientWidth+1)
              throw Error(state+' clipped nav at '+innerWidth+': '+child.textContent)
          }
        }
        if(state==='palette'||state==='caption'){
          const proof=document.querySelector('#aiPoster')
          proof.width=1080
          proof.height=1440
          editor.aiCanvas=proof
          editor.showProposal()
          const last=[...document.querySelectorAll('.ai-option')].pop()
          const footer=document.querySelector('.ai-actions .primary')
          return [last.getBoundingClientRect().bottom+innerHeight-footer.getBoundingClientRect().top,footer.getBoundingClientRect().bottom,document.body.scrollWidth]
        }
        if(state==='compare'){
          editor.createSelectorQuery = () => ({
            selectAll(){return this},fields(){return this},
            exec(fn){fn([[...document.querySelectorAll('.proof')].map(node=>({node}))])}
          })
          editor.drawPicks()
        }
        if(state==='audit' && !document.querySelector('.audit-block'))throw Error('missing state table')
        if(state==='planning' && document.querySelector('.planning').scrollHeight>document.querySelector('.planning').clientHeight+1)throw Error('options clipped')
        if(state==='shelf')return [0,0,document.querySelector('.entry').clientWidth]
        if(state==='home')return [0,0,document.querySelector('.preview').clientWidth]
        const footer = document.querySelector(state==='export'?'.delivery .primary':['editing','keyboard'].includes(state)?'.feedback':'.footer .primary')
        return [canvas.getBoundingClientRect().bottom,footer.getBoundingClientRect().bottom + (editor.data.keyboard||0),document.body.scrollWidth]
      },state)
      assert(bounds[0]<=height && bounds[1]<=height && bounds[2]<=width && bounds[2]>0, [state,width,...bounds].join('/'))
      checked++
      if(output)await page.screenshot({path:path.join(output,state+width+'.png')})
    }
    await page.evaluate(()=>{
      for(const item of drafts.list())drafts.remove(item.id)
      home.closeShelf()
      home.onShow()
      editor.closeExport()
      editor.setData({saveState:''})
    })
  }
  console.log('WXML/WXSS compiled. Checked '+checked+' mobile layouts.')
}
