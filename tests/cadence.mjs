import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 const data=await page.evaluate(async ()=>{
  const results=[]
  const e=await create(canvas)
  for(const diagonal of [false,true])for(const pitch of [12,24]){
   e.clear()
   const cos=diagonal?.8:1,sin=diagonal?.6:0
   for(let s=-384;s<=384;s+=pitch){
    const p={x:512+s*cos,y:512+s*sin,pressure:.64,time:(s+384)*16.67/pitch}
    if(s===-384)e.beginStroke(p,{size:68,water:.96,load:.65})
    else e.moveStroke(p)
    e.step()
   }
   e.endStroke()
   for(const delay of [0,1]){
    if(delay)e.step(delay)
    const film=e.read(0,'film'),flow=e.read(0,'mass'),fixed=e.read(2,'mass')
    function at(x,y){
     const i=(Math.floor(y)*1024+Math.floor(x))*4
     return film[i]+flow[i]+fixed[i]
    }
    const core=[],width=[]
    for(let s=-288;s<288;s++){
     let a=0,w=0
     for(let u=-60;u<=60;u++){
      const v=at(512+s*cos-u*sin,512+s*sin+u*cos)
      if(Math.abs(u)<12)a+=v
      if(v>.045)w++
     }
     core.push(a/23);width.push(w)
    }
    function detect(a){
     const mean=a.reduce((x,y)=>x+y)/a.length
     const bins=Array(pitch).fill(0)
     a.forEach((v,i)=>bins[i%pitch]+=(v/mean-1)*pitch/a.length)
     return {mean,phaseRMS:Math.sqrt(bins.reduce((x,v)=>x+v*v,0)/pitch),bins}
    }
    results.push({diagonal,pitch,delay,core:detect(core),width:detect(width)})
   }
  }
  e.dispose()
  return results
 })
 const path='test-results/cadence.json'
 await writeFile(path,JSON.stringify(data,null,2))
 for(const d of data)console.log(d.diagonal,d.pitch,d.delay,...[d.core,d.width].map(m=>(100*m.phaseRMS).toFixed(3)))
 for(const d of data){
  assert(Number.isFinite(d.core.phaseRMS)&&d.width.mean>20)
  assert(d.core.phaseRMS<.004&&d.width.phaseRMS<.009)
 }
})
