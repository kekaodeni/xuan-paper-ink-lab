import {createServer} from 'node:http'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {extname} from 'node:path'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'
import {score,sheets,labels} from '../studio/repertoire.mjs'

// Serve only the files that a visitor can load under the Pages subpath.
// For a real deployment set PAGES_URL to its canonical, trailing-slash URL.
const prefix='/xuan-paper-ink-lab/'
const allowed=/^(index\.html|(studio|engine)\/[a-z0-9/-]+\.(html|css|mjs|glsl))$/
const local=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname
  if(!path.startsWith(prefix))throw Error()
  const file=path.slice(prefix.length)||'index.html'
  if(!allowed.test(file))throw Error()
  const type={'.html':'text/html','.css':'text/css','.mjs':'text/javascript'}
  res.setHeader('Content-Type',(type[extname(file)]||'text/plain')+'; charset=utf-8')
  res.end(await readFile(file))
 }catch{res.writeHead(404).end()}
})
const remote=process.env.PAGES_URL
if(!remote)await new Promise(done=>local.listen(0,'127.0.0.1',done))
const base=new URL(remote||'http://127.0.0.1:'+local.address().port+prefix)
assert(base.pathname.endsWith('/')&&!base.search&&!base.hash&&!base.username&&!base.password)
if(remote)assert(base.protocol==='https:'||['localhost','127.0.0.1'].includes(base.hostname))
const dir='test-results/'+(remote?'public':'subpath')
await mkdir(dir,{recursive:true})
const report={base:base.href,requests:0,shaders:[],demos:[],errors:[],complete:false}
const runtime=new Set(),seals=[[[1663,132]],[[174,833]],[[1654,871]],[[149,805],[1694,265]]]
const hash=text=>createHash('sha256').update(text.replaceAll('\r\n','\n')).digest('hex')
const save=()=>writeFile(dir+'/report.json',JSON.stringify(report,null,2)+'\n')
let browser
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling'],protocolTimeout:240000})
 const page=await browser.newPage()
 await page.setViewport({width:1440,height:900})
 page.setDefaultTimeout(60000)
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
 page.on('requestfailed',r=>report.errors.push([r.url(),r.failure()?.errorText]))
 page.on('response',r=>{
  if(!r.url().startsWith('http'))return
  report.requests++
  const path=new URL(r.url()).pathname
  const file=path.slice(base.pathname.length)||'index.html'
  if(r.status()>=400||!r.url().startsWith(base.href)||!allowed.test(file)){
   report.errors.push([path,r.status()]);return
  }
  runtime.add(file)
  if(file.endsWith('.glsl')&&!report.shaders.includes(file))report.shaders.push(file)
 })
 await page.evaluateOnNewDocument(()=>{
  // Observe the signals reaching the actual output. No playback fixture or
  // substitute audio source is injected. WebGL errors remain visible below.
  const connect=AudioNode.prototype.connect
  window.meters=[]
  AudioNode.prototype.connect=function(node,...args){
   if(node instanceof AudioDestinationNode){
    const meter=this.context.createAnalyser()
    connect.call(this,meter)
    const id=meters.push(0)-1
    const a=new Float32Array(meter.fftSize)
    setInterval(()=>{meter.getFloatTimeDomainData(a);for(const x of a)meters[id]=Math.max(meters[id],Math.abs(x))},30)
   }
   return connect.call(this,node,...args)
  }
 })
 async function open(url){
  await page.goto(url,{waitUntil:'domcontentloaded',timeout:90000})
  await page.waitForSelector('#frame[aria-busy=false] canvas',{visible:true})
  assert.equal(new URL(page.url()).pathname,base.pathname+'studio/index.html')
  assert.equal(await page.$$eval('#music,#sound',els=>els.filter(el=>el.getAttribute('aria-pressed')==='false').length),2)
 }
 async function toggle(id,on){
  await page.click('#'+id)
  await page.waitForSelector('#'+id+'[aria-pressed='+on+']')
 }
 async function health(){
  const data=await page.evaluate(()=>{
   const canvas=document.querySelector('canvas'),gl=canvas.getContext('webgl2')
   return [gl.getParameter(gl.VERSION),gl.getError(),!!gl.getExtension('EXT_color_buffer_float'),
    document.styleSheets.length,gl.isContextLost(),canvas.width,canvas.height]
  })
  assert(!data[1]&&data[2]&&data[3]&&!data[4]&&data[5]>700&&data[5]*4===data[6]*7)
  return data
 }
 async function screenshot(name){await page.screenshot({path:dir+'/'+name+'.png'})}
 async function exportCheck(stamps=[]){
  // Decode the real Save button's Blob. Suppress only the final download
  // click so that neither the user's profile nor Downloads is touched.
  const result=await page.evaluate(stamps=>new Promise((resolve,reject)=>{
   const click=HTMLAnchorElement.prototype.click
   const restore=()=>{HTMLAnchorElement.prototype.click=click;clearTimeout(timer)}
   const timer=setTimeout(()=>{restore();reject(Error('No PNG download'))},30000)
   HTMLAnchorElement.prototype.click=async function(...args){
    if(!this.download||!this.href.startsWith('blob:'))return click.apply(this,args)
    restore()
    try{
     const blob=await (await fetch(this.href)).blob(),bm=await createImageBitmap(blob)
     const {width,height}=bm
     const ctx=new OffscreenCanvas(width,height).getContext('2d',{willReadFrequently:true})
     ctx.drawImage(bm,0,0);bm.close()
     const data=ctx.getImageData(0,0,width,height).data
     let dark=0
     for(let k=0;k<data.length;k+=4)if(data[k+1]<135)dark++
     const red=stamps.map(([x,y])=>{
      let n=0
      for(let j=y*2-96;j<y*2+96;j++)for(let i=x*2-96;i<x*2+96;i++){
       const k=4*(j*width+i)
       if(data[k]-data[k+1]>62)n++
      }
      return n
     })
     resolve({mime:blob.type,width,height,bytes:blob.size,dark,red})
    }catch(e){reject(e)}
   }
   document.getElementById('save').click()
  }),stamps)
  assert(result.mime==='image/png'&&result.width===3584&&result.height===2048)
  assert(result.red.every(n=>n>800),JSON.stringify(result))
  return result
 }
 await open(base.href)
 report.gl=await health()
 await page.waitForSelector('#demos button.active:nth-of-type(1)')
 await screenshot('first')
 for(let i=0;i<4;i++){
  const id=i+1,selector='#demos button:nth-of-type('+id+')'
  const ref=score(i),brush=Object.fromEntries(['beginStroke','moveStroke','endStroke','dropWater','dip'].map(k=>[k,()=>{}]))
  let finalTick=0
  while(!ref.play(brush,finalTick/60))assert(++finalTick<60*(ref.duration+1))
  await open(base.href+'?demo='+id)
  await page.waitForSelector(selector+'.active')
  assert.equal(await page.$eval(selector,b=>b.textContent),labels[i])
  assert.equal(await page.$eval('[data-paper].active',b=>b.dataset.paper),sheets[i])
  // Verify URL selection, then restart with both audio paths already on.
  await toggle('sound',true)
  await toggle('music',true)
  const data=await page.evaluate(async selector=>{
   const button=document.querySelector(selector),zoom=document.querySelector('#zoom')
   const step=()=>parseInt(document.querySelector('#meter').textContent)
   const start=performance.now()
   window.meters.fill(0)
   button.click()
   if(!button.classList.contains('active'))throw Error('Replay did not start')
   let last=0,maximum=1
   while(button.classList.contains('active')){
    await new Promise(requestAnimationFrame)
    if(performance.now()-start>180000)throw Error('Replay timed out')
    maximum=Math.max(maximum,+zoom.value)
    if(step()<last)throw Error('Clock went backwards')
    last=step()
   }
   return {title:document.querySelector('#poem').textContent,steps:last,maxZoom:maximum,zoom:+zoom.value,
    seconds:+((performance.now()-start)/1000).toFixed(3),peaks:meters.map(v=>+v.toFixed(7))}
  },selector)
  assert(data.steps>=3*(finalTick+1)&&data.steps>850)
  assert.equal(data.maxZoom,i===2?8:1)
  assert.equal(data.zoom,1)
  assert.equal(data.peaks.length,3)
  assert(data.peaks.every(v=>v>0&&v<1))
  await toggle('music',false)
  await toggle('sound',false)
  await screenshot('demo-'+id)
  const png=await exportCheck(seals[i])
  assert(png.dark>10000)
  const error=(await health())[1]
  report.demos.push({id,paper:sheets[i],...data,png,error})
  console.log('Demo',id,data.title,data.seconds,'s',data.steps,'steps',png.red)
  await save()
 }

 // Real mouse input followed by dry, change of paper, clear and resume.
 await open(base.href+'?demo=0')
 assert.equal(await page.$eval('#water',e=>+e.value),.46)
 await toggle('sound',true)
 async function write(){
  const b=await (await page.$('canvas')).boundingBox()
  await page.mouse.move(b.x+.23*b.width,b.y+.61*b.height)
  await page.mouse.down()
  await page.mouse.move(b.x+.77*b.width,b.y+.4*b.height,{steps:32})
  await page.mouse.up()
  await page.waitForSelector('#pause[data-state=running]')
 }
 async function fresh(){
  await page.waitForFunction(()=>document.querySelector('#pause').dataset.state==='running'&&
   !document.querySelector('#demos .active')&&parseInt(document.querySelector('#meter').textContent)>12)
  const paper=await page.$eval('[data-paper].active',e=>e.dataset.paper)
  assert.equal(paper,'hemp-bark')
  return (await exportCheck()).dark
 }
 await write()
 await page.waitForFunction(()=>meters.some(v=>v>0))
 await page.click('#dry')
 await page.waitForSelector('#pause[data-state=paused]')
 const a=await exportCheck()
 assert(a.dark>1000)
 await screenshot('dry')
 await page.click('#paperButton')
 await page.click('[data-paper="hemp-bark"]')
 const blank=await fresh()
 assert(blank<a.dark/10)
 await write()
 const b=await exportCheck()
 assert(b.dark>blank+1000)
 await page.click('#clear')
 const cleared=await fresh()
 assert.equal(cleared,blank)
 await toggle('sound',false)
 report.freehand={png:a,afterPaper:blank,secondStroke:b.dark,afterClear:cleared,peaks:await page.evaluate(()=>meters)}
 await health()

 // Use the studio's actual 8x control, then follow the generated link.
 await open(base.href+'?demo=0&view=2&split=.55&paper=gold-flecked&pigment=cinnabar')
 await page.click('#micro')
 await page.waitForFunction(()=>document.querySelector('#zoom').value==='8')
 await page.click('#again')
 await page.waitForSelector('#rule',{visible:true})
 await page.focus('#split')
 await page.keyboard.press('ArrowLeft')
 await screenshot('lab')
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText(text){window.copied=text}}}))
 await page.click('#share')
 const shared=await page.evaluate(()=>window.copied)
 report.share=shared
 assert(shared.startsWith(base.href))
 await health()
 await open(shared)
 assert.equal(await page.$eval('#split',el=>el.value),'54')
 assert.equal(await page.$eval('#zoom',el=>el.value),'8')
 for(const sel of ['[data-view="2"]','[data-paper="gold-flecked"]','[data-ink="cinnabar"]'])assert(await page.$(sel+'.active'))
 await health()
 assert.equal(report.shaders.length,16)

 // Detect stale Pages content, including partial CDN refreshes. Restrict
 // reads to the already requested HTML, CSS, modules and shader files.
 const files=[...runtime].sort()
 assert(['index.html','studio/index.html','studio/style.css','studio/studio.mjs','engine/index.mjs'].every(f=>runtime.has(f)))
 const mapped=await page.evaluate(async ({base,files})=>{
  const hashes=[]
  for(let i=0;i<files.length;i+=6){
   const chunk=await Promise.all(files.slice(i,i+6).map(async file=>{
    const response=await fetch(new URL(file,base),{cache:'no-store'})
    if(!response.ok)throw Error(file+' HTTP '+response.status)
    const text=(await response.text()).replaceAll('\r\n','\n')
    const data=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))
    return Array.from(new Uint8Array(data),v=>v.toString(16).padStart(2,'0')).join('')
   }))
   hashes.push(...chunk)
  }
  return hashes
 },{base:base.href,files})
 for(const [i,file] of files.entries())assert.equal(mapped[i],hash(await readFile(file,'utf8')),'Hosted file differs: '+file)
 report.runtimeFiles=files.length
 report.runtimeSHA256=hash(JSON.stringify(files.map((k,i)=>[k,mapped[i]])))
 assert.deepEqual(report.errors,[])
 report.complete=true
 console.log('Pages PASS',report.requests,'responses,',report.shaders.length,'shaders,',files.length,'matching files')
}finally{
 await browser?.close()
 if(!remote)local.close()
 await save()
 if(report.errors.length)console.error(report.errors)
}
