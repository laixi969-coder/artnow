// Optional first-party HTTPS gateway, configured by the mini program operator.
// Obtain a short-lived user token at login. Never store a model provider key here.
const gateway = ''
const available = () => !!wx.artnow || /^https:\/\//.test(gateway)
const recipient = () => gateway.split('/')[2]
function request(action, data={}) {
  if(wx.artnow) return wx.artnow(action,data)
  if(!available()) throw Error('小程序尚未配置识图服务。')
  const token=getApp().miniToken
  if(!token) throw Error('请先登录创作服务。')
  return new Promise((resolve,reject)=>wx.request({
    url:gateway+'/'+action, method:'POST', data, timeout:action==='generate'?215000:100000,
    header:{Authorization:'Bearer '+token},
    success:res=>res.statusCode===200 && res.data ? resolve(res.data) : reject(Error('服务暂不可用。')),
    fail:()=>reject(Error('未收到结果，请检查网络与任务状态。'))
  }))
}
function jpeg(page,image,edge) {
  return new Promise((resolve,reject)=>{
    page.createSelectorQuery().select('#analysis').fields({node:true}).exec(([res])=>{
      try {
        const canvas=res.node
        const k=Math.min(1,edge/Math.max(image.width,image.height))
        const width=canvas.width=Math.max(1,Math.round(image.width*k))
        const height=canvas.height=Math.max(1,Math.round(image.height*k))
        const ctx=canvas.getContext('2d')
        ctx.fillStyle='#fff'
        ctx.fillRect(0,0,width,height)
        ctx.drawImage(image,0,0,width,height)
        wx.canvasToTempFilePath({canvas,width,height,destWidth:width,destHeight:height,fileType:'jpg',quality:.9,
          success:({tempFilePath})=>{
            try {
              resolve(wx.artnow?tempFilePath:'data:image/jpeg;base64,'+wx.getFileSystemManager().readFileSync(tempFilePath,'base64'))
            } catch(err) { reject(err) }
          },fail:reject},page)
      } catch(err) { reject(err) }
    })
  })
}
function generated(page,data) {
  if(typeof data!=='string'||!/^data:image\/jpeg;base64,/.test(data)) throw Error('未收到可用图片，请先核对生成记录。')
  if(wx.artnow)return data
  const path=wx.env.USER_DATA_PATH+'/generated-'+Date.now()+'.jpg'
  wx.getFileSystemManager().writeFileSync(path,data.split(',')[1],'base64')
  if(!page.tempImages)page.tempImages=[]
  page.tempImages.push(path)
  return path
}
module.exports={request,available,recipient,jpeg,generated}
