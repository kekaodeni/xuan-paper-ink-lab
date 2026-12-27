// A large sheet is one lattice. Probe both wings, the former x=1024
// boundary, and the transitions between the original and extended fibre IDs.
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {browserTest} from '../tools/browser.mjs'
await browserTest(async page=>{
 const report=await page.evaluate(async()=>{
  const {installGuard}=await import('/tests/guard.mjs')
  const {papers,pigments}=await import('/engine/index.mjs')
  const W=1792,H=1024
  const out={modes:{},sheets:[],widths:[],water:[]}
  const rest=ms=>new Promise(resolve=>setTimeout(resolve,ms))
  canvas.width=W;canvas.height=H
  const gl=canvas.getContext('webgl2')
  function rgb(x,y,w,h){
   const data=new Uint8Array(w*h*4)
   gl.readPixels(x,y,w,h,gl.RGBA,gl.UNSIGNED_BYTE,data)
   if(gl.getError()||gl.isContextLost())throw Error('readback')
   return data
  }
  function sync(){gl.finish();rgb(0,0,1,1)}
  function mass(e){
   const total=[0,0,0,0,0],slices=Array(W/16).fill(0)
   let invalid=0
   for(const [which,layer,heavy] of [[0,'film'],[1,'film',true],[0,'mass'],[1,'mass',true],[2,'mass'],[3,'mass',true]]){
    const a=e.read(which,layer)
    if(a.length!==W*H*4)throw Error('wrong readback extent')
    for(let i=0;i<a.length;i+=4){
     const tile=(i/4%W)>>4
     for(let k=0;k<(heavy?1:4);k++){
      const v=a[i+k]
      if(!(v>=0&&Number.isFinite(v)))invalid++
      total[heavy?4:k]+=v
      slices[tile]+=v
     }
    }
   }
   return {total,invalid,wings:[slices.slice(0,16),slices.slice(-16)].map(row=>row.reduce((s,a)=>s+a)),
    crossing:slices.slice(62,66)}
  }
  function probe(e,paper,angle){
   e.setPaper(paper,angle)
   const samples=[]
   for(const x of [0,336,848,1360,W-96])for(const y of [0,H-96]){
    const m=e.read(0,'paper',[x,y,96,96]),n=e.read(2,'paper',[x,y,96,96])
    let average=0,ss=0,xx=0,xy=0
    for(let i=0;i<m.length;i+=4){
     average+=m[i];ss+=m[i]**2;xx+=n[i];xy+=n[i+1]
    }
    const area=96*96
    average/=area
    samples.push({x,y,average,sd:Math.sqrt(ss/area-average**2),xx:xx/area,xy:xy/area})
   }
   out.sheets.push({paper,angle,samples})
  }
  for(const precision of ['fp16','fp32']){
   const e=await create(canvas,{gridWidth:W,precision})
   out.renderer=e.caps.renderer
   const entry=out.modes[precision]={storage:e.textureStorage}
   for(const name of Object.keys(pigments)){
    e.setPigment(name)
    for(const x of [83,384,1024,1408,W-83])e.dropInk(x,512,30,.2,.2)
   }
   let prev=0
   for(const n of [0,180,600,1440]){
    while(prev<n){
     const count=Math.min(120,n-prev)
     e.advance(count);prev+=count
     e.render();sync()
     await rest(110)
    }
    entry[n]=mass(e)
   }
   const before=[e.read(2,'mass'),e.read(3,'mass')]
   e.dropWater(1037,512,30);e.advance(360)
   let delta=0
   for(let k=0;k<2;k++){
    const v=e.read(2+k,'mass')
    for(let i=0;i<v.length;i++)delta=Math.max(delta,Math.abs(v[i]-before[k][i]))
   }
   entry.fixtureDelta=delta
   console.log(precision,'fixture',delta,'mass',entry[1440].total)
   if(precision==='fp16'){
    for(const id of Object.keys(papers))probe(e,id,0)
    probe(e,'hemp-bark',Math.PI/4);probe(e,'hemp-bark',Math.PI/2)
    e.setPaper('sized-alum');e.setPigment('oil-soot')
    e.dropInk(W-110,512,65,2,1)
    e.render()
    const pad=100,px=rgb(W-110-pad,512-pad,2*pad,2*pad)
    let dw=0,dh=0
    for(let i=0;i<2*pad;i++){
     if(px[(2*pad*pad+i)*4]<100)dw++
     if(px[(i*2*pad+pad)*4]<100)dh++
    }
    out.diameter=[dw,dh]
    e.clear()
    for(const name of ['oil-soot','cinnabar','oil-soot','indigo','ochre','pine-soot']){
     e.setPigment(name);e.dropInk(1608,520,36);e.dry();e.advance(2)
    }
    const patch=()=>{e.render();return rgb(1540,450,136,136)}
    const start=patch()
    let diff=0
    for(const x of [28,65,900,1050,1190,1300]){
     if(x===28)e.beginStroke({x,y:625,time:0},{size:32,belly:'cinnabar'})
     else e.moveStroke({x,y:625,time:x/2})
     if(x===1300)e.endStroke()
     e.step()
     const now=patch()
     for(let i=0;i<now.length;i++)diff=Math.max(diff,Math.abs(now[i]-start[i]))
    }
    out.remoteRGBADelta=diff
    const line=rgb(0,565,W,130)
    const under=[]
    for(let x=90;x<1180;x++){
     let marked=false
     for(let y=0;y<130;y++)if(line[4*(x+y*W)+1]<160)marked=true
     if(!marked)under.push(x)
    }
    out.missing=under
    for(let view=0;view<5;view++){
     e.render({view,zoom:8,center:[1550,540],split:.38})
     sync()
    }
   }
   e.dispose()
   await rest(400)
   let guard
   const water=await create(canvas,{waterOnly:true,precision,gridWidth:W,installGuard:g=>guard=installGuard(g)})
   water.dropWater(1023,512,30)
   const measure=()=>{
    const m=water.read(),a=water.read(0),d=water.read(1)
    let total=0,left=0,right=0
    for(let i=0;i<m.length;i+=4){
     total+=m[i]
     for(let k=0;k<4;k++)total+=a[i+k]+d[i+k]
     if(m[i+1]>.015){if(i/4%W<1024)left++;else right++}
    }
    return {total,left,right}
   }
   const init=measure()
   for(let k=0;k<6;k++){water.advance(100);water.render();sync();await rest(200)}
   out.water.push({precision,init,end:measure(),faults:guard.count()})
   water.dispose()
  }
  for(const width of [undefined,1040,1536,2048]){
   const e=await create(canvas,{gridWidth:width,waterOnly:true})
   e.dropWater();e.advance(7)
   out.widths.push([e.gridWidth,e.gridHeight,e.read(2,'water',[e.gridWidth/2,512,1,1])[1],e.read().length])
   e.dispose()
  }
  return out
 })
 await writeFile('test-results/panorama.json',JSON.stringify(report,null,2))
 assert.equal(report.remoteRGBADelta,0)
 assert.deepEqual(report.missing,[])
 const [w,h]=report.diameter
 assert(Math.min(w,h)>115&&Math.abs(w-h)<=1)
 for(const [i,[width,height,water,length]] of report.widths.entries()){
  assert.equal(width,[1024,1040,1536,2048][i])
  assert(height===1024&&water>0&&length===width*height*4)
 }
 for(const {samples,paper} of report.sheets){
  const mean=samples.reduce((s,a)=>s+a.average,0)/samples.length
  for(const s of samples)assert(s.sd>.045&&Math.abs(s.average/mean-1)<.25,paper+' '+JSON.stringify(s))
 }
 const angle=report.sheets.filter(a=>a.paper==='hemp-bark').map(row=>
  ['xx','xy'].map(k=>row.samples.reduce((s,p)=>s+p[k],0)/row.samples.length))
 assert(angle[0][0]>.08&&angle[1][1]>.08&&angle[2][0]<-.08)
 for(const {precision,init,end,faults} of report.water){
  assert.equal(faults,0)
  assert(end.left>init.left&&end.right>init.right&&Math.abs(end.total/init.total-1)<(precision==='fp16'?.005:.0001))
  const run=report.modes[precision]
  assert.equal(run.fixtureDelta,0)
  for(const t of [0,180,600,1440]){
   assert.equal(run[t].invalid,0)
   assert(Math.min(...run[t].wings)>1000)
   assert(Math.min(...run[t].crossing)>100)
   run[t].total.forEach((v,k)=>assert(Math.abs(v/run[0].total[k]-1)<(precision==='fp16'?.01:.001)))
  }
 }
 console.log('Panorama PASS',report.diameter,report.remoteRGBADelta)
})
