import {createServer} from 'node:http'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {extname} from 'node:path'
import assert from 'node:assert/strict'
import puppeteer from 'puppeteer-core'

// Exercise the published tree without the studio development server's routing.
const prefix='/xuan-paper-ink-lab/'
const local=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname
  if(!path.startsWith(prefix))throw Error()
  const file=path.slice(prefix.length)||'index.html'
  if(!/^(index\.html|(studio|engine)\/[a-z0-9/-]+\.(html|css|mjs|glsl))$/.test(file))throw Error()
  const type={'.html':'text/html','.css':'text/css','.mjs':'text/javascript'}
  res.setHeader('Content-Type',type[extname(file)]||'text/plain')
  res.end(await readFile(file))
 }catch{res.writeHead(404).end()}
})
const remote=process.env.PAGES_URL
if(!remote)await new Promise(done=>local.listen(0,'127.0.0.1',done))
const base=new URL(remote||'http://127.0.0.1:'+local.address().port+prefix)
assert(base.pathname.endsWith('/'))
const dir='test-results/'+(remote?'public':'subpath')
await mkdir(dir,{recursive:true})
const report={base:base.href,requests:0,shaders:[],demos:[],errors:[]}
let browser
try{
 browser=await puppeteer.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',
  args:['--enable-gpu','--ignore-gpu-blocklist','--disable-background-timer-throttling']})
 const page=await browser.newPage()
 await page.setViewport({width:1440,height:900})
 page.setDefaultTimeout(60000)
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text())})
 page.on('requestfailed',r=>report.errors.push([r.url(),r.failure()?.errorText]))
 page.on('response',r=>{
  if(!r.url().startsWith('http'))return
  report.requests++
  if(r.status()>=400||!r.url().startsWith(base.href))report.errors.push([r.url(),r.status()])
  if(r.url().endsWith('.glsl')&&!report.shaders.includes(r.url()))report.shaders.push(r.url())
 })
 await page.evaluateOnNewDocument(()=>{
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
 await open(base.href)
 report.gl=await page.evaluate(()=>{
  const gl=document.querySelector('canvas').getContext('webgl2')
  return [gl.getParameter(gl.VERSION),gl.getError(),!!gl.getExtension('EXT_color_buffer_float'),document.styleSheets.length]
 })
 assert(report.gl[1]===0&&report.gl[2]&&report.gl[3])
 await page.screenshot({path:dir+'/first.png'})
 for(let i=1;i<=4;i++){
  await open(base.href+'?demo='+i)
  await page.waitForSelector('#demos button.active:nth-of-type('+i+')')
  await toggle('sound',true)
  if(i===1)await toggle('music',true)
  await page.waitForFunction(()=>parseInt(document.querySelector('#meter').textContent)>350)
  await page.waitForFunction(()=>!document.querySelector('#demos .active'))
  await page.screenshot({path:dir+'/demo-'+i+'.png'})
  const data=await page.evaluate(()=>({steps:parseInt(document.querySelector('#meter').textContent),peaks:meters,
   error:document.querySelector('canvas').getContext('webgl2').getError()}))
  report.demos.push(data)
  assert(data.steps>850&&data.error===0&&Math.max(...data.peaks.slice(0,2))>0)
  if(i===1){assert(data.peaks[2]>0);await toggle('music',false)}
  await toggle('sound',false)
  console.log('demo',i,data)
 }
 await open(base.href+'?demo=0&view=2&split=.55&zoom=8&paper=gold-flecked&pigment=cinnabar')
 await page.click('#again')
 await page.waitForSelector('#rule',{visible:true})
 await page.focus('#split')
 await page.keyboard.press('ArrowLeft')
 await page.screenshot({path:dir+'/lab.png'})
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText(text){window.copied=text}}}))
 await page.click('#share')
 const shared=await page.evaluate(()=>window.copied)
 report.share=shared
 assert(shared.startsWith(base.href))
 await open(shared)
 assert.equal(await page.$eval('#split',el=>el.value),'54')
 assert.equal(await page.$eval('#zoom',el=>el.value),'8')
 assert(await page.$('[data-view="2"].active'))
 assert.equal(report.shaders.length,16)
 assert.deepEqual(report.errors,[])
 console.log('Pages PASS',report.requests,report.shaders.length)
}finally{
 await browser?.close()
 if(!remote)local.close()
 await writeFile(dir+'/report.json',JSON.stringify(report,null,2))
 console.log(report.errors)
}
