import {mkdir} from 'node:fs/promises'
import {createServer} from 'node:http'
import {cp,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'

await mkdir('test-results',{recursive:true})
// Only this directory is visible to the HTTP server. The harness never imports the studio.
const root=await mkdtemp(join(tmpdir(),'xuan-test-'))
const files=new Set(),errors=[]
let browser
const server=createServer(async(req,res)=>{
 try{
  if(req.url==='/'){
   res.setHeader('Content-Type','text/html')
   return res.end('<!doctype html><link rel="icon" href="data:,"><canvas width="1024" height="1024"></canvas>')
  }
  if(!/^\/ink\/(shaders\/)?[\w-]+\.(mjs|glsl)$/.test(req.url))throw Error('Unexpected dependency')
  const file=await readFile(join(root,req.url))
  files.add(req.url)
  res.setHeader('Content-Type',req.url.endsWith('mjs')?'text/javascript':'text/plain')
  res.end(file)
 }catch{errors.push(req.url);res.writeHead(404).end()}
})
try{
 await cp('engine',join(root,'ink'),{recursive:true})
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
 const origin='http://127.0.0.1:'+server.address().port
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',args:['--enable-gpu','--ignore-gpu-blocklist']})
 const page=await browser.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 await page.setRequestInterception(true)
 page.on('request',r=>{
  if(r.url().startsWith(origin+'/')||r.url().startsWith('data:'))return r.continue()
  errors.push(r.url());return r.abort()
 })
 await page.goto(origin)
 const results=await page.evaluate(async()=>{
  const {createInkEngine,papers,pigments}=await import('/ink/index.mjs')
  const canvas=document.querySelector('canvas')
  const rows=[],panorama=[]
  for(const precision of ['fp16','fp32']){
   const e=await createInkEngine(canvas,{precision,substeps:3})
   const gl=canvas.getContext('webgl2')
   function pixel(x,y){
    const a=new Uint8Array(4)
    gl.readPixels(x,y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,a)
    return a[1]
   }
   e.render()
   const dry=pixel(340,540)
   e.dropInk(340,540,32)
   e.dropWater(368,542,14)
   e.setPigment('oil-soot')
   e.beginStroke({x:480,y:350,time:0,pressure:.6})
   for(let i=1;i<=32;i++)e.moveStroke({x:480+i*8,y:350+i*2,time:i*9,pressure:.6})
   e.endStroke()
   const ticks=e.step(.2)
   e.render()
   const ink=pixel(340,540),stroke=pixel(608,382)
   const rho=e.read(2,'water',[340,540,1,1])[1]
   for(let view=1;view<=4;view++)e.render({view,split:.5,zoom:2})
   e.dry();e.clear();e.render()
   rows.push({precision,renderer:e.caps.renderer,dry,ink,stroke,rho,ticks,frames:e.frames,cleared:pixel(340,540),error:gl.getError()})
   if(e.gridWidth!==1024||e.gridHeight!==1024)throw Error('Default grid is no longer square')
   e.dispose()
   canvas.width=1792
   const wide=await createInkEngine(canvas,{precision,gridWidth:1792,paper:'sized-alum',pigment:'oil-soot'})
   wide.render()
   const sheet=pixel(1620,318)
   wide.dropInk(1620,318,33)
   wide.beginStroke({x:938,y:710,pressure:.35,time:0},{size:45})
   wide.moveStroke({x:1660,y:710,pressure:.67,time:500})
   wide.endStroke()
   const steps=wide.step(.2)
   wide.render()
   const wing=pixel(1620,318),cross=pixel(1024,710),tip=pixel(1610,710)
   const hydration=wide.read(2,'water',[1620,318,1,1])[1]
   for(let view=1;view<=4;view++)wide.render({view,split:.38,zoom:8,center:[1610,710]})
   wide.dry();wide.clear();wide.render()
   panorama.push({precision,steps,sheet,wing,cross,tip,hydration,width:wide.gridWidth,
    height:wide.gridHeight,blank:pixel(1620,318),error:gl.getError(),storage:wide.textureStorage})
   wide.dispose()
   canvas.width=1024
  }
  return {papers:Object.keys(papers),pigments:Object.keys(pigments),rows,panorama}
 })
 assert.deepEqual(errors,[])
 assert.equal(results.papers.length,5);assert.equal(results.pigments.length,5)
 for(const r of results.rows){
  assert(r.dry>180&&r.ink<r.dry-40&&r.stroke<r.dry-40&&r.rho>0,JSON.stringify(r))
  assert(r.error===0&&r.cleared===r.dry&&r.frames===7&&r.ticks===36)
 }
 for(const r of results.panorama){
  assert(r.width===1792&&r.height===1024&&r.steps===36)
  assert(r.sheet>180&&r.sheet===r.blank&&Math.max(r.wing,r.cross,r.tip)<r.sheet-40&&r.hydration>0&&!r.error,JSON.stringify(r))
 }
 const report={chrome:await browser.version(),...results,files:[...files].sort(),errors}
 await writeFile('test-results/standalone.json',JSON.stringify(report,null,2)+'\n')
 console.log('Standalone PASS',files.size,results.rows)
}finally{
 await browser?.close();server.close()
 await rm(root,{recursive:true,force:true})
}
