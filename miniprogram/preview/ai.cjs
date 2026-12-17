// Only accept requests from the local preview, never an arbitrary model URL.
const {spawn} = require('node:child_process')
const path = require('node:path')
const sharp = require('sharp')
const origin = 'http://127.0.0.1:8778'
const busy = new Set()

function run(action, bytes) {
  const caption = action === 'caption' || action === 'design'
  const cmd = caption ? ['/opt/homebrew/bin/python3','-B',path.join(__dirname,'caption.py'),action] :
    ['/usr/bin/swift',path.join(__dirname,'../../studio/ocr.swift')]
  return new Promise((resolve,reject)=>{
    const proc = spawn(cmd[0],cmd.slice(1),{timeout:95000,stdio:['pipe','pipe','ignore']})
    let output=''
    proc.on('error',reject)
    proc.stdin.on('error',reject)
    proc.stdout.on('data',chunk=>{ output+=chunk })
    proc.stdout.setEncoding('utf8')
    proc.on('close',code=>{
      if(code!==0) return reject(Error('local'))
      try { resolve(JSON.parse(output)) } catch(err) { reject(err) }
    })
    proc.stdin.end(bytes)
  })
}
async function workbench(req,action,data) {
  const cookie = (req.headers.cookie||'').split(/;\s*/).find(k=>k.startsWith('local_session='))
  const login = {enabled:false,error:'请在同一浏览器登录本机工作台，然后重新检查。'}
  if(!cookie) return login
  const send=action==='generate'
  if(send && data.confirmed!==true) return {error:'需要确认生成。'}
  const res=await fetch(origin+'/v1/images/style',{
    method:send?'POST':'GET',redirect:'error',signal:AbortSignal.timeout(send?215000:5000),
    headers:{Cookie:cookie,Origin:origin,'Content-Type':'application/json'},
    body:send?JSON.stringify({confirmed:true,prompt:data.prompt,revision:data.revision,image:data.image}):undefined
  })
  if([401,403].includes(res.status)) return login
  if(res.status===409) return {error:'工作台配置已变更或任务仍在进行，请重新检查。'}
  if(!res.ok) throw Error('gateway')
  const result=await res.json()
  if(!send) {
    const {enabled,host,model,fee,revision}=result
    return {enabled,host,model,fee,revision}
  }
  if(!/^data:image\/(jpeg|png|webp);base64,/.test(result.image)) throw Error('invalid image')
  const bytes=Buffer.from(result.image.split(',')[1],'base64')
  const jpeg=await sharp(bytes,{limitInputPixels:36000000}).rotate().resize(2160,2160,{fit:'inside',withoutEnlargement:true}).jpeg({quality:92}).toBuffer()
  return {image:'data:image/jpeg;base64,'+jpeg.toString('base64')}
}
module.exports=async (req,res)=>{
  const action=req.url.slice(6)
  if(req.method!=='POST'||req.headers.origin!=='http://'+req.headers.host||req.headers['x-artnow']!=='mini'||
    !['caption','design','ocr','policy','generate'].includes(action)) return res.writeHead(403).end()
  const reply=body=>res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'}).end(JSON.stringify(body))
  if(busy.has(action)) return reply({error:'上一个任务仍在进行，请稍后再试。'})
  busy.add(action)
  try {
    const chunks=[]
    let len=0
    for await (const chunk of req) {
      if((len+=chunk.length)>6*1024*1024) return reply({error:'图片过大，请缩小图片。'})
      chunks.push(chunk)
    }
    const data=JSON.parse(Buffer.concat(chunks))
    if(action==='design') {
      // Text-only, local models only. Never forward this to the generation gateway.
      const {id,brief,count,主方向,主行,对齐}=data
      if(typeof brief!=='string'||brief.length>1200||!/^custom_ojo_[a-z_]+$/.test(id))throw Error('brief')
      return reply(await run(action,Buffer.from(JSON.stringify({id,brief,count,主方向,主行,对齐}))))
    }
    if(action==='policy'||action==='generate')return reply(await workbench(req,action,data))
    if(!data.image?.startsWith('data:image/jpeg;base64,')) throw Error('image')
    const edge=action==='caption'?832:1440
    const bytes=await sharp(Buffer.from(data.image.split(',')[1],'base64'),{limitInputPixels:4000000})
      .rotate().resize(edge,edge,{fit:'inside',withoutEnlargement:true}).jpeg({quality:90}).toBuffer()
    reply(await run(action,bytes))
  } catch {
    const error={design:'本机模型未返回建议，仍可用本地排版。',ocr:'本机文字识别不可用，请检查 macOS Vision。',caption:'本机文案服务暂不可用。',policy:'无法连接本机工作台。',generate:'未收到生图结果，请先在工作台核对状态和费用。'}
    reply({error:error[action]})
  } finally { busy.delete(action) }
}
