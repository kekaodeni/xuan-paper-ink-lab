import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const out='test-results/'
await browserTest(async page=>{
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 await page.evaluateOnNewDocument(()=>{
  const connect=AudioNode.prototype.connect
  AudioNode.prototype.connect=function(node,...args){
   if(node instanceof AudioDestinationNode){
    const meter=this.context.createAnalyser()
    connect.call(this,meter)
    window.peak=0
    const a=new Float32Array(meter.fftSize)
    window.volume=()=>{
     meter.getFloatTimeDomainData(a)
     return Math.max(...a.map(Math.abs))
    }
    setInterval(()=>window.peak=Math.max(window.peak,volume()),16)
   }
   return connect.call(this,node,...args)
  }
  const save=HTMLAnchorElement.prototype.click
  HTMLAnchorElement.prototype.click=function(){
   if(!this.download)return save.call(this)
   fetch(this.href).then(r=>r.blob()).then(async b=>{
    const bitmap=await createImageBitmap(b)
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=128
    const ctx=canvas.getContext('2d')
    ctx.drawImage(bitmap,0,0,128,128)
    const data=ctx.getImageData(0,0,128,128).data
    window.png=[b.type,bitmap.width,bitmap.height,data[0],Math.min(...data)]
   })
  }
 })
 const wait=ms=>new Promise(done=>setTimeout(done,ms))
 async function shot(name){
  await page.mouse.move(3,3)
  await wait(300)
  await page.screenshot({path:out+name+'.png'})
 }
 const base=process.env.STUDIO_URL||page.url()
 const go=async params=>{
  await page.goto(new URL('/?'+params,base).href)
  await page.waitForSelector('#frame[aria-busy=false]')
 }
 await page.setViewport({width:1600,height:1000})
 await go('demo=1')
 assert.equal(await page.$eval('#sound',b=>b.getAttribute('aria-pressed')),'false')
 await page.click('#sound')
 await page.waitForFunction(()=>parseInt(document.querySelector('#meter').textContent)>1750)
 await page.click('#pause')
 await shot('studio-desktop')
 const audio=await page.evaluate(()=>({peak,tail:volume()}))
 console.log(audio)
 assert(audio.peak>0&&audio.peak<.5&&audio.tail<.001)
 await page.click('#sound')
 await wait(2500)
 await page.click('#labButton')
 await page.click('[data-view="1"]')
 await page.click('#split')
 const b=await (await page.$('#rule')).boundingBox()
 await page.mouse.move(b.x+12,b.y+90)
 await page.mouse.down();await page.mouse.move(b.x-72,b.y+90,{steps:9});await page.mouse.up()
 assert(await page.$eval('#split',s=>s.value>25&&s.value<48))
 await shot('studio-split')
 await page.click('#micro')
 const center=await (await page.$('canvas')).boundingBox()
 await page.keyboard.down('Space')
 await page.mouse.move(center.x+center.width*.5,center.y+center.height*.5)
 await page.mouse.down({button:'middle'})
 await page.mouse.move(center.x+center.width*.79,center.y+center.height*.86,{steps:8})
 await page.mouse.up({button:'middle'})
 await page.keyboard.up('Space')
 await shot('studio-micro')
 await page.click('#save')
 await page.waitForFunction(()=>window.png)
 const png=await page.evaluate(()=>window.png)
 console.log(png)
 assert.deepEqual(png.slice(0,3),['image/png',3584,2048])
 assert(png[3]>190&&png[4]<125)
 await wait(2500)
 await page.click('#home')
 await page.$eval('#zoom',i=>{i.value=1.75;i.dispatchEvent(new Event('input'))})
 await page.setViewport({width:390,height:844,deviceScaleFactor:2})
 await page.click('#lab [data-close]')
 await page.keyboard.press('1')
 await page.evaluate(()=>scrollTo(0,0))
 await shot('studio-narrow')
 for(const [width,height] of [[320,640],[390,844],[768,1024],[860,760],[1024,768],[1366,768],[1920,1080]]){
  await page.setViewport({width,height})
  for(const panel of ['labButton','brushButton','paperButton']){
   await page.click('#'+panel)
   await wait(100)
   const layout=await page.evaluate(()=>{
    const rect=s=>document.querySelector(s).getBoundingClientRect()
    const a=rect('canvas'),b=rect('aside:not([hidden])'),p=rect('#inks')
    return [document.documentElement.scrollWidth<=innerWidth,
     a.right<=b.left||a.bottom<=b.top,p.right<=b.left||p.bottom<=b.top,
     Math.abs(a.width-a.height*1.75)<.05,rect('#dock').right<=innerWidth]
   })
   assert(layout.every(Boolean),JSON.stringify({width,panel,layout}))
  }
  await page.keyboard.press('Escape')
 }
 await go('demo=0&paper=gold-flecked&pigment=cinnabar&view=2&zoom=8&split=.55&weight=1.6')
 await page.click('#sound')
 await page.click('#again')
 await wait(240)
 await page.click('#pause')
 await wait(2400)
 await shot('studio-flow')
 assert(await page.$('.active[data-ink=cinnabar]'))
 assert(await page.$('.active[data-paper=gold-flecked]'))
 assert.equal(await page.$eval('#weight',i=>i.value),'1.6')
 await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText(text){window.shared=text}}}))
 await page.click('#share')
 const shared=await page.evaluate(()=>window.shared)
 assert.equal(new URL(shared).searchParams.get('weight'),'1.6')
 await page.goto(shared)
 await page.waitForSelector('#frame[aria-busy=false]')
 assert.equal(await page.$eval('#split',i=>i.value),'55')
 assert.equal(await page.$eval('#weight',i=>i.value),'1.6')
 await page.click('#defaults')
 assert.equal(await page.$eval('#weight',i=>i.value),'1')
 await page.click('#dry')
 // Shared links always start muted, including after a same-origin reload.
 await page.click('#sound')
 await page.waitForSelector('#sound[aria-pressed=true]')
 const bounds=await (await page.$('canvas')).boundingBox()
 await page.mouse.move(bounds.x+20,bounds.y+70)
 await page.mouse.down()
 await page.mouse.move(bounds.x+340,bounds.y+100,{steps:22})
 await page.mouse.up()
 await wait(120)
 const goldPeak=await page.evaluate(()=>window.peak)
 assert(goldPeak>0&&goldPeak<.5)
 await page.click('#sound')
 await page.keyboard.press('1')
 await page.click('#demos button:nth-of-type(3)')
 await page.waitForFunction(()=>parseInt(document.querySelector('#meter').textContent)>1270)
 await page.click('#brushButton')
 await page.select('#tip','oil-soot')
 await page.select('#supply','finite')
 await page.click('[data-ink="indigo"]')
 await shot('studio-brush')
 assert.deepEqual(errors,[])
 await writeFile(out+'studio-check.json',JSON.stringify({audio,goldPeak,png,errors},null,2))
 console.log('Studio acceptance PASS')
})
