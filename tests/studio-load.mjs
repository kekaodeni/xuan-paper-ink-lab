import {browserTest} from '../tools/browser.mjs'
import {readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 await page.setViewport({width:1600,height:1000})
 const engine=(await readFile('engine/index.mjs','utf8')).replace(/return api\s*\}/,'return window.measuredEngine=api}')
 await page.setRequestInterception(true)
 page.on('request',r=>r.url().endsWith('/engine/index.mjs')?
  r.respond({contentType:'application/javascript',body:engine}):r.continue())
 await page.goto(new URL('/?demo=0&view=1&split=.47',page.url()).href)
 await page.waitForSelector('#frame[aria-busy=false]')
 await page.click('#sound')
 const result=await page.evaluate(async()=>{
  const e=window.measuredEngine,canvas=document.querySelector('canvas')
  const {measure}=await import('/tests/ink-metrics.mjs')
  const frame=()=>new Promise(done=>requestAnimationFrame(done))
  const box=canvas.getBoundingClientRect()
  function input(type,t){
   const u=t/1000
   canvas.dispatchEvent(new PointerEvent(type,{isPrimary:true,pointerId:1,pointerType:'mouse',
    clientX:box.x+box.width*(.5+.44*Math.sin(u*5)),
    clientY:box.y+box.height*(.5+.44*Math.sin(u*7)),
    button:0,buttons:type==='pointerup'?0:1}))
  }
  // Synthetic DOM pointers lack native capture. No other handler is replaced.
  canvas.setPointerCapture=()=>{}
  function wet(){
   const {wetRadius,water,total,errors}=measure(e,1024)
   return {fraction:Math.PI*wetRadius**2/1024**2,water,total,errors}
  }
  input('pointerdown',0)
  for(let i=0;i<40;i++){input('pointermove',i*10);await frame()}
  e.dropWater(512,512,505)
  const before=wet()
  for(let i=0;i<12;i++)await frame()
  const samples=[]
  const steps=()=>parseInt(document.querySelector('#meter').textContent)
  let t0=await frame(),last=t0
  const start=steps(),frames=e.frames
  while(last-t0<6000){
   input('pointermove',last-t0+400)
   const t=await frame()
   samples.push(t-last);last=t
  }
  const draws=e.frames-frames,ticks=steps()-start
  input('pointerup',last-t0+400)
  document.querySelector('#pause').click()
  const after=wet()
  document.querySelector('#dry').click()
  const dried=wet()
  const ordered=samples.slice().sort((a,b)=>a-b)
  return {gpu:e.caps.renderer,width:canvas.width,elapsed:last-t0,callbacks:samples.length,
   fps:samples.length*1000/(last-t0),draws,drawFPS:draws*1000/(last-t0),ticks,
   p95:ordered[Math.floor(ordered.length*.95)],p99:ordered[Math.floor(ordered.length*.99)],
   over20ms:samples.filter(t=>t>20).length,before,after,dried,samples}
 })
 await writeFile('test-results/studio-load.json',JSON.stringify(result,null,2))
 const {samples,...report}=result
 console.log(report)
 assert(result.before.fraction>.7&&result.drawFPS>58&&result.ticks>=1030)
 assert.equal(result.dried.water,0)
 assert.equal(result.dried.errors,0)
 result.after.total.forEach((m,i)=>assert(Math.abs(result.dried.total[i]-m)<.0001*Math.max(1,m)))
})
