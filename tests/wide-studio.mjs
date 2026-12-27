import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {browserTest} from '../tools/browser.mjs'
import {viewport} from '../studio/viewport.mjs'
import {layout,viewports} from './sheet-layout.mjs'
import {sheets,labels} from '../studio/repertoire.mjs'

const folder='test-results/wide/'
await mkdir(folder,{recursive:true})
const log={layouts:[],errors:[],gestures:[],takeovers:[],switches:[],exports:[]}
const save=()=>writeFile(folder+'studio.json',JSON.stringify(log,null,2)+'\n')
const wait=t=>new Promise(resolve=>setTimeout(resolve,t))
const near=(x,y,eps=.0001)=>assert(Math.abs(x-y)<=eps,[x,y,eps].join(' '))
for(const square of [false,true]){
 const s=viewport(square)
 for(const z of [1,1.75,4,8])for(const u of [[0,0],[-.3,.2],[.48,-.464]]){
  const pt=s.at(s.middle,u,z)
  const back=s.pan(pt,[0,0],u,z)
  back.forEach((n,i)=>near(n,s.middle[i]))
 }
}
await browserTest(async page=>{
 const root=new URL('/',page.url()).href
 const engine=(await readFile('engine/index.mjs','utf8')).replace(/return api\s*\}/,'return window.instrument=api}')
 await page.setRequestInterception(true)
 page.on('request',r=>r.url().endsWith('/engine/index.mjs')?
  r.respond({contentType:'application/javascript',body:engine}):r.continue())
 page.on('pageerror',err=>log.errors.push(err.message))
 page.on('response',r=>{if(r.status()>=400)log.errors.push([r.status(),r.url()])})
 const ready=()=>page.waitForSelector('#frame[aria-busy=false] canvas',{visible:true})
 const go=async query=>{await page.goto(root+query);await ready()}
 const port=async(width,height,deviceScaleFactor=1,hasTouch=false)=>{
  await page.setViewport({width,height,deviceScaleFactor,hasTouch})
  await ready()
  await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())))))
 }
 const capture=async name=>page.screenshot({path:folder+name+'.png'})
 const watch=async()=>page.evaluate(()=>{
  window.traces=[]
  for(const k of ['beginStroke','moveStroke','endStroke']){
   const fn=instrument[k]
   instrument[k]=(...args)=>{traces.push({kind:k,p:args[0],settings:args[1]});return fn(...args)}
  }
 })
 const reset=()=>page.evaluate(()=>{traces.length=0})
 const traces=()=>page.evaluate(()=>traces)
 const sheet=()=>page.$eval('canvas',c=>c.getBoundingClientRect().toJSON())
 const nudge=async(id,num)=>page.$eval('#'+id,(el,v)=>{el.value=v;el.dispatchEvent(new Event('input'))},num)
 await page.setViewport({width:1440,height:900})
 await go('?demo=0&paper=sized-alum&pigment=oil-soot')
 await watch()

 const details=async()=>page.evaluate(()=>({
  dimensions:[instrument.gridWidth,instrument.gridHeight],
  gl:document.querySelector('canvas').getContext('webgl2').getError(),
  renderer:instrument.caps.renderer,storage:instrument.textureStorage
 }))
 log.details=await details()
 assert.deepEqual(log.details.dimensions,[1792,1024])
 log.chrome=await page.browser().version()
 for(const [width,height] of viewports){
  await port(width,height)
  await page.keyboard.press('Escape')
  await page.keyboard.press('1')
  const proof=async mode=>{
   await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
   const row={mode,...await page.evaluate(layout)}
   log.layouts.push(row)
   if(row.warnings.length)await save()
   assert.deepEqual(row.warnings,[],JSON.stringify(row))
   assert.equal(row.pixels[0]*4,row.pixels[1]*7)
   assert.equal(row.scroll[1],0,JSON.stringify(row))
  }
  await proof('open')
  await page.keyboard.press('3')
  await nudge('split',42)
  const tabbed=await page.$eval('#labTabs',el=>!!el.offsetWidth)
  if(tabbed)await page.click('#labTabs button:first-child')
  await proof('lab')
  if(tabbed)await page.click('#labTabs button:last-child')
  assert(await page.$eval('#parameters',el=>!!el.offsetWidth))
  await proof('physics')
  await page.click('#paperButton')
  await proof('paper')
  await page.click('#brushButton')
  await proof('brush')
  await page.keyboard.press('Escape')
 }
 await port(1440,900,1.25)
 await page.keyboard.press('1')
 for(const [i,name] of labels.entries()){
  await page.click('#demos button:nth-of-type('+(i+1)+')')
  await page.waitForFunction(()=>document.querySelector('#demos .active')&&parseInt(document.querySelector('#meter').textContent)>41)
  const b=await sheet()
  const paper=await page.$eval('#papers .active',button=>button.dataset.paper)
  assert.equal(paper,sheets[i])
  await reset()
  await page.mouse.move(b.x+b.width*.024,b.y+b.height*.93);await page.mouse.down()
  await page.mouse.move(b.x+b.width*.973,b.y+b.height*.938,{steps:24})
  await page.mouse.up()
  const track=await traces()
  const line=track.slice(track.findLastIndex(row=>row.kind==='beginStroke'))
  assert(line.length>=19&&line.at(-1).kind==='endStroke'&&line[0].p.pressure===undefined)
  const span=[line[0].p.x,line.at(-2).p.x]
  near(span[0],.024*1792,2);near(span[1],.973*1792,2)
  assert(!await page.$('#demos .active'))
  const n=track.length
  await wait(155)
  assert.equal((await traces()).length,n)
  log.takeovers.push({name,paper,span,moves:line.length-2})
  await page.click('#clear')
 }
 for(const paper of ['raw-xuan','half-sized','sized-alum','hemp-bark','gold-flecked']){
  await page.click('#paperButton')
  await page.click('[data-paper="'+paper+'"]')
  const state=await page.evaluate(()=>[document.querySelector('#papers .active')?.dataset.paper,
   document.querySelector('#pause').dataset.state,document.querySelector('#frame').getAttribute('aria-busy')])
  assert.deepEqual(state,[paper,'running','false'])
  log.switches.push(state)
 }
 await page.click('[data-ink="oil-soot"]')
 await reset()
 const b=await sheet()
 const cdp=await page.createCDPSession()
 for(let i=0;i<=30;i++){
  const t=i/30
  await cdp.send('Input.dispatchMouseEvent',{type:!i?'mousePressed':i===30?'mouseReleased':'mouseMoved',
   x:b.x+b.width*(.97-.965*t),y:b.y+b.height*(.2+.63*t*t),button:'left',buttons:i===30?0:1,
   pointerType:'pen',tiltX:Math.round(54-106*t),tiltY:Math.round(7+21*t),force:.12+.81*Math.sin(t*Math.PI)})
 }
 const pen=(await traces()).map(t=>t.p).filter(Boolean)
 assert(pen[0].x>1700&&pen.at(-1).x<90&&pen[0].tiltX>45&&pen.at(-1).tiltX<-36)
 assert(pen.some(pt=>pt.pressure>.85))
 log.pen=[pen[0],pen[Math.floor(pen.length/2)],pen.at(-1)]
 await page.click('#dry')
 for(let i=0;i<5;i++){
  await page.keyboard.press(String(i+1))
  if(i)await nudge('split',54)
  await wait(75)
  assert.equal(await page.$eval('#views .active',el=>Number(el.dataset.view)),i)
  assert.equal((await details()).gl,0)
 }

 await page.click('#micro')
 const rule=await (await page.$('#rule')).boundingBox()
 const box=await sheet()
 await page.mouse.move(rule.x+rule.width/2,rule.y+rule.height/2)
 await page.mouse.down()
 await page.mouse.move(box.x+box.width*.662,box.y+box.height*.41,{steps:14})
 await page.mouse.up()
 log.split=await page.$eval('#rule',el=>+el.getAttribute('aria-valuenow'))
 near(log.split,66,1)
 await capture('microscope')
 await page.evaluate(()=>{
  HTMLAnchorElement.prototype.click=async function(){
   if(!this.download)return
   const blob=await (await fetch(this.href)).blob()
   const bm=await createImageBitmap(blob),c=document.createElement('canvas')
   c.width=bm.width;c.height=bm.height
   const ctx=c.getContext('2d',{willReadFrequently:true})
   ctx.drawImage(bm,0,0)
   const ink=[]
   for(const u of [.04,.96]){
    const a=ctx.getImageData(Math.floor(u*c.width)-80,0,160,c.height).data
    let n=0
    for(let i=0;i<a.length;i+=4)if(a[i]<115&&a[i+1]<115&&a[i+2]<115)n++
    ink.push(n)
   }
   window.exported={width:bm.width,height:bm.height,ink,mime:blob.type}
   bm.close()
  }
 })
 await page.click('#save')
 await page.waitForFunction(()=>window.exported)
 const png=await page.evaluate(()=>exported)
 log.exports.push(png)
 assert.deepEqual([png.width,png.height,png.mime],[3584,2048,'image/png'])
 assert(png.ink.every(n=>n>20),JSON.stringify(png))
 assert.equal(await page.$eval('#zoom',el=>+el.value),8)
 await page.keyboard.press('Escape')
 await port(430,844,2,true)
 await go('?demo=0&paper=half-sized')
 await watch()
 const screen=await sheet()
 const raw=(type,coords)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:coords.map(([u,v],i)=>({
  id:i+1,x:screen.x+u*screen.width,y:screen.y+v*screen.height,force:.55
 }))})
 await raw('touchStart',[[.41,.52]])
 await raw('touchStart',[[.41,.52],[.59,.52]])
 for(let j=0;j<=6;j++)await raw('touchMove',[[.41-.031*j,.52-.01*j],[.59+.032*j,.52-.01*j]])
 await raw('touchEnd',[])
 await wait(125)
 assert.equal((await traces()).length,0,'pinch must not paint a dot')
 const zoom=await page.$eval('#zoom',el=>+el.value)
 assert(zoom>2.95&&zoom<3.2,zoom)
 log.gestures.push({zoom,penEvents:0})
 await page.click('#scale')
 await raw('touchStart',[[.86,.34]])
 await raw('touchEnd',[])
 await wait(110)
 const tap=await traces()
 assert.deepEqual(tap.map(o=>o.kind),['beginStroke','endStroke'])
 near(tap[0].p.x,1792*.86,2)
 near(tap[0].p.y,1024*.66,2)
 log.gestures.push({tap:tap[0].p})
 await reset()
 await raw('touchStart',[[.044,.72]])
 for(let i=0;i<=14;i++)await raw('touchMove',[[.05+.064*i,.72-.26*Math.sin(Math.PI*i/14)]])
 await raw('touchEnd',[])
 await wait(115)
 const swipe=await traces()
 assert(swipe.length>10&&swipe[0].kind==='beginStroke'&&swipe.at(-1).kind==='endStroke')
 assert(swipe[0].p.x<90&&swipe.at(-2).p.x>1660)
 log.gestures.push({swipe:swipe.length})
 await capture('touch')
 await go('?demo=0&format=square')
 assert.deepEqual((await details()).dimensions,[1024,1024])
 const frame=await sheet()
 near(frame.width,frame.height,.025)
 assert.deepEqual(await page.$$eval('#demos button',nodes=>nodes.map(n=>n.textContent)),['破墨','劲竹','落印','永字'])
 log.legacy=[frame.width,frame.height]
 await save()
 assert.deepEqual(log.errors,[])
 console.log('Wide studio',log.layouts.length,'geometries',log.switches.length,'papers',log.takeovers.length,'interrupted',log.gestures,log.exports)
})
