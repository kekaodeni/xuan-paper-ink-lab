import {browserTest} from '../tools/browser.mjs'
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
await browserTest(async page=>{
 const data=await page.evaluate(async()=>{
  const e=await create(canvas)
  function run(when){
   e.clear();e.dropInk(500,512,25,.65)
   if(when){e.step(when);e.dropWater(530,512,21)}
   e.step(8)
   const rect=[400,400,224,224]
   const a=e.read(0,'film',rect),p=e.read(0,'mass',rect),f=e.read(2,'mass',rect)
   let total=0,inside=0,overlap=0,free=0
   for(let i=0;i<f.length;i+=4){
    const x=i/4%224+400.5,y=Math.floor(i/896)+400.5
    const amount=a[i]+p[i]+f[i]
    total+=amount;free+=a[i]+p[i]
    if(Math.hypot(x-530,y-512)<18){
     inside+=amount
     if(Math.hypot(x-500,y-512)<25)overlap+=amount
    }
   }
   return {total,inside,overlap,free}
  }
  const reference=run(0),wet=run(.6),dry=run(8)
  e.dispose()
  return {reference,wet,dry,wetLoss:1-wet.overlap/reference.overlap,dryLoss:1-dry.overlap/reference.overlap}
 })
 console.log(data)
 await writeFile('test-results/rewet.json',JSON.stringify(data,null,2))
 assert(data.wetLoss>.25&&Math.abs(data.dryLoss)<.001)
 assert(Math.abs(data.wet.total/data.reference.total-1)<.001)
})
