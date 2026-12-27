// Observe the same-click DOM, first refreshed paper and first manual stroke.
// The only added observer exposes public getters.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {browserTest} from '../tools/browser.mjs'
import {viewports} from './sheet-layout.mjs'
import {papers} from '../engine/presets.mjs'

const out='test-results/wide/'
await mkdir(out,{recursive:true})
const report={changes:[],bubbles:[],errors:[]}
function measure(){
 const rect=s=>document.querySelector(s).getBoundingClientRect()
 const hit=(a,b)=>Math.min(a.right,b.right)>Math.max(a.left,b.left)+.1&&Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top)+.1
 const b=rect('#toast'),bad=[]
 for(const k of ['.foot','#hint','#scale','#dock','#frame','#inks','aside:not([hidden])']){
  if(document.querySelector(k)&&hit(b,rect(k)))bad.push(k)
 }
 for(const k of ['#toast','.foot','#hint','#scale']){
  const a=rect(k)
  if(a.x<-.1||a.y<-.1||a.right>innerWidth+.1||a.bottom>innerHeight+.1)bad.push(k+' clipped')
 }
 if(!b.width||!b.height||hit(rect('.foot'),rect('#dock')))bad.push('status')
 if(document.documentElement.scrollWidth>innerWidth||document.documentElement.scrollHeight>innerHeight)bad.push('overflow')
 return {width:innerWidth,height:innerHeight,text:document.querySelector('#toast').textContent,
  box:[b.x,b.y,b.width,b.height],bad}
}
await browserTest(async page=>{
 const origin=new URL('/',page.url())
 const source=await readFile('studio/studio.mjs','utf8')
 await page.setRequestInterception(true)
 page.on('request',r=>r.url()===new URL('studio/studio.mjs',origin).href?
  r.respond({contentType:'text/javascript',body:source+'\nwindow.paperState=()=>({frames:e.frames,settled:e.settled})'}):r.continue())
 page.on('pageerror',e=>report.errors.push(e.message))
 page.on('response',r=>{if(r.status()>=400)report.errors.push(r.url())})
 await page.setViewport({width:1440,height:900})
 await page.goto(origin+'?demo=0&paper=raw-xuan')
 await page.waitForSelector('#frame[aria-busy=false] canvas')
 const meter=()=>page.$eval('#meter',el=>parseInt(el.textContent))
 await page.evaluate(()=>{
  const get=id=>document.getElementById(id)
  get('papers').addEventListener('click',()=>{
   const url=new URL(location.href).searchParams
   window.atSelection={
    paper:url.get('paper'),active:get('papers').querySelector('.active').dataset.paper,
    demo:url.get('demo'),highlights:get('demos').querySelectorAll('.active').length,
    playing:get('pause').dataset.state,button:get('pause').textContent.trim(),icon:get('pause').dataset.icon,
    ready:get('frame').getAttribute('aria-busy'),title:get('poem').textContent,
    steps:parseInt(get('meter').textContent),running:get('meter').textContent.includes('运行中'),
    closed:get('paperPanel').hidden,toast:get('toast').textContent,dry:paperState().settled
   }
  })
 })
 const inputs=[['dried','half-sized'],['paused','sized-alum'],['freehand','hemp-bark'],
  ['demo','gold-flecked'],['paused demo','raw-xuan']]
 for(const [from,paper] of inputs){
  if(from==='dried'){
   await page.click('#again')
   await page.click('#dry')
   assert.equal(await page.$eval('#toast',t=>t.textContent),'已吹干 · 墨色固着')
  }
  if(from.includes('demo')){
   await page.click('#demos button:nth-of-type('+(from==='demo'?4:3)+')')
   await page.waitForFunction(()=>document.querySelector('#demos .active')&&parseInt(document.getElementById('meter').textContent)>42)
  }
  if(from.startsWith('paused'))await page.click('#pause')
  assert.equal(await page.$eval('#pause',b=>b.dataset.state),from==='freehand'||from==='demo'?'running':'paused')
  await page.click('#paperButton')
  const before=await page.evaluate(()=>paperState().frames)
  await page.click('[data-paper="'+paper+'"]')
  const immediate=await page.evaluate(()=>window.atSelection)
  assert.deepEqual(immediate,{paper,active:paper,demo:'0',highlights:0,playing:'running',button:'暂停',icon:'pause',
   ready:'false',title:'墨理',steps:0,running:true,closed:true,toast:'',dry:true})
  assert((await page.$eval('#subtitle',s=>s.textContent)).startsWith(papers[paper].name))
  // Do not touch the canvas until the new clock is already running.
  await page.waitForFunction(n=>paperState().frames>n&&paperState().settled&&parseInt(document.getElementById('meter').textContent)>10,{},before)
  const idle=await meter()
  const r=await page.$eval('canvas',c=>c.getBoundingClientRect().toJSON())
  await page.mouse.move(r.x+.29*r.width,r.y+.48*r.height)
  await page.mouse.down()
  await page.mouse.move(r.x+.68*r.width,r.y+.5*r.height,{steps:10})
  await page.mouse.up()
  const start=await meter()
  await page.waitForFunction(t=>!paperState().settled&&parseInt(document.getElementById('meter').textContent)>t+10,{},start)
  report.changes.push({from,immediate,idle,wetSteps:(await meter())-start})
 }
 // Real blow-dry notifications, both with and without an inspector.
 // Also exercise the longest notice without changing the OS clipboard.
 for(const [width,height] of viewports){
  await page.setViewport({width,height})
  await page.keyboard.press('Escape')
  for(const pane of [false,true]){
   if(pane)await page.click('#labButton')
   await page.click('#dry')
   const toast=await page.evaluate(measure)
   assert.equal(toast.text,'已吹干 · 墨色固着')
   assert.deepEqual(toast.bad,[],JSON.stringify(toast))
   if(!pane&&[1440,430,568].includes(width))await page.screenshot({path:out+'dry-toast-'+width+'.png'})
   await page.$eval('#toast',t=>t.textContent='已复制实验设置 · 不含手绘笔迹')
   const long=await page.evaluate(measure)
   assert.deepEqual(long.bad,[],JSON.stringify(long))
   report.bubbles.push({pane,toast,long})
  }
 }
 assert.deepEqual(report.errors,[])
 report.complete=true
 await writeFile(out+'paper-ready.json',JSON.stringify(report,null,2)+'\n')
 console.log('Paper ready PASS',report.changes.length,'switches,',viewports.length,'viewports,',report.bubbles.length*2,'notifications')
})
