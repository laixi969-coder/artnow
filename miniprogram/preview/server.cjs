const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const {buildSync} = require('esbuild')
const app = path.join(__dirname,'../app')
const read = name => fs.readFileSync(path.join(__dirname,name),'utf8')
const files = new Map()
const add = (name, type, value) => files.set(name, [type, value])
add('/', 'text/html', read('index.html'))
add('/templates.js','text/javascript',read('templates.js'))
add('/client.js','text/javascript',buildSync({entryPoints:[path.join(__dirname,'client.js')],bundle:true,write:false}).outputFiles[0].text)
for (const page of ['app','home','editor']) {
  const file = page === 'app' ? 'app' : 'pages/'+page+'/index'
  add('/'+page+'.css','text/css',read('../app/'+file+'.wxss').replace(/^page /,'html ').replaceAll(' image',' img'))
}
for (const dir of ['assets','icons']) for(const f of fs.readdirSync(path.join(app,dir))){
  const mime = {jpg:'image/jpeg',png:'image/png',svg:'image/svg+xml'}[f.split('.').pop()]
  if(mime) add('/'+dir+'/'+f,mime,fs.readFileSync(path.join(app,dir,f)))
}
const port=Number(process.env.ARTNOW_MINI_PORT||8789)
http.createServer((req,res)=>{
  if (!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)) return res.writeHead(404).end()
  if(req.url.startsWith('/mini/')) return require('./ai.cjs')(req,res)
  const item = files.get(req.url.split('?')[0])
  if (!item) return res.writeHead(404).end()
  res.writeHead(200,{'Content-Type':item[0], 'Cache-Control':'no-cache','X-Frame-Options':'SAMEORIGIN',
    'Content-Security-Policy':"default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:"})
  res.end(item[1])
}).listen(port,'127.0.0.1',()=>console.log('ArtNow http://127.0.0.1:'+port+'/'))
