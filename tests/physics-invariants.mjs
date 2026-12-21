import {browserTest} from '../tools/browser.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
await browserTest(async page=>{
 const result=await page.evaluate(async()=>{
  const report={runs:[]}
  const {installGuard}=await import('/tests/guard.mjs')
  function measure(e){
   const m=e.read(),a=e.read(0),d=e.read(1)
   let total=0,area=0,errors=0,maxSpeed=0,negative=0,clipped=0,moving=0
   const radius=new Float64Array(128)
   for(let i=0;i<m.length;i+=4){
    for(let k=i;k<i+4;k++){
     if(!Number.isFinite(m[k])||!Number.isFinite(a[k])||!Number.isFinite(d[k]))errors++
     if(a[k]<0||d[k]<0||(k<i+2&&m[k]<0))negative++
     total+=a[k]+d[k]
    }
    total+=m[i]
    const speed=Math.sqrt(m[i+2]**2+m[i+3]**2)
    maxSpeed=Math.max(maxSpeed,speed)
    if(speed>0)moving++
    if(speed>=.15999)clipped++
    if(m[i+1]<.015)continue
    area++
    const x=i/4%1024-511.5,y=Math.floor(i/4096)-511.5
    const bin=Math.floor((Math.atan2(y,x)+Math.PI)*64/Math.PI)%128
    radius[bin]=Math.max(radius[bin],Math.hypot(x,y))
   }
   const mean=radius.reduce((s,x)=>s+x,0)/128
   const cv=Math.sqrt(radius.reduce((s,x)=>s+(x-mean)**2,0)/128)/mean
   // Subcell crossings on 512 rays. Measure 8-fold structure independently of CV.
   function contour(level){
    let sum=0,re=0,im=0
    for(let j=0;j<512;j++){
     const t=j*Math.PI/256,dx=Math.cos(t),dy=Math.sin(t)
     let last=m[4*(511*1024+511)+1]
     for(let k=1;k<=400;k++){
      const x=511.5+dx*k/4,y=511.5+dy*k/4
      const i=4*(Math.floor(x)+1024*Math.floor(y))+1
      const u=x%1,v=y%1
      const z=(1-v)*((1-u)*m[i]+u*m[i+4])+v*((1-u)*m[i+4096]+u*m[i+4100])
      if(z<level){
       const r=(k-1+(last-level)/(last-z))/4
       sum+=r;re+=r*Math.cos(8*t);im+=r*Math.sin(8*t)
       break
      }
      last=z
     }
    }
    return sum>0?2*Math.hypot(re,im)/sum:null
   }
   return {total,errors,negative,maxSpeed,clipped,moving,core8:contour(.5),front8:contour(.015),area,radius:Math.sqrt(area/Math.PI),cv}
  }
  for(const [precision,paper,uniformSheet] of [['fp16','raw-xuan',false],['fp16','sized-alum',false],['fp32','raw-xuan',false],['fp16','raw-xuan',true]]){
   let guard
   const e=await create(canvas,{waterOnly:true,precision,paper,uniformSheet,installGuard:g=>guard=installGuard(g)})
   report.caps=e.caps
   e.dropWater()
   const samples=[]
   let prev=0
   for(const steps of [0,1,60,180,360,540,600]){
    const start=performance.now()
    e.advance(steps-prev)
    const m=measure(e)
    m.intervalMs=performance.now()-start
    m.steps=steps
    m.drift=Math.abs(m.total/(samples[0]?.total??m.total)-1)
    samples.push(m)
    prev=steps
   }
   console.log(JSON.stringify([precision,paper,uniformSheet,samples.map(m=>[m.steps,m.radius,m.cv,m.drift,m.errors,m.intervalMs])]))
   report.runs.push({precision,paper,uniformSheet,faultPixels:guard.count(),samples})
   e.dispose()
  }
  return report
 })
 const [raw,sized,fp32,control]=result.runs.map(r=>r.samples)
 const growth=s=>s[5].radius-s[0].radius
 await writeFile('test-results/water-regression.json',JSON.stringify(result,null,2))
 for(const r of result.runs)for(const m of r.samples){
  assert.equal(r.faultPixels,0)
  assert.equal(m.errors+m.negative,0)
  assert(m.maxSpeed<=.1602)
  assert(m.drift<=(r.precision==='fp16'?.01:.001))
 }
 assert(growth(raw)>1.8*growth(sized)&&growth(raw)>0)
 assert(raw[5].cv>.03&&raw[5].cv>control[5].cv)
 assert(Math.abs(raw[5].radius/fp32[5].radius-1)<.05)
 for(const m of control.filter(m=>m.steps>=180))assert(m.core8<.001&&m.front8<.001)
 for(const m of raw.filter(m=>m.steps>=180))assert(m.core8<.015)
 console.log('PASS')
})
