import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 const data=await page.evaluate(async()=>{
  const {measure}=await import('/tests/ink-metrics.mjs')
  const r={}
  const e=await create(canvas)
  for(const paper of ['raw-xuan','half-sized','sized-alum','hemp-bark','gold-flecked']){
   e.setPaper(paper)
   if(paper==='gold-flecked'){
    const sheet=e.read(0,'paper'),tiles=new Float64Array(256),stack=[],areas=[]
    let partial=0,solid=0
    for(let i=0;i<1024*1024;i++){
     const a=sheet[4*i+3]
     if(a>.04&&a<.9999)partial++
     if(a<.9999)continue
     stack.push(i);sheet[4*i+3]=0
     let count=0
     while(stack.length){
      const p=stack.pop()
      count++;solid++
      tiles[(p>>16)*16+((p%1024)>>6)]++
      for(const q of [p-1,p+1,p-1024,p+1024]){
       if(Math.abs(q%1024-p%1024)>1||!(sheet[4*q+3]>=.9999))continue
       sheet[4*q+3]=0;stack.push(q)
      }
     }
     areas.push(count)
    }
    const mean=solid/256
    r.foil={partial,solid,components:areas.length,max:Math.max(...areas),single:areas.filter(n=>n===1).length,
     tileCV:Math.sqrt(tiles.reduce((s,n)=>s+(n-mean)**2,0)/256)/mean}
   }
   e.dropInk()
   e.step(3)
   const a=measure(e,256)
   e.step(5)
   const b=measure(e,256)
   r[paper]={a,b}
   console.log(paper,JSON.stringify([a.wetRadius,a.pigmentRadius,b.pigmentRadius,b.cv,b.rx,b.water,b.foilRatio,b.total[0],b.peak].map(x=>x?.toFixed(3))))
  }
  e.dispose()
  return r
 })
 await writeFile('test-results/materials.json',JSON.stringify(data,null,2))
 assert(data.foil.max>35&&data.foil.single>100&&data.foil.tileCV>.5&&data.foil.partial>0)
 for(const [id,d] of Object.entries(data))if(id!=='foil'){
  assert.equal(d.b.errors,0)
  assert.equal(d.b.leak,0)
  assert(Math.abs(d.b.total[0]/d.a.total[0]-1)<.001)
 }
})
