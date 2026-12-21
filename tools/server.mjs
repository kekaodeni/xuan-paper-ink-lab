import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve,sep,extname} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
export function serve(port=0){
 const server=createServer(async(req,res)=>{
  try{
   let name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)
   if(name==='/favicon.ico'){res.writeHead(204);return res.end()}
   if(name==='/'||name==='/index.html'){
    res.writeHead(302,{Location:'/studio/index.html'+new URL(req.url,'http://localhost').search})
    return res.end()
   }
   if(name==='/studio/')name='/studio/index.html'
   const file=resolve(root,'.'+name)
   if(!file.startsWith(resolve(root)+sep)||!/^\/(studio|engine|tests)\//.test(name))throw Error()
   const body=await readFile(file)
   res.setHeader('Content-Type',({'.html':'text/html','.mjs':'text/javascript','.css':'text/css'})[extname(file)]??'text/plain')
   res.end(body)
  }catch{res.writeHead(404);res.end()}
 })
 return new Promise(done=>server.listen(port,'127.0.0.1',()=>done(server)))
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const server=await serve(Number(process.argv[2]||4179))
 console.log('http://127.0.0.1:'+server.address().port)
}
